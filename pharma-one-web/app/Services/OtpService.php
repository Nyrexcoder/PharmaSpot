<?php

namespace App\Services;

use App\Models\OtpChallenge;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class OtpService
{
    public function __construct(private Platform $platform) {}

    public function mailer(): void
    {
        $smtp = $this->platform->get('smtp', []);
        if (empty($smtp['host']) || empty($smtp['from'])) {
            throw ValidationException::withMessages(['delivery' => 'Ask the administrator to configure SMTP.']);
        }
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => $smtp['host'],
            'mail.mailers.smtp.port' => $smtp['port'], 'mail.mailers.smtp.username' => $smtp['username'],
            'mail.mailers.smtp.password' => $smtp['password'], 'mail.mailers.smtp.scheme' => $smtp['scheme'] ?: null,
            'mail.from.address' => $smtp['from'], 'mail.from.name' => 'Pharma One']);
        if (! Mail::isFake()) {
            Mail::purge('smtp');
        }
    }

    public function send(User $user, string $channel): void
    {
        $previous = OtpChallenge::where('user_id', $user->id)->where('channel', $channel)->first();
        if ($previous && $previous->updated_at->gt(now()->subMinute())) {
            throw ValidationException::withMessages(['otp' => 'Wait a minute before requesting another code.']);
        }
        $code = (string) random_int(100000, 999999);
        if ($channel === 'email') {
            $this->mailer();
            Mail::raw("Your Pharma One verification code is {$code}. It expires in 10 minutes.", fn ($mail) => $mail->to($user->email)->subject('Verify your Pharma One account'));
        } else {
            $key = $this->platform->get('renflair_key', '');
            if (! $key) {
                throw ValidationException::withMessages(['delivery' => 'Ask the administrator to configure Renflair OTP.']);
            }
            try {
                $response = Http::timeout(15)->withoutRedirecting()->get('https://sms.renflair.in/V1.php', ['API' => $key, 'PHONE' => $user->phone, 'OTP' => $code]);
                $body = $response->json();
                $status = is_array($body) ? ($body['status'] ?? $body['STATUS'] ?? $body['Status'] ?? '') : '';
                if (! $response->successful() || ! in_array(strtoupper((string) $status), ['SUCCESS', '200', '1'])) {
                    throw new \RuntimeException;
                }
            } catch (\Throwable) {
                throw ValidationException::withMessages(['delivery' => 'Renflair did not confirm delivery. Check credentials and provider balance.']);
            }
        }
        OtpChallenge::updateOrCreate(['user_id' => $user->id, 'channel' => $channel], [
            'code_hash' => Hash::make($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(10), 'consumed_at' => null,
        ]);
    }

    public function verify(User $user, string $channel, string $code): void
    {
        $accepted = DB::transaction(function () use ($user, $channel, $code) {
            $otp = OtpChallenge::where('user_id', $user->id)->where('channel', $channel)->lockForUpdate()->first();
            if (! $otp || $otp->consumed_at || $otp->expires_at->isPast() || $otp->attempts >= 5) {
                return false;
            }
            $otp->increment('attempts');
            if (! Hash::check($code, $otp->code_hash)) {
                return false;
            }
            $otp->update(['consumed_at' => now()]);
            $user->forceFill([$channel.'_verified_at' => now()])->save();

            return true;
        });
        if (! $accepted) {
            throw ValidationException::withMessages(['otp' => 'Code is incorrect, expired, or already used. Request a new code.']);
        }
    }
}
