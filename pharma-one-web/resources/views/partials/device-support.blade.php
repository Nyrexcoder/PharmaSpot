<section class="section container" id="devices">
    <div class="section-title">
        <div><span class="eyebrow">A PRACTICAL COUNTER SETUP</span><h2>Scan. Bill. Print.<br>Keep the queue moving.</h2></div>
        <p>Bring your Windows PC and compatible counter devices. Pharma One connects the everyday workflow.</p>
    </div>
    <div class="device-grid">
        @foreach([
            ['device-scanner','Barcode scanner','Scan a product to add it to the bill. Scan it again to increase quantity. Save the product barcode by scanning into its barcode field.','USB HID / keyboard mode · wired or paired dongle'],
            ['device-thermal','Thermal receipt printer','Print compact 80 mm bills with your store logo, bill barcode, terms and optional UPI QR with the payable amount pre-filled.','80 mm media · compatible Windows printer driver'],
            ['device-label','Dedicated label printer','Create product labels with your logo, MRP, quantity and barcode or QR. Print a series or queue labels for several products in one bulk job.','Custom label sizes · gap, black-mark or continuous rolls']
        ] as [$image,$title,$copy,$detail])
        <article class="device-card">
            <div class="device-photo"><img src="/images/{{ $image }}.webp" alt="{{ $title }}" width="1200" height="900" loading="lazy"></div>
            <div class="device-copy"><h3>{{ $title }}</h3><p>{{ $copy }}</p><small>{{ $detail }}</small></div>
        </article>
        @endforeach
    </div>
    <p class="device-note">Use a Windows-compatible printer driver and set the matching paper size. Label media must match your printer's specifications. Device photographs are illustrative; compatibility depends on the model and its driver.</p>
    <div class="barcode-transfer-note"><span class="feature-icon blue"><x-icon name="box"/></span><div><h3>Your product barcodes move with your data.</h3><p>CSV import and export include the barcode column. Leading zeroes stay in the CSV. Keep that column as Text when opening or editing it in Excel.</p></div></div>
</section>
