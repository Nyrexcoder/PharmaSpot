'use strict';

function entryPage(title, formId, content) {
  const root = $('#page-content');
  root.closest('main').classList.add('entry-mode');
  root.innerHTML = `<section class="entry-workspace"><header class="entry-title"><h1>${title}</h1>${btn('Back to list','entry-close')}</header><form id="${formId}" data-entry><div id="entry-error" class="error" role="alert"></div>${content}</form></section>`;
  window.scrollTo(0, 0);
  return $('form', root);
}

function entryGrid(label, headings, bodyId) {
  return `<div class="entry-grid" role="region" tabindex="0" aria-label="${esc(label)}"><table><thead><tr>${headings.map(name => `<th scope="col">${esc(name)}</th>`).join('')}</tr></thead><tbody id="${bodyId}"></tbody></table></div>`;
}

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.target.matches('[data-shortcut-input]') || !user || $('#processing').open) return;
  const action=PharmacyShortcuts.match(event,shortcutSettings());
  if (!action) return;
  if (Object.hasOwn(PharmacyShortcuts.contextActions,action)){
    if (runContextShortcut(action,event.target)) {event.preventDefault();event.stopPropagation();}
    return;
  }
  if (!Object.hasOwn(PharmacyShortcuts.entryActions,action)) return;
  const dialog=$('#modal[open]');
  const form=action==='entrySave'
    ? dialog ? $('form',dialog) : event.target.closest('form') || $$('main form').find(form=>form.getClientRects().length)
    : !dialog&&$('form[data-entry]');
  if(!form)return;
  event.preventDefault();
  event.stopPropagation();
  if (event.repeat || form.dataset.submitting === 'true') return;
  if (action === 'entrySave') {
    const button = [...form.elements].find(control=>control.type==='submit');
    if (button && !button.disabled) form.requestSubmit(button);
    return;
  }
  if (action === 'entryAddRow') {
    $('[data-action="product-entry-add"],[data-action="purchase-add"]',form)?.click();
    return;
  }
  let row = event.target.closest('tr');
  if (row?.classList.contains('entry-product-details')) row = row.previousElementSibling;
  if (!row || !form.contains(row)) return toast('Focus a row before removing it.');
  const button = $('[data-action="product-entry-remove"],[data-action="purchase-remove"]',row);
  if (!button) return;
  if (button.disabled) return toast('Keep at least one row.');
  button.click();
}, true);

function runContextShortcut(action,target){
  const dialog=$('#modal[open]');
  const receipt=dialog&&$('.receipt,.return-receipt',dialog);
  if(action==='printInvoice'||action==='saveInvoicePdf'){
    if(!dialog&&page==='labels'){
      const button=$(`[data-action="${action==='saveInvoicePdf'?'label-pdf':'label-print'}"]`);
      if(button&&!button.disabled)button.click();
      return true;
    }
    if(!receipt)return false;
    printCurrentReceipt(action==='saveInvoicePdf'?'pdf':'print').catch(error=>toast(error.message));
    return true;
  }
  if(action==='closeView'){
    if(dialog){dialog.close();modalContext=null;persistWorkspace();return true;}
    const back=$('[data-action="entry-close"]');
    if(!back)return false;
    back.click();return true;
  }
  const scope=dialog||target.closest('[role="tabpanel"]')||$('main');
  if(!scope)return false;
  if(action==='pageSearch'){
    const search=$$('#sale-search,input[type="search"],input[role="combobox"]',scope).find(input=>input.getClientRects().length);
    if(!search)return false;
    search.focus();search.select();return true;
  }
  if(action==='previousPage'||action==='nextPage'){
    const register=target.closest('[id^="list-results-"]')||scope;
    const direction=action==='previousPage'?'-1':'1';
    const button=$$(`.pagination button[data-step="${direction}"]`,register).find(button=>button.getClientRects().length);
    if(!button)return false;
    button.click();return true;
  }
  const selectors={
    editRecord:'[data-action="medicine"],[data-action="party"],[data-action="user"],[data-action="master"]',
    viewRecord:'[data-action="receipt"],[data-action="purchase-detail"],[data-action="return-note"],[data-action="ledger"]',
    payRecord:'[data-action="payment"]'
  };
  const row=target.closest('tr');
  const button=row?$(selectors[action],row):dialog&&action==='payRecord'?$(selectors[action],dialog):null;
  if(!button||button.disabled)return false;
  button.click();return true;
}

