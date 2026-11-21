@php($packagePhone=preg_replace('/\D/','',app(App\Services\Platform::class)->get('support_phone','9006580097')))
<section class="package-section container" id="complete-package">
<div class="package-copy"><span class="eyebrow">THE COMPLETE COUNTER PACKAGE</span><h2>Software + hardware.<br>One place to get started.</h2><p>Opening a store or upgrading your counter? Get Pharma One with the tools you need for scanning, billing and product labels.</p>
<ul class="package-list"><li><x-icon name="check"/>Pharma One software</li><li><x-icon name="check"/>Barcode scanner</li><li><x-icon name="check"/>Thermal bill printer</li><li><x-icon name="check"/>Dedicated label printer</li></ul>
<p class="package-quote">Contact us for a complete package quote.</p><p class="muted">Tell us your store setup, printer needs and label sizes. Hardware models, quantities and the final package price are confirmed in your quote.</p>
<div class="actions"><a class="button primary" href="https://wa.me/91{{ $packagePhone }}?text={{ rawurlencode('Hi, I would like a quote for the Pharma One software + hardware package for my medical store.') }}" target="_blank" rel="noopener"><x-icon name="whatsapp"/>Get a package quote</a><a class="button white" href="tel:+91{{ $packagePhone }}"><x-icon name="phone"/>Talk to our team</a></div></div>
<div class="package-visual"><div class="package-software"><img src="/images/logo.png" alt="Pharma One software" width="240" height="70"><span><x-icon name="windows"/>Windows desktop software</span></div><div class="package-devices">
<figure><img src="/images/device-scanner.webp" alt="Barcode scanner in the counter package" width="300" height="280" loading="lazy"><figcaption>Scan products</figcaption></figure>
<figure><img src="/images/device-thermal.webp" alt="Thermal bill printer in the counter package" width="300" height="280" loading="lazy"><figcaption>Print bills</figcaption></figure>
<figure><img src="/images/device-label.webp" alt="Dedicated label printer in the counter package" width="300" height="280" loading="lazy"><figcaption>Print labels</figcaption></figure>
</div><p>Choose compatible devices with our team.</p></div>
</section>
