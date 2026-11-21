(function (root) {
  'use strict';
  const maxLabels = 500;
  const mediaPresets = {
    '38x25':{title:'38 × 25 mm',width:38,height:25},
    '50x25':{title:'50 × 25 mm',width:50,height:25},
    '50x30':{title:'50 × 30 mm',width:50,height:30},
    '50x40':{title:'50 × 40 mm',width:50,height:40},
    '58x40':{title:'58 × 40 mm',width:58,height:40},
    '70x50':{title:'70 × 50 mm',width:70,height:50},
    '100x50':{title:'100 × 50 mm',width:100,height:50},
    '100x150':{title:'100 × 150 mm',width:100,height:150},
    '50x25-2':{title:'50 × 25 mm · 2 across',width:50,height:25,paperWidth:104,columns:2,gap:2,margin:1},
    'brother62x29':{title:'Brother DK · 62 × 29 mm',width:62,height:29},
    'brother62x100':{title:'Brother DK · 62 × 100 mm',width:62,height:100},
    'brother62roll':{title:'Brother DK · 62 mm continuous',width:62,height:35,paper:'continuous'}
  };
  const defaults = {
    preset:'50x30', paper:'diecut', paperWidth:50, paperHeight:30, width:50, height:30,
    margin:0, gap:0, rowGap:0, columns:1, copies:1, printer:'',
    product:'', barcodeValue:'', qrValue:'', extra:'', code:'barcode', mode:'same',
    serialPrefix:'', serialStart:'0001', copiesPerCode:1, labelQty:1,
    showName:true, showStore:true, showLogo:true, showPrice:false, showNumber:true, showQty:false
  };
  function presetValues(id) {
    const preset = mediaPresets[id];
    if (!preset) return null;
    const {width,height,paperWidth=width,columns=1,gap=0,margin=0,paper='diecut'} = preset;
    return {preset:id,paper,width,height,paperWidth,paperHeight:height,columns,gap,margin,rowGap:0};
  }
  function restoreDesign(saved = {}) {
    const result = {...defaults,...saved};
    if (['a4','roll'].includes(saved.paper)) return {...result,...presetValues(defaults.preset)};
    if (saved.paper === 'custom') {
      const columns = Math.floor((Number(result.paperWidth) - 2*Number(result.margin) + Number(result.gap)) / (Number(result.width)+Number(result.gap)));
      return {...result,preset:'custom',paper:'continuous',columns:Math.max(1,Math.min(8,columns || 1)),rowGap:result.gap};
    }
    return result;
  }
  function paperSize(width, height) {
    const w = Number(width), h = Number(height);
    if (!Number.isFinite(w) || w < 20 || w > 330 || !Number.isFinite(h) || h < 12 || h > 1000) throw Error('Use label media from 20–330 mm wide and 12–1000 mm long.');
    return {width:w,height:h};
  }
  function labelCount(value) {
    const count = Number(value);
    if (!Number.isInteger(count) || count < 1 || count > maxLabels) throw Error('Print between 1 and 500 labels at a time.');
    return count;
  }
  function labelCodes(input, repeatCode) {
    const count = labelCount(input.copies);
    if (input.mode !== 'series') return Array(count).fill(repeatCode);
    const start = String(input.serialStart).trim(), prefix = String(input.serialPrefix).trim();
    const repeat = Number(input.copiesPerCode);
    if (!/^\d{1,18}$/.test(start)) throw Error('Enter 1–18 digits for the first serial number.');
    if (!/^[A-Za-z0-9._-]{0,30}$/.test(prefix)) throw Error('Use up to 30 letters, digits, dots, dashes or underscores for the series prefix.');
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > count) throw Error('Copies per barcode must be between 1 and the labels to print.');
    return Array.from({length:count}, (_,index) => prefix + String(BigInt(start) + BigInt(Math.floor(index/repeat))).padStart(start.length,'0'));
  }
  function layout(input) {
    const width = Number(input.width), height = Number(input.height);
    const gap = Number(input.gap), margin = Number(input.margin), copies = labelCount(input.copies);
    const indexed = ['diecut','blackmark'].includes(input.paper);
    const legacy = ['a4','roll','custom'].includes(input.paper);
    const rowGap = legacy ? gap : Number(input.rowGap);
    const top = legacy ? margin : 0;
    if (!Number.isFinite(width) || width < 20 || !Number.isFinite(height) || height < 12) throw Error('Use labels at least 20 mm wide and 12 mm high.');
    if (![gap,rowGap].every(g=>Number.isFinite(g)&&g>=0&&g<=25) || !Number.isFinite(margin) || margin < 0 || margin > 40) throw Error('Check the paper margin and label gap.');
    const paper = input.paper === 'a4' ? paperSize(210,297) :
      input.paper === 'roll' ? paperSize(80,input.paperHeight) : paperSize(input.paperWidth,indexed?height:input.paperHeight);
    const maxColumns = Math.floor((paper.width - 2 * margin + gap + 1e-8)/(width + gap));
    const columns = legacy ? maxColumns : Number(input.columns);
    const rows = indexed ? 1 : Math.floor((paper.height - 2 * top + rowGap + 1e-8)/(height + rowGap));
    if (!Number.isInteger(columns) || columns < 1 || columns > maxColumns || (!legacy && columns > 8) || rows < 1) throw Error('The label does not fit. Check the paper size and margins.');
    return {paper,width,height,gap,rowGap,margin,top,copies,columns,rows,pages:Math.ceil(copies/(columns*rows))};
  }
  function saveDesign(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid label design.');
    const design = {};
    for (const [key,value] of Object.entries(defaults)) {
      const supplied = input[key] ?? value;
      if (typeof value === 'boolean') design[key] = supplied === true;
      else if (typeof value === 'number') design[key] = Number(supplied);
      else design[key] = typeof supplied === 'string' ? supplied.slice(0,420) : value;
    }
    if (!['diecut','blackmark','continuous'].includes(design.paper) || !['barcode','qr','both'].includes(design.code) ||
        !['same','series'].includes(design.mode) || !(design.preset==='custom'||Object.hasOwn(mediaPresets,design.preset))) throw Error('Invalid label design.');
    layout(design);
    if (design.mode === 'series') labelCodes(design);
    return design;
  }
  function printStyles(width,height) {
    const paper = paperSize(width,height);
    return `@page{size:${paper.width}mm ${paper.height}mm;margin:0}
      #label-print-document{display:none;font:8pt/1.15 'Segoe UI','Nirmala UI',sans-serif;color:#111;background:#fff}
      .label-sheet{display:grid;align-content:start;justify-content:start;box-sizing:border-box;break-after:page}
      .label-sheet:last-child{break-after:auto}
      .product-label{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:.45mm;box-sizing:border-box;padding:.8mm 1mm;overflow:hidden;text-align:center;line-height:1.15}
      .product-label>div{max-width:100%;overflow-wrap:anywhere}.product-label .label-images{display:flex;align-items:center;justify-content:center;gap:1mm}
      .product-label .label-line{width:100%;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
      .product-label .label-brand{display:flex;justify-content:center;align-items:center;gap:1mm;width:100%;min-width:0;font-weight:700}
      .label-brand img{max-width:17mm;height:4mm;object-fit:contain;flex:none}.label-brand .label-line{width:auto;min-width:0}
      .label-images img{display:block;background:#fff;flex:none}.product-label .label-number{font-size:6pt}
      @media print{
        html,body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:visible!important;background:#fff!important}
        body>*:not(#label-print-document){display:none!important}
        #label-print-document{display:block!important;margin:0;padding:0}
      }`;
  }
  const api = {defaults,maxLabels,mediaPresets,presetValues,restoreDesign,saveDesign,labelCount,labelCodes,paperSize,layout,printStyles};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LabelPrint = api;
})(typeof window === 'object' ? window : globalThis);

