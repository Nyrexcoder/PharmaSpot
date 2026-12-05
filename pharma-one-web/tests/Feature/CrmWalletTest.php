<?php

namespace Tests\Feature;

use App\Models\Lead;
use App\Models\Order;
use App\Models\Plan;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletEntry;
use App\Services\OrderService;
use App\Services\Platform;
use App\Services\WalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\Process\Exception\ProcessFailedException;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class CrmWalletTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role = 'customer'): User
    {
        return User::factory()->create(['role' => $role, 'phone' => (string) random_int(7000000000, 9999999999), 'enabled' => true,
            'approval' => 'approved', 'email_verified_at' => now(), 'phone_verified_at' => now(), 'referral_code' => Str::upper(Str::random(10))]);
    }

    private function plan(): Plan
    {
        return Plan::create(['name' => 'Five years', 'years' => 5, 'price_paise' => 850000, 'published' => true, 'partner_bps' => 1500, 'distributor_bps' => 2500]);
    }

    private function signer(): void
    {
        $file = storage_path('framework/testing/crm-'.Str::uuid().'.pem');
        @mkdir(dirname($file), 0700, true);
        (new Process(['node', '-e', "const c=require('node:crypto'),fs=require('node:fs');fs.writeFileSync(process.argv[1],c.generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}))", $file]))->mustRun();
        config(['pharma.signing_key' => $file]);
        $this->beforeApplicationDestroyed(fn () => @unlink($file));
    }

    private function input(Plan $plan, array $extra = []): array
    {
        return [...['plan_id' => $plan->id, 'machine_id' => str_repeat('F', 32), 'store_name' => 'QA Store', 'gateway' => 'wallet', 'request_id' => (string) Str::uuid()], ...$extra];
    }

    public function test_customer_wallet_checkout_is_atomic_idempotent_and_visible(): void
    {
        $this->signer();
        $buyer = $this->person();
        $plan = $this->plan();
        DB::transaction(fn () => app(WalletService::class)->entry($buyer->id, 900000, 20000, 'qa-credit', 'admin_adjustment', 'QA balance'));
        $input = $this->input($plan);
        $this->actingAs($buyer)->get('/wallet')->assertOk()->assertSee('Wallet & payments');
        $this->get('/checkout')->assertOk()->assertSee('value="wallet"', false);
        $this->post('/checkout', $input)->assertRedirect();
        $this->post('/checkout', $input)->assertRedirect();
        $this->assertDatabaseCount('licences', 1);
        $this->assertDatabaseCount('orders', 1);
        $this->assertSame(1, WalletEntry::where('kind', 'licence_payment')->count());
        $wallet = Wallet::where('user_id', $buyer->id)->first();
        $this->assertSame(50000, (int) $wallet->available_paise);
        $this->assertSame(20000, (int) $wallet->held_paise);
        $this->get('/orders/'.Order::sole()->id)->assertOk()->assertSee('Activation key');
    }

    public function test_insufficient_wallet_cannot_spend_reserved_funds_or_create_licence(): void
    {
        $buyer = $this->person();
        $plan = $this->plan();
        Wallet::create(['user_id' => $buyer->id, 'available_paise' => 100, 'held_paise' => 1000000]);
        $this->actingAs($buyer)->post('/checkout', $this->input($plan))->assertSessionHasErrors('wallet');
        $this->assertDatabaseCount('licences', 0);
        $this->assertDatabaseCount('wallet_entries', 0);
        $this->get('/orders/'.Order::sole()->id)->assertOk()->assertSee('Pay using wallet');
    }

    public function test_partner_wallet_purchase_credits_commission_once_and_cannot_spend_another_wallet(): void
    {
        $this->signer();
        $partner = $this->person('partner');
        $other = $this->person();
        $plan = $this->plan();
        Wallet::create(['user_id' => $partner->id, 'available_paise' => 850000]);
        $order = app(OrderService::class)->create($partner, $this->input($plan));
        app(OrderService::class)->payWallet($order, $partner);
        app(OrderService::class)->payWallet($order, $partner);
        $this->assertSame(127500, (int) Wallet::where('user_id', $partner->id)->value('available_paise'));
        $this->assertSame(1, WalletEntry::where('kind', 'licence_payment')->count());
        $this->assertSame(1, WalletEntry::where('kind', 'commission')->count());
        $this->assertDatabaseCount('licences', 1);
        $this->actingAs($other)->post('/orders/'.$order->id.'/retry')->assertForbidden();
        $this->actingAs($partner)->post('/orders/'.$order->id.'/check')->assertStatus(422);
    }

    public function test_signing_failure_rolls_back_wallet_debit_and_ledger(): void
    {
        $buyer = $this->person();
        Wallet::create(['user_id' => $buyer->id, 'available_paise' => 850000]);
        $order = app(OrderService::class)->create($buyer, $this->input($this->plan()));
        config(['pharma.signing_key' => '/missing/signing-key.pem']);
        try {
            app(OrderService::class)->payWallet($order, $buyer);
            $this->fail('Signing should fail');
        } catch (ProcessFailedException) {
        }
        $this->assertSame(850000, (int) Wallet::sole()->available_paise);
        $this->assertDatabaseCount('wallet_entries', 0);
        $this->assertDatabaseCount('licences', 0);
        $this->assertSame('pending', $order->fresh()->status);
    }

    public function test_admin_complimentary_and_manual_issuance_have_correct_accounting(): void
    {
        $this->signer();
        $admin = $this->person('admin');
        $buyer = $this->person();
        $plan = $this->plan();
        $referrer = $this->person();
        $buyer->update(['referred_by' => $referrer->id]);
        app(Platform::class)->put('referral_reward_paise', 5000);
        $input = [...$this->input($plan), 'user_id' => $buyer->id, 'payment_mode' => 'complimentary', 'reason' => 'Owner approved complimentary installation'];
        $this->actingAs($admin)->post('/admin/licences/issue', $input)->assertRedirect();
        $this->post('/admin/licences/issue', $input)->assertRedirect();
        $free = Order::sole();
        $this->assertSame('issued', $free->status);
        $this->assertSame(0, (int) $free->amount_paise);
        $this->assertNull($free->paid_at);
        $this->assertDatabaseCount('coupons', 0);
        $this->assertDatabaseCount('wallet_entries', 0);
        $this->assertDatabaseCount('licences', 1);
        $manual = [...$input, 'request_id' => (string) Str::uuid(), 'payment_mode' => 'manual', 'reference' => 'BANK-PAID-0001'];
        $this->post('/admin/licences/issue', $manual)->assertRedirect();
        $this->assertSame(850000, (int) Order::where('status', 'paid')->sum('amount_paise'));
        $this->assertDatabaseHas('orders', ['gateway' => 'manual', 'issued_by' => $admin->id, 'payment_reference' => 'BANK-PAID-0001']);
        $this->assertDatabaseCount('licences', 2);
        $this->get('/orders/'.$free->id)->assertOk()->assertSee('Complimentary licence');
        $this->post('/admin/licences/issue', [...$manual, 'request_id' => (string) Str::uuid(), 'reference' => ''])->assertSessionHasErrors('reference');
        $this->actingAs($buyer)->post('/admin/licences/issue', $manual)->assertForbidden();
        $this->post('/checkout', $this->input($plan, ['gateway' => 'complimentary']))->assertSessionHasErrors('gateway');
    }

    public function test_admin_gateway_issuance_waits_for_success_and_wallet_mode_debits_selected_user(): void
    {
        $this->signer();
        $admin = $this->person('admin');
        $buyer = $this->person();
        $plan = $this->plan();
        Http::preventStrayRequests();
        $input = [...$this->input($plan), 'user_id' => $buyer->id, 'payment_mode' => 'razorpay', 'reason' => 'Customer requested checkout'];
        $this->actingAs($admin)->post('/admin/licences/issue', $input)->assertRedirect();
        $this->assertDatabaseCount('licences', 0);
        $this->assertSame('pending', Order::sole()->status);
        Wallet::create(['user_id' => $buyer->id, 'available_paise' => 850000]);
        $this->post('/admin/licences/issue', [...$input, 'request_id' => (string) Str::uuid(), 'payment_mode' => 'wallet'])->assertRedirect();
        $this->assertDatabaseCount('licences', 1);
        $this->assertSame(0, (int) Wallet::where('user_id', $buyer->id)->value('available_paise'));
    }

    public function test_wallet_balance_rows_show_real_user_identity_and_can_be_searched(): void
    {
        $admin = $this->person('admin');
        $buyer = $this->person();
        Wallet::create(['user_id' => $buyer->id]);
        $this->actingAs($admin)->get('/admin/wallets?q='.urlencode($buyer->email))->assertOk()->assertSee($buyer->name)->assertSee($buyer->email)->assertSee($buyer->phone);
    }

    public function test_lead_assignments_followups_and_staff_permissions_are_enforced(): void
    {
        $admin = $this->person('admin');
        $staff = $this->person('crm');
        $other = $this->person('crm');
        $this->actingAs($admin)->post('/crm', ['store_name' => 'Lead Medical', 'name' => 'Lead Contact', 'phone' => '9999999981', 'assigned_to' => $staff->id, 'next_at' => now()->subHour()->format('Y-m-d H:i:s')])->assertRedirect();
        $lead = Lead::sole();
        $this->actingAs($staff)->get('/crm')->assertOk()->assertSee('Lead Medical');
        $this->get('/crm/'.$lead->id)->assertOk();
        $this->post('/crm/'.$lead->id, ['status' => 'demo', 'note' => 'Demo scheduled with owner', 'assigned_to' => $other->id, 'next_at' => now()->subMinute()->format('Y-m-d H:i:s')])->assertRedirect();
        $this->assertSame($staff->id, $lead->fresh()->assigned_to);
        $this->assertDatabaseCount('lead_activities', 1);
        $this->artisan('pharma:reminders')->assertExitCode(0);
        $this->assertDatabaseHas('reminders', ['user_id' => $staff->id, 'title' => 'CRM follow-up due']);
        foreach (['/admin', '/checkout', '/wallet'] as $path) {
            $this->get($path)->assertForbidden();
        }
        $this->actingAs($other)->get('/crm/'.$lead->id)->assertForbidden();
        $this->post('/crm/'.$lead->id, ['status' => 'won', 'note' => 'Unauthorized'])->assertForbidden();
        $this->actingAs($this->person())->get('/crm')->assertForbidden();
        Auth::logout();
        $this->post('/register', ['name' => 'Sneaky', 'email' => 'bad@example.test', 'phone' => '9999999982', 'password' => 'Long-password-123!', 'password_confirmation' => 'Long-password-123!', 'role' => 'crm'])->assertSessionHasErrors('role');
    }

    public function test_support_ticket_replies_are_scoped_and_assignable_by_admin_only(): void
    {
        $customer = $this->person();
        $admin = $this->person('admin');
        $staff = $this->person('crm');
        $other = $this->person();
        $this->actingAs($customer)->post('/support', ['subject' => 'Billing help', 'body' => 'Need help with invoice', 'priority' => 'normal', 'assigned_to' => $staff->id, 'user_id' => $other->id])->assertRedirect();
        $ticket = SupportTicket::sole();
        $this->assertSame($customer->id, $ticket->user_id);
        $this->assertNull($ticket->assigned_to);
        $this->actingAs($staff)->get('/support/'.$ticket->id)->assertForbidden();
        $this->actingAs($admin)->post('/support/'.$ticket->id, ['body' => 'Assigned to staff', 'assigned_to' => $staff->id, 'status' => 'in_progress'])->assertRedirect();
        $this->actingAs($staff)->get('/support/'.$ticket->id)->assertOk()->assertSee('Billing help');
        $this->post('/support/'.$ticket->id, ['body' => 'Solution provided', 'status' => 'resolved'])->assertRedirect();
        $this->actingAs($other)->get('/support/'.$ticket->id)->assertForbidden();
        $this->actingAs($customer)->post('/support/'.$ticket->id, ['body' => 'One more question', 'status' => 'closed'])->assertRedirect();
        $this->assertSame('open', $ticket->fresh()->status);
        $this->assertSame($staff->id, $ticket->fresh()->assigned_to);
        $this->assertDatabaseCount('support_messages', 4);
    }

    public function test_admin_can_create_crm_staff_without_exposing_financial_access(): void
    {
        $this->actingAs($this->person('admin'))->post('/admin/staff/create', ['name' => 'Support Agent', 'email' => 'agent@example.test', 'phone' => '9999999983', 'password' => 'Staff-password-123!', 'password_confirmation' => 'Staff-password-123!'])->assertRedirect();
        $staff = User::where('email', 'agent@example.test')->firstOrFail();
        $this->assertSame('crm', $staff->role);
        $this->assertTrue($staff->verified());
        $this->assertTrue(Hash::check('Staff-password-123!', $staff->password));
        $this->actingAs($staff)->get('/dashboard')->assertRedirect('/crm');
        $this->get('/support')->assertOk();
        $this->post('/admin/wallet/adjust', [])->assertForbidden();
        $this->post('/admin/licences/issue', [])->assertForbidden();
    }
}
