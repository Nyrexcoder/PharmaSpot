<?php

namespace App\Console\Commands;

use App\Models\Plan;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class InitializeProduction extends Command
{
    protected $signature = 'pharma:initialize';

    protected $description = 'Create the initial owner-requested plan only when the plan catalogue is empty';

    public function handle(): int
    {
        $owner = config('pharma.owner', []);
        if (! User::where('role', 'admin')->exists() && ! empty($owner['email'])) {
            $email = strtolower(trim($owner['email']));
            $phone = (string) ($owner['phone'] ?? '');
            $password = (string) ($owner['password'] ?? '');
            if (! filter_var($email, FILTER_VALIDATE_EMAIL) || ! preg_match('/^[6-9][0-9]{9}$/', $phone) || strlen($password) < 12 || strlen($password) > 128) {
                $this->error('First owner requires a valid PHARMA_OWNER_EMAIL, mobile and a 12–128 character password.');

                return self::FAILURE;
            }
            if (User::where('email', $email)->orWhere('phone', $phone)->exists()) {
                $this->error('Owner email/mobile is already registered. Create the owner explicitly with an unused identity.');

                return self::FAILURE;
            }
            $user = new User;
            $user->forceFill(['name' => $owner['name'] ?: 'Pharma One Admin', 'email' => $email, 'phone' => $phone,
                'password' => Hash::make($password), 'role' => 'admin', 'enabled' => true, 'approval' => 'approved',
                'email_verified_at' => now(), 'phone_verified_at' => now(), 'referral_code' => Str::upper(Str::random(10))])->save();
            $this->info('Initial verified owner created. Existing administrators are never overwritten.');
        }
        if (! Plan::exists()) {
            Plan::create(['name' => 'Pharma One 5-Year', 'years' => 5, 'price_paise' => 850000, 'partner_bps' => 1500,
                'distributor_bps' => 2500, 'published' => true, 'description' => 'Offline billing, stock, purchases, returns, reports and product labels. Free general updates. Customer-specific customization is chargeable.']);
            $this->info('Initial five-year ₹8,500 plan created. Edit pricing and margins in Admin > Plans.');
        } else {
            $this->info('Existing plans retained.');
        }

        return self::SUCCESS;
    }
}
