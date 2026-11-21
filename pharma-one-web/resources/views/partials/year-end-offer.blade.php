@php($offerPlan=App\Models\Plan::where('published',true)->where('years',5)->orderBy('price_paise')->first())
@if($offerPlan)
<div class="year-end-offer" role="region" aria-label="Pharma One year-ending offer">
<div class="offer-inner"><span class="offer-tag">YEAR-ENDING OFFER</span><p><strong>Pharma One software · 5 years for ₹{{ number_format($offerPlan->price_paise/100,0) }}</strong><span>One Windows PC licence · hardware quoted separately</span></p><a href="{{ route('checkout',['plan'=>$offerPlan->id]) }}">Activate now <x-icon name="arrow"/></a></div>
</div>
@endif
