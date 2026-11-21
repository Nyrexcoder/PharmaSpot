'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uiLocale=()=>PharmacyI18n.language()==='hi'?'hi-IN':'en-IN';
const cash = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format((n || 0) / 100);
const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const uid = () => crypto.randomUUID();
const formatDate = value => value ? new Intl.DateTimeFormat(uiLocale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${String(value).slice(0,10)}T00:00:00Z`)) : '—';
const formatDateTime = value => value ? new Intl.DateTimeFormat(uiLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata', hour12: true }).format(new Date(value)) : '—';
const imageUrl = ref => /^[a-f0-9]{64}$/.test(ref || '') ? `/api/images/${ref}` : '';
const storeLogo = (ref, className) => imageUrl(ref) ? `<img class="${className}" src="${imageUrl(ref)}" alt="Store logo">` : '';
function imageThumb(ref, name, enlarge = true) {
  const src = imageUrl(ref); if (!src) return '';
  const img = `<img class="medicine-thumb" src="${src}" alt="${esc(name)}" loading="lazy">`;
  return enlarge ? `<button class="image-button" type="button" data-action="image-view" data-image="${esc(ref)}" data-title="${esc(name)}" aria-label="View image of ${esc(name)}">${img}</button>` : img;
}
function imageEditor(name, clearName, ref, title) {
  return `<div class="image-editor" data-image-editor><div class="image-preview">${imageUrl(ref) ? `<img src="${imageUrl(ref)}" alt="${esc(title)} preview">` : '<span>No image selected</span>'}</div><div><label for="file-${name}">${esc(title)}</label><input id="file-${name}" type="file" accept="image/png,image/jpeg,image/webp" data-image-input><input type="hidden" name="${name}" data-image-value value=""><input type="hidden" name="${clearName}" data-image-clear value=""><small>PNG, JPEG or WebP, up to 5 MB. Resized locally for offline storage.</small><div>${btn('Remove image', 'image-remove')}</div></div></div>`;
}
function updateClock() {
  const date = $('#nav-date'), clock = $('#nav-clock');
  if (date) { date.textContent = new Intl.DateTimeFormat(uiLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date()); date.dateTime = day(); }
  if (clock) { clock.textContent = new Intl.DateTimeFormat(uiLocale(), { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date()).toUpperCase(); clock.dateTime = new Date().toISOString(); }
}
const entryDate = record => { const at = PharmacyReports.timestamp(state,record); return at ? formatDateTime(at) + ' IST' : formatDate(record.date) + ' · time unavailable'; };
let financeFilters = {from:day(),to:day(),cashierId:''}, financePages = {};
let printInProgress = false;
async function printCurrentReceipt(kind = 'print') {
  if (printInProgress) return;
  const receiptRoot = $('#modal[open] .receipt, #modal[open] .return-receipt');
  if (!receiptRoot) { toast('Open an invoice or return note before printing.'); return; }
  printInProgress = true;
  try {
    beginWork('Preparing invoice and logo…', true);
    try {
      await paint();
      for (const image of $$('img', receiptRoot)) {
        const source = image.getAttribute('src') || '';
        if (!/^\/api\/images\/[a-f0-9]{64}$/.test(source)) continue;
        const response = await fetch(source, { credentials:'same-origin' });
        if (!response.ok) throw new Error('Invoice logo could not load. Please check Store settings and retry.');
        const blob = await response.blob();
        image.src = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Unable to prepare invoice logo')); reader.readAsDataURL(blob); });
      }
      await PharmacyPrint.waitForImages($$('img', receiptRoot));
      $('#modal').scrollTop = 0;
    } finally { endWork(); }
    const frame=await PharmacyPrint.prepareDocument(receiptRoot,PharmacyI18n.language());
    const clean=()=>{
      frame.remove();
      $$('link[data-invoice-print]').forEach(link=>link.remove());
    };
    if(window.pharmaPrint){
      try{
        const doc=receiptRoot.classList.contains('return-receipt')?returnNote.active:receipt.active;
        const result=await window.pharmaPrint.output(kind,{
          markup:frame.firstElementChild.outerHTML,format:frame.dataset.paperFormat,
          height:frame.dataset.paperHeightMm,lang:frame.lang,title:doc?.number
        });
        if(result.saved)toast('PDF saved successfully.');
      }finally{clean();}
    }else{
      window.addEventListener('afterprint',clean,{once:true});
      window.print();
    }
  } finally { printInProgress = false; }
}
window.pharmaspotPrint = printCurrentReceipt;
window.pharmaspotAdmin=()=>user?.role==='admin';
let state, user, csrf, page = 'dashboard', query = '', cart = [], purchaseLines = [], pendingId = uid(), holdId = '';
let productCategory = '';
let posFocus=false,posFullscreenOwned=false,posReturnScroll=0,posMeasureFrame=0,posHeaderObserver=null;
const shortcutSettings=()=>state?.shortcuts||PharmacyShortcuts.defaults;
const shortcutHint=action=>shortcutSettings()[action]?` <kbd>${esc(shortcutSettings()[action])}</kbd>`:'';
const buttonShortcuts={
  'navigate-sale':'newSale','pos-fullscreen':'fullScreen','pos-fullscreen-exit':'fullScreen',
  hold:'hold',holds:'heldBills',checkout:'checkout',medicine:'newProduct',purchase:'newPurchase',
  adjustment:'writeOff',return:'newReturn',expense:'expense',closing:'closeCounter',
  'open-shortcuts':'shortcutSettings','purchase-add':'entryAddRow','product-entry-add':'entryAddRow',
  'purchase-remove':'entryRemoveRow','product-entry-remove':'entryRemoveRow',
  close:'closeView','entry-close':'closeView',print:'printInvoice','save-invoice-pdf':'saveInvoicePdf',payment:'payRecord',ledger:'viewRecord','purchase-detail':'viewRecord','return-note':'viewRecord',receipt:'viewRecord'
};
const shortcutAttribute=key=>key?`aria-keyshortcuts="${esc(key.replace('Ctrl+','Control+'))}"`:'';
function languagePicker(id){return `<div class="nav-language"><label for="${id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/></svg><span>Language</span></label><select id="${id}" data-language-picker aria-label="Interface language"><option value="en" ${state.settings.language==='en'?'selected':''}>English</option><option value="hi" ${state.settings.language==='hi'?'selected':''}>हिन्दी</option></select></div>`;}
function recordButtons(type,record){
  if(!admin())return '';
  const attributes=`data-type="${type}" data-id="${esc(record.id)}"`;
  if(record.archived)return badge('Archived','warn')+btn('Restore','record-manage',`${attributes} data-operation="restore"`,'link');
  return btn('Delete','record-manage',`${attributes} data-operation="delete"`,'danger')
    +btn('Archive','record-manage',`${attributes} data-operation="archive"`,'link');
}
async function cancelInvoiceForm(type,id){const collection=type==='sale'?'sales':'purchases';let doc=state[collection].find(d=>d.id===id);if(!doc){const response=await api(`records?view=${collection}&id=${encodeURIComponent(id)}&size=1`);cacheRecords(collection,response.rows);doc=response.rows[0];}if(!doc)return toast('Invoice not found.');modal('Cancel invoice','The original invoice stays in history. A full credit/debit note reverses its stock and ledger amount. Recorded payments remain as party credit; settle refunds from the ledger.',`<form id="cancel-invoice"><input type="hidden" name="type" value="${esc(type)}"><input type="hidden" name="id" value="${esc(id)}"><p><strong>${esc(doc.number)}</strong> · ${cash(doc.total)}</p>${field('Reason','reason','text','','required minlength="3" maxlength="500"')}<label><input type="checkbox" name="confirmStock" required>Goods are in the store / were not supplied</label>${type==='sale'&&!doc.customerId?`<label><input type="checkbox" name="confirmRefund" required>Walk-in payment has been refunded</label>${select('Refund mode','mode',modes)}`:''}${formEnd('Cancel invoice')}</form>`);}
function measurePosLayout(){
 cancelAnimationFrame(posMeasureFrame);posMeasureFrame=requestAnimationFrame(()=>{const layout=$('.cart-layout');if(!layout||page!=='sale')return;const top=Math.max(0,layout.getBoundingClientRect().top);layout.style.setProperty('--pos-height',`${Math.max(240,window.innerHeight-top-18)}px`);});
}
function measureDesktopHeader(){
  const header=$('.desktop-header');
  if(header)document.documentElement.style.setProperty('--desktop-header-height',`${header.getBoundingClientRect().height}px`);
  measurePosLayout();
}
async function setPosFocus(enabled,native=true){
 if(enabled&&(!user||$('#modal').open||$('#processing').open))return;
 if(enabled&&!posFocus)posReturnScroll=window.scrollY;
 posFocus=enabled;
 if(enabled){persistWorkspace();page='sale';PageTabs.activate('sale','billing');}
 render();persistWorkspace();
 if(enabled){window.scrollTo(0,0);$('#sale-search')?.focus({preventScroll:true});
  if(native&&!document.fullscreenElement&&document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();posFullscreenOwned=true;}catch{/* In-app browsers can deny native fullscreen; the billing layout still fills the viewport. */}}
 }else{if(posFullscreenOwned&&document.fullscreenElement){posFullscreenOwned=false;try{await document.exitFullscreen();}catch{}}requestAnimationFrame(()=>window.scrollTo(0,posReturnScroll));}
 measurePosLayout();
}
let navCompact = false, workspace = null, workspaceUser = '', scrollPositions = {}, workDepth = 0, workTimer, settingsDirty = false, modalContext = null;
const restorableForms = new Set(['medicine','party','purchase','checkout','payment','expense','closing','adjustment','reopen','return','hold','user','master']);
const restorableViews = new Set(['receipt','thermal','a4','purchase-detail','purchase-a4','purchase-thermal','ledger','holds','image-view','return-note','return-a4','return-thermal']);
function beginWork(message = 'Processing…', immediate = false) {
  workDepth++;
  $('#processing-label').textContent = message;
  $('#app').setAttribute('aria-busy', 'true');
  if (!workTimer) workTimer = setTimeout(() => { if (workDepth && !$('#processing').open) $('#processing').showModal(); }, 220);
  if (immediate && !$('#processing').open) $('#processing').showModal();
}
function endWork() {
  workDepth = Math.max(0, workDepth - 1);
  if (workDepth) return;
  clearTimeout(workTimer); workTimer = null;
  $('#processing').close(); $('#app').removeAttribute('aria-busy');
}
const paint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
function persistWorkspace() {
  if (!workspace || !user || user.id !== workspaceUser) return;
  scrollPositions[page] = window.scrollY;
  const form = $('#page-content form[data-entry], #modal[open] form'); const formId = form?.getAttribute('id');
  const values = form && restorableForms.has(formId) ? PharmacyWorkspace.formValues(form.elements) : null;
  const settings = $('#settings');
  workspace.write({ page, query, productCategory, navCompact, posFocus, scrollPositions, tabs:PageTabs.snapshot(), masterFilters:MasterView.snapshot(), filters: ListViews.preferences(), financeFilters, financePages, cart, holdId, pendingId,
    dialog: values ? { formId, values, requestId: form.dataset.requestId || '', purchaseLines: formId === 'purchase' ? purchaseLines : [], productRows: formId === 'medicine' ? $$('[data-product-row]',form).map(row=>Number(row.dataset.productRow)) : [], productId: formId === 'medicine' ? $('[data-product-row]',form)?.dataset.productId : '' } : null,
    dialogView: $('#modal').open && !form ? modalContext : null,
    labelDraft: $('#label-design') ? labelFormData($('#label-design')) : workspace.read().labelDraft,
    labelQueue: workspace.read().labelQueue || [],
    settingsDraft: settingsDirty ? settings ? PharmacyWorkspace.formValues(settings.elements) : workspace.read().settingsDraft || null : null });
}
function applyFormValues(form, values) {
  if (!form || !values) return;
  for (const [name, value] of Object.entries(values)) {
    if (name.startsWith('$return:')) { const el = $$('[data-return-line]', form).find(x => x.dataset.returnLine === name.slice(8)); if (el) el.value = value; continue; }
    const el = form.elements.namedItem(name);
    if (!el || ['file','password'].includes(el.type) || /password|imageData|logoData|csrf/i.test(name)) continue;
    if (el.type === 'checkbox') el.checked = !!value; else if (typeof value === 'string') el.value = value;
  }
}
function initializeWorkspace() {
  if (workspaceUser === user.id) return null;
  workspaceUser = user.id; workspace = PharmacyWorkspace.createWorkspace(sessionStorage, user.id);
  const saved = workspace.read();
  const route = location.hash.slice(1);
  page = Object.hasOwn(names, route) ? route : Object.hasOwn(names, saved.page) ? saved.page : 'dashboard';
  productCategory = typeof saved.productCategory === 'string' ? saved.productCategory : '';
  query = typeof saved.query === 'string' ? saved.query : '';
  posFocus=page==='sale'&&saved.posFocus===true;
  navCompact = typeof saved.navCompact === 'boolean' ? saved.navCompact : PharmacyConfiguration.preferences(state.settings).compactMenu;
  settingsDirty = !!saved.settingsDraft;
  scrollPositions = saved.scrollPositions && typeof saved.scrollPositions === 'object' ? saved.scrollPositions : {};
  PageTabs.restore(saved.tabs); MasterView.restore(saved.masterFilters); ListViews.restore(saved.filters);
  financeFilters = { from:day(),to:day(),cashierId:'', ...(saved.financeFilters || {}) }; financePages = saved.financePages || {};
  cart = Array.isArray(saved.cart) ? saved.cart.filter(l => state.medicines.some(m => m.id === l.medicineId)).slice(0,200) : [];
  pendingId = typeof saved.pendingId === 'string' && saved.pendingId ? saved.pendingId : uid();
  holdId = state.holds.some(h => h.id === saved.holdId) ? saved.holdId : '';
  return saved;
}
async function restoreWorkspaceDraft(saved) {
  if (!saved) return;
  applyFormValues($('#settings'), saved.settingsDraft);
  const draft = saved.dialog;
  if (draft && ['medicine','purchase'].includes(draft.formId) && manage()) {
    const expectedPage = draft.formId === 'medicine' ? 'inventory' : 'purchases';
    if (page !== expectedPage) return;
    const form = draft.formId === 'medicine' ? medicineForm(draft.productId || draft.values?.id,draft) : purchaseForm(draft);
    if (!form) return;
    const values = draft.formId === 'medicine' && !draft.productRows
      ? Object.fromEntries(Object.entries(draft.values || {}).map(([name,value])=>[name+'-0',value])) : draft.values;
    applyFormValues(form,values);
    for (const select of $$('select[data-searchable-ready]',form)) select.dispatchEvent(new Event('change'));
    if (draft.formId === 'medicine') for (const row of $$('[data-product-row]',form)) productFields(form,row);
    else { collectPurchaseLines(); updatePurchaseTotal(); }
    form.dataset.requestId = draft.requestId || '';
    toast('Your draft was restored. Re-select files or re-enter passwords if needed.');
  } else if (draft && restorableForms.has(draft.formId)) {
    const button = document.createElement('button'); button.hidden = true; button.dataset.action = draft.formId;
    button.dataset.operation=draft.values?.operation || ''; button.dataset.id = draft.values?.id || draft.values?.partyId || ''; button.dataset.type = draft.values?.type || draft.values?.partyType || '';
    document.body.append(button); button.click(); button.remove();
    const form = $('#modal[open] form');
    if (form?.getAttribute('id') === draft.formId) {
      applyFormValues(form, draft.values); if (draft.formId === 'checkout' && draft.values.customerId) { $('#checkout-new-fields').hidden = true; form.elements.customerName.required = false; form.elements.customerPhone.required = false; $('#customer-selected').textContent = form.elements.customerName.value; } form.dataset.requestId = draft.requestId || '';
      if (draft.formId === 'return') {
        const type = draft.values.type;
        applyFormValues(form, draft.values); returnLines(); applyFormValues(form, draft.values);
      }
      toast('Your draft was restored. Re-select files or re-enter passwords if needed.');
    }
  } else if (saved.dialogView && restorableViews.has(saved.dialogView.action)) {
    const view = saved.dialogView;
    const collection=['return-note','return-a4','return-thermal'].includes(view.action)?'returns':['purchase-detail','purchase-a4','purchase-thermal'].includes(view.action)?'purchases':['receipt','thermal','a4'].includes(view.action)?'sales':null;
    if(collection&&view.id&&(!state[collection].some(r=>r.id===view.id)||(collection==='sales'&&!Array.isArray(state.sales.find(r=>r.id===view.id)?.paymentDetails)))){const result=await api(`records?view=${collection}&id=${encodeURIComponent(view.id)}&size=1`);cacheRecords(collection,result.rows);}
    if (['thermal','a4'].includes(view.action)) receipt.active = state.sales.find(s => s.id === view.id);
    const button = document.createElement('button'); button.hidden = true;
    for (const key of ['action','id','type','image','title']) if (typeof view[key] === 'string') button.dataset[key] = view[key];
    document.body.append(button); button.click(); button.remove();
  }
  requestAnimationFrame(() => window.scrollTo(0, Math.max(0, Number(scrollPositions[page]) || 0)));
}
const icons = {
  labels: '<path d="M3 4h13l5 5v11H3zM7 9v6m3-6v6m3-6v6m3-4v4"/><path d="M16 4v5h5"/>' ,
  dashboard: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  sale: '<path d="M3 3h2l3 12h10l3-8H6M9 20h.01M18 20h.01"/>', inventory: '<path d="m12 3 9 5v9l-9 5-9-5V8Zm0 10v9M3 8l9 5 9-5M7 5l10 5"/>',
  purchases: '<path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h4"/>', vendors: '<path d="M3 21V7l9-4 9 4v14M3 21h18M8 21v-7h8v7M8 8h1m6 0h1"/>', customers: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3m1-17a4 4 0 0 1 0 8m2 3a6 6 0 0 1 3 6"/>',
  returns: '<path d="M4 9h11a6 6 0 0 1 0 12M4 9l6-6M4 9l6 6"/>', reports: '<path d="M4 3v18h17M8 17v-5m5 5V7m5 10V4"/>', closing: '<path d="M3 7h18v14H3zM7 7V3h10v4M8 12h8m-8 5h8"/>', settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${icons[name] || icons.inventory}</svg>`;
const names = { dashboard: ['Overview', 'A clear view of your medical store.'], sale: ['Point of sale', 'Batch-aware billing. Expiry checked. Stock updated together.'], inventory: ['Products & stock', 'Medicines, retail products, pack units, batches and expiry.'], purchases: ['Purchases', 'Receive stock and track supplier invoices.'], vendors: ['Vendors', 'Your suppliers, payments and outstanding balances.'], customers: ['Customers', 'Customer records, credit sales and collections.'], returns: ['Returns', 'Traceable returns against original invoices.'], reports: ['Reports & registers', 'Sales, margins, stock and prescription records.'], closing: ['Cash & closing', 'Record expenses and reconcile your counter.'], labels: ['Label Print', 'Design and print product labels.'], settings: ['Store settings', 'Store identity, staff access and data recovery.'] };
const hindi = { dashboard: 'डैशबोर्ड', sale: 'बिक्री / बिलिंग', inventory: 'प्रोडक्ट / स्टॉक', purchases: 'खरीद', vendors: 'सप्लायर', customers: 'ग्राहक', returns: 'वापसी', reports: 'रिपोर्ट', closing: 'कैश / क्लोजिंग', settings: 'सेटिंग्स' };
const label = key => names[key][0];
const admin = () => user.role === 'admin';
const manage = () => user.role !== 'cashier';
const badge = (text, type = '') => `<span class="badge ${type}">${esc(text)}</span>`;
const empty = (title, detail = '') => `<div class="empty"><span class="empty-art" aria-hidden="true">${icon('inventory')}</span><strong>${esc(title)}</strong>${esc(detail)}</div>`;
const eyeIcon = shown => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${shown ? '<path d="m3 3 18 18"/>' : ''}</svg>`;
const field = (label, name, type = 'text', value = '', attrs = '') => {
  const input = `<input id="f-${esc(name)}" name="${esc(name)}" type="${type}" value="${esc(value)}" ${attrs}>`;
  return `<div${/reference$/i.test(name)?' class="reference-field"':''}><label for="f-${esc(name)}">${esc(label)}</label>${type === 'password' ? `<div class="password-wrap">${input}<button type="button" class="password-toggle" data-action="toggle-password" aria-label="Show password" aria-controls="f-${esc(name)}" aria-pressed="false">${eyeIcon(false)}</button></div>` : input}</div>`;
};
const select = (label, name, options, value = '', attrs = '') => `<div><label for="f-${esc(name)}">${esc(label)}</label><select id="f-${esc(name)}" name="${esc(name)}" ${attrs}>${options.map(([id, title]) => `<option value="${esc(id)}" ${String(id) === String(value) ? 'selected' : ''}>${esc(title)}</option>`).join('')}</select></div>`;
const modes = ['Cash', 'UPI', 'Card', 'Bank'].map(x => [x, x]);
const partyOptions = type => (type === 'vendor' ? state.vendors : state.customers).filter(x=>!x.archived).map(x => [x.id, x.name]);
const findMedicine = id => state.medicines.find(x => x.id === id);
const available = id => state.batches.filter(b => b.medicineId === id && PharmacyProducts.validBatch(b,day())).reduce((a, b) => a + b.quantity, 0);
function table(head, rows) { return rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : empty('No records yet', 'New records will appear here.'); }
const row = cells => `<tr>${cells.map(x => `<td>${x}</td>`).join('')}</tr>`;
const btn = (text, action, data = '', style = '', shortcut = buttonShortcuts[action]) => {
  const key=shortcutSettings()[shortcut];
  return `<button type="button" class="${style}" data-action="${action}" ${shortcutAttribute(key)} ${data}>${text}${key?` <kbd>${esc(key)}</kbd>`:''}</button>`;
};
const actionButton = (text, action, id, style = '') => btn(text, action, `data-id="${esc(id)}"`, style, ['medicine','party','user','master'].includes(action)?'editRecord':buttonShortcuts[action]);
const tableActions = (...controls) => `<div class="table-actions">${controls.join('')}</div>`;
async function api(path, body, {quiet = false} = {}) {
  persistWorkspace();
  if (!quiet) beginWork(body === undefined ? 'Loading store…' : path === 'action' ? `Processing ${body.action}…` : `Processing ${path}…`);
  try {
    const res = await fetch(`/api/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const data = await res.json(); if (!res.ok) {if(data.code==='LICENCE_REQUIRED')lockForLicence(data.licence);throw new Error(data.error || 'Request failed');} return data;
  } finally { if (!quiet) endWork(); }
}
const act = (action, input) => api('action', { action, input });
let licenceState=null,licencePoll=false,appVersion='',portalUrl=PharmaPortal.defaultUrl;
function versionLabel(){
  return appVersion ? `<span class="app-version"><span>App version</span> <b>${esc(appVersion)}</b></span>` : '';
}
function helpPanel(){const b=PharmaOneBrand;return `<section class="panel help-panel" data-tab-key="help"><h2>Help & support</h2><img class="product-brand-logo" src="/branding/pharma-one-logo.png" alt="Pharma One"><p class="muted">Need help with your store, activation or billing? Contact our support team.</p><div class="support-cards"><a class="support-card" href="${esc(b.links.email)}" target="_blank" rel="noopener noreferrer"><strong>Email support</strong><span>${esc(b.email)}</span><small>Open your email app</small></a><a class="support-card" href="${esc(b.links.call)}" target="_blank" rel="noopener noreferrer"><strong>Call support</strong><span>+91 ${esc(b.phone)}</span><small>Call this number</small></a><a class="support-card support-whatsapp" href="${esc(b.links.whatsapp)}" target="_blank" rel="noopener noreferrer"><strong>WhatsApp support</strong><span>+91 ${esc(b.phone)}</span><small>Open WhatsApp chat</small></a></div><p class="muted">Billing works offline. Email and WhatsApp require an internet connection.</p><div class="developer-credits"><p><span>Developed by</span><strong>${esc(b.developer)}</strong></p><p><span>Powered by</span><strong>${esc(b.poweredBy)}</strong></p></div></section>`;}
function licencePanel(){const l=licenceState;if(!l)return '';return `<section class="panel licence-panel"><div class="panel-head"><h2>Software licence</h2>${versionLabel()}</div><p class="${l.active?'notice':'error'}">${esc(l.message||(l.type==='trial'?`15-day trial · ${l.remainingDays} day(s) remaining`:l.term==='lifetime'?'Lifetime licence active':`${Number.parseInt(l.term,10)}-year licence active`))}</p><p>${l.expiresAt===null?'Validity: Lifetime':`Valid until: ${esc(formatDateTime(l.expiresAt))} IST`}</p>${l.licenseId?`<p>Licence number: ${esc(l.licenseId)}</p>`:''}<div class="actions"><a class="button primary" href="${esc(PharmaPortal.purchase(state?.settings?.portalUrl || portalUrl,l.device,state?.settings?.name,l.startedAt))}" target="_blank" rel="noopener">Buy / renew online</a></div><label>Machine ID · share this with your software provider<input type="text" readonly value="${esc(l.device)}" aria-label="Machine ID"></label><details ${l.active?'':'open'}><summary>Activate or renew licence</summary><form id="licence-activation"><label for="activation-key">Activation key</label><textarea id="activation-key" name="key" required maxlength="4096" rows="4" spellcheck="false" autocomplete="off"></textarea><p class="muted">Paste the complete key supplied for this machine. Your store data and account stay the same.</p><div id="licence-error" class="error" role="alert"></div><button class="primary" type="submit">Activate licence</button></form></details></section>`;}
function lockForLicence(value){persistWorkspace();licenceState=value;$('#modal')?.close();user=null;csrf=null;workspace=null;workspaceUser='';login(false);}
async function checkLicence(){if(licencePoll)return;licencePoll=true;try{const res=await fetch('/api/status'),s=await res.json();licenceState=s.licence;if(user&&!s.licence?.active)lockForLicence(s.licence);}catch{}finally{licencePoll=false;}}
function toast(message) { $('#toast').textContent = message; $('#toast').style.display = 'block'; clearTimeout(toast.timer); toast.timer = setTimeout(() => $('#toast').style.display = 'none', 4500); }
function modal(title, subtitle, content) {
  delete $('#dialog-content').dataset.fixedDialog;
  $('#dialog-content').innerHTML = `<h2>${esc(title)}</h2><p class="muted subtitle">${esc(subtitle)}</p><div class="error" role="alert" id="form-error"></div>${content}`;
  const invoiceHeader = $('.receipt header', $('#dialog-content'));
  if (invoiceHeader && receipt.active) invoiceHeader.insertAdjacentHTML('afterbegin', storeLogo(PharmacyPrint.resolveLogo(receipt.active.store?.logo, state.settings.logo), 'receipt-logo'));
  if(invoiceHeader&&receipt.active?.cancelled)invoiceHeader.insertAdjacentHTML('afterbegin',`<p class="notice text-red"><strong>Cancelled</strong> · ${esc(receipt.active.cancellation?.reason||'')}</p>`);
  document.body.classList.toggle('print-thermal', !!$('.receipt.thermal, .return-receipt.thermal', $('#dialog-content')));
  const returnHeader = $('.return-receipt header', $('#dialog-content'));
  if (returnHeader && returnNote.active) returnHeader.insertAdjacentHTML('afterbegin', storeLogo(PharmacyPrint.resolveLogo(returnNote.active.store?.logo, state.settings.logo), 'receipt-logo'));
  if (content.includes('<article class="receipt">') && !receipt.active?.purchaseCopy) $('.toolbar', $('#dialog-content')).insertAdjacentHTML('beforeend', btn('80 mm receipt', 'thermal'));
  if (!$('#modal').open) $('#modal').showModal();
  $('#modal').scrollTop = 0;
  if (invoiceHeader || returnHeader) { const title = $('#dialog-content > h2'); title.tabIndex = -1; title.focus({ preventScroll:true }); }
  PharmaControls.enhance();
  if ($('form', $('#modal'))) modalContext = null;
}
const formEnd = text => `<div class="toolbar">${btn('Cancel', 'close')}<button class="primary" type="submit">${esc(text)}</button></div></form>`;
async function refresh() { state = await api('state?recent=1'); ListViews.invalidate?.(); FinanceView.invalidate?.(); const saved = initializeWorkspace(); render(); await restoreWorkspaceDraft(saved); }
async function boot() {
  try {
    const status = await api('status');
    PharmacyI18n.setLanguage(status.language||'en');
    licenceState=status.licence; appVersion=status.appVersion || ''; portalUrl=status.portalUrl || PharmaPortal.defaultUrl;
    if (!status.user) return login(!status.configured);
    const session = await api('session'); user = session.user; csrf = session.csrf; await refresh();
  } catch (e) { $('#app').innerHTML = `<div class="login-wrap"><div class="login"><h1>Unable to connect</h1><p>${esc(e.message)}</p>${btn('Retry', 'retry')}</div></div>`; }
}
function login(setup = false) {
  posFocus=false;document.body.classList.remove('pos-focus','pos-page');if(posFullscreenOwned&&document.fullscreenElement){posFullscreenOwned=false;document.exitFullscreen().catch(()=>{});}
  $('#app').innerHTML = `<div class="login-wrap"><div class="login"><div class="brand"><img class="product-brand-logo" src="/branding/pharma-one-logo.png" alt="Pharma One"><small>INDIA EDITION · OFFLINE FIRST</small></div><h1>${setup ? 'Make it your store.' : 'Welcome back.'}</h1><p class="muted">${setup ? 'Create your owner account. No default password.' : 'Sign in to your medical store.'}</p><div class="error" id="login-error" role="alert"></div><form id="${setup ? 'setup' : 'login'}"><div class="fields">${setup ? field('Store name', 'store', 'text', '', 'required autocomplete="organization"') + field('Owner name', 'name', 'text', '', 'required autocomplete="name"') : ''}${field('Username', 'username', 'text', '', 'required autocomplete="username"')}${field('Password', 'password', 'password', '', `required autocomplete="${setup ? 'new-password' : 'current-password'}" ${setup ? 'minlength="12" maxlength="128"' : ''}`)}</div>${setup ? '<p class="muted">Use at least 12 characters. Keep this password safe.</p>' : ''}<button class="primary" type="submit">${setup ? 'Create store' : 'Sign in'}</button></form><p class="muted local-note">Your data stays on this computer.</p></div></div>`;
  $('.login').insertAdjacentHTML('beforeend',licencePanel());
  if(!setup)$('#login').insertAdjacentHTML('afterend',btn('Forgot password?','forgot-password','','link forgot-password-link'));
  if(licenceState&&!licenceState.active){const form=$('#login, #setup');if(form){form.hidden=true;form.querySelector('button[type="submit"]').disabled=true;}$('.login h1').textContent='Activate your software';$('.login > p').textContent='Enter a valid activation key to sign in. Your store data is preserved.';}
}
function forgotPasswordForm(){
  $('#app').innerHTML=`<div class="login-wrap"><div class="login password-recovery"><div class="brand"><img class="product-brand-logo" src="/branding/pharma-one-logo.png" alt="Pharma One"></div><h1>Reset your password</h1><p class="muted">Enter your username and the complete active licence key for this computer. Your old password is not required.</p><p class="notice">Activate a valid licence first. A trial or licence number alone cannot reset passwords. Keep your licence key private.</p><div id="recovery-error" class="error" role="alert"></div><form id="forgot-password"><div class="fields">${field('Username','username','text','','required autocomplete="username" maxlength="1000"')}<div><label for="recovery-key">Active licence key</label><textarea id="recovery-key" name="key" required maxlength="4096" rows="4" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea></div>${field('New password','password','password','','required minlength="12" maxlength="128" autocomplete="new-password"')}${field('Confirm new password','confirmPassword','password','','required minlength="12" maxlength="128" autocomplete="new-password"')}</div><p class="muted">Use 12–128 characters. Resetting signs this account out of all sessions.</p><button type="submit" class="primary">Verify licence & reset password</button></form>${btn('Back to sign in','back-to-login','','link forgot-password-link')}${licencePanel()}</div></div>`;
  $('#forgot-password [name="username"]').focus();
}
function render() {
  if(page!=='sale'&&posFocus){posFocus=false;if(posFullscreenOwned&&document.fullscreenElement){posFullscreenOwned=false;document.exitFullscreen().catch(()=>{});}}
  document.body.classList.toggle('pos-focus',posFocus);document.body.classList.toggle('pos-page',page==='sale');
  if(posFocus)PageTabs.activate('sale','billing');
  applyAppearance(); document.title=`${state.settings.name} · Pharma One`;
  const pages = Object.keys(names).filter(x => manage() || !['purchases', 'vendors', 'returns', 'reports'].includes(x));
  if (!pages.includes(page)) page = 'dashboard';
  $('#app').innerHTML = `<div class="shell top-shell ${navCompact ? 'nav-compact' : ''}"><header class="desktop-header"><div class="nav-meta"><div class="nav-brand">${storeLogo(state.settings.logo, 'store-logo') || '<img class="store-logo" src="/branding/pharma-one-icon.png" alt="Pharma One">'}<div><strong>${esc(state.settings.name)}</strong><small>Pharma One ${versionLabel()}</small></div></div><div class="nav-clock"><time id="nav-date"></time><strong><time id="nav-clock"></time> <span>IST</span></strong></div>${languagePicker('header-language')}<div class="nav-user"><span class="avatar">${esc(user.name.slice(0,1).toUpperCase())}</span><div><strong>${esc(user.name)}</strong><small>${esc(user.role)}</small></div>${btn('Sign out', 'logout')}</div></div><nav id="primary-navigation" class="primary-nav" aria-label="Main navigation">${pages.map(key => `<button type="button" data-page="${key}" class="${page === key ? 'active' : ''}" ${page === key ? 'aria-current="page"' : ''} ${shortcutAttribute(shortcutSettings()[key==='sale'?'newSale':key])}>${icon(key)}<span>${esc(label(key))}</span>${shortcutHint(key==='sale'?'newSale':key)}</button>`).join('')}</nav><button type="button" class="nav-collapse" data-action="toggle-nav" aria-label="${navCompact ? 'Show menu icons' : 'Hide menu icons'}" title="${navCompact ? 'Show menu icons' : 'Hide menu icons'}" aria-expanded="${!navCompact}" aria-controls="primary-navigation"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg></button></header><div class="workspace"><main id="main" tabindex="-1"><div class="page-head"><div><div class="eyebrow">Your pharmacy, in focus</div><h1>${esc(label(page))}</h1><p class="muted">${esc(names[page][1])}</p></div><div class="actions">${pageActions()}</div></div><div id="page-content">${pageContent()}</div></main></div></div>`;
  if(page==='settings')$('#page-content').insertAdjacentHTML('beforeend',licencePanel()+shortcutsPanel()+helpPanel());
  PageTabs.mount(page,$('#page-content')); updateClock(); ListViews.loadVisible?.(); if(page==='reports'&&!$('#finance-section')?.closest('[hidden]'))FinanceView.load?.();
  if (page === 'labels') { renderLabelPreview($('#label-design')); void loadLabelPrinters(); }
  if (settingsDirty) applyFormValues($('#settings'), workspace?.read().settingsDraft);
  history.replaceState(null, '', `#${page}`);
  measureDesktopHeader();
  if(window.ResizeObserver){posHeaderObserver?.disconnect();posHeaderObserver ||= new ResizeObserver(measureDesktopHeader);posHeaderObserver.observe($('.desktop-header'));}
}

function pageActions() {
  if(page==='sale')return btn('Keyboard shortcuts','open-shortcuts')+btn('Full-screen billing','pos-fullscreen','','primary');
  if (page === 'dashboard') return btn('New sale', 'navigate-sale', '', 'primary');
  if (page === 'inventory' && manage()) return btn('Write off stock', 'adjustment') + btn('Import products CSV','transfer-import','data-view="products"') + btn('Add stock', 'purchase') + btn('Add products', 'medicine', '', 'primary');
  if (page === 'purchases') return btn('Import purchases CSV','transfer-import','data-view="purchases"')+btn('Export CSV','transfer-export','data-view="purchases"')+btn('Add stock', 'purchase', '', 'primary');
  if (['vendors', 'customers'].includes(page)) return (manage()?btn('Import CSV','transfer-import',`data-view="${page}"`):'')+btn('Export CSV','transfer-export',`data-view="${page}"`)+btn(`Add ${page === 'vendors' ? 'vendor' : 'customer'}`, 'party', `data-type="${page === 'vendors' ? 'vendor' : 'customer'}"`, 'primary',page==='vendors'?'newVendor':'newCustomer');
  if (page === 'returns') return btn('Create return', 'return', '', 'primary');
  if (page === 'closing') return (manage() ? btn('Add expense', 'expense') : '') + btn('Close counter', 'closing', '', 'primary');
  if (page === 'reports') return btn('Export CSV', 'export');
  return '';
}
function pageContent() {
  const html = ({ dashboard, sale: saleView, inventory, purchases, vendors: () => parties('vendor'), customers: () => parties('customer'), returns: returnsView, reports, closing: closingView, labels: labelView, settings: settingsView })[page]();
  if (page === 'closing' && admin()) return html + `<section class="panel"><h2>Reopen a counter</h2><p class="muted">Admin approval is recorded with a reason. Earlier closing records are retained.</p>${table(['Date', 'Cashier', 'Status', ''], state.closings.filter(c => c.date === day()).map(c => row([esc(entryDate(c)), esc(state.users.find(u => u.id === c.actor)?.name || c.actor), c.reopened ? 'Reopened' : 'Closed', c.reopened ? esc(c.reopenReason) : actionButton('Reopen', 'reopen', c.id)])))}</section>`;
  if (page !== 'reports') return html;
  const expenses = state.meta?.overview.expenses ?? state.expenses.reduce((a, x) => a + x.amount, 0);
  const losses = state.meta?.overview.stockLosses ?? state.adjustments.reduce((a, x) => a + x.cost, 0) + state.returns.filter(r => r.type === 'sale').flatMap(r => r.items).filter(l => !l.restocked).reduce((a, l) => a + l.cost, 0);
  return html + `<section class="panel"><h2>Stock losses & operating costs</h2><p>Recorded expenses: <strong>${cash(expenses)}</strong> · Written-off / non-restocked return cost: <strong>${cash(losses)}</strong></p>${table(['Date', 'Product / lot', 'Units removed', 'Cost', 'Reason'], state.adjustments.map(a => row([esc(entryDate(a)), `${esc(findMedicine(a.medicineId)?.name)} / ${esc(state.batches.find(b => b.id === a.batchId)?.batch)}`, a.units, cash(a.cost), esc(a.reason)])))}</section>`;
}
function metric(title, value, detail) {
  const theme = /expir|loss|expense/i.test(title) ? ['rose','closing'] : /low|stock at cost/i.test(title) ? ['amber','inventory'] : /medicine|record/i.test(title) ? ['blue','inventory'] : /outstanding|balance/i.test(title) ? ['violet','vendors'] : ['teal','reports'];
  return `<div class="card metric-card metric-${theme[0]}"><div class="metric-heading"><small>${esc(title)}</small><span class="metric-symbol">${icon(theme[1])}</span></div><div class="value">${value}</div><small class="metric-detail">${esc(detail)}</small></div>`;
}
function pharmacyArtwork() {
  return `<svg class="pharmacy-art" viewBox="0 0 330 190" fill="none" aria-hidden="true"><ellipse cx="177" cy="173" rx="134" ry="10" fill="#0b6d6730"/><circle cx="262" cy="60" r="48" fill="#c1f0ed"/><circle cx="73" cy="87" r="58" fill="#ffffff70"/><rect x="91" y="38" width="170" height="129" rx="13" fill="#fff" stroke="#a5d7d2" stroke-width="2"/><path d="M84 71h184v17c0 9-13 15-22 5-9 10-21 10-31 0-9 10-22 10-31 0-10 10-22 10-31 0-10 10-22 10-31 0-10 10-23 4-23-5V71Z" fill="#21a79b"/><rect x="84" y="56" width="184" height="18" rx="6" fill="#138578"/><rect x="150" y="17" width="51" height="48" rx="11" fill="#fff" stroke="#a5d7d2" stroke-width="2"/><path d="M170 27h12v10h10v11h-10v10h-12V48h-10V37h10V27Z" fill="#0d998b"/><rect x="109" y="110" width="58" height="42" rx="5" fill="#e0f2f9"/><path d="M113 138h50" stroke="#80bfce" stroke-width="3"/><rect x="119" y="119" width="10" height="16" rx="3" fill="#32a6bd"/><path d="M121 118h6" stroke="#166c87" stroke-width="3"/><rect x="143" y="122" width="10" height="13" rx="3" fill="#f2b86b"/><path d="M145 120h6" stroke="#b46c25" stroke-width="3"/><rect x="185" y="107" width="49" height="60" rx="6" fill="#ddf2ed"/><path d="M208 111v53" stroke="#8bc8ba" stroke-width="2"/><circle cx="202" cy="139" r="2" fill="#248b7d"/><rect x="248" y="114" width="53" height="57" rx="11" fill="#f7b970"/><rect x="256" y="100" width="37" height="18" rx="5" fill="#297a92"/><rect x="257" y="131" width="35" height="23" rx="5" fill="#fff4df"/><path d="M269 135h10v14h-10zM267 140h14" stroke="#d98735" stroke-width="2"/><g transform="rotate(-20 65 143)"><rect x="29" y="129" width="74" height="29" rx="14.5" fill="#fff" stroke="#9bcfd2" stroke-width="2"/><path d="M65 130v27H43a13.5 13.5 0 0 1 0-27h22Z" fill="#5ab5d8"/><path d="m39 137 10-3" stroke="#cceffc" stroke-width="3" stroke-linecap="round"/></g><path d="m286 22 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" fill="#e9aa49"/><circle cx="50" cy="49" r="5" fill="#77c8ba"/><circle cx="307" cy="89" r="4" fill="#81c3db"/></svg>`;
}
function dashboardWelcome(billCount) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour:'numeric', hourCycle:'h23', timeZone:'Asia/Kolkata' }).format(new Date()));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return `<section class="dashboard-welcome"><div class="welcome-copy"><span class="welcome-kicker"><span class="welcome-dot"></span> YOUR DAILY STORE PULSE</span><h2>${greeting}, ${esc(user.name.split(' ')[0])}.</h2><p>Stay on top of sales, stock and upcoming expiries.</p><div class="welcome-tags"><span>${icon('sale')} ${billCount} ${billCount === 1 ? 'bill' : 'bills'} today</span><span><i aria-hidden="true"></i> Offline & ready</span></div></div>${pharmacyArtwork()}</section>`;
}
function balance(type, partyId) {
  if(state.meta?.balances?.[type])return state.meta.balances[type].find(p=>p.id===partyId)?.balance || 0;
  const party = (type === 'vendor' ? state.vendors : state.customers).find(x => x.id === partyId);
  const docs = type === 'vendor' ? state.purchases : state.sales;
  return party.opening + docs.filter(x => (type === 'vendor' ? x.vendorId : x.customerId) === partyId).reduce((a, x) => a + x.total, 0)
    - state.returns.filter(x => x.type === (type === 'vendor' ? 'purchase' : 'sale') && x.partyId === partyId).reduce((a, x) => a + x.total, 0)
    - state.payments.filter(x => x.partyType === type && x.partyId === partyId).reduce((a, x) => a + (x.direction === (type === 'vendor' ? 'out' : 'in') ? x.amount : -x.amount), 0);
}
function dashboard() {
  const sales = state.sales.filter(x => x.date === day() && !x.cancelled); const total = sales.reduce((a, x) => a + x.total, 0);
  const low = state.medicines.filter(m => m.active && available(m.id) <= m.minStock);
  const soon = state.batches.filter(b => b.quantity > 0 && b.expiry && PharmacyProducts.validBatch(b,day()) && b.expiry <= new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10));
  const expired = state.batches.filter(b => b.quantity > 0 && b.expiry && b.expiry < day());
  return `${dashboardWelcome(state.meta?.overview.todayBills ?? sales.length)}${!state.settings.address ? '<div class="notice">Welcome. Complete store settings, add medicines and a vendor, then record your first purchase to bring stock in.</div>' : ''}<div class="cards">${metric("Today's sales", cash(state.meta?.overview.todaySales ?? total), `${state.meta?.overview.todayBills ?? sales.length} bills issued today`)}${metric('Active products', state.medicines.filter(x => x.active).length, 'Search by name, salt or barcode')}${metric('Low stock', low.length, 'At or below reorder level')}${metric('Expiring in 90 days', soon.length, `${expired.length} expired batches blocked`)}</div><div class="grid"><section class="panel"><div class="panel-head"><h2>Recent sales</h2>${btn('Go to billing', 'navigate-sale', '', 'link')}</div>${salesTable(state.sales.slice(-6).reverse())}</section><section class="panel"><div class="panel-head"><h2>Stock needs attention</h2>${badge(`${low.length + expired.length} alerts`, low.length + expired.length ? 'warn' : '')}</div>${low.length || expired.length ? `<div class="status-list">${expired.slice(0, 4).map(b => `<div><span><strong>${esc(findMedicine(b.medicineId)?.name)}</strong><br><small>Batch ${esc(b.batch)} · ${esc(formatDate(b.expiry))}</small></span>${badge('Expired', 'bad')}</div>`).join('')}${low.slice(0, 5).map(m => `<div><span><strong>${esc(m.name)}</strong><br><small>Rack ${esc(m.rack || '—')}</small></span>${badge(`${available(m.id)} units left`, 'warn')}</div>`).join('')}</div>` : empty('Stock is looking healthy', 'Alerts appear when stock runs low or expires.')}</section></div><section class="panel"><div class="panel-head"><h2>Store activity</h2><small>Last 7 days · gross sales</small></div><div class="trend">${Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86400000); const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d); const value = state.meta?.overview.trend?.[date] ?? state.sales.filter(x => x.date === date).reduce((a, x) => a + x.total, 0); const max = Math.max(1, ...Object.values(state.meta?.overview.trend || {}), ...state.sales.map(x => x.total), total); return `<div class="day"><small>${cash(value)}</small><svg class="bar" viewBox="0 0 10 100" preserveAspectRatio="none" height="${Math.min(100, Math.max(3, value / max * 100))}" aria-label="${formatDate(date)}: ${esc(cash(value))}"><rect width="10" height="100" fill="currentColor"/></svg><span>${d.toLocaleDateString(uiLocale(), { weekday: 'short', timeZone: 'Asia/Kolkata' })}</span></div>`; }).join('')}</div></section>`;
}
function salesTable(docs) { return table(['Invoice', 'Customer / mobile', 'Date & time (IST)', 'Total', ''], docs.map(s => row([`<strong>${esc(s.number)}</strong><small>${esc(s.cashier)}</small>`, `${esc(s.customer.name)}<br><small>${esc(s.customer.phone || '')}</small>`, esc(entryDate(s)), cash(s.total), tableActions(s.cancelled?badge('Cancelled','bad'):'',actionButton('View / print', 'receipt', s.id, 'link'),admin()&&!s.cancelled?btn('Cancel invoice','cancel-invoice',`data-type="sale" data-id="${esc(s.id)}"`,'danger'):'')]))); }
function inventory() { return ListViews.inventory(); }

