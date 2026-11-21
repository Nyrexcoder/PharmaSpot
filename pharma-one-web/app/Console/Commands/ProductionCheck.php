<?php

namespace App\Console\Commands;

use App\Models\Plan;
use App\Models\User;
use App\Services\Platform;
use Illuminate\Console\Command;

class ProductionCheck extends Command
{
    protected $signature = 'pharma:production-check';

    protected $description = 'Check launch configuration without sending OTPs or taking payments';

    public function handle(Platform $platform): int
    {
        $smtp = $platform->get('smtp', []);
        $gatewayReady = false;
        foreach (['razorpay', 'cashfree'] as $name) {
            $gateway = $platform->gateway($name);
            $gatewayReady = $gatewayReady || (! empty($gateway['enabled']) && ($gateway['mode'] ?? '') === 'live'
                && ! empty($gateway['key_id']) && ! empty($gateway['secret'])
                && ($name !== 'razorpay' || ! empty($gateway['webhook_secret'])));
        }
        $download = config('pharma.download_path');
        $expected = getenv('PHARMA_INSTALLER_SHA256') ?: '';
        $checks = [
            'Production mode; debug off' => app()->environment('production') && ! config('app.debug'),
            'Public HTTPS URL' => str_starts_with(config('app.url'), 'https://'),
            'Stable application encryption key' => (bool) config('app.key'),
            'Verified, enabled owner account' => User::where('role', 'admin')->where('enabled', true)->whereNotNull('email_verified_at')->whereNotNull('phone_verified_at')->exists(),
            'Published licence plan' => Plan::where('published', true)->exists(),
            'SMTP configured (delivery still needs a live test)' => ! empty($smtp['host']) && ! empty($smtp['from']),
            'Renflair API key configured' => (bool) $platform->get('renflair_key'),
            'At least one live payment gateway' => $gatewayReady,
            'Signing key and trusted public key available' => is_readable(config('pharma.signing_key')) && is_readable(config('pharma.public_key')),
            'Desktop installer available' => is_readable($download),
            'Installer checksum matches' => is_readable($download) && preg_match('/^[a-fA-F0-9]{64}$/', $expected) && hash_equals(strtolower($expected), hash_file('sha256', $download)),
        ];
        $this->table(['Launch check', 'Result'], array_map(fn ($label, $ok) => [$label, $ok ? 'OK' : 'ACTION REQUIRED'], array_keys($checks), array_values($checks)));
        $this->line('Complete an OTP, test/live gateway callback and actual installer download check before accepting customer payments.');

        return in_array(false, array_map('boolval', $checks), true) ? self::FAILURE : self::SUCCESS;
    }
}
