<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Licence;
use App\Models\Order;
use App\Models\OtpChallenge;
use App\Models\Plan;
use App\Models\Reminder;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletEntry;
use App\Services\OrderService;
use App\Services\OtpService;
use App\Services\PaymentGateway;
use App\Services\Platform;
use App\Services\WalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class PlatformTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role = 'customer', bool $verified = true): User
    {
        $user = User::factory()->create();
        $user->forceFill(['phone' => (string) random_int(7000000000, 9999999999), 'role' => $role,
            'approval' => 'approved', 'email_verified_at' => $verified ? now() : null, 'phone_verified_at' => $verified ? now() : null,
            'referral_code' => Str::upper(Str::random(10))])->save();

        return $user;
    }

    private function plan(int $years = 3): Plan
    {
        return Plan::create(['name' => 'Three year test', 'years' => $years, 'price_paise' => 100000, 'partner_bps' => 1500, 'distributor_bps' => 2500, 'published' => true]);
    }

    private function order(User $buyer, ?Plan $plan = null, array $extra = []): Order
    {
        return app(OrderService::class)->create($buyer, [...[
            'plan_id' => ($plan ?? $this->plan())->id, 'machine_id' => str_repeat('A', 32), 'store_name' => 'Test Medical',
            'gateway' => 'razorpay', 'request_id' => (string) Str::uuid(),
        ], ...$extra]);
    }

    private function signer(): void
    {
        $dir = storage_path('framework/testing');
        if (! is_dir($dir)) {
            mkdir($dir, 0700, true);
        }
        $file = $dir.'/sign-'.Str::uuid().'.pem';
        $process = new Process(['node', '-e', "const c=require('node:crypto'),f=require('node:fs');f.writeFileSync(process.argv[1],c.generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}));", $file]);
        $process->mustRun();
        config(['pharma.signing_key' => $file]);
        $this->beforeApplicationDestroyed(fn () => @unlink($file));
    }

    public function test_public_pages_and_all_role_panels_render(): void
    {
        $this->get('/')->assertOk()->assertSee('Medical store billing,');
        $this->get('/register')->assertOk();
        $this->get('/login')->assertOk();
        foreach (['terms', 'privacy', 'refunds', 'contact'] as $page) {
            $this->get('/legal/'.$page)->assertOk();
        }
        $admin = $this->person('admin');
        $this->actingAs($admin);
        foreach (['overview', 'plans', 'users', 'customers', 'orders', 'licences', 'wallets', 'payouts', 'coupons', 'integrations', 'audit'] as $section) {
            $this->get($section === 'overview' ? '/admin' : '/admin/'.$section)->assertOk();
        }
        $this->actingAs($this->person('partner'));
        foreach (['/dashboard', '/customers', '/wallet', '/orders', '/checkout', '/reminders', '/referrals'] as $url) {
            $this->get($url)->assertOk();
        }
        $this->get('/admin')->assertForbidden();
        $this->actingAs($this->person('distributor'))->get('/team')->assertOk();
        $this->actingAs($this->person())->get('/wallet')->assertForbidden();
    }

    public function test_coupon_share_links_keep_account_eligibility_and_prefill_checkout(): void
    {
        $owner = $this->person();
        Coupon::create(['code' => 'MYREWARD50', 'discount_paise' => 5000, 'user_id' => $owner->id]);
        $this->plan(5);
        $this->actingAs($owner)->get('/referrals')->assertOk()
            ->assertSee('data-share-url', false)->assertSee('MYREWARD50')
            ->assertSee('sharing does not transfer the coupon.');
        $this->get('/checkout?coupon=MYREWARD50')->assertOk()->assertSee('value="MYREWARD50"', false);
        $this->actingAs($this->person('admin'))->get('/admin/coupons')->assertOk()
            ->assertSee('data-share-url', false)->assertSee('Valid for its assigned account only.');
    }

    public function test_contacts_must_both_be_verified_and_registration_cannot_grant_admin(): void
    {
        $this->post('/register', ['name' => 'Hacker', 'email' => 'hacker@example.test', 'phone' => '9876543210', 'password' => 'A-long-password-123', 'password_confirmation' => 'A-long-password-123', 'role' => 'admin'])
            ->assertSessionHasErrors('role');
        $user = $this->person('partner', false);
        $this->actingAs($user)->get('/dashboard')->assertRedirect('/verify');
        $user->forceFill(['email_verified_at' => now()])->save();
        $this->actingAs($user)->get('/checkout')->assertRedirect('/verify');
    }

    public function test_otp_is_delivery_checked_one_time_and_attempt_limited(): void
    {
        app(Platform::class)->put('renflair_key', 'test-key');
        $user = $this->person('customer', false);
        Http::fake(['sms.renflair.in/*' => Http::response(['status' => 'SUCCESS'])]);
        app(OtpService::class)->send($user, 'phone');
        $code = (string) Http::recorded()[0][0]['OTP'];
        $this->assertEquals(6, strlen($code));
        $otp = OtpChallenge::where('user_id', $user->id)->first();
        $this->assertNotEquals($code, $otp->code_hash);
        app(OtpService::class)->verify($user, 'phone', $code);
        $this->assertNotNull($user->fresh()->phone_verified_at);
        $this->expectException(ValidationException::class);
        app(OtpService::class)->verify($user, 'phone', $code);
    }

    public function test_issued_licence_matches_desktop_signature_and_credit_is_idempotent(): void
    {
        $this->signer();
        $seller = $this->person('partner');
        $distributor = $this->person('distributor');
        $seller->forceFill(['distributor_id' => $distributor->id])->save();
        $order = $this->order($seller);
        $this->assertSame('pending', $order->status);
        $this->assertSame(0, Licence::count());
        $licence = app(OrderService::class)->fulfil($order->id, 'pay_verified', 100000, 'INR');
        app(OrderService::class)->fulfil($order->id, 'pay_verified', 100000, 'INR');
        $this->assertSame(1, Licence::count());
        $this->assertEquals(15000, Wallet::where('user_id', $seller->id)->value('available_paise'));
        $this->assertEquals(10000, Wallet::where('user_id', $distributor->id)->value('available_paise'));
        $this->assertSame('3y', $licence->term);
        $process = new Process(['node', '-e', "const f=require('node:fs'),c=require('node:crypto'),v=require('../india/licensing');const key=f.readFileSync(0,'utf8');const p=v.verify(key,c.createPublicKey(f.readFileSync(process.argv[1])),'".str_repeat('A', 32)."',Date.now());process.stdout.write(p.term);", config('pharma.signing_key')], base_path());
        $process->setInput($licence->key)->mustRun();
        $this->assertSame('3y', $process->getOutput());
        $raw = DB::table('licences')->value('key');
        $this->assertStringNotContainsString('PSI1.', $raw);
    }

    public function test_renewals_extend_current_expiry_and_coupon_and_referral_are_once_only(): void
    {
        $this->signer();
        $referrer = $this->person();
        $buyer = $this->person();
        $buyer->forceFill(['referred_by' => $referrer->id])->save();
        app(Platform::class)->put('referral_reward_paise', 5000);
        $coupon = Coupon::create(['code' => 'WELCOME', 'discount_paise' => 10000, 'max_uses' => 1, 'enabled' => true]);
        $plan = $this->plan(2);
        $first = $this->order($buyer, $plan, ['coupon' => 'WELCOME']);
        $key1 = app(OrderService::class)->fulfil($first->id, 'pay_first', 90000, 'INR');
        $second = $this->order($buyer, $plan);
        $key2 = app(OrderService::class)->fulfil($second->id, 'pay_second', 100000, 'INR');
        $this->assertSame($key1->expires_at->copy()->addYearsNoOverflow(2)->timestamp, $key2->expires_at->timestamp);
        $this->assertEquals(1, $coupon->fresh()->uses);
        $this->assertSame(1, Coupon::where('user_id', $referrer->id)->where('source_user_id', $buyer->id)->count());
    }

    public function test_failed_or_wrong_amount_payments_cannot_issue_a_licence(): void
    {
        $buyer = $this->person();
        $order = $this->order($buyer);
        try {
            app(OrderService::class)->fulfil($order->id, 'invalid', 1, 'INR');
            $this->fail();
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('mismatch', $e->getMessage());
        }
        $this->assertSame(0, Licence::count());
        $this->assertSame('pending', $order->fresh()->status);
        $this->actingAs($buyer)->postJson('/webhooks/razorpay', [])->assertStatus(503);
    }

    public function test_signed_webhook_checks_authoritative_captured_payment_and_duplicate_does_not_double_credit(): void
    {
        $this->signer();
        $platform = app(Platform::class);
        $platform->put('gateway.razorpay', ['enabled' => true, 'mode' => 'test', 'key_id' => 'test', 'secret' => 'secret', 'webhook_secret' => 'webhook-secret']);
        $order = $this->order($this->person('partner'));
        $order->update(['provider_order_id' => 'order_remote']);
        Http::fake(['api.razorpay.com/v1/orders/order_remote/payments' => Http::response(['items' => [
            ['id' => 'pay_captured', 'order_id' => 'order_remote', 'status' => 'captured', 'amount' => 100000, 'currency' => 'INR'],
        ]])]);
        $body = json_encode(['event' => 'payment.captured', 'payload' => ['payment' => ['entity' => ['order_id' => 'order_remote']]]]);
        $signature = hash_hmac('sha256', $body, 'webhook-secret');
        for ($i = 0; $i < 2; $i++) {
            $this->call('POST', '/webhooks/razorpay', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_RAZORPAY_SIGNATURE' => $signature], $body)->assertOk();
        }
        $this->assertSame(1, Licence::count());
        $this->assertSame(1, WalletEntry::where('kind', 'commission')->count());
        $this->call('POST', '/webhooks/razorpay', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_RAZORPAY_SIGNATURE' => 'fake'], $body)->assertUnauthorized();
    }

    public function test_cashfree_signature_and_success_state_are_verified_on_server(): void
    {
        $this->signer();
        app(Platform::class)->put('gateway.cashfree', ['enabled' => true, 'mode' => 'test', 'key_id' => 'id', 'secret' => 'cashsecret']);
        $order = $this->order($this->person(), null, ['gateway' => 'cashfree']);
        $order->update(['provider_order_id' => 'po_remote']);
        Http::fake([
            'sandbox.cashfree.com/pg/orders/po_remote/payments' => Http::response([['cf_payment_id' => 12345, 'payment_status' => 'SUCCESS', 'payment_amount' => 1000, 'payment_currency' => 'INR']]),
            'sandbox.cashfree.com/pg/orders/po_remote' => Http::response(['order_status' => 'PAID']),
        ]);
        $body = json_encode(['type' => 'PAYMENT_SUCCESS_WEBHOOK', 'data' => ['order' => ['order_id' => 'po_remote']]]);
        $timestamp = (string) now()->getTimestampMs();
        $signature = base64_encode(hash_hmac('sha256', $timestamp.$body, 'cashsecret', true));
        $this->call('POST', '/webhooks/cashfree', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_WEBHOOK_SIGNATURE' => $signature, 'HTTP_X_WEBHOOK_TIMESTAMP' => $timestamp], $body)->assertOk();
        $this->assertSame(1, Licence::count());
    }

    public function test_payout_reservation_prevents_double_spending_and_reject_restores_once(): void
    {
        $seller = $this->person('partner');
        BankAccount::create(['user_id' => $seller->id, 'holder' => 'Test', 'account_number' => '123456789012', 'account_last4' => '9012', 'ifsc' => 'SBIN0001234', 'bank' => 'Test bank']);
        DB::transaction(fn () => app(WalletService::class)->entry($seller->id, 50000, 0, 'testfunds', 'adjustment', 'Opening test'));
        $payout = app(WalletService::class)->request($seller->id, 40000, 'request-1');
        $duplicate = app(WalletService::class)->request($seller->id, 40000, 'request-1');
        $this->assertSame($payout->id, $duplicate->id);
        $this->assertEquals(10000, Wallet::where('user_id', $seller->id)->value('available_paise'));
        try {
            app(WalletService::class)->request($seller->id, 40000, 'request-2');
            $this->fail();
        } catch (ValidationException) {
        }
        $admin = $this->person('admin');
        app(WalletService::class)->decide($payout->id, 'rejected', '', 'Check bank details', $admin->id);
        $this->assertEquals(50000, Wallet::where('user_id', $seller->id)->value('available_paise'));
        $this->assertEquals(0, Wallet::where('user_id', $seller->id)->value('held_paise'));
        $this->expectException(ValidationException::class);
        app(WalletService::class)->decide($payout->id, 'rejected', '', 'Again', $admin->id);
    }

    public function test_refund_reverses_commission_once_and_other_users_cannot_read_keys(): void
    {
        $this->signer();
        $seller = $this->person('partner');
        $order = $this->order($seller);
        $order->update(['provider_order_id' => 'order_refund']);
        app(OrderService::class)->fulfil($order->id, 'pay_refund', 100000, 'INR');
        $this->actingAs($this->person())->get('/orders/'.$order->id)->assertForbidden();
        app(OrderService::class)->refund('order_refund');
        app(OrderService::class)->refund('order_refund');
        $this->assertEquals(0, Wallet::where('user_id', $seller->id)->value('available_paise'));
        $this->assertSame(1, WalletEntry::where('kind', 'commission_reversed')->count());
        $this->assertSame('refunded', $order->fresh()->status);
    }

    public function test_admin_creates_any_year_plan_and_customer_followups_and_reminders_are_scoped(): void
    {
        $admin = $this->person('admin');
        $this->actingAs($admin)->post('/admin/plans/save', ['name' => 'Seven years', 'years' => 7, 'price' => '4500.00', 'partner_margin' => 15, 'distributor_margin' => 25, 'description' => 'Test', 'published' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('plans', ['years' => 7, 'price_paise' => 450000, 'published' => 1]);
        $seller = $this->person('partner');
        $customer = Customer::create(['owner_id' => $seller->id, 'store_name' => 'Trial shop', 'name' => 'Buyer', 'email' => 'buyer@test.example', 'phone' => '9999999999', 'machine_id' => str_repeat('F', 32), 'trial_ends_at' => now()->subDay()]);
        $this->actingAs($this->person('partner'))->post('/customers/'.$customer->id.'/followup', ['note' => 'Not my store'])->assertForbidden();
        $this->artisan('pharma:reminders')->assertSuccessful();
        $this->artisan('pharma:reminders')->assertSuccessful();
        $this->assertSame(1, Reminder::where('user_id', $seller->id)->count());
    }

    public function test_gateway_setup_and_smtp_secrets_are_encrypted_and_blank_fields_keep_secrets(): void
    {
        $admin = $this->person('admin');
        $this->actingAs($admin)->post('/admin/integrations/save', [
            'type' => 'cashfree', 'key_id' => 'client-test', 'secret' => 'private-secret', 'mode' => 'test', 'enabled' => 1,
        ])->assertSessionHasNoErrors();
        $this->assertSame('private-secret', app(Platform::class)->gateway('cashfree')['secret']);
        $raw = DB::table('platform_settings')->where('key', 'gateway.cashfree')->value('value');
        $this->assertStringNotContainsString('private-secret', $raw);
        $this->post('/admin/integrations/save', ['type' => 'cashfree', 'key_id' => 'client-test', 'mode' => 'test', 'enabled' => 1])
            ->assertSessionHasNoErrors();
        $this->assertSame('private-secret', app(Platform::class)->gateway('cashfree')['secret']);
        $this->post('/admin/integrations/save', ['type' => 'smtp', 'host' => 'mail.example.test', 'port' => 587,
            'scheme' => 'smtp', 'username' => 'mailuser', 'password' => 'smtp-secret', 'from' => 'support@example.test'])->assertSessionHasNoErrors();
        Mail::fake();
        $user = $this->person('customer', false);
        app(OtpService::class)->send($user, 'email');
        $this->assertDatabaseHas('otp_challenges', ['user_id' => $user->id, 'channel' => 'email', 'attempts' => 0]);
        for ($i = 0; $i < 5; $i++) {
            try {
                app(OtpService::class)->verify($user, 'email', '000000');
            } catch (ValidationException) {
            }
        }
        $this->assertEquals(5, OtpChallenge::where('user_id', $user->id)->value('attempts'));
    }

    public function test_checkout_creates_one_remote_order_and_does_not_accept_browser_success_as_payment(): void
    {
        app(Platform::class)->put('gateway.razorpay', ['enabled' => true, 'mode' => 'test', 'key_id' => 'id', 'secret' => 'secret']);
        Http::fake([
            'api.razorpay.com/v1/orders?*' => Http::response(['items' => []]),
            'api.razorpay.com/v1/orders' => Http::response(['id' => 'order_created', 'amount' => 100000, 'currency' => 'INR']),
        ]);
        $user = $this->person();
        $order = $this->order($user);
        app(PaymentGateway::class)->start($order);
        app(PaymentGateway::class)->start($order);
        Http::assertSentCount(2);
        $this->assertSame('order_created',$order->fresh()->provider_order_id);
        $this->assertSame(0,Licence::count());
        $this->actingAs($user)->get('/orders/'.$order->id.'?payment_status=SUCCESS')->assertOk();
        $this->assertSame(0,Licence::count());
    }
}
