<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('phone', 10)->unique()->nullable();
            $t->timestamp('phone_verified_at')->nullable();
            $t->string('role', 20)->default('customer')->index();
            $t->string('approval', 20)->default('approved');
            $t->string('referral_code', 16)->nullable()->unique();
            $t->foreignId('referred_by')->nullable()->constrained('users');
            $t->foreignId('distributor_id')->nullable()->constrained('users');
            $t->unsignedInteger('margin_bps')->nullable();
            $t->boolean('enabled')->default(true);
        });
        Schema::create('platform_settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->longText('value')->nullable();
            $t->timestamps();
        });
        Schema::create('plans', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->unsignedInteger('years')->nullable();
            $t->unsignedBigInteger('price_paise');
            $t->unsignedInteger('partner_bps')->default(1500);
            $t->unsignedInteger('distributor_bps')->default(2500);
            $t->boolean('published')->default(false);
            $t->text('description')->nullable();
            $t->timestamps();
        });
        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users');
            $t->string('store_name');
            $t->string('name');
            $t->string('email');
            $t->string('phone', 10);
            $t->string('machine_id', 32)->unique();
            $t->timestamp('trial_started_at')->nullable();
            $t->timestamp('trial_ends_at')->nullable();
            $t->text('notes')->nullable();
            $t->timestamps();
        });
        Schema::create('machines', function (Blueprint $t) {
            $t->id();
            $t->string('machine_id', 32)->unique();
            $t->timestamp('expires_at')->nullable();
            $t->boolean('lifetime')->default(false);
            $t->timestamps();
        });
        Schema::create('coupons', function (Blueprint $t) {
            $t->id();
            $t->string('code', 32)->unique();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->foreignId('source_user_id')->nullable()->constrained('users');
            $t->unsignedBigInteger('discount_paise');
            $t->unsignedInteger('max_uses')->default(1);
            $t->unsignedInteger('uses')->default(0);
            $t->boolean('enabled')->default(true);
            $t->timestamp('expires_at')->nullable();
            $t->timestamps();
            $t->unique(['user_id', 'source_user_id']);
        });
        Schema::create('orders', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('customer_id')->nullable()->constrained();
            $t->foreignId('plan_id')->constrained();
            $t->foreignId('coupon_id')->nullable()->constrained();
            $t->foreignId('seller_id')->nullable()->constrained('users');
            $t->foreignId('upline_id')->nullable()->constrained('users');
            $t->string('store_name');
            $t->string('machine_id', 32)->index();
            $t->string('customer_email');
            $t->string('customer_phone', 10);
            $t->unsignedInteger('years')->nullable();
            $t->unsignedBigInteger('subtotal_paise');
            $t->unsignedBigInteger('discount_paise')->default(0);
            $t->unsignedBigInteger('amount_paise');
            $t->unsignedInteger('seller_bps')->default(0);
            $t->unsignedInteger('upline_bps')->default(0);
            $t->string('gateway', 20);
            $t->string('provider_order_id')->nullable()->unique();
            $t->text('checkout_session')->nullable();
            $t->string('payment_id')->nullable()->unique();
            $t->string('status', 24)->default('pending')->index();
            $t->string('idempotency_key', 64);
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
            $t->unique(['user_id', 'idempotency_key']);
        });
        Schema::create('licences', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('order_id')->unique()->constrained();
            $t->foreignId('user_id')->constrained();
            $t->string('machine_id', 32)->index();
            $t->string('customer');
            $t->string('term', 20);
            $t->text('key');
            $t->timestamp('expires_at')->nullable();
            $t->string('status')->default('active');
            $t->timestamps();
        });
        Schema::create('wallets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained();
            $t->bigInteger('available_paise')->default(0);
            $t->unsignedBigInteger('held_paise')->default(0);
            $t->timestamps();
        });
        Schema::create('bank_accounts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained();
            $t->string('holder');
            $t->text('account_number');
            $t->string('account_last4', 4);
            $t->string('ifsc', 11);
            $t->string('bank');
            $t->timestamps();
        });
        Schema::create('payouts', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignId('user_id')->constrained();
            $t->unsignedBigInteger('amount_paise');
            $t->text('bank_snapshot');
            $t->string('status', 20)->default('requested')->index();
            $t->string('reference')->nullable()->unique();
            $t->text('admin_note')->nullable();
            $t->foreignId('processed_by')->nullable()->constrained('users');
            $t->string('idempotency_key', 64);
            $t->timestamps();
            $t->unique(['user_id', 'idempotency_key']);
        });
        Schema::create('wallet_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->bigInteger('amount_paise');
            $t->bigInteger('held_delta')->default(0);
            $t->string('kind', 30);
            $t->foreignUuid('order_id')->nullable()->constrained();
            $t->foreignUuid('payout_id')->nullable()->constrained();
            $t->string('event_key')->unique();
            $t->text('description');
            $t->timestamps();
        });
        Schema::create('otp_challenges', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('channel', 10);
            $t->string('code_hash');
            $t->unsignedInteger('attempts')->default(0);
            $t->dateTime('expires_at');
            $t->timestamp('consumed_at')->nullable();
            $t->timestamps();
            $t->unique(['user_id', 'channel']);
        });
        Schema::create('followups', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->text('note');
            $t->timestamp('next_at')->nullable();
            $t->timestamps();
        });
        Schema::create('reminders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('event_key')->unique();
            $t->string('title');
            $t->text('message');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('action');
            $t->string('subject')->nullable();
            $t->json('details')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'reminders', 'followups', 'otp_challenges', 'wallet_entries', 'payouts', 'bank_accounts', 'wallets', 'licences', 'orders', 'coupons', 'machines', 'customers', 'plans', 'platform_settings'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('referred_by');
            $t->dropConstrainedForeignId('distributor_id');
            $t->dropColumn(['phone', 'phone_verified_at', 'role', 'approval', 'referral_code', 'margin_bps', 'enabled']);
        });
    }
};
