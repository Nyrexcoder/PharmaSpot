@php($admin=auth()->user()->role==='admin')
@php($seller=auth()->user()->seller())
@php($nav=$admin?[
['admin.overview','Overview','grid',null],['admin.section','Plans & margins','box','plans'],
['admin.section','People & approvals','users','users'],['admin.section','Customers','users','customers'],
['admin.section','Payments & orders','cart','orders'],['admin.section','Licences','key','licences'],
['admin.section','Wallet balances','wallet','wallets'],['admin.section','Transactions','chart','transactions'],['admin.section','Payout requests','wallet','payouts'],
['admin.section','Discount coupons','gift','coupons'],['admin.section','Integrations & settings','settings','integrations'],
['reminders','Reminders & follow-ups','bell',null],['admin.section','Audit history','clock','audit']
]:[['dashboard','Overview','grid',null],['checkout','Sell / renew licence','key',null],['orders','Orders & licences','cart',null],...($seller?[
['customers','My customers','users',null],['wallet','Wallet & payouts','wallet',null]
]:[]),['reminders','Reminders & follow-ups','bell',null],['referrals','Referrals & coupons','gift',null],...(auth()->user()->role==='distributor'?[['team','My partner network','users',null]]:[])])
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="csrf-token" content="{{ csrf_token() }}"><title>@yield('title','Dashboard') · Pharma One</title><link rel="icon" href="/images/icon.png"><link rel="stylesheet" href="{{ asset('site.css') }}?v={{ filemtime(public_path('site.css')) }}"><link rel="stylesheet" href="{{ asset('interface.css') }}?v={{ filemtime(public_path('interface.css')) }}"><script src="{{ asset('site.js') }}?v={{ filemtime(public_path('site.js')) }}" defer></script></head>
<body><a class="skip-link" href="#content">Skip to content</a><div class="shell"><aside class="sidebar"><a class="brand" href="/"><img src="/images/logo.png" alt="Pharma One"></a><div class="role-label">{{ auth()->user()->role }} workspace</div><nav class="side-nav" aria-label="Workspace navigation">@foreach($nav as [$route,$text,$icon,$param])<a href="{{ $param?route($route,$param):route($route) }}" class="{{ request()->url()===($param?route($route,$param):route($route))?'active':'' }}" title="{{ $text }}"><x-icon :name="$icon"/>{{ $text }}</a>@endforeach</nav><div class="side-footer"><a href="/download"><x-icon name="windows"/> Download desktop app</a><a href="/legal/contact">Contact support</a><p class="secret-note">nyrexDeveloper<br>Eway tech international pvt. ltd</p></div></aside>
<div class="portal-main"><header class="portal-header"><span class="crumb">Pharma One / {{ ucfirst(auth()->user()->role) }} panel</span><div class="profile"><span class="avatar">{{ strtoupper(substr(auth()->user()->name,0,1)) }}</span><strong>{{ auth()->user()->name }}</strong><form method="post" action="/logout">@csrf<button class="small" title="Sign out of your account"><x-icon name="out"/> Sign out</button></form></div></header><main id="content" class="portal-content">@include('partials.feedback')
@if(in_array(auth()->user()->role,['partner','distributor'])&&!$seller)<p class="approval-notice">Your seller application is {{ auth()->user()->approval }}. Admin approval enables customer sales and payouts.</p>@endif
@yield('content')</main></div></div></body></html>
