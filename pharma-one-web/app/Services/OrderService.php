<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Licence;
use App\Models\Machine;
use App\Models\Order;
use App\Models\Plan;
use App\Models\User;
use App\Models\WalletEntry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(private WalletService $wallets, private LicenceSigner $signer, private Platform $platform) {}

    public function create(User $user, array $input): Order
    {
        return DB::transaction(function () use ($user, $input) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $existing = Order::where('user_id', $user->id)->where('idempotency_key', $input['request_id'])->first();
            if ($existing) {
                return $existing;
            }
            $plan = Plan::whereKey($input['plan_id'])->where('published', true)->firstOrFail();
            $seller = $user->seller() ? $user : null;
            if ($user->role !== 'customer' && ! $seller && $user->role !== 'admin') {
                abort(403, 'Seller account is awaiting approval.');
            }
            $customer = isset($input['customer_id']) ? Customer::where('owner_id', $user->id)->findOrFail($input['customer_id']) : null;
            $machineId = strtoupper($customer?->machine_id ?? $input['machine_id']);
            $upline = $seller?->role === 'partner' && $seller->distributor_id ? User::whereKey($seller->distributor_id)->where('role', 'distributor')->where('approval', 'approved')->where('enabled', true)->first() : null;
            $rate = $seller ? ($seller->margin_bps ?? ($seller->role === 'partner' ? $plan->partner_bps : $plan->distributor_bps)) : 0;
            $uplineRate = $upline ? max(0, ($upline->margin_bps ?? $plan->distributor_bps) - $rate) : 0;
            $coupon = null;
            $discount = 0;
            if (! empty($input['coupon'])) {
                $coupon = Coupon::where('code', strtoupper($input['coupon']))->where('enabled', true)->lockForUpdate()->first();
                $reserved = $coupon ? Order::where('coupon_id', $coupon->id)->whereIn('status', ['pending', 'paid'])->count() : 0;
                if (! $coupon || ($coupon->user_id && $coupon->user_id !== $user->id) || ($coupon->expires_at && $coupon->expires_at->isPast()) || $reserved >= $coupon->max_uses) {
                    throw ValidationException::withMessages(['coupon' => 'Coupon is unavailable or already reserved by an order.']);
                }
                $discount = min($coupon->discount_paise, max(0, $plan->price_paise - 100));
            }
            if ($plan->price_paise < 100) {
                throw ValidationException::withMessages(['plan' => 'Ask the administrator to publish a price of at least ₹1.']);
            }

            return Order::create(['id' => (string) Str::uuid(), 'user_id' => $user->id, 'customer_id' => $customer?->id, 'plan_id' => $plan->id,
                'coupon_id' => $coupon?->id, 'seller_id' => $seller?->id, 'upline_id' => $upline?->id,
                'store_name' => $customer?->store_name ?? $input['store_name'], 'machine_id' => $machineId,
                'customer_email' => $customer?->email ?? $user->email, 'customer_phone' => $customer?->phone ?? $user->phone,
                'years' => $plan->years, 'subtotal_paise' => $plan->price_paise, 'discount_paise' => $discount,
                'amount_paise' => $plan->price_paise - $discount, 'seller_bps' => $rate, 'upline_bps' => $uplineRate,
                'gateway' => $input['gateway'], 'idempotency_key' => $input['request_id']]);
        }, 3);
    }

    public function fulfil(string $orderId, string $paymentId, int $amount, string $currency): Licence
    {
        return DB::transaction(function () use ($orderId, $paymentId, $amount, $currency) {
            $order = Order::whereKey($orderId)->lockForUpdate()->firstOrFail();
            if ($currency !== 'INR' || $amount !== $order->amount_paise) {
                throw new \RuntimeException('Payment amount or currency mismatch.');
            }
            if ($order->status === 'paid') {
                if ($order->payment_id !== $paymentId) {
                    throw new \RuntimeException('Order has a different successful payment.');
                }

                return Licence::where('order_id', $order->id)->firstOrFail();
            }
            if ($order->status !== 'pending') {
                throw new \RuntimeException('Order cannot be fulfilled.');
            }
            Machine::firstOrCreate(['machine_id' => $order->machine_id]);
            $machine = Machine::where('machine_id', $order->machine_id)->lockForUpdate()->firstOrFail();
            $signed = $this->signer->issue($order, $machine->expires_at, $machine->lifetime);
            Licence::where('machine_id', $order->machine_id)->where('status', 'active')->update(['status' => 'superseded']);
            $licence = Licence::create(['id' => $signed['id'], 'order_id' => $order->id, 'user_id' => $order->user_id,
                'machine_id' => $order->machine_id, 'customer' => $order->store_name, 'term' => $signed['term'],
                'key' => $signed['key'], 'expires_at' => $signed['expiry']]);
            $machine->update(['expires_at' => $signed['expiry'], 'lifetime' => $signed['expiry'] === null]);
            $order->update(['status' => 'paid', 'payment_id' => $paymentId, 'paid_at' => now()]);
            if ($order->coupon_id) {
                Coupon::whereKey($order->coupon_id)->increment('uses');
            }
            foreach (['seller_id' => 'seller_bps', 'upline_id' => 'upline_bps'] as $owner => $rate) {
                if (! $order->$owner) {
                    continue;
                }
                $margin = intdiv($order->amount_paise * $order->$rate, 10000);
                if ($margin) {
                    $this->wallets->entry($order->$owner, $margin, 0, 'sale:'.$order->id.':'.$owner, 'commission', 'Licence sale commission', $order->id);
                }
            }
            $buyer = User::findOrFail($order->user_id);
            $reward = (int) $this->platform->get('referral_reward_paise', 0);
            if (! $order->seller_id && $buyer->referred_by && $reward > 0) {
                Coupon::firstOrCreate(['user_id' => $buyer->referred_by, 'source_user_id' => $buyer->id],
                    ['code' => 'REF-'.Str::upper(Str::random(12)), 'discount_paise' => $reward, 'expires_at' => now()->addYear()]);
            }
            $this->platform->audit('order.fulfilled', $order->id, ['payment_id' => $paymentId]);

            return $licence;
        }, 3);
    }

    public function refund(string $providerOrder): void
    {
        DB::transaction(function () use ($providerOrder) {
            $order = Order::where('provider_order_id', $providerOrder)->lockForUpdate()->firstOrFail();
            if ($order->status !== 'paid') {
                return;
            }
            $entries = WalletEntry::where('order_id', $order->id)->where('kind', 'commission')->orderBy('user_id')->get();
            foreach ($entries as $entry) {
                $this->wallets->entry($entry->user_id, -$entry->amount_paise, 0, 'refund:'.$entry->id, 'commission_reversed', 'Commission reversed after refund', $order->id);
            }
            $order->update(['status' => 'refunded']);
            Licence::where('order_id', $order->id)->update(['status' => 'refunded']);
            Coupon::where('source_user_id', $order->user_id)->where('uses',0)->update(['enabled' => false]);
            $this->platform->audit('order.refunded',$order->id,['offline_revocation' => 'Manual recovery of issued offline key required']);
        }, 3);
    }
}