function purchases() { return ListViews.purchases(); }

function parties(type) { return ListViews.parties(type); }

function returnsView() { return ListViews.returnsView(); }

function saleView() {
  return `<div class="cart-layout"><div class="pos-focus-bar"><div><strong>Point of sale</strong><small>${esc(state.settings.name)}</small></div>${languagePicker('pos-language')}<span class="muted">Press Esc to exit</span>${btn('Exit full screen','pos-fullscreen-exit')}</div><section class="panel pos-products"><div class="panel-head"><h2>Find a product</h2>${badge('FEFO allocation')}</div><div class="pos-search-controls"><label for="pos-category">Product category</label><select id="pos-category"><option value="">All categories</option>${[...new Set(state.medicines.map(m=>m.category || 'Medicines'))].sort().map(c=>`<option value="${esc(c)}" ${c===productCategory?'selected':''}>${esc(c)}</option>`).join('')}</select><label class="visually-hidden" for="sale-search">Search or scan barcode</label><input id="sale-search" data-search="sale" placeholder="Search product, salt, category, or scan barcode + Enter${shortcutSettings().search?' ('+esc(shortcutSettings().search)+')':''}" value="${esc(query)}"><p class="muted"><small>Scan barcode + Enter to add; scan again to increase quantity. Prices follow the earliest unexpired batch.</small></p></div><div class="medicine-pick" id="medicine-results">${medicineResults()}</div></section><section class="panel pos-bill"><div class="panel-head"><h2>Current bill</h2><span id="cart-count">${badge(`${cart.length} items`)}</span></div><div id="cart-rows" class="pos-cart-rows">${cartRows()}</div><div class="pos-checkout-footer"><div class="totals"><div><span>Estimated total</span><strong id="estimate">${cash(estimate())}</strong></div><small>MRP includes tax. Final tax, batches and rounding are calculated on checkout.</small></div><div class="actions">${btn('Hold bill','hold')}${btn('Held bills','holds')}${btn('Checkout','checkout','','primary')}</div></div></section></div><section class="panel"><h2>Sales history</h2>${ListViews.sales()}</section>`;
}
function rateLabel(quote) { return quote.minRate === null ? 'No stock rate' : quote.minRate === quote.maxRate ? cash(quote.minRate) : `${cash(quote.minRate)}–${cash(quote.maxRate)}`; }
function medicineResults() {
  const medicines = state.medicines.filter(m => m.active && (!productCategory || (m.category || 'Medicines') === productCategory) && `${m.name} ${m.composition} ${m.barcode} ${m.category || 'Medicines'} ${m.manufacturer}`.toLowerCase().includes(query.toLowerCase())).slice(0, 24);
  return medicines.length ? medicines.map(m => {
    const batch = PharmacyCatalog.saleBatches(state.batches, m.id, day())[0];
    const stock = PharmacyCatalog.stockStatus(m,state.batches,day());
    return `<button class="pos-product${stock.outOfStock ? ' pos-out-of-stock' : stock.lowStock ? ' pos-low-stock' : ''}" data-action="add-cart" data-id="${m.id}" ${stock.outOfStock ? 'disabled aria-disabled="true"' : ''}><span class="pos-product-image">${imageThumb(m.image,m.name,false) || '<span class="pos-no-image">No image</span>'}</span><span class="pos-product-info"><strong>${esc(m.name)} ${esc(m.strength)}</strong><small>${esc(m.composition || m.manufacturer)}</small><span class="pos-price">${batch ? cash(batch.mrp) + ` <small>/ ${esc(PharmacyProducts.baseUnit(m))} · incl. GST</small>` : 'Out of stock'}</span>${batch && m.stripSize > 1 ? `<small>${cash(batch.mrp * m.stripSize)} / ${esc(m.packLabel || 'strip')} (${m.stripSize} ${esc(PharmacyProducts.baseUnit(m))})</small>` : ''}<small>Rack ${esc(m.rack || '—')} · ${stock.available} valid units</small>${stock.expired ? `<span class="pos-stock-alert pos-expired-alert">Expired · ${stock.expired} units blocked</span>` : ''}${stock.outOfStock ? '<span class="pos-stock-alert pos-empty-alert">Out of stock · unavailable</span>' : stock.lowStock ? `<span class="pos-stock-alert pos-low-alert">Low stock · only ${stock.available} units left</span>` : ''}${stock.nextExpiry ? `<small>Expiry: ${esc(formatDate(stock.nextExpiry))}</small>` : (!PharmacyProducts.tracksExpiry(m) ? '<small>Expiry: Not applicable</small>' : '')}${badge(m.category || 'Medicines','required')}${PharmacyProducts.isMedicine(m) ? badge(m.schedule,m.schedule === 'X' ? 'bad' : '') : ''}</span></button>`;
  }).join('') : empty('No products found','Add products and receive stock through Purchases.');
}
function cartRows() {
  return cart.length ? `<div class="cart-row muted"><span>Product / rate / amount</span><span>Qty</span><span>Unit</span><span>Disc %</span><span></span></div>${cart.map((x,i) => {
    const m = findMedicine(x.medicineId), quote = PharmacyCatalog.quoteLine(m,state.batches,x,day());
    return `<div class="cart-row"><div><strong>${esc(m.name)}</strong><div class="cart-pricing" data-pricing="${i}">${cartPricing(x,quote)}</div></div><input aria-label="Quantity for ${esc(m.name)}" type="number" min="1" step="1" value="${x.quantity}" data-cart="quantity" data-index="${i}"><select aria-label="Unit for ${esc(m.name)}" data-cart="unit" data-index="${i}">${PharmacyProducts.options(m).map(([u,label]) => `<option value="${u}" ${u === x.unit ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select><input aria-label="Discount percent for ${esc(m.name)}" type="number" min="0" max="${PharmacyConfiguration.preferences(state.settings).maxDiscountPercent}" value="${x.discount}" data-cart="discount" data-index="${i}">${btn('×','remove-cart',`data-index="${i}" aria-label="Remove ${esc(m.name)}"`)}</div>`;
  }).join('')}` : empty('Ready for your next customer','Choose a product to begin.');
}
function cartPricing(line,quote) { return `<small>Rate ${rateLabel(quote)} / ${esc(PharmacyProducts.label(findMedicine(line.medicineId),line.unit))}</small><small class="cart-amount">Amount ${cash(quote.total)}</small>${quote.missing > 0 ? '<small class="text-red">Insufficient stock</small>' : ''}`; }
function addCartItem(medicine) {
  cart = PharmacyCatalog.addSaleItem(cart,medicine,state.batches,day()); pendingId = uid();
  $('#cart-rows').innerHTML = cartRows(); $('#estimate').textContent = cash(estimate());
  $('#cart-count').innerHTML = badge(`${cart.length} items`); persistWorkspace();
}
function estimate() { let total = 0; const stock = state.batches.map(b => ({ ...b })); for (const line of cart) { const m = findMedicine(line.medicineId); let remaining = line.quantity * PharmacyProducts.conversion(m,line.unit); for (const b of stock.filter(b => b.medicineId === m.id && PharmacyProducts.validBatch(b,day())).sort(PharmacyProducts.compareBatches)) { const n = Math.min(remaining, b.quantity); total += Math.round(Math.round(n * b.mrp) * (1 - line.discount / 100)); remaining -= n; b.quantity -= n; if (!remaining) break; } } return PharmacyConfiguration.preferences(state.settings).rounding==='none'?total:Math.round(total/100)*100; }
function reports() {
  const gross = state.meta?.overview.gross ?? state.sales.reduce((a,s)=>a+s.total,0); const refunds = state.meta?.overview.returned ?? state.returns.filter(r=>r.type==='sale').reduce((a,r)=>a+r.total,0);
  const margin = state.meta?.overview.margin ?? state.sales.flatMap(s => s.items).reduce((a, l) => a + l.taxable - l.cost, 0) - state.returns.filter(r => r.type === 'sale').reduce((a, r) => a + r.items.reduce((v, line) => { const old = state.sales.find(s => s.id === r.documentId).items.find(x => x.id === line.originalLineId); return v + (old.taxable - old.cost) * line.units / old.units; }, 0), 0);
  return `${FinanceView.render()}<h2>All-time store totals</h2><div class="cards">${metric('Net sales', cash(gross - refunds), 'Gross invoices less return credits')}${metric('Gross margin', cash(margin), 'Excludes tax; before expenses / stock write-offs')}${metric('Stock at cost', cash(state.batches.reduce((a, b) => a + b.cost * b.quantity, 0)), 'Includes expired stock until returned')}${metric('Expenses', cash(state.meta?.overview.expenses ?? state.expenses.reduce((a,e)=>a+e.amount,0)), 'Recorded operating expenses')}</div><section class="panel"><div class="panel-head"><h2>Sales register</h2>${btn('Export sales CSV', 'export')}</div>${ListViews.sales()}</section><section class="panel"><h2>Prescription register · Schedule H / H1</h2><p class="muted">Recent invoices shown here; use the export for the full prescription history.</p><div class="panel-head"><small>Retain prescription references and original records according to applicable requirements.</small>${btn('Export prescription CSV', 'export-prescriptions')}</div>${table(['Date / bill', 'Patient', 'Prescriber / address', 'Product / lot', 'Quantity', 'Reference'], state.sales.filter(s => s.prescription).flatMap(s => s.items.filter(i => i.schedule !== 'OTC').map(i => row([`${esc(entryDate(s))}<br>${esc(s.number)}`, esc(s.prescription.patient), `${esc(s.prescription.doctor)}<br>${esc(s.prescription.address)}`, `${esc(i.name)} / ${esc(i.batch)} ${badge(i.schedule)}`, `${i.units} ${esc(i.baseUnit || 'tablet')}`, esc(s.prescription.reference)]))))}</section><section class="panel"><h2>Audit trail</h2>${table(['Time', 'User', 'Action', 'Record'], state.audit.slice(-100).reverse().map(a => row([esc(formatDateTime(a.at)), esc(a.user), esc(a.action), esc(a.summary || a.record)])))}</section>`;
}
function closingView() { return `<div class="grid"><section class="panel"><h2>Recent counter closing records</h2>${table(['Date', 'Opening', 'Expected cash', 'Counted', 'Difference'], [...state.closings].reverse().map(c => row([esc(entryDate(c)), cash(c.opening), cash(c.expected), cash(c.counted), `<span class="${c.difference ? 'text-red' : ''}">${cash(c.difference)}</span>`])))}</section><section class="panel"><h2>Recent expenses</h2>${table(['Date', 'Description', 'Mode', 'Amount'], [...state.expenses].reverse().map(e => row([esc(entryDate(e)), esc(e.description), esc(e.mode), cash(e.amount)])))}</section></div><section class="panel"><h2>Payment register</h2>${ListViews.shell('payments')}</section>`; }
function settingsView() {
  const s = state.settings;
  return `${admin() ? `<section class="panel settings-panel"><h2>Store identity & invoices</h2><form id="settings"><div class="error" id="settings-error" role="alert"></div>${settingsSection('Store profile', `${imageEditor('logoData', 'clearLogo', s.logo, 'Store logo')}<div class="fields three">${field('Store name', 'name', 'text', s.name, 'required')}${field('Phone', 'phone', 'text', s.phone, 'required')}${field('Drug licence number(s)', 'drugLicense', 'text', s.drugLicense, 'required')}${field('Store address', 'address', 'text', s.address, 'required')}${field('GSTIN', 'gstin', 'text', s.gstin, 'maxlength="15"')}${field('State code (two digits)', 'stateCode', 'text', s.stateCode, 'required pattern="[0-9]{2}"')}</div>`,true)}${settingsSection('Invoice & tax', `<div class="fields three">${field('Invoice prefix (1–4 characters)', 'invoicePrefix', 'text', s.invoicePrefix, 'required maxlength="4"')}${select('Default invoice print size', 'printFormat', [['a4','A4 invoice'],['80mm','80 mm thermal receipt']], s.printFormat || 'a4')}${select('Interface language', 'language', [['en', 'English'], ['hi', 'हिन्दी (पूरा सॉफ्टवेयर)']], s.language)}${field('Receipt footer', 'footer', 'text', s.footer)}<label><input type="checkbox" name="gstRegistered" ${s.gstRegistered ? 'checked' : ''}>GST registered · charge GST</label></div>`)}${invoicePrintSettings(s)}${customizationFields(s)}<div class="settings-actions"><button class="primary" type="submit">Save store settings</button></div></form></section><section class="panel"><div class="panel-head"><h2>Staff access</h2>${btn('Add staff', 'user', '', 'primary')}</div>${table(['Name', 'Username', 'Role', 'Status', ''], state.users.map(u => row([esc(u.name), esc(u.username), badge(u.role), u.active ? 'Active' : 'Disabled', tableActions(actionButton('Edit', 'user', u.id, 'link'),u.id!==user.id?btn('Delete','delete-staff',`data-id="${esc(u.id)}"`,'danger'):'')])))}</section><section class="panel"><h2>Backups & recovery</h2><div class="actions">${btn('System health','system-health')}${btn('Verify backup recovery','recovery-test')}</div><div id="system-health-result" class="notice" hidden></div><p class="muted">Automatic backups follow your configured interval while the application is open. Backups contain customer and prescription data; keep downloaded copies in a protected location.</p><div class="actions">${btn('Download backup', 'backup', '', 'primary')}${btn('Restore backup…', 'restore')}</div></section>` : ''}<section class="panel"><h2>Your account</h2><p>${esc(user.username)} · ${esc(user.role)}</p>${btn('Change password', 'password')}<form id="session-preference" class="session-option"><label><input type="checkbox" name="enabled" ${state.keepSignedIn?'checked':''}>Keep me signed in on this device (90 days)</label><p class="muted">Off: sign in for each new session. Sign out, password changes and licence expiry end remembered access.</p><button type="submit">Save login preference</button></form></section>`;
}

function partyForm(type,id='') {
 const p=(type==='vendor'?state.vendors:state.customers).find(r=>r.id===id)||{};
 modal((id?'Edit ':'Add ')+type,'Contact details can be updated. Opening balances remain fixed after creation.',`<form id="party"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="type" value="${type}"><div class="fields">${field('Name','name','text',p.name,'required')}${field(type==='customer'?'Mobile number':'Phone','phone','tel',p.phone,type==='customer'?'required':'')}${field('Address','address','text',p.address)}${field('GSTIN (optional)','gstin','text',p.gstin)}${type==='vendor'?field('Drug licence','drugLicense','text',p.drugLicense):''}${field('Opening outstanding ₹','opening','number',(p.opening||0)/100,id?'readonly':'min="0" step="0.01"')}</div>${formEnd('Save '+type)}</form>`);
}
function customerSuggestions(value) {
  const q = value.trim().toLowerCase(), digits = value.replace(/\D/g,'');
  if (!q) return '';
  const matches = state.customers.filter(c => !c.archived && (c.name.toLowerCase().includes(q) || (digits && c.phone?.replace(/\D/g,'').includes(digits)))).slice(0,8);
  return matches.map(c => `<button type="button" data-action="checkout-customer" data-id="${esc(c.id)}"><strong>${esc(c.name)}</strong><small>${esc(c.phone || 'No mobile number')}</small></button>`).join('') + `<button type="button" data-action="checkout-new">+ Add new customer here</button>`;
}
function checkoutForm() {
  if (!cart.length) return toast('Add products to the bill first.');
  const requiresRx = cart.some(x => { const m=findMedicine(x.medicineId); return PharmacyProducts.isMedicine(m) && m.schedule !== 'OTC'; });
  modal('Complete sale','Find a customer or enter a new walk-in customer. Save bill to open the print preview.', `<form id="checkout"><div class="checkout-payable"><span>Amount payable</span><strong>${cash(estimate())}</strong><small>Includes tax · final stock and rounding checked on save</small></div><input type="hidden" name="customerId" value=""><p id="customer-selected" class="muted">New walk-in customer · name and mobile required</p><div class="fields customer-inline-search" id="checkout-new-fields">${field('Customer name', 'customerName','text','','required autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="customer-suggestions" aria-expanded="false"')}${field('Mobile number','customerPhone','tel','','required autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="customer-suggestions" aria-expanded="false"')}</div><div id="customer-suggestions" class="customer-suggestions" role="listbox"></div><div class="fields">${select('Payment method','paymentMode',[...modes,...(PharmacyConfiguration.preferences(state.settings).allowCredit?[['Credit','Credit / udhaar']]:[])],PharmacyConfiguration.preferences(state.settings).defaultPaymentMode)}${field('Payment reference (optional)','reference')}</div><details class="checkout-details"><summary>Place of supply</summary>${field('State code','stateCode','text',state.settings.stateCode,'required pattern="[0-9]{2}"')}</details>${requiresRx ? `<div class="fields">${field('Patient name','patient','text','','required')}${field('Prescriber name','doctor','text','','required')}${field('Prescriber address','address','text','','required')}${field('Prescription reference','rxReference','text','','required')}</div>` : ''}${formEnd('Save bill & open print')}`);
}
async function openInvoice(doc) {
  if(!doc)return toast('Invoice not found.');
  if(!Array.isArray(doc.paymentDetails)){const result=await api(`records?view=sales&id=${encodeURIComponent(doc.id)}&size=1`);if(result.rows[0]){doc=result.rows[0];cacheRecords('sales',[doc]);}}
  if (state.settings.printFormat === '80mm') thermalReceipt(doc); else receipt(doc);
}
function invoiceSettlement(doc) {
  const details=(doc.paymentDetails||[]).filter(p=>p.amount>0),modes=details.map(p=>esc(p.mode)+' · '+cash(p.amount));
  if(doc.due>0)modes.push('Credit / Udhaar · '+cash(doc.due));
  const references=details.filter(p=>p.reference).map(p=>esc(p.mode)+': '+esc(p.reference));
  return '<section class="invoice-settlement"><p><strong>Amount in words:</strong><br>'+esc(state.settings.language==='hi'?PharmacyI18n.amountInWords(doc.total):PharmacyPrint.amountInWords(doc.total))+'</p><p><strong>Payment mode:</strong><br>'+(modes.join('<br>')||(doc.paid>0?'Not recorded':'No payment required'))+'</p>'+(references.length?'<p><strong>Payment reference:</strong><br>'+references.join('<br>')+'</p>':'')+'</section>';
}
function printActions(){
  return window.pharmaPrint
    ? btn('Save PDF','save-invoice-pdf')+btn('Print','print','','primary')
    : btn('Print / Save PDF','print','','primary');
}
function invoiceExtras(doc, type) {
  const code = PrintCodes.billCode(type,doc.number);
  const config = doc.store?.invoiceOptions ?? state.settings.invoiceOptions ?? {};
  const pay = type === 'sale' && config.upiEnabled && !doc.cancelled;
  const terms = type === 'sale' && config.termsEnabled && config.terms;
  const qr = pay ? PrintCodes.qr(PrintCodes.upiLink(config,doc.store.name,doc.due > 0 ? doc.due : doc.total)) : null;
  return `<div class="invoice-extras">${terms ? `<section class="bill-terms"><strong>Terms &amp; conditions</strong><div data-no-translate>${esc(config.terms)}</div></section>` : ''}
    <div class="invoice-codes">${code ? `<figure><img class="invoice-barcode" src="${PrintCodes.barcode(code).src}" alt="Bill barcode"><figcaption data-no-translate>${esc(doc.number)}</figcaption></figure>` : ''}
    ${qr ? `<figure><img class="invoice-qr" src="${qr.src}" alt="UPI payment QR"><figcaption>${doc.due > 0 ? 'Scan to pay via UPI' : 'Merchant UPI · Paid at billing'}</figcaption><small data-no-translate>${esc(config.upiId)}</small></figure>` : ''}</div></div>`;
}
function purchaseReceipt(doc, format) {
  if (!doc) return toast('Purchase invoice not found.');
  const s = state.settings, vendor = state.vendors.find(x=>x.id===doc.vendorId);
  receipt.active = {...doc, store:s, purchaseCopy:true};
  const thermal = format === '80mm';
  const columns = thermal ? ['Product / lot','Qty','Total'] : ['Product','Lot / expiry','Units incl. free','Taxable','GST','Total'];
  const lines = doc.items.map(l=>{
    const lot = `${esc(l.batch)}<br>${l.expiry ? esc(formatDate(l.expiry)) : 'No expiry'}`;
    return row(thermal ? [`<strong>${esc(l.name)}</strong>${lot}`,l.units,cash(l.total)] : [esc(l.name),lot,l.units,cash(l.taxable),cash(l.tax),cash(l.total)]);
  });
  const target = `data-id="${esc(doc.id)}"`;
  modal(doc.number, `Print preview · ${thermal?'80 mm':'A4'}`, `<article class="receipt${thermal?' thermal':''}"><header><h2>${esc(s.name)}</h2><div>${esc(s.address)}</div><h3>PURCHASE RECORD</h3></header>
    <p><strong>${esc(doc.number)}</strong><br>Supplier invoice: ${esc(doc.invoice)}<br>${esc(vendor?.name || '')}<br>Invoice date: ${esc(formatDate(doc.date))} · Entered: ${esc(entryDate(doc))}</p>
    ${table(columns,lines)}<div class="totals"><div class="grand"><span>Total</span><span>${cash(doc.total)}</span></div></div>${invoiceExtras(doc,'purchase')}</article>
    <div class="toolbar">${btn('Close','close')}${thermal?btn('A4 invoice','purchase-a4',target):btn('80 mm receipt','purchase-thermal',target)}${printActions()}</div>`);
}
function heldBillsView() {
  modal('Held bills','Resume a bill or delete a saved bill.',table(['Name','Saved',''],state.holds.map(held=>row([
    esc(held.name),esc(formatDateTime(held.date)),
    tableActions(actionButton('Resume','resume',held.id),actionButton('Delete','delete-hold',held.id,'danger'))
  ])))+`<div class="toolbar">${btn('Close','close')}</div>`);
}
function deleteHeldBill(id) {
  const held=state.holds.find(item=>item.id===id);
  if(!held)return toast('Held bill not found.');
  modal('Delete held bill','Remove this saved bill from Held bills?',`<form id="delete-hold"><input type="hidden" name="id" value="${esc(held.id)}"><p><strong>${esc(held.name)}</strong> · ${esc(formatDateTime(held.date))}</p><div class="toolbar">${btn('Cancel','holds')}<button type="submit" class="danger">Delete held bill</button></div></form>`);
}
function receipt(doc) {
  receipt.active = doc;
  const s = doc.store;
  modal(doc.number, 'Print preview · A4', `<article class="receipt"><header><h2>${esc(s.name)}</h2><div>${esc(s.address)}</div><div>Phone: ${esc(s.phone)} · Drug licence: ${esc(s.drugLicense)}</div>${s.gstin ? `<div>GSTIN: ${esc(s.gstin)}</div>` : ''}<h3>${s.gstRegistered ? 'TAX INVOICE' : 'SALE INVOICE'}</h3></header><div class="fields"><div><strong>Invoice: ${esc(doc.number)}</strong><br>Date: ${esc(entryDate(doc))}<br>Cashier: ${esc(doc.cashier)}</div><div><strong>${esc(doc.customer.name)}</strong><br>${doc.customer.phone ? `Mobile: ${esc(doc.customer.phone)}<br>` : ''}${esc(doc.customer.address || '')}<br>${doc.customer.gstin ? `GSTIN: ${esc(doc.customer.gstin)}<br>` : ''}Place of supply: ${esc(doc.stateCode)}</div></div>${table(['Product / HSN', 'Batch / expiry', 'Qty', 'MRP/unit', 'Disc %', 'Taxable', 'GST %', 'CGST', 'SGST', 'IGST', 'Total'], doc.items.map(i => row([`${esc(i.name)}<br>${esc(i.hsn)}`, `${esc(i.batch)}<br>${i.expiry ? esc(formatDate(i.expiry)) : 'No expiry'}`, `${i.units} ${esc(i.baseUnit || 'tablet')}`, cash(i.mrp), i.discount, cash(i.taxable), i.gst, cash(i.cgst), cash(i.sgst), cash(i.igst), cash(i.total)])))}<div class="totals"><div><span>Taxable value</span><strong>${cash(doc.taxable)}</strong></div><div><span>CGST / SGST / IGST</span><span>${cash(doc.cgst)} / ${cash(doc.sgst)} / ${cash(doc.igst)}</span></div><div><span>Round off</span><span>${cash(doc.roundOff)}</span></div><div class="grand"><span>Total</span><span>${cash(doc.total)}</span></div><div><span>Paid at billing</span><span>${cash(doc.paid)}</span></div><div><span>Credit at billing</span><span>${cash(doc.due)}</span></div></div>${doc.prescription ? `<p>Patient: ${esc(doc.prescription.patient)} · Prescriber: ${esc(doc.prescription.doctor)} · Rx: ${esc(doc.prescription.reference)}</p>` : ''}${invoiceSettlement(doc)}${invoiceExtras(doc,'sale')}<footer><p>${esc(s.footer)}</p><p>Authorised signatory: __________________</p></footer></article><div class="toolbar">${btn('Close', 'close')}${printActions()}</div>`);
}
function thermalReceipt(doc) {
  receipt.active = doc;
  modal(`${doc.number} · thermal`, 'Print preview · 80 mm', `<article class="receipt thermal"><header><h2>${esc(doc.store.name)}</h2><p>${esc(doc.store.address)}<br>Phone: ${esc(doc.store.phone)}<br>DL: ${esc(doc.store.drugLicense)}${doc.store.gstin ? `<br>GSTIN: ${esc(doc.store.gstin)}` : ''}</p><strong>${doc.store.gstRegistered ? 'TAX INVOICE' : 'SALE INVOICE'}</strong></header><p><strong>${esc(doc.number)}</strong><br>${esc(entryDate(doc))} · ${esc(doc.cashier)}<br>${esc(doc.customer.name)}<br>${doc.customer.phone ? `Mobile: ${esc(doc.customer.phone)}<br>` : ''}Place of supply: ${esc(doc.stateCode)}</p>${table(['Product / lot', 'Qty', 'Amount'], doc.items.map(i => row([`<strong>${esc(i.name)}</strong>${esc(i.batch)} · ${i.expiry ? esc(formatDate(i.expiry)) : 'No expiry'}<br>HSN ${esc(i.hsn)} · GST ${i.gst}%<br>MRP/unit ${cash(i.mrp)} · Disc ${i.discount}%`, `${i.units} ${esc(i.baseUnit || 'tablet')}`, cash(i.total)])))}<div class="totals"><div><span>Taxable</span><span>${cash(doc.taxable)}</span></div><div><span>CGST</span><span>${cash(doc.cgst)}</span></div><div><span>SGST</span><span>${cash(doc.sgst)}</span></div><div><span>IGST</span><span>${cash(doc.igst)}</span></div><div><span>Round off</span><span>${cash(doc.roundOff)}</span></div><div class="grand"><span>Total</span><span>${cash(doc.total)}</span></div><div><span>Paid / credit</span><span>${cash(doc.paid)} / ${cash(doc.due)}</span></div></div>${invoiceSettlement(doc)}${invoiceExtras(doc,'sale')}<footer>${esc(doc.store.footer)}<p>Authorised signatory: __________</p></footer></article><div class="toolbar">${btn('Close', 'close')}${btn('A4 invoice', 'a4')}${printActions()}</div>`);
}
function returnNote(doc, format = state.settings.printFormat || 'a4') {
  if (!doc) return toast('Return note not found.');
  returnNote.active = doc;
  const thermal = format === '80mm';
  const headers = thermal ? ['Product / lot','Qty','Credit'] : ['Product / lot','Units','Taxable','GST %','Credit amount'];
  const items = doc.items.map(l => row(thermal ? [`<strong>${esc(l.name)}</strong>${esc(l.batch)}<br>HSN ${esc(l.hsn)} · GST ${l.gst}%<br>Taxable ${cash(l.taxable)}`,l.units,cash(l.total)] : [`${esc(l.name)} / ${esc(l.batch)}<br>HSN ${esc(l.hsn)}`,l.units,cash(l.taxable),l.gst,cash(l.total)]));
  modal(`${doc.number} · ${thermal ? '80 mm' : 'A4'}`,`Print preview · ${thermal ? '80 mm' : 'A4'}`, `<article class="return-receipt${thermal ? ' thermal' : ''}"><header><h2>${esc(doc.store.name)}</h2><p>${esc(doc.store.address)}<br>GSTIN: ${esc(doc.store.gstin || 'Unregistered')} · DL: ${esc(doc.store.drugLicense)}</p><h3>${doc.type === 'sale' ? 'SALES RETURN / CREDIT NOTE' : 'PURCHASE RETURN / DEBIT NOTE'}</h3></header><p><strong>${esc(doc.number)}</strong> · ${esc(entryDate(doc))}<br>Original invoice: ${esc(doc.originalNumber)} · ${esc(formatDate(doc.originalDate))}<br>${esc(doc.customer?.name || '')}${doc.customer?.phone ? ` · ${esc(doc.customer.phone)}` : ''}<br>Reason: ${esc(doc.reason)}</p>${table(headers,items)}<div class="totals"><div class="grand"><span>Total credit</span><span>${cash(doc.total)}</span></div></div><p>Authorised signatory: __________________</p></article><div class="toolbar return-print-toolbar">${btn('Close','close')}<div role="group" aria-label="Return print format">${btn('A4','return-a4',`data-id="${esc(doc.id)}" aria-pressed="${!thermal}"`,!thermal ? 'format-selected' : '')}${btn('80 mm','return-thermal',`data-id="${esc(doc.id)}" aria-pressed="${thermal}"`,thermal ? 'format-selected' : '')}</div>${printActions()}</div>`);
}
async function ledger(type,id) {
  const result=await api(`ledger?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`),p=result.party;
  const lines=result.docs.map(x=>({date:x.date,at:x.at,ref:x.number,debit:x.total,credit:0}));
  result.returns.forEach(x=>lines.push({date:x.date,at:x.at,ref:x.number,debit:0,credit:x.total}));
  result.payments.forEach(x=>{const normal=x.direction===(type==='vendor'?'out':'in');lines.push({date:x.date,at:x.at,ref:`${x.mode} · ${x.reference || 'Payment'}`,debit:normal?0:x.amount,credit:normal?x.amount:0});});
  modal(`${p.name} · ledger`,`Opening: ${cash(p.opening)} · Current balance: ${cash(result.balance)}`,table(['Date & time (IST)','Reference','Invoice / debit','Payment / credit'],lines.sort((a,b)=>(a.at||a.date).localeCompare(b.at||b.date)).map(x=>row([esc(entryDate(x)),esc(x.ref),cash(x.debit),cash(x.credit)])))+`<div class="toolbar">${btn('Close','close')}</div>`);
}
function paymentForm(type, id) { const value = balance(type, id); if (!value) return toast('This account has no outstanding balance.'); modal('Record payment', `Balance: ${cash(value)}. ${value < 0 ? 'This settles a return credit / refund.' : type === 'vendor' ? 'Payment to supplier.' : 'Collection from customer.'}`, `<form id="payment"><input type="hidden" name="partyId" value="${id}"><input type="hidden" name="partyType" value="${type}"><div class="fields">${field('Amount ₹', 'amount', 'number', Math.abs(value) / 100, `required min="0.01" max="${Math.abs(value) / 100}" step="0.01"`)}${select('Mode', 'mode', modes)}${field('Reference', 'reference')}</div>${formEnd('Record payment')}`); }
function closeInvoiceOptions() { clearTimeout(invoiceSearchTimer); invoiceSearchTicket++; const list = $('#return-invoice-options'); if (list) list.hidden = true; $('#return-invoice-search')?.setAttribute('aria-expanded','false'); $('#return-invoice-search')?.removeAttribute('aria-activedescendant'); }
let invoiceSearchTicket=0, invoiceSearchTimer;
async function invoiceOptions() {
  const input = $('#return-invoice-search'), list = $('#return-invoice-options'), type = $('#return [name="type"]').value;
  clearTimeout(invoiceSearchTimer);
  const ticket=++invoiceSearchTicket;let docs,total;
  if(state.meta?.recent){list.hidden=false;list.innerHTML='<p role="status">Searching invoices…</p>';input.setAttribute('aria-expanded','true');try{const result=await api(`invoices?type=${type}&q=${encodeURIComponent(input.value)}`, undefined, {quiet:true});if(ticket!==invoiceSearchTicket||!$('#return-invoice-search'))return;docs=result.rows;total=result.total;cacheRecords(type==='sale'?'sales':'purchases',docs);}catch(e){if(ticket===invoiceSearchTicket&&input.isConnected){list.replaceChildren();toast(e.message);}return;}}else{docs=PharmacyReports.findInvoices(state,type,input.value);total=docs.length;}
  list.innerHTML = docs.slice(0,12).map((doc,i) => { const party = PharmacyReports.invoiceParty(state,doc,type), valid = !doc.cancelled && doc.items.some(l => l.units > (l.returned || 0)); return `<button type="button" role="option" aria-selected="false" tabindex="-1" id="invoice-option-${i}" data-action="select-return-invoice" data-id="${esc(doc.id)}" data-number="${esc(doc.number)}" data-supplier-number="${esc(doc.invoice || '')}" ${valid ? '' : 'disabled'}><strong>${esc(doc.number)} · ${cash(doc.total)}</strong><small>${type === 'purchase' ? `Supplier bill ${esc(doc.invoice)} · ` : ''}${esc(party.name || 'Walk-in')} · ${esc(party.phone || 'No mobile')} · ${esc(entryDate(doc))}${doc.cancelled ? ' · Cancelled' : valid ? '' : ' · Fully returned'}</small></button>`; }).join('') + `<p role="status">${docs.length ? `Showing ${Math.min(12,docs.length)} of ${total} matches. Type more to narrow the list.` : 'No matching invoice found.'}</p>`;
  list.hidden = false; input.setAttribute('aria-expanded','true'); input.removeAttribute('aria-activedescendant');
}
async function invoiceKeys(event) {
  if (event.target.id !== 'return-invoice-search') return false;
  if (event.key === 'Escape' && !$('#return-invoice-options').hidden) { event.preventDefault(); event.stopPropagation(); closeInvoiceOptions(); return true; }
  if (!['ArrowDown','ArrowUp','Enter'].includes(event.key)) return false;
  event.preventDefault();
  const input = event.target;
  if (event.key === 'Enter') {
    const form = input.form;
    const value = input.value.trim();
    if (!value || (form.elements.documentId.value && $('#return-invoice-options').hidden)) return true;
    const highlighted = $('#return-invoice-options:not([hidden]) [aria-selected="true"]:not(:disabled)');
    if (highlighted) { highlighted.click(); return true; }
    const scan = PrintCodes.parseBillCode(value);
    if (scan) {
      form.elements.type.value = scan.type;
      input.value = scan.number;
    }
    await invoiceOptions();
    if (!input.isConnected || input.value.trim() !== (scan?.number || value)) return true;
    const number = input.value.trim().toLowerCase();
    const options = $$('#return-invoice-options button:not(:disabled)');
    const exact = options.filter(option => option.dataset.number.toLowerCase() === number || (!scan && option.dataset.supplierNumber.toLowerCase() === number));
    if (exact.length === 1) exact[0].click();
    else if (!scan && exact.length === 0 && options.length === 1) options[0].click();
    return true;
  }
  if ($('#return-invoice-options').hidden) await invoiceOptions();
  const options = $$('#return-invoice-options button:not(:disabled)'); if (!options.length) return true;
  let selected = options.findIndex(b => b.getAttribute('aria-selected') === 'true');
  selected = selected < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1) : (selected + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
  options.forEach((b,i) => b.setAttribute('aria-selected',String(i === selected)));
  event.target.setAttribute('aria-activedescendant',options[selected].id); options[selected].scrollIntoView({block:'nearest'}); return true;
}
document.addEventListener('focusin', event => { if (event.target.id === 'return-invoice-search') invoiceOptions(); });
document.addEventListener('click', event => { if ($('#return-invoice-options') && !event.target.closest('#return-invoice-options') && event.target.id !== 'return-invoice-search') closeInvoiceOptions(); });
function returnForm() {
  modal('Create return', 'Quantities are in base units (tablets). Returns cannot exceed original quantities. Expired/damaged customer returns should not be restocked.', `<form id="return"><div class="fields">${select('Return type', 'type', [['sale', 'Customer sales return'], ['purchase', 'Supplier purchase return']])}<div><label for="return-invoice-search">Original invoice · scan or search</label><input id="return-invoice-search" name="invoiceSearch" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="return-invoice-options" autocomplete="off" placeholder="Scan bill barcode or search number, name or mobile"><input type="hidden" name="documentId"><div id="return-invoice-options" role="listbox" aria-label="Matching invoices" class="invoice-options" hidden></div><small id="return-invoice-selected">Choose an invoice before entering return quantities.</small></div>${field('Reason', 'reason', 'text', '', 'required')}${select('Walk-in refund mode', 'mode', modes)}<label><input type="checkbox" name="restock">Restock sale return after inspection</label></div><div id="return-lines"></div>${formEnd('Create return note')}`);
}
function returnLines() { const type = $('#return [name="type"]').value; const doc = (type === 'sale' ? state.sales : state.purchases).find(x => x.id === $('#return [name="documentId"]').value); $('#return-invoice-selected').textContent = doc ? `${doc.number} · ${PharmacyReports.invoiceParty(state,doc,type).name || 'Walk-in'} · ${entryDate(doc)} · ${cash(doc.total)}` : 'Choose an invoice before entering return quantities.'; $('#return-lines').innerHTML = doc ? table(['Medicine', 'Remaining returnable', 'Return base units'], doc.items.map(l => row([`${esc(l.name)}<br>${esc(l.batch)} · ${esc(l.baseUnit || 'tablet')}`, l.units - l.returned, `<input aria-label="Return quantity for ${esc(l.name)}" data-return-line="${type === 'sale' ? l.id : l.batchId}" type="number" min="0" max="${l.units - l.returned}" step="1" value="0">`]))) : ''; }
function userForm(id) { const u = state.users.find(x => x.id === id) || { active: true, role: 'cashier' }; modal(id ? 'Edit staff account' : 'Add staff account', 'Cashiers bill and collect customer payments. Managers handle purchases, returns and reports. Admins manage access and recovery.', `<form id="user"><input type="hidden" name="id" value="${id || ''}"><div class="fields">${field('Full name', 'name', 'text', u.name, 'required')}${field('Username', 'username', 'text', u.username, 'required')}${select('Role', 'role', ['cashier', 'manager', 'admin'].map(x => [x, x]), u.role)}${field(id ? 'New password (leave blank to keep)' : 'Password', 'password', 'password', '', `${id ? '' : 'required'} minlength="12" maxlength="128" autocomplete="new-password"`)}<label><input type="checkbox" name="active" ${u.active ? 'checked' : ''}>Account active</label></div>${formEnd('Save staff account')}`); }
function download(name, content, type = 'text/plain') { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function csv(rows) { return rows.map(row => row.map(v => { let value = String(v ?? ''); if (/^[=+@\-\t\r]/.test(value)) value = `'${value}`; return `"${value.replace(/"/g, '""')}"`; }).join(',')).join('\r\n'); }
const medicineColumns = PharmacyTransfers.schemas.products.columns;
document.addEventListener('click', async event => {
  const nav = event.target.closest('[data-page]'); if (nav) { persistWorkspace(); page = nav.dataset.page; render(); window.scrollTo(0, Math.max(0, Number(scrollPositions[page]) || 0)); persistWorkspace(); return; }
  const b = event.target.closest('[data-action]'); if (!b) return;
  const { action, id, type, index } = b.dataset;
  if (restorableViews.has(action)) modalContext = { action, id: id || receipt.active?.id || '', type: type || '', image: b.dataset.image || '', title: b.dataset.title || '' };
  const exporting = ['backup','export','export-prescriptions','export-medicines','transfer-export'].includes(action);
  try {
    if (exporting) { b.disabled = true; beginWork(action === 'backup' ? 'Preparing backup…' : 'Preparing export…', state.sales.length > 500 || state.medicines.length > 500); await paint(); }
    switch (action) {
      case 'forgot-password': forgotPasswordForm();break;
      case 'back-to-login': login();break;
      case 'record-manage': {const collection={product:'medicines',customer:'customers',vendor:'vendors'}[type],record=state[collection]?.find(r=>r.id===id);if(!record)return;modal(b.dataset.operation==='delete'?'Delete record':b.dataset.operation==='archive'?'Archive record':'Restore record','Only unused records can be deleted. Records with transaction history must be archived.',`<form id="manage-record"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="type" value="${esc(type)}"><input type="hidden" name="operation" value="${esc(b.dataset.operation)}"><p><strong>${esc(record.name)}</strong></p>${field('Reason','reason','text','','required minlength="3" maxlength="500"')}<label><input name="confirm" type="checkbox" required>Confirm this action</label>${formEnd(b.dataset.operation==='delete'?'Delete':'Confirm')}</form>`);break;}
      case 'cancel-invoice': await cancelInvoiceForm(type,id);break;
      case 'pos-fullscreen': await setPosFocus(!posFocus); break;
      case 'pos-fullscreen-exit': await setPosFocus(false); break;
      case 'open-shortcuts': persistWorkspace();page='settings';PageTabs.activate('settings','keyboard-shortcuts');render();window.scrollTo(0,0);break;
      case 'shortcut-clear': {const input=$(`#shortcut-${b.dataset.shortcut}`);if(input)input.value='';break;}
      case 'shortcut-defaults': for(const [key,value]of Object.entries(PharmacyShortcuts.defaults)){const input=$(`#shortcut-${key}`);if(input)input.value=value;}break;
      case 'toggle-nav': {
        navCompact = !navCompact; $('.top-shell').classList.toggle('nav-compact', navCompact);
        b.setAttribute('aria-expanded', String(!navCompact)); b.setAttribute('aria-label', navCompact ? 'Show menu icons' : 'Hide menu icons'); b.title = navCompact ? 'Show menu icons' : 'Hide menu icons'; break;
      }
      case 'image-view': modal(b.dataset.title || 'Product image', 'Saved locally on your store server.', `<img class="image-full" src="${imageUrl(b.dataset.image)}" alt="${esc(b.dataset.title)}"><div class="toolbar">${btn('Close', 'close')}</div>`); break;
      case 'image-remove': { const editor = b.closest('[data-image-editor]'); delete b.form.dataset.requestId; $('[data-image-value]', editor).value = ''; $('[data-image-clear]', editor).value = 'true'; $('[data-image-input]', editor).value = ''; $('.image-preview', editor).innerHTML = '<span>No image selected</span>'; break; }
      case 'toggle-password': { const input = b.closest('.password-wrap').querySelector('input'); const show = input.type === 'password'; input.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.setAttribute('aria-pressed', String(show)); b.innerHTML = eyeIcon(show); break; }
      case 'retry': await boot(); break;
      case 'close': $('#modal').close(); modalContext = null; break;
      case 'logout': await api('logout', {}); user = null; csrf = null; cart = []; workspace = null; workspaceUser = ''; login(); break;
      case 'navigate-sale': persistWorkspace(); page = 'sale'; PageTabs.activate('sale','billing'); render(); window.scrollTo(0, Math.max(0, Number(scrollPositions[page]) || 0)); break;
      case 'entry-close': render(); persistWorkspace(); break;
      case 'medicine': medicineForm(id); persistWorkspace(); break;
      case 'product-entry-add': {
        const form = b.form;
        if ($$('[data-product-row]',form).length >= 100) throw new Error('Add up to 100 product rows at once');
        const row = addProductEntry(form,Number(form.dataset.nextRow++));
        delete form.dataset.requestId;
        $('[name^="name-"]',row).focus();
        persistWorkspace();
        break;
      }
      case 'product-entry-details': {
        const details = document.getElementById(b.getAttribute('aria-controls'));
        details.hidden = !details.hidden;
        b.setAttribute('aria-expanded',String(!details.hidden));
        break;
      }
      case 'product-entry-remove': {
        const row = b.closest('tr'), form = b.form;
        const next = row.nextElementSibling.nextElementSibling || row.previousElementSibling?.previousElementSibling;
        row.nextElementSibling.remove(); row.remove();
        delete form.dataset.requestId;
        numberProductRows(form);
        if (next) $('[name^="name-"]',next).focus();
        persistWorkspace();
        break;
      }
      case 'adjustment': modal('Write off batch stock', 'For damaged, expired or missing units. This reduces stock with a permanent reason and cost record; use Purchases for new inward stock.', `<form id="adjustment"><div class="fields">${select('Batch', 'batchId', state.batches.filter(b => b.quantity > 0).map(b => [b.id, `${findMedicine(b.medicineId)?.name} / ${b.batch} / ${b.quantity} units`]))}${field('Units to remove', 'units', 'number', '', 'required min="1" step="1"')}${field('Reason', 'reason', 'text', '', 'required')}</div>${formEnd('Write off stock')}`); break;
      case 'party': partyForm(type,id); break;
      case 'purchase':
        if (!manage()) break;
        if (page !== 'purchases') { persistWorkspace(); page = 'purchases'; render(); }
        purchaseForm(); persistWorkspace(); break;
      case 'purchase-add':
        if (purchaseLines.length >= 200) throw new Error('Add up to 200 stock rows at once');
        collectPurchaseLines(); purchaseLines.push(newPurchaseLine());
        delete b.form.dataset.requestId;
        renderPurchaseLines(purchaseLines.length-1); persistWorkspace(); break;
      case 'purchase-remove':
        collectPurchaseLines(); purchaseLines.splice(+index, 1);
        delete b.form.dataset.requestId;
        renderPurchaseLines(Math.min(+index,purchaseLines.length-1)); persistWorkspace(); break;
      case 'add-cart': addCartItem(findMedicine(id)); break;
      case 'remove-cart': cart.splice(+index, 1); pendingId = uid(); $('#cart-rows').innerHTML = cartRows(); $('#estimate').textContent = cash(estimate()); break;
      case 'checkout': checkoutForm(); break;
      case 'checkout-customer': {
        const customer = state.customers.find(c => c.id === id), form = $('#checkout');
        form.elements.customerId.value = customer.id; form.elements.customerName.required = true; form.elements.customerPhone.required = true;
        form.elements.customerName.value = customer.name; form.elements.customerPhone.value = customer.phone || '';
        $('#checkout-new-fields').hidden = false; $('#customer-suggestions').innerHTML = '';form.elements.customerName.setAttribute('aria-expanded','false');form.elements.customerPhone.setAttribute('aria-expanded','false');
        $('#customer-selected').textContent = `${customer.name} · ${customer.phone || 'No mobile number'}`; break;
      }
      case 'checkout-new': {
        const form = $('#checkout'), search = ''; 
        form.elements.customerId.value = ''; form.elements.customerName.required = true; form.elements.customerPhone.required = true;
        // Keep the name and mobile already typed for a new customer.
        
        $('#checkout-new-fields').hidden = false; $('#customer-suggestions').innerHTML = '';
        $('#customer-selected').textContent = 'New walk-in customer · name and mobile required'; form.elements.customerName.focus(); break;
      }
      case 'receipt': { let doc=state.sales.find(x=>x.id===id); if(!doc){doc=(await api(`records?view=sales&id=${encodeURIComponent(id)}&size=1`)).rows[0]; if(doc)cacheRecords('sales',[doc]);} await openInvoice(doc); } break;
      case 'thermal': thermalReceipt(receipt.active); break;
      case 'a4': receipt(receipt.active); break;
      case 'print': await printCurrentReceipt(); break;
      case 'save-invoice-pdf': await printCurrentReceipt('pdf'); break;
      case 'label-print': await outputLabels('print'); break;
      case 'label-pdf': await outputLabels('pdf'); break;
      case 'label-queue-add': updateLabelQueue('add'); break;
      case 'label-queue-remove': updateLabelQueue('remove',Number(index)); break;
      case 'ledger': await ledger(type, id); break;
      case 'payment': paymentForm(type, id); break;
      case 'return': returnForm(); $('#return-invoice-search').focus(); break;
      case 'select-return-invoice': { const form = $('#return'); form.elements.documentId.value = id; form.elements.invoiceSearch.value = b.dataset.number; closeInvoiceOptions(); returnLines(); break; }
      case 'system-health': { const result=await api('health'); const target=$('#system-health-result'); target.hidden=false; target.textContent=`Database: ${result.ok?'Healthy':'Check required'} · Storage v${result.storageVersion} · ${result.counts.sales} sales · Data: ${result.dataDirectory} · Last recovery check: ${result.lastRecoveryCheck ? formatDateTime(result.lastRecoveryCheck.at) : 'Not run'}`; break; }
      case 'recovery-test': { beginWork('Restoring and verifying a separate backup copy…',true); try { await paint(); const result=await api('recovery-test',{}); const target=$('#system-health-result'); target.hidden=false; target.textContent=`Recovery verified: ${formatDateTime(result.at)} · ${result.counts.sales} sales · ${result.counts.medicines} products · Backup ${result.backup}`; } finally { endWork(); } break; }
      case 'return-note': { if(!state.returns.some(x=>x.id===id))cacheRecords('returns',(await api(`records?view=returns&id=${encodeURIComponent(id)}&size=1`)).rows);returnNote(state.returns.find(x=>x.id===id)); } break;
      case 'return-a4': returnNote(state.returns.find(x => x.id === id), 'a4'); break;
      case 'return-thermal': returnNote(state.returns.find(x => x.id === id), '80mm'); break;
      case 'master': if(b.dataset.operation==='delete')MasterView.deleteForm(b.dataset.type,id);else MasterView.form(b.dataset.type,id); break;
      case 'master-delete': MasterView.deleteForm(b.dataset.type,id); break;
      case 'user': userForm(id); break;
      case 'delete-staff': {const staff=state.users.find(u=>u.id===id);if(!staff)return;modal('Delete staff','This removes staff access. Their past bills and audit records remain.',`<form id="delete-staff"><input type="hidden" name="id" value="${esc(id)}"><p><strong>${esc(staff.name)}</strong></p>${field('Reason','reason','text','','required minlength="3"')}<label><input type="checkbox" name="confirm" required>Confirm this action</label>${formEnd('Delete staff')}`);break;}
      case 'bulk-delete': {const ids=[...PharmaControls.selection(b.dataset.view)];if(!ids.length)return;const recordType={inventory:'product',customers:'customer',vendors:'vendor'}[b.dataset.view];modal('Delete selected records','Only unused records can be deleted. If any selection has transaction history, nothing is deleted.',`<form id="bulk-manage-record"><input type="hidden" name="ids" value="${esc(JSON.stringify(ids))}"><input type="hidden" name="type" value="${recordType}"><input type="hidden" name="view" value="${esc(b.dataset.view)}"><p>${ids.length} selected</p>${field('Reason','reason','text','','required minlength="3"')}<label><input type="checkbox" name="confirm" required>Confirm this action</label>${formEnd('Delete selected')}`);break;}
      case 'password': modal('Change your password', 'Use at least 12 characters. Changing your password signs out your current sessions.', `<form id="password"><div class="fields">${field('Current password', 'currentPassword', 'password', '', 'required autocomplete="current-password"')}${field('New password', 'password', 'password', '', 'required minlength="12" maxlength="128" autocomplete="new-password"')}</div>${formEnd('Change password')}`); break;
      case 'expense': modal('Record expense', 'Cash expenses reduce expected cash at closing.', `<form id="expense"><div class="fields">${field('Description', 'description', 'text', '', 'required')}${field('Amount ₹', 'amount', 'number', '', 'required min="0.01" step="0.01"')}${select('Payment mode', 'mode', modes)}</div>${formEnd('Save expense')}`); break;
      case 'closing': modal('Close your counter', 'Expected cash = opening + cash received − cash payouts − cash expenses. One closing per cashier per day.', `<form id="closing"><div class="fields">${field('Opening cash ₹', 'opening', 'number', 0, 'required min="0" step="0.01"')}${field('Counted closing cash ₹', 'counted', 'number', '', 'required min="0" step="0.01"')}${field('Note', 'note')}</div>${formEnd('Save closing')}`); break;
      case 'reopen': modal('Reopen closed counter', 'The previous closing remains in the audit history. Give a reason for resuming financial entries.', `<form id="reopen"><input type="hidden" name="id" value="${esc(id)}"><div class="fields">${field('Reason', 'reason', 'text', '', 'required')}</div>${formEnd('Reopen counter')}`); break;
      case 'backup': { const result = await api('backup', {}); download(result.filename, result.content, 'application/json'); toast('Backup saved locally and downloaded.'); break; }
      case 'restore': modal('Restore a backup', 'This replaces India edition data and signs everyone out. A safety backup is saved before restore.', `<form id="restore"><div class="backup-file"><label for="restore-file">Pharma One backup</label><input id="restore-file" name="file" type="file" accept=".json" required></div>${field('Type RESTORE to confirm replacement', 'confirm', 'text', '', 'required pattern="RESTORE"')}${formEnd('Restore data')}`); break;
      case 'hold': if (!cart.length) return toast('Cart is empty.'); modal('Hold bill', 'Held bills reserve no stock. Stock is verified at checkout.', `<form id="hold"><div class="fields">${field('Customer / hold name', 'name', 'text', '', 'required')}</div>${formEnd('Hold bill')}`); break;
      case 'holds': heldBillsView(); break;
      case 'delete-hold': deleteHeldBill(id); break;
      case 'resume': if (cart.length) return toast('Hold or clear the current bill before resuming another.'); { const held = state.holds.find(x => x.id === id); cart = held.cart.map(x => ({ ...x })); holdId = id; pendingId = uid(); $('#modal').close(); page = 'sale'; render(); } break;
      case 'purchase-a4':
      case 'purchase-thermal':
      case 'purchase-detail': { let p=state.purchases.find(x=>x.id===id); if(!p){p=(await api('records?view=purchases&id='+encodeURIComponent(id)+'&size=1')).rows[0]; if(p)cacheRecords('purchases',[p]);} purchaseReceipt(p, b.dataset.action==='purchase-thermal'?'80mm':b.dataset.action==='purchase-a4'?'a4':state.settings.printFormat); } break;
      case 'filter-report': $('#sales-register').innerHTML = salesTable(filteredSales()); break;
      case 'export': { const exportSales=await ListViews.exportRecords('sales'); download(`sales-${day()}.csv`, csv([['Invoice', 'Date', 'Recorded time IST', 'Customer', 'GSTIN', 'State', 'Cashier', 'Taxable INR', 'CGST INR', 'SGST INR', 'IGST INR', 'Round off INR', 'Total INR'], ...exportSales.map(s => [s.number, s.date, PharmacyReports.timestamp(state,s) ? formatDateTime(PharmacyReports.timestamp(state,s)) + ' IST' : 'Time unavailable', s.customer.name, s.customer.gstin, s.stateCode, s.cashier, s.taxable / 100, s.cgst / 100, s.sgst / 100, s.igst / 100, s.roundOff / 100, s.total / 100])]), 'text/csv;charset=utf-8'); break; }
      case 'export-prescriptions': { const prescriptionRows=await ListViews.exportRecords('sales'); download(`prescriptions-${day()}.csv`, csv([['Date', 'Invoice', 'Patient', 'Prescriber', 'Prescriber address', 'Medicine', 'Schedule', 'Batch', 'Units', 'Rx reference'], ...prescriptionRows.filter(s => s.prescription).flatMap(s => s.items.filter(i => i.schedule !== 'OTC').map(i => [s.date, s.number, s.prescription.patient, s.prescription.doctor, s.prescription.address, i.name, i.schedule, i.batch, i.units, s.prescription.reference]))]), 'text/csv;charset=utf-8'); break; }
      case 'export-medicines': download('products.csv', csv([medicineColumns, ...ListViews.rows('inventory').map(m => medicineColumns.map(k => m[k]))]), 'text/csv;charset=utf-8'); break;
      case 'transfer-import': TransferView.form(b.dataset.view); break;
      case 'transfer-export': await TransferView.exportFile(b.dataset.view); break;
      case 'transfer-template': TransferView.template(b.dataset.view); break;
      case 'transfer-reset': TransferView.reset($('#transfer-import')); break;
      case 'transfer-product-ids': TransferView.productIds(); break;
    }
    if ($('#cart-count')) $('#cart-count').innerHTML = badge(`${cart.length} items`);
    persistWorkspace();
  } catch (e) { if ($('#modal').open && $('#form-error')) $('#form-error').textContent = e.message; else toast(e.message); }
  finally { if (exporting) { endWork(); b.disabled = false; } }
});
function cacheRecords(collection,rows) { const map=new Map(state[collection].map(row=>[row.id,row])); for(const row of rows)map.set(row.id,row); state[collection]=[...map.values()]; }
function filteredSales() { return ListViews.rows('sales'); }
document.addEventListener('input', event => {
  const el = event.target;
  if (el.closest('#settings')) settingsDirty = true;
  const form = el.closest('form'); if (form?.dataset.requestId) delete form.dataset.requestId;
  if (el.id === 'return-invoice-search') {
    $('#return [name="documentId"]').value = ''; returnLines(); closeInvoiceOptions();
    if (!/^PO:/i.test(el.value)) invoiceSearchTimer = setTimeout(() => { if (el.isConnected) invoiceOptions(); }, 180);
  }
  if (el.closest('#checkout')&&['customerName','customerPhone'].includes(el.name)) {
    const form=el.form;form.elements.customerId.value='';form.elements.customerName.required=true;form.elements.customerPhone.required=true;
    $('#customer-selected').textContent='New walk-in customer · name and mobile required';
    $('#customer-suggestions').innerHTML=customerSuggestions(el.value);el.setAttribute('aria-expanded',String(!!el.value));
  }
  if (el.dataset.search === 'sale') { query = el.value; $('#medicine-results').innerHTML = medicineResults(); }
  if (el.dataset.cart) { const line = cart[+el.dataset.index]; line[el.dataset.cart] = el.dataset.cart === 'unit' ? el.value : Number(el.value); pendingId = uid(); $('#estimate').textContent = cash(estimate()); $(`[data-pricing="${el.dataset.index}"]`).innerHTML = cartPricing(line, PharmacyCatalog.quoteLine(findMedicine(line.medicineId),state.batches,line,day())); }
  if (el.closest('#purchase-lines')) {
    collectPurchaseLines();
    if (el.name.startsWith('medicineId-')) purchaseProductChanged(el);
    updatePurchaseTotal();
  } else if (el.matches('#purchase [name="paid"]')) updatePurchaseTotal();
  persistWorkspace();
});
document.addEventListener('change', event => {
  if (event.target.closest('#settings')) settingsDirty = true;
  if(event.target.id==='pos-category') { productCategory=event.target.value; $('#medicine-results').innerHTML=medicineResults(); }
  if(event.target.matches('#medicine [name^="kind-"]')) productFields(event.target.form,event.target.closest('tr'),true);
  if (event.target.matches('#return [name="type"]')) { $('#return [name="documentId"]').value = ''; $('#return-invoice-search').value = ''; $('#return-invoice-search').placeholder = event.target.value === 'sale' ? 'Scan bill barcode or search number, name or mobile' : 'Scan bill barcode or search purchase, supplier bill or vendor'; closeInvoiceOptions(); returnLines(); }
  if (event.target.matches('#return [name="documentId"]')) returnLines();
  persistWorkspace();
});
document.addEventListener('keydown', async event => {
  if(event.target.matches('[data-shortcut-input]')){
    if(event.key==='Tab')return;event.preventDefault();
    const error=$('#shortcut-error');if(error)error.textContent='';
    if(!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&['Backspace','Delete'].includes(event.key)){event.target.value='';return;}
    if(event.key==='Escape'){event.target.blur();return;}
    const value=PharmacyShortcuts.eventKey(event);if(!value)return;
    try{event.target.value=PharmacyShortcuts.normalize(value,event.target.name);}catch(e){if(error)error.textContent=e.message;}
    return;
  }
  if(event.key==='Escape'&&posFocus&&!$('#modal').open&&!$('#processing').open){event.preventDefault();await setPosFocus(false);return;}
  if (event.target.id==='return-invoice-search' && await invoiceKeys(event)) return;
  if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && $('#modal[open] .receipt, #modal[open] .return-receipt') && !event.target.closest('button,input,select,textarea')) { event.preventDefault(); printCurrentReceipt().catch(e => toast(e.message)); return; }
  if (event.key === 'Enter' && event.target.closest('#checkout') && ['customerName','customerPhone'].includes(event.target.name) && $('#customer-suggestions button')) { event.preventDefault(); $('#customer-suggestions button')?.click(); return; }
  const shortcut=user&&state&&!event.defaultPrevented&&!$('#modal').open&&!$('#processing').open?PharmacyShortcuts.match(event,shortcutSettings()):null;
  if(shortcut && !Object.hasOwn(PharmacyShortcuts.entryActions,shortcut) && !Object.hasOwn(PharmacyShortcuts.contextActions,shortcut)){
    if(['checkout','hold','heldBills'].includes(shortcut)&&page!=='sale')return;
    event.preventDefault();
    if(shortcut==='fullScreen')await setPosFocus(!posFocus);
    else if(['search','newSale'].includes(shortcut)){persistWorkspace();page='sale';PageTabs.activate('sale','billing');render();$('#sale-search')?.focus({preventScroll:true});}
    else if(Object.hasOwn(names,shortcut)){persistWorkspace();page=shortcut;render();window.scrollTo(0,0);}
    else if(['help','shortcutSettings'].includes(shortcut)){persistWorkspace();page='settings';PageTabs.activate('settings',shortcut==='help'?'help':'keyboard-shortcuts');render();window.scrollTo(0,0);}
    else if(['newProduct','newPurchase','newCustomer','newVendor','newReturn','writeOff','expense','closeCounter'].includes(shortcut)){
      if(!manage()&&['newProduct','newPurchase','newVendor','newReturn','writeOff','expense'].includes(shortcut))return toast('Manager access required');
      const map={newProduct:['inventory','medicine'],newPurchase:['purchases','purchase'],newCustomer:['customers','party','customer'],newVendor:['vendors','party','vendor'],newReturn:['returns','return'],writeOff:['inventory','adjustment'],expense:['closing','expense'],closeCounter:['closing','closing']};
      const [dest,action,type]=map[shortcut];persistWorkspace();page=dest;render();const trigger=document.createElement('button');trigger.hidden=true;trigger.dataset.action=action;if(type)trigger.dataset.type=type;document.body.append(trigger);trigger.click();trigger.remove();
    }
    else $('[data-action="'+({checkout:'checkout',hold:'hold',heldBills:'holds'}[shortcut])+'"]')?.click();
    return;
  }
  if (event.key === 'Enter' && event.target.id === 'sale-search') {
    event.preventDefault();
    try { const m = PharmacyCatalog.barcodeMedicine(state.medicines,event.target.value); addCartItem(m); toast(`${m.name} added · quantity ${cart.find(x => x.medicineId === m.id).quantity}`); }
    catch (error) { toast(error.message); }
    query = ''; event.target.value = ''; $('#medicine-results').innerHTML = medicineResults(); persistWorkspace(); event.target.focus();
  }
});
document.addEventListener('invalid', event => {
  const details = event.target.closest('.entry-product-details[hidden]');
  if (!details) return;
  details.hidden = false;
  $('[data-action="product-entry-details"]',details.previousElementSibling).setAttribute('aria-expanded','true');
}, true);
document.addEventListener('submit', async event => {
  const form = event.target; if (!(form instanceof HTMLFormElement)) return; event.preventDefault();
  if(form.getAttribute('id')==='transfer-import'){await TransferView.submit(form);return;}
  if (form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  const data = Object.fromEntries(new FormData(form));
  const button = $('[type="submit"], button:not([type])', form); if (button) button.disabled = true;
  const formId = form.getAttribute('id');
  const error = form.matches('[data-entry]') ? $('#entry-error',form) : formId==='forgot-password'?$('#recovery-error'):formId==='shortcuts'?$('#shortcut-error'):formId==='licence-activation'?$('#licence-error'):form.closest('dialog') ? $('#form-error') : formId === 'settings' ? $('#settings-error') : $('#login-error'); if (error) error.textContent = '';
  try {
    if(formId==='forgot-password'){await api('password-reset',data);csrf=null;user=null;login();$('#login [name="username"]').value=data.username;$('#login [name="password"]').focus();toast('Password reset successfully. Sign in with your new password.');return;}
    beginWork(formId === 'restore' ? 'Verifying and restoring your backup…' : 'Saving your changes…', formId === 'restore');
    persistWorkspace(); await paint();
    let result;
    if(formId==='licence-activation'){const activated=await api('licence',data);licenceState=activated.licence;toast('Licence activated successfully.');if(user)render();else await boot();return;}
    if (formId === 'login' || formId === 'setup') { if (formId === 'setup') await api('setup', data); const session = await api('login', data); user = session.user; csrf = session.csrf; await refresh(); return; }
    switch (formId) {
      case 'master': data.active=form.elements.active.checked; if(!data.id)delete data.id; result=await act('master',data); break;
      case 'medicine': {
        const items = productEntryData(form,data);
        const requestId = form.dataset.requestId || (form.dataset.requestId = uid());
        persistWorkspace();
        result = items.length === 1
          ? await act('medicine',{...items[0],requestId})
          : await act('import',{items,requestId});
        break;
      }
      case 'party': result = await act('party', data); break;
      case 'settings':
        data.gstRegistered = form.elements.gstRegistered.checked;
        data.invoiceOptions = PrintCodes.options({
          upiEnabled:form.elements.upiEnabled.checked, upiAmountEnabled:form.elements.upiAmountEnabled.checked, upiId:data.upiId, upiName:data.upiName,
          termsEnabled:form.elements.termsEnabled.checked, terms:data.terms
        });
        result = await act('settings', data); break;
      case 'shortcuts': result=await act('shortcuts',{shortcuts:PharmacyShortcuts.validate(data)});break;
      case 'label-design':
        state.labelDesign = await act('label-design',LabelPrint.saveDesign(labelFormData(form)));
        toast('Label design saved.');
        return;
      case 'manage-record': result=await act('manage-record',{...data,confirm:form.elements.confirm.checked,requestId:form.dataset.requestId||(form.dataset.requestId=uid())});break;
      case 'cancel-invoice': result=await act('cancel-invoice',{...data,confirmStock:form.elements.confirmStock.checked,confirmRefund:!!form.elements.confirmRefund?.checked,requestId:form.dataset.requestId||(form.dataset.requestId=uid())});break;
      case 'session-preference': result=await api('session-preference',{enabled:form.elements.enabled.checked});break;
      case 'delete-staff': result=await act('delete-staff',{...data,confirm:form.elements.confirm.checked,requestId:uid()});break;
      case 'bulk-manage-record': result=await act('bulk-manage-record',{...data,ids:JSON.parse(data.ids),confirm:form.elements.confirm.checked,requestId:uid()});PharmaControls.selection(data.view).clear();break;
      case 'user': data.active = form.elements.active.checked; if (!data.id) delete data.id; result = await act('user', data); break;
      case 'password': result = await act('password', data); break;
      case 'purchase':
        collectPurchaseLines();
        form.dataset.requestId ||= uid();
        persistWorkspace();
        result = await act('purchase',{...data,items:purchaseLines,requestId:form.dataset.requestId});
        break;
      case 'checkout': result = await act('sale', { customerId: data.customerId, stateCode: data.stateCode, items: cart, holdId, checkoutCustomer: data.customerId ? undefined : { name:data.customerName, phone:data.customerPhone }, paymentMode:data.paymentMode, reference:data.reference, prescription: { patient: data.patient, doctor: data.doctor, address: data.address, reference: data.rxReference }, requestId: pendingId }); cart = []; holdId = ''; pendingId = uid(); break;
      case 'payment': result = await act('payment', { ...data, requestId: form.dataset.requestId || (form.dataset.requestId = uid()) }); break;
      case 'expense': case 'closing': case 'adjustment': case 'reopen': result = await act(formId, { ...data, requestId: form.dataset.requestId || (form.dataset.requestId = uid()) }); break;
      case 'return': result = await act('return', { ...data, restock: form.elements.restock.checked, items: $$('[data-return-line]', form).filter(x => +x.value > 0).map(x => ({ lineId: x.dataset.returnLine, units: x.value })), requestId: form.dataset.requestId || (form.dataset.requestId = uid()) }); break;
      case 'hold': result = await act('hold', { ...data, cart, holdId }); cart = []; holdId = ''; pendingId = uid(); break;
      case 'delete-hold':
        result = await act('unhold',{id:data.id,requestId:form.dataset.requestId||(form.dataset.requestId=uid())});
        if(holdId===data.id)holdId='';
        break;
      case 'restore': await api('restore', { ...data, content: await form.elements.file.files[0].text() }); $('#modal').close(); csrf = null; user = null; cart = []; login(); toast('Data restored. Sign in with the restored account.'); return;
      default: return;
    }
    if (formId === 'settings') settingsDirty = false;
    $('#modal').close(); modalContext = null;
    if (formId === 'password') { csrf = null; user = null; login(); toast('Password changed. Sign in again.'); return; }
    await refresh(); persistWorkspace(); toast(formId==='delete-hold'?'Held bill deleted.':'Saved successfully.');
    if(formId==='delete-hold')heldBillsView();
    if(formId==='checkout')await openInvoice(result);
  } catch (e) { if (error) { error.textContent = e.message; error.scrollIntoView({ block: 'nearest' }); } else toast(e.message);  }
  finally { endWork(); delete form.dataset.submitting; if (button) button.disabled = false; }
});
document.addEventListener('change', async event => {
  if (!event.target.matches('[data-image-input]')) return;
  const input = event.target, file = input.files[0]; if (!file) return;
  const editor = input.closest('[data-image-editor]'), form = input.closest('form');
  const save = $('button[type="submit"], button.primary:not([type])', form);
  if (save) save.disabled = true;
  const error = form.matches('[data-entry]') ? $('#entry-error',form) : form.closest('dialog') ? $('#form-error') : $('#settings-error');
  if (error) error.textContent = '';
  let bitmap;
  try {
    beginWork('Resizing image…'); await paint();
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP image smaller than 5 MB');
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const value = canvas.toDataURL('image/webp', .85);
    $('[data-image-value]', editor).value = value; $('[data-image-clear]', editor).value = ''; delete form.dataset.requestId;
    $('.image-preview', editor).innerHTML = `<img src="${value}" alt="Selected image preview">`;
  } catch (e) { input.value = ''; if (error) error.textContent = e.message; else toast(e.message); }
  finally { endWork(); bitmap?.close(); if (save) save.disabled = false; }
});
$('#processing').addEventListener('cancel', event => event.preventDefault());
window.addEventListener('beforeunload', persistWorkspace);
let scrollSaveTimer;
window.addEventListener('scroll', () => { clearTimeout(scrollSaveTimer); scrollSaveTimer = setTimeout(persistWorkspace, 120); }, { passive: true });
setInterval(updateClock, 1000);
window.addEventListener('resize',measureDesktopHeader);
document.addEventListener('change',async event=>{
  if(!event.target.matches('[data-language-picker]'))return;
  const pickers=$$('[data-language-picker]');
  if(pickers.some(picker=>picker.disabled))return;
  for(const picker of pickers)picker.disabled=true;
  try{
    const result=await act('language',{language:event.target.value});
    state.settings.language=result.language;
    PharmacyI18n.setLanguage(result.language);
    PharmaControls.syncSelectLabels();
    updateClock();
    updatePurchaseTotal();
    const settingsLanguage=$('#settings [name="language"]');
    if(settingsLanguage)settingsLanguage.value=result.language;
    persistWorkspace();
  }catch(error){toast(error.message);}
  finally{for(const picker of pickers){picker.value=state.settings.language;picker.disabled=false;}}
});
document.addEventListener('change',event=>{if(event.target.matches('#settings [name="language"]')){PharmacyI18n.setLanguage(event.target.value);updateClock();}});
window.addEventListener('scroll',measurePosLayout,{passive:true});
document.addEventListener('click',event=>{if(event.target.closest('[role="tab"]'))measurePosLayout();});
document.addEventListener('fullscreenchange',()=>{if(posFullscreenOwned&&!document.fullscreenElement){posFullscreenOwned=false;if(posFocus)setPosFocus(false,false);}});
setInterval(checkLicence,1000);
boot();