function productEntryDefaults() {
  const prefs = PharmacyConfiguration.preferences(state.settings);
  const medical = prefs.defaultProductKind === 'medicine';
  return {kind:prefs.defaultProductKind, trackExpiry:true, stripSize:medical?10:1, boxStrips:medical?10:1, minStock:prefs.defaultLowStock, gst:'', schedule:'OTC', active:true};
}

function productEntryRow(key, product = productEntryDefaults()) {
  const m = product;
  const medical = PharmacyProducts.isMedicine(m);
  const name = fieldName => `${fieldName}-${key}`;
  const input = (label, key, type, value, attrs) => field(label, name(key), type, value, attrs);
  const choice = (label, key, options, value, attrs) => select(label, name(key), options, value, attrs);
  const barcode = name('barcode');
  const category = m.category || (medical ? 'Medicines' : 'Other');
  return `<tr data-product-row="${key}" data-product-id="${esc(m.id || '')}">
    <td data-entry-number></td>
    <td>${input('Product name','name','text',m.name,'required')}</td>
    <td>${choice('Type','kind',[['medicine','Medicine'],['retail','General item']],m.kind || 'medicine')}</td>
    <td><div class="entry-barcode" data-barcode-field><label for="f-${barcode}">Barcode</label><div class="entry-barcode-controls"><input id="f-${barcode}" name="${barcode}" value="${esc(m.barcode || '')}" autocomplete="off" spellcheck="false" aria-describedby="barcode-status-${key}"><button type="button" data-barcode-scan aria-label="Scan barcode" title="Focus the barcode field, then scan the product"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7V3h4M16 3h4v4M4 17v4h4M16 21h4v-4M7 7v10M10 7v10M14 7v10M17 7v10"/></svg></button></div><span id="barcode-status-${key}" data-barcode-status class="visually-hidden" role="status"></span></div></td>
    <td>${choice('Sell by','baseUnit',MasterView.options('units',m.id?PharmacyProducts.baseUnit(m):''),PharmacyProducts.baseUnit(m),'required')}</td>
    <td>${input('GST %','gst','number',m.gst,'required min="0" max="40" step="0.01"')}</td>
    <td><div class="entry-actions">${btn('Details','product-entry-details',`aria-expanded="false" aria-controls="entry-product-details-${key}"`)}${m.id?'':btn('Remove','product-entry-remove')}</div></td>
  </tr><tr id="entry-product-details-${key}" class="entry-product-details" hidden><td colspan="7"><div class="fields three">
    ${choice('Category','category',MasterView.options('categories',m.id?category:''),category,'required')}
    ${choice('Manufacturer / brand','manufacturer',[['','Unassigned'],...MasterView.options('manufacturers',m.manufacturer)],m.manufacturer)}
    ${input('HSN code','hsn','text',m.hsn,'pattern="[0-9]{4,8}"')}
    ${choice('Shelf','rack',[['','Unassigned'],...MasterView.options('racks',m.rack)],m.rack)}
    ${input('Pack name','packLabel','text',m.packLabel || (medical?'strip':'pack'),'required')}
    ${input('Outer pack name','caseLabel','text',m.caseLabel || (medical?'box':'carton'),'required')}
    ${input('Units in one pack','stripSize','number',m.stripSize,'required min="1" step="1"')}
    ${input('Packs in one box','boxStrips','number',m.boxStrips,'required min="1" step="1"')}
    ${input('Low stock alert at','minStock','number',m.minStock,'required min="0" step="1"')}
    ${choice('Track expiry','trackExpiry',[['true','Yes'],['false','No']],String(PharmacyProducts.tracksExpiry(m)))}
  </div><fieldset class="fields three product-medical-fields" data-entry-medical>
    ${input('Salt / composition','composition','text',m.composition)}${input('Strength','strength','text',m.strength)}
    ${choice('Prescription schedule','schedule',['OTC','H','H1','X'].map(x=>[x,x]),m.schedule)}
  </fieldset><label><input name="${name('active')}" type="checkbox" ${m.active?'checked':''}> Active product</label>
  ${imageEditor(name('imageData'),name('clearImage'),m.image,'Product image')}</td></tr>`;
}

