<form method="post" action="{{ route('admin.plan') }}">@csrf
@if($plan)<input type="hidden" name="id" value="{{ $plan->id }}">@endif
<div class="fields three">
<x-field label="Plan name" name="name" :value="$plan?->name" required maxlength="100"/>
<x-field label="Years (blank for lifetime)" name="years" type="number" :value="$plan?->years" min="1" max="50"/>
<x-field label="Customer price (₹, final payable)" name="price" type="number" :value="$plan?->price_paise?$plan->price_paise/100:null" min="1" max="10000000" step="0.01" required/>
<x-field label="Partner margin %" name="partner_margin" type="number" :value="$plan?->partner_bps!==null?$plan->partner_bps/100:15" min="0" max="100" step="0.01" required/>
<x-field label="Distributor total margin %" name="distributor_margin" type="number" :value="$plan?->distributor_bps!==null?$plan->distributor_bps/100:25" min="0" max="100" step="0.01" required/>
</div><x-field label="Plan description" name="description" :value="$plan?->description" maxlength="1000"/>
<label class="check-label"><input type="checkbox" name="published" value="1" @checked($plan?->published)>Publish on website</label><p class="secret-note">A linked distributor earns the difference between distributor margin and partner margin. A direct distributor sale earns its full configured margin.</p><button class="primary">Save plan</button></form>
