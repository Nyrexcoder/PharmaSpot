<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CommerceController;
use App\Http\Controllers\PortalController;
use App\Http\Controllers\PasswordResetController;
use App\Models\Plan;
use App\Services\Platform;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('landing', ['plans' => Plan::where('published', true)->orderBy('price_paise')->get(), 'platform' => app(Platform::class)]))->name('home');
Route::get('/ready', \App\Http\Controllers\ReadinessController::class)->withoutMiddleware('web');
Route::get('/download', [CommerceController::class, 'download'])->middleware('throttle:10,1')->name('download');
Route::get('/legal/{page}', function (string $page) {
    abort_unless(in_array($page, ['privacy', 'terms', 'refunds', 'contact']), 404);

    return view('legal', compact('page'));
})->name('legal');
Route::middleware('guest')->group(function () {
    Route::view('/forgot-password', 'auth.forgot-password')->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'send'])->middleware('throttle:5,1')->name('password.email');
    Route::get('/reset-password/{token}', fn (\Illuminate\Http\Request $request, string $token) => view('auth.reset-password', ['token' => $token]))->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:10,1')->name('password.update');
    Route::view('/login', 'auth.login')->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:8,1');
    Route::view('/register', 'auth.register')->name('register');
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
});
Route::post('/webhooks/{gateway}', [CommerceController::class, 'webhook'])->middleware('throttle:120,1');
Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/verify', fn () => auth()->user()->verified() ? redirect()->intended(route('dashboard')) : view('auth.verify'))->name('verify');
    Route::post('/verify/send', [AuthController::class, 'send'])->middleware('throttle:6,10')->name('verify.send');
    Route::post('/verify', [AuthController::class, 'verify'])->middleware('throttle:10,10')->name('verify.code');
    Route::middleware('platform')->group(function () {
        Route::get('/dashboard', [PortalController::class, 'dashboard'])->name('dashboard');
        Route::get('/checkout', [CommerceController::class, 'checkout'])->name('checkout');
        Route::post('/checkout', [CommerceController::class, 'store'])->middleware('throttle:10,1')->name('checkout.store');
        Route::get('/orders', [PortalController::class, 'orders'])->name('orders');
        Route::get('/orders/{order}', [CommerceController::class, 'show'])->name('order.show');
        Route::post('/orders/{order}/retry', [CommerceController::class, 'retry'])->middleware('throttle:6,1')->name('order.retry');
        Route::post('/orders/{order}/check', [CommerceController::class, 'reconcile'])->middleware('throttle:10,1')->name('order.check');
        Route::get('/referrals', [PortalController::class, 'referrals'])->name('referrals');
        Route::get('/reminders', [PortalController::class, 'reminders'])->name('reminders');
        Route::post('/my-trial', [PortalController::class, 'trackTrial'])->name('trial.track');
        Route::get('/customers/{customer}', [PortalController::class, 'customer'])->name('customer.show');
        Route::middleware('platform:seller')->group(function () {
            Route::get('/customers', [PortalController::class, 'customers'])->name('customers');
            Route::post('/customers', [PortalController::class, 'addCustomer'])->name('customers.store');
            Route::post('/customers/{customer}/followup', [PortalController::class, 'followup'])->name('followup.store');
            Route::get('/wallet', [PortalController::class, 'wallet'])->name('wallet');
            Route::post('/wallet/bank', [PortalController::class, 'bank'])->middleware('throttle:6,1')->name('bank.store');
            Route::post('/wallet/payout', [PortalController::class, 'payout'])->middleware('throttle:6,1')->name('payout.store');
            Route::get('/team', [PortalController::class, 'team'])->name('team');
        });
        Route::prefix('admin')->middleware('platform:admin')->group(function () {
            Route::get('/', [AdminController::class, 'index'])->name('admin.overview');
            Route::get('/{section}', [AdminController::class, 'index'])->name('admin.section');
            Route::post('/plans/save', [AdminController::class, 'plan'])->name('admin.plan');
            Route::post('/licences/import', [AdminController::class, 'importLicence'])->name('admin.licence.import');
            Route::post('/users/{user}/save', [AdminController::class, 'user'])->name('admin.user');
            Route::post('/payouts/{payout}/process', [AdminController::class, 'payout'])->name('admin.payout');
            Route::post('/wallet/adjust', [AdminController::class, 'wallet'])->name('admin.wallet');
            Route::post('/coupons/create', [AdminController::class, 'coupon'])->name('admin.coupon');
            Route::post('/integrations/save',[AdminController::class, 'integrations'])->name('admin.integrations');
        });
    });
});
