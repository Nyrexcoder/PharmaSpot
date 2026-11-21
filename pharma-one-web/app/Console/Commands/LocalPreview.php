<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class LocalPreview extends Command
{
    protected $signature = 'pharma:local-preview';

    protected $description = 'Create local-only preview accounts and save their random password outside the public folder';

    public function handle(): int
    {
        if (! app()->environment('local')) {
            $this->error('Available in local environment only.');

            return self::FAILURE;
        }
        $file = storage_path('app/private/local-preview.json');
        if (is_file($file)) {
            $this->info('Local preview already configured. Credentials are in storage/app/private/local-preview.json.');

            return self::SUCCESS;
        }
        $password = 'PharmaOne!'.Str::random(18);
        $accounts = [];
        foreach (['admin', 'partner', 'distributor', 'customer'] as $i => $role) {
            $email = $role.'@pharmaone.local';
            if (User::where('email', $email)->exists()) {
                $this->error('Preview account exists.');

                return self::FAILURE;
            }
            $user = new User;
            $user->forceFill(['name' => ucfirst($role).' Preview', 'email' => $email, 'phone' => '900650000'.($i + 1),
                'password' => Hash::make($password), 'role' => $role, 'approval' => 'approved',
                'email_verified_at' => now(), 'phone_verified_at' => now(), 'referral_code' => Str::upper(Str::random(10))])->save();
            $accounts[$role] = $email;
        }
        if (! is_dir(dirname($file))) {
            mkdir(dirname($file), 0700, true);
        }
        file_put_contents($file, json_encode(['accounts' => $accounts, 'password' => $password], JSON_PRETTY_PRINT));
        $this->info('Local preview ready. Credentials saved outside the public folder.');

        return self::SUCCESS;
    }
}
