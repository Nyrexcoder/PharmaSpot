<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class PlatformAccess
{
    public function handle(Request $request, Closure $next, string $role = ''): mixed
    {
        $user = $request->user();
        if (! $user || ! $user->enabled) {
            auth()->logout();

            return redirect()->route('login')->withErrors(['email' => 'Sign in with an active account.']);
        }
        if (! $user->verified()) {
            if ($request->isMethod('get')) {
                $request->session()->put('url.intended', $request->fullUrl());
            }

            return redirect()->route('verify');
        }
        if ($role === 'admin') {
            abort_unless($user->role === 'admin', 403);
        }
        if ($role === 'seller') {
            abort_unless($user->seller() || $user->role === 'admin', 403);
        }
        if ($role === 'crm') {
            abort_unless(in_array($user->role, ['admin', 'crm']), 403);
        }
        if ($role === 'buyer') {
            abort_unless(in_array($user->role, ['customer', 'admin']) || $user->seller(), 403);
        }

        return $next($request);
    }
}