function productFields(form, row, reset = false) {
  const key = row.dataset.productRow;
  const control = name => form.elements.namedItem(`${name}-${key}`);
  const medical = control('kind').value === 'medicine';
  const details = row.nextElementSibling;
  const fieldset = $('[data-entry-medical]', details);
  fieldset.hidden = fieldset.disabled = !medical;
  control('trackExpiry').disabled = medical;
  if (medical) control('trackExpiry').value = 'true';
  if (!reset) return;
  for (const [name, preferred] of [['category', medical?'Medicines':'Other'], ['baseUnit',medical?'tablet':'piece']]) {
    const select = control(name);
    select.value = [...select.options].some(option=>option.value===preferred) ? preferred : select.options[0]?.value || '';
    select.dispatchEvent(new Event('change'));
  }
  control('packLabel').value = medical?'strip':'pack';
  control('caseLabel').value = medical?'box':'carton';
  control('stripSize').value = control('boxStrips').value = medical?'10':'1';
}

function addProductEntry(form, key, product) {
  const body = $('#product-entry-rows', form);
  body.insertAdjacentHTML('beforeend', productEntryRow(key,product));
  const row = body.lastElementChild.previousElementSibling;
  productFields(form,row);
  numberProductRows(form);
  return row;
}

function numberProductRows(form) {
  const rows = $$('[data-product-row]', form);
  rows.forEach((row,index) => {
    $('[data-entry-number]',row).textContent = index + 1;
    const remove = $('[data-action="product-entry-remove"]',row);
    if (remove) remove.disabled = rows.length === 1;
  });
  $('#entry-product-count',form).textContent = String(rows.length);
}

function medicineForm(id, draft) {
  if (!manage()) return;
  const existing = id ? findMedicine(id) : null;
  if (id && !existing) return toast('Product not found.');
  const keys = !existing && Array.isArray(draft?.productRows) ? draft.productRows : [0];
  const form = entryPage(existing?'Edit product':'Add products','medicine',`
    <div class="entry-tools">${existing?'':btn('Add row','product-entry-add')}<span>Product rows <strong id="entry-product-count"></strong></span></div>
    ${entryGrid('Product entry table',['#','Product name','Type','Barcode','Sell by','GST %','Actions'],'product-entry-rows')}
    <footer class="entry-footer"><span class="muted">Add stock and prices from a supplier bill.</span><button type="submit" class="primary" ${shortcutAttribute(shortcutSettings().entrySave)}>${existing?'Save product':'Save products'}${shortcutHint('entrySave')}</button></footer>`);
  form.dataset.nextRow = Math.max(...keys)+1;
  for (const key of keys) addProductEntry(form,key,existing || undefined);
  if (!draft) $('[name^="name-"]',form).focus();
  return form;
}

function productEntryData(form, data) {
  return $$('[data-product-row]',form).map(row => {
    const suffix = `-${row.dataset.productRow}`;
    const product = Object.fromEntries(Object.entries(data).filter(([name])=>name.endsWith(suffix)).map(([name,value])=>[name.slice(0,-suffix.length),value]));
    product.active = form.elements.namedItem(`active${suffix}`).checked;
    if (row.dataset.productId) product.id = row.dataset.productId;
    return product;
  });
}

