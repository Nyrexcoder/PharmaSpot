<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>@yield('title','Pharma One · Your pharmacy, in good hands')</title>
<meta name="description" content="@yield('description','Pharma One offline Windows billing for Indian medical stores. Manage billing, batches, expiry, purchases, GST, customers and labels. Try 15 days free.')">
<link rel="icon" href="/images/icon.png"><link rel="stylesheet" href="{{ asset('site.css') }}?v={{ filemtime(public_path('site.css')) }}"><link rel="stylesheet" href="{{ asset('storefront.css') }}?v={{ filemtime(public_path('storefront.css')) }}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{{ asset('interface.css') }}?v={{ filemtime(public_path('interface.css')) }}"><script src="{{ asset('site.js') }}?v={{ filemtime(public_path('site.js')) }}" defer></script>
</head>
<body>
<a href="#content" class="skip-link">Skip to content</a>
@if(request()->routeIs('home'))@include('partials.year-end-offer')@endif
<header class="site-header"><div class="container header-row">
<a href="/" class="brand" aria-label="Pharma One home"><img src="/images/logo.png" alt="Pharma One"></a>
<nav aria-label="Main navigation"><a href="/#features">Features</a><a href="/#devices">Devices</a><a href="/#comparison">Compare Marg</a><a href="/#pricing">Pricing</a><a href="/#partners">Partner with us</a></nav>
<div class="header-actions"><a class="text-link" href="{{ auth()->check()?route('dashboard'):route('login') }}">{{ auth()->check()?'My dashboard':'Sign in' }}</a><a class="button primary small" href="{{ route('download') }}"><x-icon name="windows"/> Free download</a></div>
</div></header>
<main id="content">@include('partials.feedback') @yield('content')</main>
<footer class="site-footer"><div class="container footer-top"><div><a href="/" class="brand"><img src="/images/logo.png" alt="Pharma One"></a><p>Less time at the counter.<br>More time for your customers.</p></div><div><strong>Explore</strong><a href="/#features">Features</a><a href="/#pricing">Plans & pricing</a><a href="{{ route('offers.up-website') }}">UP free website offer</a><a href="/register?role=partner">Become a partner</a><a href="/download">Download for Windows</a></div><div><strong>We're here to help</strong><p class="support-hours">Free support · Mon–Sat<br>10:00 AM–6:00 PM IST</p><a href="mailto:{{ app(App\Services\Platform::class)->get('support_email','nyrexdeveloper@gmail.com') }}">{{ app(App\Services\Platform::class)->get('support_email','nyrexdeveloper@gmail.com') }}</a><a href="tel:+91{{ app(App\Services\Platform::class)->get('support_phone','9006580097') }}">+91 {{ app(App\Services\Platform::class)->get('support_phone','9006580097') }}</a><a href="/legal/contact">Contact support</a></div></div>
<div class="container footer-bottom"><span>© {{ date('Y') }} Pharma One · Developed by nyrexDeveloper · Powered by Eway tech international pvt. ltd</span><div><a href="/legal/privacy">Privacy</a><a href="/legal/terms">Terms</a><a href="/legal/refunds">Refunds</a></div></div></footer>
@if(request()->routeIs('home','offers.up-website'))@include('partials.contact-rail')@endif
</body></html>
