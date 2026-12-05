<?php

namespace App\Http\Controllers;

use App\Models\BankAccount;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Followup;
use App\Models\Licence;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Reminder;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletEntry;
use App\Services\WalletService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class PortalController extends Controller
{
    public function trackTrial(Request $request)
    {
        $data = $request->validate(['store_name' => 'required|string|max:160',
            'machine_id' => ['required', 'regex:/^[A-Fa-f0-9]{32}$/'],
            'trial_started_at' => 'required|date|before_or_equal:now']);
        $machine = strtoupper($data['machine_id']);
        $existing = Customer::where('machine_id', $machine)->first();
        if ($existing) {
            abort_unless($existing->owner_id === $request->user()->id, 403, 'This machine is already linked. Contact support.');

            return back()->with('status', 'This machine is already tracked.');
        }
        $start = Carbon::parse($data['trial_started_at']);
        Customer::create(['owner_id' => $request->user()->id, 'store_name' => $data['store_name'], 'name' => $request->user()->name,
            'email' => $request->user()->email, 'phone' => $request->user()->phone, 'machine_id' => $machine,
            'trial_started_at' => $start, 'trial_ends_at' => $start->copy()->addDays(15)]);

        return back()->with('status', 'Desktop trial linked. You can follow its end date in Reminders.');
    }

    public function dashboard(Request $request)
    {
        $user = $request->user();
        if ($user->role === 'admin') {
            return redirect()->route('admin.overview');
        }
        if ($user->role === 'crm') {
            return redirect()->route('crm.index');
        }
        $orders = Order::where('user_id', $user->id);

        return view('portal.dashboard', [
            'sales' => $orders->clone()->where('status', 'paid')->sum('amount_paise'),
            'licences' => Licence::where('user_id', $user->id)->count(),
            'customers' => Customer::where('owner_id', $user->id)->count(),
            'wallet' => Wallet::firstOrCreate(['user_id' => $user->id]),
            'recent' => $orders->latest()->limit(7)->get(),
            'reminders' => Reminder::where('user_id', $user->id)->latest()->limit(5)->get(),
        ]);
    }

    public function orders(Request $request)
    {
        $query = Order::where('user_id', $request->user()->id);
        if ($request->filled('q')) {
            $query->where(fn ($q) => $q->where('store_name', 'like', '%'.$request->q.'%')->orWhere('machine_id', 'like', '%'.$request->q.'%'));
        }

        return view('portal.orders', ['orders' => $query->latest()->paginate(15)->withQueryString()]);
    }

    public function customers(Request $request)
    {
        $user = $request->user();
        $owners = $user->role === 'distributor' ? User::where('distributor_id', $user->id)->pluck('id')->push($user->id) : collect([$user->id]);
        $query = Customer::whereIn('owner_id', $owners);
        if ($request->filled('q')) {
            $query->where(fn ($q) => $q->where('store_name', 'like', '%'.$request->q.'%')->orWhere('phone', 'like', '%'.$request->q.'%')->orWhere('machine_id', 'like', '%'.$request->q.'%'));
        }
        if ($request->query('status') === 'trial-ended') {
            $query->where('trial_ends_at', '<', now());
        }
        $customers = $query->latest()->paginate(12)->withQueryString();
        $latest = Licence::whereIn('machine_id', $customers->pluck('machine_id'))->where('status', 'active')->latest()->get()->unique('machine_id')->keyBy('machine_id');

        return view('portal.customers', compact('customers', 'latest'));
    }

    public function addCustomer(Request $request)
    {
        $input = $request->validate(['store_name' => 'required|string|max:160', 'name' => 'required|string|max:120',
            'email' => 'required|email|max:190', 'phone' => ['required', 'regex:/^[6-9][0-9]{9}$/'],
            'machine_id' => ['required', 'regex:/^[A-Fa-f0-9]{32}$/', 'unique:customers'],
            'trial_started_at' => 'nullable|date|before_or_equal:now', 'notes' => 'nullable|string|max:2000']);
        $start = isset($input['trial_started_at']) ? Carbon::parse($input['trial_started_at']) : now();
        Customer::create([...$input, 'machine_id' => strtoupper($input['machine_id']), 'owner_id' => $request->user()->id,
            'trial_started_at' => $start, 'trial_ends_at' => $start->copy()->addDays(15)]);

        return back()->with('status', 'Customer added. Trial and follow-ups are ready.');
    }

    public function followup(Request $request, Customer $customer)
    {
        $user = $request->user();
        $team = $user->role === 'distributor' && User::whereKey($customer->owner_id)->where('distributor_id', $user->id)->exists();
        abort_unless($user->role === 'admin' || $customer->owner_id === $user->id || $team, 403);
        $input = $request->validate(['note' => 'required|string|max:3000', 'next_at' => 'nullable|date']);
        Followup::create([...$input, 'customer_id' => $customer->id, 'user_id' => $user->id]);

        return back()->with('status', 'Follow-up saved.');
    }

    public function customer(Request $request, Customer $customer)
    {
        $user = $request->user();
        $team = $user->role === 'distributor' && User::whereKey($customer->owner_id)->where('distributor_id', $user->id)->exists();
        abort_unless($customer->owner_id === $user->id || $user->role === 'admin' || $team, 403);

        return view('portal.customer', ['customer' => $customer, 'followups' => Followup::where('customer_id', $customer->id)->latest()->get(),
            'licences' => Licence::where('machine_id', $customer->machine_id)->where('user_id', $customer->owner_id)->latest()->get()]);
    }

    public function wallet(Request $request)
    {
        $id = $request->user()->id;

        return view('portal.wallet', ['wallet' => Wallet::firstOrCreate(['user_id' => $id]),
            'bank' => BankAccount::where('user_id', $id)->first(),
            'entries' => WalletEntry::where('user_id', $id)->latest()->paginate(15),
            'payouts' => Payout::where('user_id', $id)->latest()->limit(15)->get()]);
    }

    public function bank(Request $request)
    {
        abort_unless($request->user()->seller() || $request->user()->role === 'admin', 403);
        $input = $request->validate(['holder' => 'required|string|max:160', 'account_number' => ['required', 'regex:/^[0-9]{6,24}$/'],
            'ifsc' => ['required', 'regex:/^[A-Z]{4}0[A-Z0-9]{6}$/'], 'bank' => 'required|string|max:120']);
        BankAccount::updateOrCreate(['user_id' => $request->user()->id], [...$input, 'account_last4' => substr($input['account_number'], -4)]);

        return back()->with('status', 'Bank details saved.');
    }

    public function payout(Request $request, WalletService $wallets)
    {
        abort_unless($request->user()->seller() || $request->user()->role === 'admin', 403);
        $input = $request->validate(['amount' => 'required|decimal:0,2|min:100|max:10000000', 'request_id' => 'required|uuid']);
        $wallets->request($request->user()->id, (int) round((float) $input['amount'] * 100), $input['request_id']);

        return back()->with('status', 'Payout requested. The amount is reserved until admin processes it.');
    }

    public function referrals(Request $request)
    {
        return view('portal.referrals', ['coupons' => Coupon::where('user_id', $request->user()->id)->latest()->paginate(15)]);
    }

    public function reminders(Request $request)
    {
        $user = $request->user();
        $id = $user->id;
        $owners = $user->role === 'distributor' ? User::where('distributor_id', $id)->pluck('id')->push($id) : collect([$id]);

        return view('portal.reminders', [
            'reminders' => Reminder::where('user_id', $id)->latest()->paginate(20),
            'trials' => Customer::when($user->role !== 'admin', fn ($q) => $q->whereIn('owner_id', $owners))->whereNotNull('trial_ends_at')->where('trial_ends_at', '<=', now()->addDays(7))->latest()->limit(50)->get(),
            'expiring' => Licence::when($user->role !== 'admin', fn ($q) => $q->whereIn('user_id', $owners))->where('status', 'active')->whereNotNull('expires_at')->where('expires_at', '<=', now()->addDays(30))->latest()->get()->unique('machine_id'),
        ]);
    }

    public function team(Request $request)
    {
        abort_unless($request->user()->role === 'distributor', 403);
        $partners = User::where('distributor_id', $request->user()->id)->paginate(15);

        return view('portal.team', compact('partners'));
    }
}
