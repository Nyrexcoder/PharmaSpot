@extends('layouts.public')
@section('content')
@php($fiveYearPlan=$plans->firstWhere('years',5))
<section class="hero container">
<div class="hero-copy">
<a class="hero-up-offer" href="{{ route('offers.up-website') }}"><x-icon name="gift"/><span><strong>UP medical stores: website + admin panel FREE</strong><small>With the ₹8,500 / 5-year plan · domain & hosting paid separately</small></span><x-icon name="arrow"/></a>
<h1>Medical store billing,<br><em>made simple.</em></h1>
<p class="hero-lead">From the first barcode scan to the last bill of the day. Handle billing, stock and expiry in a desktop workspace you can learn and run yourself.</p>
@if($fiveYearPlan)
<a class="hero-price" href="{{ route('checkout',['plan'=>$fiveYearPlan->id]) }}"><span class="hero-price-amount">₹{{ number_format($fiveYearPlan->price_paise/100,0) }}</span><span><strong>Year-ending offer · 5 years</strong><small>Software licence · hardware quoted separately</small></span><x-icon name="arrow"/></a>
@endif
<div class="hero-actions"><a class="button primary large" href="/download"><x-icon name="windows"/> Try free for 15 days</a><a class="button white large" href="#features">Explore the software <x-icon name="arrow"/></a></div>
<div class="hero-facts"><span><x-icon name="check"/> Works offline</span><span><x-icon name="check"/> Windows desktop</span><span><x-icon name="check"/> Hindi & English</span></div>
</div>
<div class="hero-visual"><img class="hero-photo" src="/images/hero-pharmacy.webp" alt="A medical store owner billing at a pharmacy counter" fetchpriority="high" width="1536" height="1024">
</div></section>
<div class="benefit-strip"><div class="container"><span><x-icon name="cart"/> Billing without the busywork</span><span><x-icon name="clock"/> Expiry-aware inventory</span><span><x-icon name="print"/> A4, thermal & label printing</span><span><x-icon name="phone"/> Human support, a call away</span></div></div>
@include('partials.up-website-offer')
<section class="section container" id="features"><div class="section-title"><div><span class="eyebrow">FROM THE FIRST BILL TO CLOSING TIME</span><h2>Your whole store.<br>One familiar workspace.</h2></div><p>Medicines, personal care, everyday essentials. Keep the details together and the counter moving.</p></div>
<div class="feature-grid">
@foreach([
['cart','Bill at your pace','Scan barcodes, use your keyboard, hold a bill and switch to full-screen POS. Repeated scans increase quantity.','blue'],
['box','Know what is on your shelf','Track products, pack units, batches and stock. FEFO allocation uses the earliest unexpired batch first.','teal'],
['clock','See expiry before it costs you','Red expiry alerts, orange low-stock warnings and blocked expired stock help you make better stock decisions.','amber'],
['users','Keep people and payments together','Manage customer and supplier accounts, purchases, returns, cash, UPI, card payments and outstanding balances.','purple'],
['print','Print the way your store works','A4 invoices, 80 mm receipts, UPI payment QR, bill barcodes, terms and bulk product labels with your store logo.','rose'],
['chart','Finish the day with clarity','Review sales, payment modes, GST summaries and counter closing. Export records and keep automatic local backups.','blue']
] as [$icon,$title,$copy,$color])
<article class="feature-card"><span class="feature-icon {{ $color }}"><x-icon :name="$icon"/></span><h3>{{ $title }}</h3><p>{{ $copy }}</p></article>
@endforeach
</div></section>
<section class="story-section" id="why"><div class="container story-grid"><div class="story-image"><img src="/images/pharmacist.webp" alt="Indian pharmacy workspace" loading="lazy"><div class="image-note">Built around the way a medical store works.</div></div><div class="story-copy"><span class="eyebrow">CHOOSING YOUR NEXT BILLING SOFTWARE?</span><h2>A simpler start.<br>A clearer everyday.</h2><p>Moving from Marg or another billing system? Try Pharma One with your own workflow and compare the features you actually use.</p>
<ul class="check-list"><li><x-icon name="check"/><div><strong>Learn in the language you use</strong><span>Hindi throughout the interface, searchable lists and keyboard shortcuts you can customise.</span></div></li><li><x-icon name="check"/><div><strong>Start with a real 15-day trial</strong><span>Download the Windows app and work through billing, purchases, stock and reports before choosing a plan.</span></div></li><li><x-icon name="check"/><div><strong>Choose the term that fits your store</strong><span>See published plans, renew online and receive a machine-specific licence after payment verification.</span></div></li></ul>
<p class="owner-note"><strong>Made for the person behind the counter.</strong> Straightforward entry screens, Hindi and English, and searchable lists help owners and existing staff handle daily work themselves.</p>
<a class="text-link" href="#pricing">Find your plan <x-icon name="arrow"/></a></div></div></section>
@include('partials.device-support')
@include('partials.hardware-package')
@include('partials.amount-qr-feature')
@include('partials.marg-comparison')
<section class="section container" id="pricing"><div class="center-title"><span class="eyebrow">YOUR STORE. YOUR PLAN.</span><h2>Start free. Grow at your own pace.</h2><p>Every store gets a 15-day desktop trial. Choose from the plans published by Pharma One.</p></div>
<div class="pricing-grid">
<article class="price-card trial-card"><span class="plan-label">Get to know Pharma One</span><h3>15-day trial</h3><div class="price">Free</div><p>Explore the desktop workflow on your Windows PC.</p><ul><li><x-icon name="check"/> Offline billing & inventory</li><li><x-icon name="check"/> Purchase, returns & reports</li><li><x-icon name="check"/> Your own store setup</li></ul><a class="button white" href="/download"><x-icon name="windows"/> Download free trial</a></article>
@foreach($plans as $plan)
<article class="price-card"><span class="plan-label">{{ $plan->years ? $plan->years.'-year licence':'Lifetime licence' }}</span><h3>{{ $plan->name }}</h3><div class="price">₹{{ number_format($plan->price_paise/100,0) }}<small>/ {{ $plan->years ? $plan->years.' years':'lifetime' }}</small></div><p>{{ $plan->description }}</p><ul><li><x-icon name="check"/> Machine-specific activation</li><li><x-icon name="check"/> Published term & price</li><li><x-icon name="check"/> Licence in your account</li></ul><a class="button primary" href="{{ route('checkout',['plan'=>$plan->id]) }}">Choose this plan <x-icon name="arrow"/></a></article>
@endforeach
@if(!count($plans))<article class="price-card contact-plan"><span class="feature-icon teal"><x-icon name="phone"/></span><h3>A plan for your medical store</h3><p>Paid plans will appear here as soon as the administrator publishes them. You can start your free trial today.</p><a class="button primary" href="/legal/contact">Talk to our team <x-icon name="arrow"/></a></article>@endif
</div></section>
<section class="section container support-policy-section" id="support"><div class="center-title"><span class="eyebrow">HELP FOR YOUR EVERYDAY WORK</span><h2>Support, updates & a fit for your store.</h2></div>@include('partials.service-policy')</section>
<section class="partner-section container" id="partners"><div><span class="eyebrow">LET'S GROW, TOGETHER</span><h2>You know the stores.<br>We give you the tools.</h2><p>Join as a partner or distributor. Track customers and trials, sell licences, follow renewals and see your earnings in one place.</p><a class="button primary large" href="/register?role=partner">Become a partner <x-icon name="arrow"/></a><a class="text-link" href="/register?role=distributor">Apply as a distributor</a></div><div class="partner-steps"><div><span class="round-icon"><x-icon name="users"/></span><div><h3>Build your customer base</h3><p>Keep trial dates, contact notes and follow-ups together.</p></div></div><div><span class="round-icon blue"><x-icon name="key"/></span><div><h3>Sell & renew with confidence</h3><p>Verified payments issue licences and credit your configured margin.</p></div></div><div><span class="round-icon amber"><x-icon name="wallet"/></span><div><h3>Know your earnings</h3><p>See available and reserved wallet balances, save bank details and request payouts.</p></div></div></div></section>
<section class="section container faq"><div><span class="eyebrow">A FEW THINGS YOU MIGHT ASK</span><h2>Before your first bill.</h2></div><div>
@foreach(['Does billing need internet?'=>'Desktop billing works offline. Downloads, online purchases, OTP verification and licence renewal need internet.','Can I sell other products too?'=>'Yes. Manage medicines and retail products with categories, custom units, images and barcode-based billing.','Can I import and export product barcodes?'=>'Yes. Product CSV import and export include a barcode column and preserve leading zeroes in the CSV. Keep barcode cells as Text in Excel. Import products first, then receive stock through Purchases or Import stock CSV.','How do I activate or renew?'=>'Register and verify email and mobile, choose a published plan, enter your desktop Machine ID and pay. Your licence appears after gateway verification. Paste it into the desktop licence screen.','Can I refer a friend?'=>'Yes. Share your referral link. When an eligible referred customer makes their first verified purchase, your account receives the coupon reward configured by admin.','Is support free?'=>'Yes. Support is free Monday–Saturday, 10:00 AM–6:00 PM IST. Contact our team during these hours for help using Pharma One.','Are updates and customization free?'=>'General software updates released for all Pharma One customers are free. Customer-specific software customization is chargeable; contact us to discuss your requirements and a quote.','Is my data backed up?'=>'Desktop automatic backups follow your configured interval while the app is open. Manual backup and restore are also available.'] as $question=>$answer)
<details><summary>{{ $question }}<span>+</span></summary><p>{{ $answer }}</p></details>
@endforeach
</div></section>
<section class="final-cta container"><div><h2>Ready for a calmer counter?</h2><p>Your next bill could be the start of something simpler.</p></div><a class="button white large" href="/download"><x-icon name="windows"/> Download Pharma One</a></section>
@endsection
