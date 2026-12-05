<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class PaymentGateway
{
    public function __construct(private Platform $platform, private OrderService $orders) {}

    private function credentials(string $gateway, ?array $snapshot = null): array
    {
        abort_unless(in_array($gateway, ['razorpay', 'cashfree']), 404);
        $config = $snapshot ?? $this->platform->gateway($gateway);
        if (empty($config['enabled']) || empty($config['key_id']) || empty($config['secret'])) {
            throw ValidationException::withMessages(['gateway' => 'This gateway is not configured. Contact support or choose another gateway.']);
        }

        return $config;
    }

    private function cashfree(array $config)
    {
        return Http::timeout(20)->baseUrl($config['mode'] === 'live' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg')
            ->withHeaders(['x-client-id' => $config['key_id'], 'x-client-secret' => $config['secret'], 'x-api-version' => '2025-01-01']);
    }

    private function razorpay(array $config)
    {
        return Http::timeout(20)->baseUrl('https://api.razorpay.com/v1')->withBasicAuth($config['key_id'], $config['secret']);
    }

    public function start(Order $order): Order
    {
        $lock = Cache::lock('checkout-'.$order->id, 45);

        return $lock->block(10, function () use ($order) {
            $order->refresh();
            if ($order->status !== 'pending') {
                return $order;
            }
            if ($order->provider_order_id) {
                return $order;
            }
            $config = $this->credentials($order->gateway, $order->gateway_config);
            if (! $order->gateway_config) {
                $order->update(['gateway_config' => $config]);
            }
            try {
                if ($order->gateway === 'razorpay') {
                    // A receipt identifies ambiguous retries without creating a second provider order.
                    $existing = $this->razorpay($config)->get('/orders', ['receipt' => $order->id])->throw()->json('items', []);
                    $remote = collect($existing)->firstWhere('receipt', $order->id);
                    if (! $remote) {
                        $remote = $this->razorpay($config)->post('/orders', [
                            'amount' => $order->amount_paise, 'currency' => 'INR', 'receipt' => $order->id,
                            'notes' => ['pharma_order' => $order->id],
                        ])->throw()->json();
                    }
                    if (($remote['amount'] ?? null) !== $order->amount_paise || ($remote['currency'] ?? '') !== 'INR') {
                        throw new \RuntimeException;
                    }
                    $order->update(['provider_order_id' => $remote['id']]);
                } else {
                    $remote = $this->cashfree($config)->withHeaders(['x-idempotency-key' => $order->id])->post('/orders', [
                        'order_id' => 'po_'.str_replace('-', '', $order->id), 'order_amount' => $order->amount_paise / 100, 'order_currency' => 'INR',
                        'customer_details' => ['customer_id' => 'u'.$order->user_id, 'customer_email' => $order->customer_email, 'customer_phone' => $order->customer_phone],
                        'order_meta' => ['return_url' => route('order.show', $order), 'notify_url' => url('/webhooks/cashfree')],
                    ])->throw()->json();
                    $order->update(['provider_order_id' => $remote['order_id'], 'checkout_session' => $remote['payment_session_id']]);
                }
            } catch (\Throwable) {
                throw ValidationException::withMessages(['gateway' => 'The gateway could not create checkout. Your order is saved; retry this order.']);
            }

            return $order->fresh();
        });
    }

    public function reconcile(Order $order): void
    {
        if ($order->status !== 'pending' || ! $order->provider_order_id) {
            return;
        }
        $config = $this->credentials($order->gateway, $order->gateway_config);
        if ($order->gateway === 'razorpay') {
            $payments = $this->razorpay($config)->get('/orders/'.$order->provider_order_id.'/payments')->throw()->json('items', []);
            foreach ($payments as $payment) {
                if (($payment['status'] ?? '') === 'captured' && ($payment['order_id'] ?? '') === $order->provider_order_id) {
                    $this->orders->fulfil($order->id, $payment['id'], (int) $payment['amount'], $payment['currency']);

                    return;
                }
            }
        } else {
            $remote = $this->cashfree($config)->get('/orders/'.$order->provider_order_id)->throw()->json();
            if (($remote['order_status'] ?? '') !== 'PAID') {
                return;
            }
            $payments = $this->cashfree($config)->get('/orders/'.$order->provider_order_id.'/payments')->throw()->json();
            foreach ($payments as $payment) {
                if (($payment['payment_status'] ?? '') === 'SUCCESS') {
                    $this->orders->fulfil($order->id, (string) $payment['cf_payment_id'], (int) round($payment['payment_amount'] * 100), $payment['payment_currency']);

                    return;
                }
            }
        }
    }

    public function webhook(string $gateway, Request $request): void
    {
        $raw = $request->getContent();
        abort_if(strlen($raw) > 500000, 413);
        try {
            $body = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            abort(400, 'Invalid webhook body.');
        }
        abort_unless(is_array($body), 400, 'Invalid webhook body.');
        $providerId = $gateway === 'razorpay'
            ? ($body['payload']['payment']['entity']['order_id'] ?? $body['payload']['order']['entity']['id'] ?? null)
            : ($body['data']['order']['order_id'] ?? $body['data']['refund']['order_id'] ?? $body['data']['order_id'] ?? null);
        $paymentId = $body['payload']['refund']['entity']['payment_id'] ?? null;
        $saved = $providerId ? Order::where('gateway', $gateway)->where('provider_order_id', $providerId)->first()
            : ($paymentId ? Order::where('gateway', $gateway)->where('payment_id', $paymentId)->first() : null);
        $config = $saved?->gateway_config ?? $this->platform->gateway($gateway);
        if ($gateway === 'razorpay') {
            abort_if(empty($config['webhook_secret']), 503);
            $expected = hash_hmac('sha256', $raw, $config['webhook_secret']);
            abort_unless(hash_equals($expected, (string) $request->header('X-Razorpay-Signature')), 401);
        } else {
            abort_if(empty($config['secret']), 503);
            $timestamp = (string) $request->header('x-webhook-timestamp');
            abort_unless(ctype_digit($timestamp), 401);
            $expected = base64_encode(hash_hmac('sha256', $timestamp.$raw, $config['secret'], true));
            abort_unless(hash_equals($expected, (string) $request->header('x-webhook-signature')), 401);
        }
        if ($gateway === 'razorpay') {
            $entity = $body['payload']['payment']['entity'] ?? null;
            if (in_array($body['event'] ?? '', ['payment.captured', 'order.paid'])) {
                $providerId = $entity['order_id'] ?? $body['payload']['order']['entity']['id'] ?? '';
                $order = Order::where('gateway', $gateway)->where('provider_order_id', $providerId)->firstOrFail();
                $this->reconcile($order);
            } elseif (($body['event'] ?? '') === 'refund.processed') {
                $paymentId = $body['payload']['refund']['entity']['payment_id'] ?? '';
                $order = Order::where('gateway', $gateway)->where('payment_id', $paymentId)->firstOrFail();
                $payment = $this->razorpay($config)->get('/payments/'.$paymentId)->throw()->json();
                if (($payment['amount_refunded'] ?? 0) >= $order->amount_paise) {
                    $this->orders->refund($order->provider_order_id);
                } else {
                    $this->platform->audit('refund.partial', $order->id, ['requires_review' => true]);
                }
            }
        } else {
            $providerId = $body['data']['order']['order_id'] ?? '';
            if (($body['type'] ?? '') === 'PAYMENT_SUCCESS_WEBHOOK') {
                $order = Order::where('gateway', $gateway)->where('provider_order_id', $providerId)->firstOrFail();
                $this->reconcile($order);
            } elseif (($body['type'] ?? '') === 'REFUND_STATUS_WEBHOOK') {
                $refund = $body['data']['refund'] ?? $body['data'] ?? [];
                $order = Order::where('gateway', $gateway)->where('provider_order_id', $refund['order_id'] ?? $providerId)->firstOrFail();
                $refunds = $this->cashfree($config)->get('/orders/'.$order->provider_order_id.'/refunds')->throw()->json();
                $amount = collect($refunds)->where('refund_status', 'SUCCESS')->sum('refund_amount');
                if ((int) round($amount * 100) >= $order->amount_paise) {
                    $this->orders->refund($order->provider_order_id);
                } else {
                    $this->platform->audit('refund.partial', $order->id, ['requires_review' => true]);
                }
            }
        }
    }
}
