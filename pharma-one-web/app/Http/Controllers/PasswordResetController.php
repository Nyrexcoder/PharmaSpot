<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\OtpService;
use App\Services\Platform;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class PasswordResetController extends Controller
{
    public function send(Request $request, OtpService $delivery)
    {
        $data = $request->validate(['email' => 'required|email|max:190']);
        $delivery->mailer();
        try {
            Password::sendResetLink(['email' => strtolower(trim($data['email'])), 'enabled' => true]);
        } catch (TransportExceptionInterface $exception) {
            Log::warning('Password reset email delivery failed. Check SMTP configuration.');
            throw ValidationException::withMessages(['email' => 'Email recovery is temporarily unavailable. Please contact support.']);
        }

        // Do not disclose whether an email belongs to an enabled account.
        return back()->with('status', 'If an enabled account matches this email, you will receive a password reset link. Check your inbox and spam folder.')->onlyInput('email');
    }

    public function reset(Request $request, Platform $platform)
    {
        $data = $request->validate(['token' => 'required|string|max:256', 'email' => 'required|email|max:190',
            'password' => 'required|string|confirmed|min:12|max:128']);
        $status = Password::reset([...$data, 'email' => strtolower(trim($data['email'])), 'enabled' => true], function (User $user, string $password) use ($platform) {
            DB::transaction(function () use ($user, $password, $platform) {
                $user->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
                if (config('session.driver') === 'database') {
                    DB::connection(config('session.connection'))->table(config('session.table', 'sessions'))->where('user_id', $user->id)->delete();
                }
                $platform->audit('account.password_reset', (string) $user->id);
            });
            event(new PasswordReset($user));
        });

        if ($status !== Password::PASSWORD_RESET) {
            return back()->withErrors(['email' => 'This reset link is invalid or has expired. Request a new password reset link.'])->onlyInput('email');
        }

        $request->session()->regenerate();

        return redirect()->route('login')->with('status', 'Password updated. Sign in with your new password.');
    }
}
