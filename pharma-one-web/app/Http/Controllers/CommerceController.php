<?php

namespace App\Http\Controllers;

use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Licence;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Wallet;
use App\Services\OrderService;
use App\Services\PaymentGateway;
use App\Services\Platform;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CommerceController extends Controller
{
    public function checkout(Request $request, Platform $platform)
    {
        return view('portal.checkout', [
            'plans' => Plan::where('published', true)->get(),
            'gateways' => collect(['razorpay', 'cashfree'])->filter(fn ($g) => ! empty($platform->gateway($g)['enabled'])),
            'coupons' => Coupon::where('user_id', $request->user()->id)->where('enabled', true)->get(),
            'customers' => Customer::where('owner_id', $request->user()->id)->get(),
            'wallet' => Wallet::firstOrCreate(['user_id' => $request->user()->id]),
        ]);
    }

    public function store(Request $request, OrderService $orders, PaymentGateway $gateway)
    {
        $input = $request->validate(['plan_id' => 'required|integer|exists:plans,id',
            'machine_id' => ['required_without:customer_id', 'nullable', 'regex:/^[a-fA-F0-9]{32}$/'],
            'store_name' => 'required_without:customer_id|nullable|string|max:160', 'customer_id' => 'nullable|integer',
            'gateway' => ['required', Rule::in(['razorpay', 'cashfree', 'wallet'])], 'coupon' => 'nullable|string|max:32',
            'request_id' => 'required|uuid']);
        $order = $orders->create($request->user(), $input);
        if ($order->gateway === 'wallet') {
            $orders->payWallet($order, $request->user());

            return redirect()->route('order.show', $order)->with('status', 'Wallet payment completed. Licence issued.');
        }
        try {
            $gateway->start($order);
        } catch (\Throwable) {
            return redirect()->route('order.show', $order)->with('status', 'Order saved. Check gateway configuration or retry checkout.');
        }

        return redirect()->route('order.show', $order);
    }

    private function authorizeOrder(Request $request, Order $order): void
    {
        abort_unless($order->user_id === $request->user()->id || $request->user()->role === 'admin', 403);
    }

    public function show(Request $request, Order $order, Platform $platform)
    {
        $this->authorizeOrder($request, $order);

        return view('portal.order', ['order' => $order, 'gatewayConfig' => $order->gateway_config ?? $platform->gateway($order->gateway),
            'licence' => Licence::where('order_id', $order->id)->first()]);
    }

    public function retry(Request $request, Order $order, PaymentGateway $gateway, OrderService $orders)
    {
        $this->authorizeOrder($request, $order);
        if ($order->gateway === 'wallet') {
            abort_unless($order->user_id === $request->user()->id, 403);
            $orders->payWallet($order, $request->user());
        } else {
            abort_unless(in_array($order->gateway, ['razorpay', 'cashfree']), 422);
            $gateway->start($order);
        }

        return back();
    }

    public function reconcile(Request $request, Order $order, PaymentGateway $gateway)
    {
        $this->authorizeOrder($request, $order);
        abort_unless(in_array($order->gateway, ['razorpay', 'cashfree']), 422);
        try {
            $gateway->reconcile($order);
        } catch (\Throwable) {
            return back()->withErrors(['payment' => 'Payment status could not be confirmed. Please retry shortly.']);
        }

        return back()->with('status', $order->fresh()->status === 'paid' ? 'Payment verified. Licence issued.' : 'Payment is awaiting gateway confirmation.');
    }

    public function webhook(string $gateway, Request $request, PaymentGateway $payments)
    {
        abort_unless(in_array($gateway, ['razorpay', 'cashfree']), 404);
        $payments->webhook($gateway, $request);

        return response()->json(['received' => true]);
    }

    public function download(Platform $platform)
    {
        abort_unless($platform->get('downloads_enabled', true), 503, 'Downloads are temporarily paused.');
        $path = config('pharma.download_path');
        abort_unless(is_file($path), 503, 'Installer is being prepared. Contact support.');

        return response()->download($path, 'PharmaOne-Setup-'.config('pharma.desktop_version').'-x64.exe');
    }
}