function newPurchaseLine() {
  return { medicineId:'', quantity:1, free:0, unit:'', batch:'', expiry:'', rate:'', mrp:'', discount:0 };
}

function purchaseForm(draft) {
  if (!manage()) return;
  const vendors = state.vendors.filter(v => !v.archived);
  if (!vendors.length || !state.medicines.some(m => m.active)) return toast('Add at least one vendor and product first.');
  purchaseLines = draft?.purchaseLines?.length ? draft.purchaseLines : [newPurchaseLine()];
  const form = entryPage('Add stock','purchase',`
    <div class="entry-bill fields three">
      ${select('Supplier','vendorId',[['','Choose a supplier'],...vendors.map(v=>[v.id,v.name])],'','required')}
      ${field('Bill no.','invoice','text','','required')}
      ${field('Bill date','date','date',day(),`required max="${day()}"`)}
    </div>
    <div class="entry-tools">${btn('Add row','purchase-add')}<span>Stock rows <strong id="entry-stock-count"></strong></span><span class="muted">Enter both rates for the unit selected in Buy by.</span></div>
    ${entryGrid('Stock entry table',['#','Product','Batch no.','Expiry','Buy by','Qty billed','Free qty','Buy rate ₹','MRP ₹','Discount %','Line total','Actions'],'purchase-lines')}
    <footer class="entry-footer purchase-entry-footer">
      ${select('Paid by','mode',modes)}${field('Amount paid ₹','paid','number',0,'required min="0" step="0.01" aria-describedby="entry-payment-error"')}${field('Payment reference','reference')}
      <div class="entry-totals" aria-live="polite"><span>GST<strong id="entry-tax"></strong></span><span>Bill total<strong id="purchase-total"></strong></span><span>Still to pay<strong id="entry-due"></strong></span></div>
      <button type="submit" class="primary" ${shortcutAttribute(shortcutSettings().entrySave)}>Save stock${shortcutHint('entrySave')}</button><span id="entry-payment-error" class="entry-payment-error" role="status"></span>
    </footer>`);
  renderPurchaseLines();
  if (!draft) ($('#f-vendorId-search',form) || form.elements.vendorId).focus();
  return form;
}

function purchaseRow(line, index) {
  const m = findMedicine(line.medicineId);
  const unit = m ? PharmacyProducts.label(m,line.unit) : '';
  const controls = [
    select('Product',`medicineId-${index}`,[['','Search or scan barcode'],...state.medicines.filter(p=>p.active).map(p=>[p.id,p.name])],line.medicineId,'required'),
    field('Batch no.',`batch-${index}`,'text',line.batch,m && PharmacyProducts.isMedicine(m)?'required':''),
    field('Expiry',`expiry-${index}`,'month',line.expiry,m && PharmacyProducts.tracksExpiry(m)?'required':''),
    select('Buy by',`unit-${index}`,m?PharmacyProducts.options(m):[['','Choose product']],line.unit,'required'),
    field('Qty billed',`quantity-${index}`,'number',line.quantity,'required min="1" step="1"'),
    field('Free qty',`free-${index}`,'number',line.free,'min="0" step="1"'),
    field('Buy rate before GST',`rate-${index}`,'number',line.rate,'required min="0.01" step="0.01"') + `<small class="entry-unit">${unit?`/ ${esc(unit)}`:''}</small>`,
    field('MRP as printed',`mrp-${index}`,'number',line.mrp,'required min="0.01" step="0.01"') + `<small class="entry-unit">${unit?`/ ${esc(unit)}`:''}</small>`,
    field('Discount %',`discount-${index}`,'number',line.discount,'min="0" max="100" step="0.01"')
  ];
  return `<tr class="line-editor" data-line="${index}"><td>${index+1}</td>${controls.map(control=>`<td>${control}</td>`).join('')}<td><output data-line-total></output><small data-line-stock class="entry-unit"></small></td><td>${btn('Remove','purchase-remove',`data-index="${index}" ${purchaseLines.length===1?'disabled':''}`)}</td></tr>`;
}

