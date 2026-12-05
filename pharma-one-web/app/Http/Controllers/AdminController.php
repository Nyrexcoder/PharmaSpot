<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Licence;
use App\Models\Machine;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Plan;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletEntry;
use App\Services\OrderService;
use App\Services\PaymentGateway;
use App\Services\Platform;
use App\Services\WalletService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\Process\Process;

class AdminController extends Controller
{
    public function issueLicence(Request $request, OrderService $orders, PaymentGateway $gateway)
    {
        $input = $request->validate(['user_id' => 'required|integer|exists:users,id', 'plan_id' => 'required|integer|exists:plans,id',
            'machine_id' => ['required', 'regex:/^[a-fA-F0-9]{32}$/'], 'store_name' => 'required|string|max:160',
            'payment_mode' => ['required', Rule::in(['razorpay', 'cashfree', 'wallet', 'manual', 'complimentary'])],
            'reference' => 'required_if:payment_mode,manual|nullable|string|min:3|max:190', 'reason' => 'required|string|min:5|max:2000', 'request_id' => 'required|uuid']);
        $buyer = User::whereKey($input['user_id'])->where('enabled', true)->whereIn('role', ['customer', 'partner', 'distributor', 'admin'])->firstOrFail();
        $order = $orders->issueByAdmin($request->user(), $buyer, $input);
        if (in_array($order->gateway, ['razorpay', 'cashfree']) && $order->status === 'pending') {
            try {
                $gateway->start($order);
            } catch (\Throwable) {
                return redirect()->route('order.show', $order)->with('status', 'Order saved. Configure the gateway or retry to collect payment. No licence has been issued yet.');
            }
        }

        return redirect()->route('order.show', $order)->with('status', in_array($order->status, ['paid', 'issued']) ? 'Licence issued and audit entry saved.' : 'Payment order ready. Licence follows successful payment.');
    }