function labelStorageKey() { return 'pharma-one-label-design:' + user.id; }
function labelDesign() {
  const draft = workspace?.read().labelDraft;
  if (state.labelDesign) return LabelPrint.restoreDesign({...state.labelDesign,...draft});
  try { return LabelPrint.restoreDesign({...JSON.parse(localStorage.getItem(labelStorageKey()) || '{}'),...draft}); }
  catch { return LabelPrint.restoreDesign(draft); }
}
const labelToggles = {
  showStore:'Store name',showLogo:'Store logo',showName:'Product name',showPrice:'MRP',
  showQty:'Quantity on label',showNumber:'Barcode number'
};
function labelView() {
  const d = labelDesign();
  const products = state.medicines.filter(p=>p.active && !p.archived).sort((a,b)=>a.name.localeCompare(b.name));
  const number = (title,name,min,max,step=1) => field(title,name,'number',d[name],`min="${min}" max="${max}" step="${step}" required`);
  const size = (title,name,min,max) => number(title,name,min,max,.1);
  const presets = Object.entries(LabelPrint.mediaPresets).map(([id,preset])=>[id,preset.title]);
  return `<div class="label-workspace">
    <section class="panel label-designer"><h2>Label design</h2><form id="label-design">
      <div class="fields">
        ${select('Product','product',[['','Custom label'],...products.map(p=>[p.id,p.barcode?p.name+' · '+p.barcode:p.name])],d.product,'data-search-select')}
        ${select('Codes to print','code',[['barcode','Barcode'],['qr','QR code'],['both','Barcode and QR code']],d.code)}
        ${select('Barcode source','mode',[['same','Repeat the same barcode'],['series','Generate a barcode series']],d.mode)}
        ${number('Labels to print','copies',1,LabelPrint.maxLabels)}
        <div data-label-same>${field('Barcode override (optional)','barcodeValue','text',d.barcodeValue,'maxlength="50" placeholder="Uses the saved product barcode"')}</div>
        <div data-label-same>${field('QR content (optional)','qrValue','text',d.qrValue,'maxlength="420" placeholder="Uses the barcode value if blank"')}</div>
      </div>
      <div class="fields three" data-label-series hidden>
        ${field('Series prefix (optional)','serialPrefix','text',d.serialPrefix,'maxlength="30" placeholder="PH-"')}
        ${field('First serial number','serialStart','text',d.serialStart,'maxlength="18" inputmode="numeric"')}
        ${number('Copies per barcode','copiesPerCode',1,LabelPrint.maxLabels)}
        <p class="muted label-span">Series codes are for printing. Product barcodes for POS are managed in Products & stock.</p>
      </div>
      ${field('Extra label text (optional)','extra','text',d.extra,'maxlength="80"')}
      <div class="label-toggles">${Object.entries(labelToggles).map(([name,label])=>`<label><input type="checkbox" name="${name}" ${d[name]?'checked':''}>${label}</label>`).join('')}</div>
      <div data-label-qty hidden>${number('Units shown on each label','labelQty',1,1000000)}</div>
      <h3>Label printer media</h3>
      <div class="fields three">
        ${select('Label size preset','preset',[...presets,['custom','Custom size']],d.preset,'data-native-select')}
        ${select('Roll type','paper',[['diecut','Die-cut / gap roll'],['blackmark','Black-mark roll'],['continuous','Continuous roll']],d.paper)}
        ${size('Roll width (mm)','paperWidth',20,330)}
        ${size('Label width (mm)','width',20,330)}${size('Label length (mm)','height',12,1000)}
        ${number('Labels across','columns',1,8)}
        ${size('Side margin (mm)','margin',0,40)}${size('Gap across (mm)','gap',0,25)}
        <div data-label-continuous>${size('Cut length (mm)','paperHeight',12,1000)}</div>
        <div data-label-continuous>${size('Gap down (mm)','rowGap',0,25)}</div>
      </div>
      <p class="muted" id="label-media-hint"></p>
      <div class="actions"><button class="primary" type="submit">Save label design</button>${btn('Add to bulk job','label-queue-add')}</div>
    </form></section>
    <section class="panel label-preview-panel"><div class="panel-head"><h2>Label preview</h2></div>
      <p id="label-preview-error" class="muted" role="status"></p>
      <p id="label-logo-note" class="muted" hidden>Upload a store logo in Store settings to include it on labels.</p>
      <div id="label-preview" class="label-preview"></div><p id="label-layout-summary" class="muted" aria-live="polite"></p>
      ${window.pharmaPrint?.printers?`<label for="label-printer">Label printer</label><select id="label-printer" data-native-select form="label-design" name="printer" data-label-printer="${esc(d.printer)}"><option value="">Choose in Windows print dialog</option></select>`:''}
      <div class="actions label-output-actions">${btn('Print labels','label-print','','primary','printInvoice')}${window.pharmaPrint?btn('Save label PDF','label-pdf','','','saveInvoicePdf'):''}</div>
      <div id="label-queue"></div>
    </section></div>`;
}
function labelFormData(form) {
  const data = {...LabelPrint.defaults,...Object.fromEntries(new FormData(form))};
  for (const name of Object.keys(labelToggles)) data[name] = form.elements[name].checked;
  for (const input of form.querySelectorAll('input[disabled][name]')) data[input.name] = input.value;
  const printer = form.elements.printer;
  if (printer && !printer.dataset.loaded) data.printer = printer.dataset.labelPrinter;
  return data;
}
function labelQueue() { return workspace?.read().labelQueue || []; }
function updateLabelQueue(action, index) {
  const form = document.querySelector('#label-design'), queue = labelQueue();
  if (action === 'add') {
    const data = labelFormData(form), layout = LabelPrint.layout(data);
    labelItems(data,layout,true);
    LabelPrint.labelCount(queue.reduce((count,entry)=>count+Number(entry.copies),0)+layout.copies);
    queue.push(data);
  } else queue.splice(index,1);
  workspace.write({...workspace.read(),labelQueue:queue});
  renderLabelPreview(form);
  document.querySelector(action==='add'?'#label-queue h3':'[data-action="label-queue-add"]')?.focus({preventScroll:true});
}
function labelItems(data, layout, previewOnly, assetCache = new Map()) {
  const product = findMedicine(data.product);
  if (data.product && (!product || !product.active || product.archived)) throw Error('Choose an active product for this label.');
  const values = LabelPrint.labelCodes(data,data.barcodeValue.trim() || product?.barcode);
  const batch = product && PharmacyCatalog.saleBatches(state.batches,product.id,day())[0];
  const logo = data.showLogo ? imageUrl(state.settings.logo) : '';
  const store = data.showStore ? state.settings.name : '';
  const qty = Number(data.labelQty);
  if (data.showQty && (!Number.isInteger(qty) || qty < 1 || qty > 1000000)) throw Error('Enter 1–1000000 units per label.');
  const price = data.showPrice && batch ? 'MRP ' + cash(batch.mrp) : '';
  const details = [price,data.showQty ? PharmacyI18n.translate('Qty')+' '+qty : ''].filter(Boolean).join('  ·  ');
  const content = [data.showName && product?.name,details,data.extra.trim()].filter(Boolean);
  const reserved = content.length * 3.8 + (logo ? 4.5 : store ? 3.8 : 0) + (data.showNumber && data.code!=='qr' ? 3 : 0) + 2;
  const codeHeight = layout.height - reserved;
  const tileCache = new Map();
  const getCode = (kind,value) => {
    const key = kind+':'+value;
    if (!assetCache.has(key)) assetCache.set(key,PrintCodes[kind](value));
    return assetCache.get(key);
  };
  function make(value) {
    if (tileCache.has(value)) return tileCache.get(value);
    const qrContent = data.mode==='series' ? value : data.qrValue.trim() || value;
    const bar = data.code !== 'qr' && value ? getCode('barcode',value) : null;
    const qr = data.code !== 'barcode' && qrContent ? getCode('qr',qrContent) : null;
    if ((data.code !== 'qr' && !bar) || (data.code !== 'barcode' && !qr)) throw Error('Select a product with a barcode or enter the code content.');
    const qrWidth = qr ? Math.min(22,codeHeight,bar ? layout.width * .32 : layout.width - 2) : 0;
    const barWidth = bar ? layout.width - 2 - (qr ? qrWidth + 1 : 0) : 0;
    if ((bar && (barWidth / bar.modules < .22 || codeHeight < 7)) || (qr && qrWidth / qr.modules < .35)) throw Error('Use a larger label or shorten the code so it can be scanned.');
    const tile = {layout,content,logo,store,number:data.showNumber&&bar?value:'',bar,qr,qrWidth,barWidth,codeHeight};
    tileCache.set(value,tile);
    return tile;
  }
  return {first:make(values[0]),last:make(values.at(-1)),values,items:previewOnly?null:values.map(make),product};
}
function labelJob(form, previewOnly = false) {
  const data = labelFormData(form), queue = labelQueue();
  const entries = queue.length ? queue : [data];
  const copies = entries.reduce((sum,entry)=>sum+LabelPrint.labelCount(entry.copies),0);
  const layout = LabelPrint.layout({...data,copies});
  const assets = new Map(), groups = entries.map(entry=>labelItems(entry,layout,previewOnly,assets));
  return {layout,groups,queue,printer:data.printer,items:previewOnly?null:groups.flatMap(group=>group.items)};
}
function labelTile(job, logoData) {
  const {layout,content,number,bar,qr,qrWidth,barWidth,codeHeight,logo,store} = job;
  const label = document.createElement('div');
  label.className = 'product-label';
  label.setAttribute('data-no-translate','');
  label.style.width = layout.width + 'mm';
  label.style.height = layout.height + 'mm';
  const line = (text,kind='label-line') => {
    const div = document.createElement('div');
    div.className = kind;
    div.textContent = text;
    return div;
  };
  if (logo || store) {
    const brand = document.createElement('div');
    brand.className = 'label-brand';
    if (logo) {
      const image = new Image();
      image.src = logoData || logo;
      image.alt = '';
      brand.append(image);
    }
    if (store) brand.append(line(store));
    label.append(brand);
  }
  for (const text of content) label.append(line(text));
  const images = document.createElement('div');
  images.className = 'label-images';
  for (const [code,alt,width,height] of [[bar,'Barcode',barWidth,Math.min(15,codeHeight)],[qr,'QR code',qrWidth,qrWidth]]) {
    if (!code) continue;
    const image = new Image();
    image.src = code.src;
    image.alt = alt;
    image.style.width = width + 'mm';
    image.style.height = height + 'mm';
    images.append(image);
  }
  label.append(images);
  if (number) label.append(line(number,'label-number'));
  return label;
}
function renderLabelPreview(form) {
  const {paper,mode,showQty,showLogo} = form.elements;
  for (const [selector,show] of [['[data-label-continuous]',paper.value==='continuous'],['[data-label-series]',mode.value==='series'],['[data-label-same]',mode.value!=='series'],['[data-label-qty]',showQty.checked]]) {
    for (const group of form.querySelectorAll(selector)) {
      group.hidden = !show;
      for (const input of group.querySelectorAll('input')) input.disabled = !show;
    }
  }
  const t = value => PharmacyI18n.translate(value);
  document.querySelector('#label-media-hint').textContent = t(paper.value==='continuous'?'Use the cut length and media width configured in the printer driver.':'Set the same roll size and gap or black-mark sensing in the printer driver. Each page prints one row across the roll.');
  document.querySelector('#label-logo-note').hidden = !showLogo.checked || !!imageUrl(state.settings.logo);
  const preview = document.querySelector('#label-preview'), error = document.querySelector('#label-preview-error');
  const summary = document.querySelector('#label-layout-summary');
  const actions = document.querySelectorAll('[data-action="label-print"],[data-action="label-pdf"]');
  const queue = labelQueue(), list = document.querySelector('#label-queue');
  if (!queue.length) list.replaceChildren();
  else list.innerHTML = `<h3 tabindex="-1">Bulk label job</h3><p class="muted">Print uses the items in this list.</p><ul>${queue.map((entry,index)=>`<li><div><strong>${esc(findMedicine(entry.product)?.name || t('Custom label'))}</strong><small>${esc(entry.mode==='series'?t('Barcode series'):entry.barcodeValue || findMedicine(entry.product)?.barcode || '')}</small></div><strong>${esc(entry.copies)} ×</strong>${btn('Remove','label-queue-remove',`data-index="${index}"`)}</li>`).join('')}</ul>`;
  preview.replaceChildren();
  summary.textContent = '';
  try {
    const job = labelJob(form,true);
    const {columns,rows,pages,paper,copies} = job.layout;
    preview.append(labelTile(job.groups[0].first));
    const first = job.groups[0].values[0], last = job.groups.at(-1).values.at(-1);
    const range = !queue.length && first !== last ? ' · '+first+' → '+last : '';
    error.textContent = '';
    summary.textContent = `${copies} ${t('Labels to print')} · ${paper.width} × ${paper.height} mm · ${columns} × ${rows} · ${pages} ${t(pages===1?'Print page':'Print pages')}${range}`;
    for (const action of actions) action.disabled = false;
  } catch (e) {
    error.textContent = e.message;
    for (const action of actions) action.disabled = true;
  }
}
function labelDocument(job, logoData) {
  const {layout,items} = job, perPage = layout.columns * layout.rows;
  const article = document.createElement('article');
  article.id = 'label-print-document';
  article.className = 'label-print-document';
  for (let start=0; start<items.length; start+=perPage) {
    const sheet = document.createElement('section');
    sheet.className = 'label-sheet';
    sheet.style.width = layout.paper.width + 'mm';
    sheet.style.height = layout.paper.height + 'mm';
    sheet.style.padding = `${layout.top}mm ${layout.margin}mm`;
    sheet.style.gap = `${layout.rowGap}mm ${layout.gap}mm`;
    sheet.style.gridTemplateColumns = `repeat(${layout.columns}, ${layout.width}mm)`;
    sheet.style.gridAutoRows = layout.height + 'mm';
    for (const tile of items.slice(start,start+perPage)) sheet.append(labelTile(tile,logoData));
    article.append(sheet);
  }
  return article;
}
async function labelLogoData(source) {
  const image = new Image();
  image.src = source;
  await PharmacyPrint.waitForImages([image]);
  const scale = Math.min(1,150/image.naturalWidth,60/image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.83);
}
async function loadLabelPrinters() {
  const picker = document.querySelector('#label-printer');
  if (!picker) return;
  try {
    const printers = await window.pharmaPrint.printers();
    if (!picker.isConnected) return;
    for (const printer of printers) picker.add(new Option(printer.displayName || printer.name,printer.name));
    if ([...picker.options].some(option=>option.value===picker.dataset.labelPrinter)) picker.value = picker.dataset.labelPrinter;
    picker.dataset.loaded = 'true';
  } catch { /* The Windows print dialog remains available. */ }
}
async function outputLabels(kind) {
  if (printInProgress) return;
  printInProgress = true;
  try {
    let job,article;
    beginWork('Preparing label job…',true);
    try {
      await paint();
      job = labelJob(document.querySelector('#label-design'));
      const logo = job.items.find(item=>item.logo)?.logo;
      article = labelDocument(job,logo ? await labelLogoData(logo) : '');
      await PharmacyPrint.waitForImages(article.querySelectorAll('img'));
    } finally { endWork(); }
    const {width,height} = job.layout.paper;
    if (window.pharmaPrint) {
      const result = await window.pharmaPrint.output(kind,{markup:article.outerHTML,format:'label',width,height,printer:job.printer,lang:PharmacyI18n.language(),title:job.queue.length?'Bulk labels':job.groups[0].product?.name || 'Labels'});
      if (result.saved) toast('PDF saved successfully.');
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `/label-print.css?width=${width}&height=${height}`;
    try {
      await new Promise((resolve,reject)=>{
        link.onload = resolve;
        link.onerror = () => reject(Error('Print styling could not load. Please retry.'));
        document.head.append(link);
      });
      document.body.append(article);
      await document.fonts.ready;
      window.print();
    } finally { link.remove(); article.remove(); }
  } finally { printInProgress = false; }
}
if (typeof document === 'object') {
  const mediaFields = new Set(['paper','paperWidth','paperHeight','width','height','margin','gap','rowGap','columns']);
  const updateLabel = event => {
    const form = event.target.form;
    if (form?.id !== 'label-design') return;
    if (event.target.name === 'preset') {
      const preset = LabelPrint.presetValues(event.target.value);
      if (preset) for (const [name,value] of Object.entries(preset)) form.elements[name].value = value;
    } else if (mediaFields.has(event.target.name)) form.elements.preset.value = 'custom';
    renderLabelPreview(form);
  };
  document.addEventListener('input', updateLabel);
  document.addEventListener('change', updateLabel);
}
