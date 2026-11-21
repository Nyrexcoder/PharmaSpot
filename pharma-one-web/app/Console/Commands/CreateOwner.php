<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CreateOwner extends Command
{
    protected $signature = 'pharma:owner {email} {--name=Pharma One Owner} {--phone=}';

    protected $description = 'Create the verified platform owner account using a hidden password prompt';

    public function handle(): int
    {
        $email = strtolower($this->argument('email'));
        $phone = $this->option('phone');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || ! preg_match('/^[6-9][0-9]{9}$/', (string) $phone)) {
            $this->error('Use a valid email and --phone=10-digit-mobile.');

            return self::FAILURE;
        }
        if (User::where('email', $email)->orWhere('phone', $phone)->exists()) {
            $this->error('This email or phone is already registered.');

            return self::FAILURE;
        }
        $password = $this->secret('Owner password (at least 12 characters)');
        if (strlen($password) < 12) {
            $this->error('Use at least 12 characters.');

            return self::FAILURE;
        }
        $user = new User;
        $user->forceFill(['email' => $email, 'phone' => $phone, 'name' => $this->option('name'), 'password' => Hash::make($password),
            'role' => 'admin', 'approval' => 'approved', 'email_verified_at' => now(), 'phone_verified_at' => now(),
            'referral_code' => Str::upper(Str::random(10))])->save();
        $this->info('Owner created. Sign in at /login.');

        return self::SUCCESS;
    }
}