    public function createStaff(Request $request, Platform $platform)
    {
        $data = $request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:190|unique:users',
            'phone' => ['required', 'regex:/^[6-9][0-9]{9}$/', 'unique:users'], 'password' => 'required|string|confirmed|min:12|max:128']);
        $user = new User;
        $user->forceFill(['name' => $data['name'], 'email' => strtolower($data['email']), 'phone' => $data['phone'], 'password' => Hash::make($data['password']),
            'role' => 'crm', 'approval' => 'approved', 'email_verified_at' => now(), 'phone_verified_at' => now(), 'referral_code' => Str::upper(Str::random(10))])->save();
        $platform->audit('staff.created', (string) $user->id, ['role' => 'crm']);

        return back()->with('status', 'CRM & support staff account created. Share its login details securely.');
    }

    public function importLicence(Request $request, Platform $platform)
    {
        $key = $request->validate(['key' => 'required|string|max:4096'])['key'];
        try {
            $process = new Process([config('pharma.signing_node'), base_path('private-tools/verify-licence.cjs'), config('pharma.public_key')]);
            $process->setInput($key)->setTimeout(10)->mustRun();
            $details = json_decode($process->getOutput(), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            throw ValidationException::withMessages(['key' => 'The existing key could not be verified.']);
        }
        DB::transaction(function () use ($details) {
            Machine::firstOrCreate(['machine_id' => $details['device']]);
            $machine = Machine::where('machine_id', $details['device'])->lockForUpdate()->firstOrFail();
            $expiry = $details['expiresAt'] === null ? null : Carbon::createFromTimestampMs($details['expiresAt']);
            if (! $machine->lifetime && ($expiry === null || ! $machine->expires_at || $expiry->gt($machine->expires_at))) {
                $machine->update(['expires_at' => $expiry, 'lifetime' => $expiry === null]);
            }
        });
        $platform->audit('licence.expiry_imported', $details['device']);

        return back()->with('status', 'Verified existing expiry imported. Renewals now extend that expiry.');
    }

    public function index(Request $request, string $section = 'overview')
    {
        abort_unless(in_array($section, ['overview', 'plans', 'users', 'customers', 'orders', 'licences', 'wallets', 'transactions', 'payouts', 'coupons', 'integrations', 'audit']), 404);
        $data = match ($section) {
            'plans' => Plan::latest()->paginate(15),
            'users' => User::when($request->filled('q'), fn ($q) => $q->where(fn ($q) => $q->where('name', 'like', '%'.$request->q.'%')->orWhere('email', 'like', '%'.$request->q.'%')))->latest()->paginate(20),
            'customers' => Customer::latest()->paginate(20),
            'orders' => Order::when($request->filled('q'), fn ($q) => $q->where('machine_id', 'like', '%'.$request->q.'%'))->latest()->paginate(20),
            'licences' => Licence::when($request->filled('q'), fn ($q) => $q->where('machine_id', 'like', '%'.$request->q.'%'))->latest()->paginate(20),
            'wallets' => Wallet::with('user')->when($request->filled('q'), fn ($q) => $q->whereHas('user', fn ($u) => $u->where('name', 'like', '%'.$request->q.'%')->orWhere('email', 'like', '%'.$request->q.'%')->orWhere('phone', 'like', '%'.$request->q.'%')))->orderByDesc('available_paise')->paginate(20)->withQueryString(),
            'transactions' => WalletEntry::with('user')->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))->latest()->paginate(30)->withQueryString(),
            'payouts' => Payout::with('user')->latest()->paginate(20),
            'coupons' => Coupon::latest()->paginate(20),
            'audit' => AuditLog::latest()->paginate(30),
            default => null,
        };

        return view('admin.index', [
            'section' => $section, 'data' => $data, 'platform' => app(Platform::class),
            'stats' => ['revenue' => Order::where('status', 'paid')->sum('amount_paise'),
                'customers' => Customer::count(),
                'licences' => Licence::where('status', 'active')
                    ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))->count(),
                'requested' => Payout::where('status', 'requested')->sum('amount_paise')],
            'distributors' => User::where('role', 'distributor')->where('enabled', true)->get(),
            'users' => User::orderBy('name')->get(),
            'licencePlans' => $section === 'licences' ? Plan::where('published', true)->get() : collect(),
            'recentEntries' => $section === 'wallets' ? WalletEntry::with('user')->latest()->limit(30)->get() : collect(),
        ]);
    }

    public function plan(Request $request, Platform $platform)
    {
        $input = $request->validate(['id' => 'nullable|integer|exists:plans', 'name' => 'required|string|max:100',
            'years' => 'nullable|integer|min:1|max:50', 'price' => 'required|decimal:0,2|min:1|max:10000000',
            'partner_margin' => 'required|numeric|min:0|max:100', 'distributor_margin' => 'required|numeric|min:0|max:100',
            'description' => 'nullable|string|max:1000']);
        if ($input['partner_margin'] > $input['distributor_margin']) {
            throw ValidationException::withMessages(['margin' => 'Distributor margin must cover the partner margin.']);
        }
        $plan = isset($input['id']) ? Plan::findOrFail($input['id']) : new Plan;
        $plan->fill(['name' => $input['name'], 'years' => $input['years'] ?: null, 'price_paise' => (int) round($input['price'] * 100),
            'partner_bps' => (int) round($input['partner_margin'] * 100), 'distributor_bps' => (int) round($input['distributor_margin'] * 100),
            'description' => $input['description'], 'published' => $request->boolean('published')])->save();
        $platform->audit('plan.saved', (string) $plan->id);

        return back()->with('status', 'Plan saved. Published prices apply to new orders.');
    }

    public function user(Request $request, User $user, Platform $platform)
    {
        $input = $request->validate(['role' => ['required', Rule::in(['customer', 'partner', 'distributor', 'admin', 'crm'])],
            'approval' => ['required', Rule::in(['pending', 'approved', 'rejected'])],
            'distributor_id' => 'nullable|integer|exists:users,id', 'margin' => 'nullable|numeric|min:0|max:100']);
        DB::transaction(function () use ($request, $user, $input) {
            $admins = User::where('role', 'admin')->lockForUpdate()->get();
            if ($user->id === $request->user()->id && ($input['role'] !== 'admin' || ! $request->boolean('enabled'))) {
                throw ValidationException::withMessages(['user' => 'Keep your own admin account active.']);
            }
            if ($user->role === 'admin' && $admins->where('enabled', true)->count() <= 1 && ($input['role'] !== 'admin' || ! $request->boolean('enabled'))) {
                throw ValidationException::withMessages(['user' => 'Keep at least one active admin.']);
            }
            if ($input['distributor_id'] && ($input['role'] !== 'partner' || ! User::whereKey($input['distributor_id'])->where('role', 'distributor')->where('enabled', true)->where('approval', 'approved')->exists())) {
                throw ValidationException::withMessages(['team' => 'Choose an approved distributor for a partner.']);
            }
            $user->forceFill(['role' => $input['role'], 'approval' => $input['approval'], 'enabled' => $request->boolean('enabled'),
                'margin_bps' => $input['margin'] === null ? null : (int) round($input['margin'] * 100), 'distributor_id' => $input['distributor_id']])->save();
        });
        $platform->audit('user.updated', (string) $user->id, ['role' => $user->role, 'approval' => $user->approval]);

        return back()->with('status', 'Account updated.');
    }

    public function payout(Request $request, Payout $payout, WalletService $wallets, Platform $platform)
    {
        $input = $request->validate(['decision' => ['required', Rule::in(['paid', 'rejected'])],
            'reference' => 'required_if:decision,paid|nullable|string|min:3|max:190|unique:payouts,reference',
            'note' => 'required|string|min:3|max:2000']);
        $wallets->decide($payout->id, $input['decision'], $input['reference'] ?? '', $input['note'], $request->user()->id);
        $platform->audit('payout.'.$input['decision'], $payout->id);

        return back()->with('status', 'Payout updated. Keep the bank transfer receipt with the reference.');
    }

    public function wallet(Request $request, WalletService $wallets, Platform $platform)
    {
        $input = $request->validate(['user_id' => 'required|exists:users,id', 'amount' => 'required|decimal:0,2|between:-10000000,10000000', 'reason' => 'required|string|min:5|max:1000', 'request_id' => 'required|uuid']);
        DB::transaction(fn () => $wallets->entry((int) $input['user_id'], (int) round($input['amount'] * 100), 0, 'adjust:'.$input['request_id'], 'admin_adjustment', $input['reason']));
        $platform->audit('wallet.adjusted', (string) $input['user_id'], ['amount' => $input['amount'], 'reason' => $input['reason']]);

        return back()->with('status', 'Wallet adjustment recorded.');
    }

    public function coupon(Request $request, Platform $platform)
    {
        $input = $request->validate(['code' => 'required|alpha_dash|max:32|unique:coupons', 'discount' => 'required|decimal:0,2|min:1|max:100000',
            'max_uses' => 'required|integer|min:1|max:10000', 'expires_at' => 'nullable|date|after:now']);
        Coupon::create(['code' => strtoupper($input['code']), 'discount_paise' => (int) round($input['discount'] * 100), 'max_uses' => $input['max_uses'], 'expires_at' => $input['expires_at']]);
        $platform->audit('coupon.created', strtoupper($input['code']));

        return back()->with('status', 'Coupon created.');
    }

    public function integrations(Request $request, Platform $platform)
    {
        $type = $request->validate(['type' => ['required', Rule::in(['razorpay', 'cashfree', 'smtp', 'renflair', 'general'])]])['type'];
        if (in_array($type, ['razorpay', 'cashfree'])) {
            $input = $request->validate(['key_id' => 'required|string|max:255', 'secret' => 'nullable|string|max:1000',
                'webhook_secret' => 'nullable|string|max:1000', 'mode' => ['required', Rule::in(['test', 'live'])]]);
            $old = $platform->gateway($type);
            $input['secret'] = ($input['secret'] ?? '') ?: ($old['secret'] ?? '');
            $input['webhook_secret'] = ($input['webhook_secret'] ?? '') ?: ($old['webhook_secret'] ?? '');
            $input['enabled'] = $request->boolean('enabled');
            if ($input['enabled'] && (! $input['secret'] || ($type === 'razorpay' && ! $input['webhook_secret']))) {
                throw ValidationException::withMessages(['gateway' => 'Add API and webhook credentials before enabling.']);
            }
            $platform->put('gateway.'.$type, $input);
        } elseif ($type === 'smtp') {
            $input = $request->validate(['host' => 'required|string|max:190', 'port' => 'required|integer|between:1,65535',
                'username' => 'nullable|string|max:190', 'password' => 'nullable|string|max:1000', 'from' => 'required|email',
                'scheme' => ['nullable', Rule::in(['smtp', 'smtps'])]]);
            $input['password'] = ($input['password'] ?? '') ?: ($platform->get('smtp', [])['password'] ?? '');
            $platform->put('smtp', $input);
        } elseif ($type === 'renflair') {
            $input = $request->validate(['key' => 'required|string|max:1000']);
            $platform->put('renflair_key', $input['key']);
        } else {
            $input = $request->validate(['referral_reward' => 'required|decimal:0,2|min:0|max:10000', 'support_email' => 'required|email', 'support_phone' => ['required', 'regex:/^[6-9][0-9]{9}$/'],
                'marg_price' => 'nullable|decimal:0,2|min:1|max:1000000', 'marg_source' => 'nullable|url:https|max:500', 'marg_checked' => 'nullable|date|before_or_equal:today']);
            foreach (['support_email', 'support_phone', 'marg_source', 'marg_checked'] as $key) {
                $platform->put($key, $input[$key] ?? null);
            }
            $platform->put('marg_price_paise', isset($input['marg_price']) ? (int) round($input['marg_price'] * 100) : null);
            $platform->put('referral_reward_paise', (int) round($input['referral_reward'] * 100));
            $platform->put('downloads_enabled', $request->boolean('downloads_enabled'));
        }
        $platform->audit('settings.updated', $type);

        return back()->with('status', 'Settings saved. Secrets are encrypted in the database.');
    }
}
