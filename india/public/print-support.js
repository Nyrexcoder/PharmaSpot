(function(root) {
  'use strict';
  const valid = ref => typeof ref === 'string' && /^[a-f0-9]{64}$/.test(ref);
  function resolveLogo(invoiceLogo, currentLogo) { return valid(invoiceLogo) ? invoiceLogo : valid(currentLogo) ? currentLogo : ''; }
  async function waitForImages(images, timeoutMs = 10000) {
    await Promise.all(Array.from(images, image => new Promise((resolve,reject) => {
      let settled = false;
      const finish = error => { if (settled) return; settled = true; clearTimeout(timer); image.removeEventListener?.('load', loaded); image.removeEventListener?.('error', failed); error ? reject(error) : resolve(); };
      const failed = () => finish(new Error('Invoice logo could not load. Please check the saved store logo and retry.'));
      const loaded = () => image.naturalWidth > 0 ? finish() : failed();
      const timer = setTimeout(() => finish(new Error('Invoice logo is still loading. Please try printing again.')), timeoutMs);
      if (typeof image.decode === 'function') Promise.resolve().then(() => image.decode()).then(loaded, failed);
      else if (image.complete) loaded();
      else { image.addEventListener('load', loaded, {once:true}); image.addEventListener('error', failed, {once:true}); }
    })));
  }
  function amountInWords(paise) {
    if(!Number.isSafeInteger(paise)||paise<0)throw new Error('Invalid invoice amount');
    const small=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
    const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
    function words(n){if(n<20)return small[n];if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');for(const [scale,label]of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred']])if(n>=scale)return words(Math.floor(n/scale))+' '+label+(n%scale?' '+words(n%scale):'');}
    return 'Rupees '+words(Math.floor(paise/100))+(paise%100?' and '+words(paise%100)+' Paise':'')+' Only';
  }
  // Print only the document, never the responsive dialog or desktop shell.
  function documentStyles(thermal, heightMm = 200) {
    const rules = `*{box-sizing:border-box}
      article{width:100%;margin:0;padding:0;overflow-wrap:anywhere}header{text-align:center;margin-bottom:12px;break-inside:avoid}h2{font-size:${thermal ? '14' : '18'}pt;margin:0 0 6px}h3{font-size:11pt;margin:8px 0}p{margin:6px 0 10px}small{font-size:8pt}strong{font-weight:700}
      .receipt-logo{display:block;max-width:${thermal ? '28' : '40'}mm;max-height:${thermal ? '16' : '22'}mm;object-fit:contain;margin:0 auto 8px}
      .fields{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}.table-wrap{overflow:visible;width:100%}table{width:100%;border-collapse:collapse;text-align:left;font-size:${thermal ? '8' : '8.5'}pt}th,td{padding:${thermal ? '5px 2px' : '6px 4px'};border-bottom:1px solid #ccc;vertical-align:top}th{background:#eee;font-size:7pt}td strong{display:block}thead{display:table-header-group}tr{break-inside:avoid}.number{text-align:right;white-space:nowrap}
      .thermal table{table-layout:fixed}.thermal th:first-child{width:58%}.thermal th:nth-child(2){width:16%}.thermal th:nth-child(3){width:26%}
      .totals{padding:12px 0;break-inside:avoid}.totals>div{display:flex;justify-content:space-between;gap:10px;margin-bottom:5px}.totals .grand{font-size:${thermal ? '14' : '17'}pt;font-weight:700;border-top:1px solid #888;padding-top:6px}.invoice-settlement{border-top:1px solid #ccc;padding-top:8px;break-inside:avoid}footer{margin-top:14px;font-size:9pt;break-inside:avoid}.notice{border:1px solid #999;padding:6px;margin-bottom:10px;font-size:8pt;break-inside:avoid}
      .bill-terms{border-top:1px solid #aaa;padding-top:6px;font-size:9pt}.bill-terms>div{white-space:pre-wrap}
      .invoice-codes{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:5mm;padding:4mm 0;break-inside:avoid}
      .invoice-codes figure{margin:0;text-align:center;font-size:8pt}.invoice-codes img{display:block;margin:0 auto;background:white}
      .invoice-barcode{width:${thermal?'66':'90'}mm;height:14mm}.invoice-qr{width:31mm;height:31mm}.invoice-codes figcaption{margin-top:2px}
      button,svg,.feature-tooltip,.visually-hidden{display:none!important}`;
    const scoped = rules.replace(/([^{}]+)\{/g, (_, selectors) => selectors.split(',').map(s => '#invoice-print-document '+s.trim()).join(',')+'{');
    return `@page{size:${thermal ? `80mm ${heightMm}mm` : 'A4'};margin:${thermal ? '2mm' : '10mm'}}
      #invoice-print-document{width:${thermal ? '76mm' : '190mm'};margin:0;padding:0;background:#fff;color:#111;font-family:'Segoe UI','Nirmala UI',Arial,sans-serif;font-size:${thermal ? '10' : '11'}pt;line-height:1.35}
      #invoice-print-document article{font-size:inherit;max-width:none;width:100%;margin:0;padding:0}
      ${scoped}
      @media print{
        html,body{margin:0!important;padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important;background:white!important;page:auto!important}
        body>*:not(#invoice-print-document),#modal[open],#processing[open]{display:none!important}
        #invoice-print-document{display:block!important;position:static!important;inset:auto!important;width:100%!important;height:auto!important;overflow:visible!important}
      }`;
  }
  async function prepareDocument(receipt, language = 'en') {
    const owner = receipt.ownerDocument;
    owner.getElementById('invoice-print-document')?.remove();
    owner.querySelectorAll('link[data-invoice-print]').forEach(link=>link.remove());
    const thermal = receipt.classList.contains('thermal');
    const frame = owner.createElement('section');
    frame.id = 'invoice-print-document';
    frame.lang = language === 'hi' ? 'hi' : 'en';
    frame.setAttribute('aria-hidden','true');
    frame.appendChild(receipt.cloneNode(true));
    owner.body.appendChild(frame);
    try {
      const doc = owner;
      const loadStyles = height => new Promise((resolve,reject) => {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.dataset.invoicePrint = 'true';
        link.href = `/invoice-print.css?format=${thermal ? '80mm' : 'a4'}&height=${height}`;
        const timer = setTimeout(() => reject(new Error('Print styling could not load. Please retry.')), 10000);
        link.onload = () => { clearTimeout(timer); resolve(); };
        link.onerror = () => { clearTimeout(timer); reject(new Error('Print styling could not load. Please retry.')); };
        doc.head.appendChild(link);
      });
      await loadStyles(200);
      await waitForImages(frame.querySelectorAll('img'));
      await doc.fonts?.ready;
      frame.dataset.paperFormat = thermal ? '80mm' : 'a4';
      if (thermal) {
        // Roll paper follows the complete bill, rather than an arbitrary 200 mm page.
        const height = Math.max(50, Math.ceil(frame.getBoundingClientRect().height * 25.4 / 96) + 6);
        await loadStyles(height);
        frame.dataset.paperHeightMm = String(height);
      }
      frame.dataset.printReady = 'true';
      return frame;
    } catch (error) { frame.remove(); throw error; }
  }
  const api = { resolveLogo, waitForImages, amountInWords, documentStyles, prepareDocument };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.PharmacyPrint = api;
})(typeof window === 'object' ? window : globalThis);