function renderPurchaseLines(focusIndex) {
  const body = $('#purchase-lines');
  body.innerHTML = purchaseLines.map(purchaseRow).join('');
  const barcodes = new Map(state.medicines.map(product=>[product.id,product.barcode]));
  for (const select of $$('select[name^="medicineId-"]',body)) {
    for (const option of select.options) option.dataset.search = barcodes.get(option.value) || '';
  }
  $('#entry-stock-count').textContent = String(purchaseLines.length);
  updatePurchaseTotal();
  PharmaControls.enhance();
  if (focusIndex !== undefined) $(`#f-medicineId-${focusIndex}-search`)?.focus();
}

function collectPurchaseLines() {
  const body = $('#purchase-lines');
  if (!body) return;
  for (const [index,row] of $$('.line-editor',body).entries()) {
    for (const key of Object.keys(newPurchaseLine())) purchaseLines[index][key] = $(`[name="${key}-${index}"]`,row).value;
  }
}

function purchaseProductChanged(select) {
  const row = select.closest('tr');
  const index = Number(row.dataset.line);
  const line = purchaseLines[index];
  const m = findMedicine(select.value);
  if (!m) return;
  line.unit = PharmacyProducts.defaultUnit(m);
  const unit = $(`[name="unit-${index}"]`,row);
  unit.replaceChildren(...PharmacyProducts.options(m).map(([key,label])=>new Option(PharmacyI18n.translate(label),key)));
  unit.value = line.unit;
  for (const key of ['batch','expiry','rate','mrp']) $(`[name="${key}-${index}"]`,row).value = line[key] = '';
  $(`[name="batch-${index}"]`,row).required = PharmacyProducts.isMedicine(m);
  $(`[name="expiry-${index}"]`,row).required = PharmacyProducts.tracksExpiry(m);
}

function updatePurchaseTotal() {
  const form = $('#purchase[data-entry]');
  if (!form) return;
  let tax = 0, total = 0;
  const rows = $$('.line-editor',form);
  for (const [index,line] of purchaseLines.entries()) {
    const m = findMedicine(line.medicineId);
    const row = rows[index];
    const taxable = m ? Math.round(Math.round(Number(line.rate || 0)*100)*Number(line.quantity)*(1-Number(line.discount || 0)/100)) : 0;
    const lineTax = Math.round(taxable*(m?.gst || 0)/100);
    tax += lineTax;
    total += taxable + lineTax;
    $('[data-line-total]',row).textContent = cash(taxable + lineTax);
    const unit = m && line.unit ? PharmacyProducts.label(m,line.unit) : '';
    for (const label of $$('.entry-unit:not([data-line-stock])',row)) label.textContent = unit ? `/ ${PharmacyI18n.translate(unit)}` : '';
    const units = unit ? (Number(line.quantity)+Number(line.free))*PharmacyProducts.conversion(m,line.unit) : 0;
    $('[data-line-stock]',row).textContent = unit ? `+${units} ${PharmacyI18n.translate(PharmacyProducts.baseUnit(m))}` : '';
  }
  const paid = Math.round(Number(form.elements.paid.value || 0)*100);
  const error = paid > total ? PharmacyI18n.translate('Payment exceeds purchase total') : '';
  form.elements.paid.setCustomValidity(error);
  $('#entry-payment-error',form).textContent = error;
  $('#entry-tax',form).textContent = cash(tax);
  $('#purchase-total',form).textContent = cash(total);
  $('#entry-due',form).textContent = cash(Math.max(0,total-paid));
}
