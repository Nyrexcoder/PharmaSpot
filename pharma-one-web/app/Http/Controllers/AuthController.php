<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\OtpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:190|unique:users',
            'phone' => ['required', 'regex:/^[6-9][0-9]{9}$/', 'unique:users'], 'password' => 'required|confirmed|min:12|max:128',
            'role' => ['required', Rule::in(['customer', 'partner', 'distributor'])], 'referral' => 'nullable|string|max:16']);
        $referrer = ! empty($data['referral']) ? User::where('referral_code', $data['referral'])->where('enabled', true)->first() : null;
        $user = new User;
        $user->forceFill(['name' => $data['name'], 'email' => strtolower($data['email']), 'phone' => $data['phone'],
            'password' => Hash::make($data['password']), 'role' => $data['role'], 'referral_code' => Str::upper(Str::random(10)),
            'referred_by' => $referrer?->id, 'distributor_id' => $data['role'] === 'partner' && $referrer?->role === 'distributor' ? $referrer->id : null,
            'approval' => $data['role'] === 'customer' ? 'approved' : 'pending'])->save();
        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('verify');
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        if (! Auth::attempt([...$data, 'enabled' => true], $request->boolean('remember'))) {
            return back()->withErrors(['email' => 'Email or password is incorrect.'])->onlyInput('email');
        }
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    public function send(Request $request, OtpService $service)
    {
        abort_unless($request->user()->enabled, 403);
        $data = $request->validate(['channel' => ['required', Rule::in(['email', 'phone'])]]);
        $service->send($request->user(), $data['channel']);

        return back()->with('status', 'Verification code sent.');
    }

    public function verify(Request $request, OtpService $service)
    {
        abort_unless($request->user()->enabled, 403);
        $data = $request->validate(['channel' => ['required', Rule::in(['email', 'phone'])], 'code' => 'required|digits:6']);
        $service->verify($request->user(), $data['channel'], $data['code']);

        return $request->user()->fresh()->verified() ? redirect()->intended(route('dashboard')) : back()->with('status', 'Verified successfully.');
    }
}
