'use strict';
window.ListViews = (() => {
  const preferences = {}, remoteCache={}, tickets={}, scrollPending=new Set();
  function afterUpdate(view){if(scrollPending.delete(view))requestAnimationFrame(()=>PharmaControls.scrollTable(view));}
  const isRemote=view=>state?.meta?.recent && ['sales','purchases','returns','payments'].includes(view);
  const remoteName=(view,row)=>view==='payments'?{...row,name:(row.partyType==='vendor'?state.vendors:state.customers).find(p=>p.id===row.partyId)?.name || 'Walk-in'}:row;
  const defaults = view => ({ q: '', sort: ['inventory', 'vendors', 'customers'].includes(view) ? 'name' : 'date', order: ['inventory', 'vendors', 'customers'].includes(view) ? 'asc' : 'desc', page: 1, size: 25 });
  const prefs = view => preferences[view] ||= defaults(view);
  const option = (view, key, label, options) => `<div><label for="list-${view}-${key}">${esc(label)}</label><select id="list-${view}-${key}" data-list="${view}" data-key="${key}">${options.map(([value, name]) => `<option value="${esc(value)}" ${String(prefs(view)[key] || '') === String(value) ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></div>`;
  const input = (view, key, label, type = 'search', placeholder = '') => `<div class="${key === 'q' ? 'list-search' : ''}"><label for="list-${view}-${key}">${esc(label)}${key==='q'?shortcutHint('pageSearch'):''}</label><input id="list-${view}-${key}" data-list="${view}" data-key="${key}" type="${type}" ${key==='q'?shortcutAttribute(shortcutSettings().pageSearch):''} value="${esc(prefs(view)[key] || '')}" placeholder="${esc(placeholder)}"></div>`;
  function toolbar(view) {
    const isInventory = view === 'inventory', batches = view === 'batches', parties = ['vendors', 'customers'].includes(view), sales = view === 'sales', purchases = view === 'purchases';
    const dated = !isInventory && !parties;
    const search = input(view, 'q', 'Search', 'search', isInventory ? 'Product, category, salt, barcode, rack…' : 'Search these records…');
    let html = '';
    if (dated) html += input(view, 'from', batches ? 'Expiry from' : 'From date', 'date') + input(view, 'to', batches ? 'Expiry to' : 'To date', 'date');
    if (isInventory || batches) html += option(view, 'stock', 'Stock', [['', 'All stock'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']]);
    if (isInventory) html += option(view,'kind','Product type',[['','All products'],['medicine','Medicines'],['retail','Retail products']]) + option(view,'category','Category',[['','All categories'],...[...new Set(state.medicines.map(m=>m.category || 'Medicines'))].sort().map(c=>[c,c])]) + option(view, 'active', 'Product status', [['', 'All products'], ['active', 'Active'], ['inactive', 'Inactive']]) + option(view, 'schedule', 'Schedule', [['', 'All schedules'], ...['OTC', 'H', 'H1', 'X'].map(x => [x, x])]) + option(view, 'manufacturer', 'Manufacturer', [['', 'All manufacturers'], ...[...new Set(state.medicines.map(x => x.manufacturer).filter(Boolean))].sort().map(x => [x, x])]);
    if (batches) html += option(view, 'expiry', 'Expiry', [['', 'All expiry dates'], ['expired', 'Expired'], ['soon30', 'Next 30 days'], ['soon90', 'Next 90 days'], ['valid', 'Unexpired']]);
    if (purchases || batches) html += option(view, 'vendorId', 'Vendor', [['', 'All vendors'], ...partyOptions('vendor')]);
    if (sales) html += option(view, 'cashierId', 'Cashier', [['', 'All cashiers'], ...(state.meta?.cashiers || [...new Map(state.sales.map(s => [s.actor, [s.actor, s.cashier]])).values()])]) + option(view, 'mode', 'Payment mode at billing', [['', 'All modes'], ...modes]);
    if (sales || purchases) html += option(view, 'status', 'Payment at billing', [['', 'All bills'], ['paid', 'Fully paid'], ['partial', 'Partly paid'], ['credit', 'Unpaid / credit'],['cancelled','Cancelled']]);
    if (parties) html += option(view, 'balance', 'Outstanding', [['', 'All accounts'], ['owed', 'Balance due'], ['settled', 'Settled'], ['credit', 'Return credit']]);
    if (view === 'returns') html += option(view, 'type', 'Return type', [['', 'All returns'], ['sale', 'Sales returns'], ['purchase', 'Purchase returns']]);
    if (view === 'payments') html += option(view, 'type', 'Direction', [['', 'All entries'], ['in', 'Received'], ['out', 'Paid out']]) + option(view, 'mode', 'Mode', [['', 'All modes'], ...modes]);
    const sorts = parties ? [['name', 'Name'], ['balance', 'Balance']] : isInventory ? [['name', 'Product name'], ['stock', 'Stock quantity'], ['manufacturer', 'Manufacturer']] : batches ? [['date', 'Expiry'], ['name', 'Product name'], ['stock', 'Stock quantity'], ['amount', 'MRP']] : [['date', 'Date'], ['name', 'Reference / name'], ['amount', 'Amount']];
    html += option(view, 'sort', 'Sort by', sorts) + option(view, 'order', 'Order', [['asc', 'Ascending'], ['desc', 'Descending']]) + option(view, 'size', 'Rows', isRemote(view)?[[25,'25'],[50,'50'],[100,'100']]:[[25,'25'],[50,'50'],[100,'100'],[100000,'All']]) + btn('Reset', 'list-reset', `data-view="${view}"`);
    return `<div class="register-tools">${search}<details class="register-filters"><summary>Filters &amp; sorting</summary><div class="list-controls">${html}</div></details></div>`;
  }
  function records(view) {
    if(isRemote(view)&&remoteCache[view])return remoteCache[view].rows.map(r=>remoteName(view,r));
    if (view === 'inventory') return state.medicines.map(m => ({ ...m, kind:m.kind || 'medicine', category:m.category || 'Medicines', stock: available(m.id), search: `${m.name} ${m.composition} ${m.strength} ${m.barcode} ${m.manufacturer} ${m.hsn} ${m.rack} ${m.category || 'Medicines'}` }));
    if (view === 'batches') return state.batches.map(b => { const m = findMedicine(b.medicineId); return { ...b, name: m?.name || '', date: b.expiry, stock: b.quantity, minStock: m?.minStock || 0, amount: b.mrp, search: `${m?.name} ${m?.composition} ${b.batch} ${m?.barcode} ${m?.rack}` }; });
    if (view === 'sales') return state.sales.map(s => ({ ...s, name: s.number, amount: s.total, cashierId: s.actor, status: s.paid >= s.total ? 'paid' : s.paid ? 'partial' : 'credit', modes: state.payments.filter(p => p.documentId === s.id && p.direction === 'in').map(p => p.mode), search: `${s.number} ${s.customer.name} ${s.customer.phone || ''} ${s.cashier} ${s.items.map(i => `${i.name} ${i.batch}`).join(' ')}` }));
    if (view === 'purchases') return state.purchases.map(p => { const paid = state.payments.filter(x => x.documentId === p.id && x.direction === 'out').reduce((a, x) => a + x.amount, 0); return { ...p, name: p.number, amount: p.total, status: paid >= p.total ? 'paid' : paid ? 'partial' : 'credit', search: `${p.number} ${p.invoice} ${state.vendors.find(v => v.id === p.vendorId)?.name} ${p.items.map(i => `${i.name} ${i.batch}`).join(' ')}` }; });
    if (view === 'vendors' || view === 'customers') return state[view].map(p => ({ ...p, balance: balance(view === 'vendors' ? 'vendor' : 'customer', p.id), search: `${p.name} ${p.phone} ${p.address} ${p.gstin} ${p.drugLicense}` }));
    if (view === 'returns') return state.returns.map(r => ({ ...r, name: r.number, amount: r.total, search: `${r.number} ${r.originalNumber} ${r.reason} ${r.items.map(i => `${i.name} ${i.batch}`).join(' ')}` }));
    if (view === 'payments') return state.payments.map(p => ({ ...p, type: p.direction, modes: [p.mode], name: (p.partyType === 'vendor' ? state.vendors : state.customers).find(x => x.id === p.partyId)?.name || 'Walk-in', search: `${p.mode} ${p.reference} ${(p.partyType === 'vendor' ? state.vendors : state.customers).find(x => x.id === p.partyId)?.name || 'Walk-in'}` }));
    return [];
  }
  function rows(view) { return isRemote(view)&&remoteCache[view]?records(view):PharmacyCatalog.filterRows(records(view), prefs(view), day()); }
  function result(view) {
    if(isRemote(view)&&!remoteCache[view])return '<p role="status">Loading register…</p>';
    const filtered = rows(view), p = prefs(view), remote=isRemote(view)?remoteCache[view]:null; if(!remote)p.page = Math.max(1, Math.min(p.page, Math.ceil(filtered.length / +p.size) || 1));
    const start = (p.page - 1) * +p.size; const shown = remote?filtered:filtered.slice(start,start + +p.size); const total=remote?remote.total:filtered.length, totalPages=remote?remote.pages:Math.ceil(filtered.length/+p.size)||1;
    let content;
    if (view === 'inventory') content = table(['Product', 'HSN / GST', 'Pack', 'Available stock', 'Rack', ''], shown.map(m => row([`<div class="medicine-cell">${imageThumb(m.image, m.name)}<div><strong>${esc(m.name)} ${esc(m.strength)}</strong><small>${esc(m.composition)} · ${esc(m.manufacturer)}</small><br>${badge(m.category || 'Medicines')} ${PharmacyProducts.isMedicine(m) ? badge(m.schedule) : ''} ${!m.active ? badge('Inactive', 'bad') : ''}</div></div>`, `${esc(m.hsn || '—')} / ${m.gst}%`, `${m.stripSize} ${esc(PharmacyProducts.baseUnit(m))} / ${esc(m.packLabel || 'strip')}<br>${m.boxStrips} ${esc(m.packLabel || 'strip')} / ${esc(m.caseLabel || 'box')}`, badge(`${m.stock} ${esc(PharmacyProducts.baseUnit(m))}`, m.stock <= m.minStock ? 'warn' : ''), esc(m.rack || '—'), tableActions(manage()?actionButton('Edit','medicine',m.id,'link'):'',recordButtons('product',m))])));
    if (view === 'batches') content = table(['Product / lot', 'Expiry', 'Stock', 'MRP / base unit', ...(manage() ? ['Cost / base unit'] : []), 'Status'], shown.map(b => row([`<strong>${esc(b.name)}</strong>${esc(b.batch)}`, b.expiry ? formatDate(b.expiry) : 'Not applicable', b.quantity, cash(b.mrp), ...(manage() ? [cash(b.cost)] : []), b.expiry && b.expiry < day() ? badge('Expired · blocked', 'bad') : b.quantity ? badge('Available') : badge('Empty', 'warn')])));
    if (view === 'sales') content = salesTable(shown);
    if (view === 'purchases') content = table(['Purchase / supplier bill', 'Vendor', 'Invoice date / entry time (IST)', 'Total', 'Payment at billing', ''], shown.map(p => row([`<strong>${esc(p.number)}</strong>${esc(p.invoice)}`, esc(state.vendors.find(v => v.id === p.vendorId)?.name), `${formatDate(p.date)}<br><small>Entered ${esc(entryDate(p))}</small>`, cash(p.total), badge(p.status, p.status === 'paid' ? '' : 'warn'), tableActions(p.cancelled?badge('Cancelled','bad'):'',actionButton('Details', 'purchase-detail', p.id, 'link'),admin()&&!p.cancelled?btn('Cancel invoice','cancel-invoice',`data-type="purchase" data-id="${esc(p.id)}"`,'danger'):'')])));
    if (view === 'vendors' || view === 'customers') { const type = view === 'vendors' ? 'vendor' : 'customer'; content = table(['Name', 'Contact', 'GSTIN', 'Balance', ''], shown.map(p => row([`<strong>${esc(p.name)}</strong><small>${esc(p.address)}</small>`, esc(p.phone || '—'), esc(p.gstin || '—'), cash(p.balance), `<div class="table-actions">${btn('Edit','party',`data-id="${p.id}" data-type="${type}"`,'link','editRecord')}${btn('Ledger', 'ledger', `data-id="${p.id}" data-type="${type}"`, 'link')}${btn('Payment', 'payment', `data-id="${p.id}" data-type="${type}"`, 'link')}${recordButtons(type,p)}</div>`]))); }
    if (view === 'returns') content = table(['Return note', 'Original invoice', 'Type', 'Date & time (IST)', 'Credit value', 'Reason', ''], shown.map(r => row([esc(r.number), esc(r.originalNumber), badge(r.type), entryDate(r), cash(r.total), esc(r.reason), actionButton('View / print', 'return-note', r.id, 'link')])));
    if (view === 'payments') content = table(['Date & time (IST)', 'Direction', 'Party', 'Mode / reference', 'Amount'], shown.map(p => row([entryDate(p), badge(p.direction === 'in' ? 'Received' : 'Paid out', p.direction === 'out' ? 'warn' : ''), esc(p.name), `${esc(p.mode)}<br><small>${esc(p.reference)}</small>`, cash(p.amount)])));
    let bulk='';
    if(admin()&&['inventory','customers','vendors'].includes(view)&&shown.length){
      const selected=PharmaControls.selection(view),allIds=new Set((view==='inventory'?state.medicines:state[view]).map(r=>r.id));for(const id of selected)if(!allIds.has(id))selected.delete(id);
      let index=-1;content=content.replace(/<tr>/g,()=>{index++;if(index===0)return '<tr><th><input class="table-select" type="checkbox" data-select-page="'+view+'" aria-label="Select current page" '+(shown.every(r=>selected.has(r.id))?'checked':'')+'></th>';const record=shown[index-1];return '<tr class="'+(selected.has(record.id)?'row-selected':'')+'"><td><input class="table-select" type="checkbox" data-row-select data-view="'+view+'" value="'+esc(record.id)+'" aria-label="Select '+esc(record.name)+'" '+(selected.has(record.id)?'checked':'')+'></td>';});
      bulk='<div class="bulk-toolbar"><span><strong data-selected-count="'+view+'">'+selected.size+'</strong> selected</span>'+btn('Delete selected','bulk-delete','data-view="'+view+'" '+(!selected.size?'disabled':''),'danger')+'</div>';
    }
    if (!filtered.length) content = empty((state.meta?.counts?.[view] ?? records(view).length) ? 'No matching records' : 'No records yet', (state.meta?.counts?.[view] ?? records(view).length) ? 'Try another search or reset the filters.' : 'Add records to begin.');
    return `<div class="register-result-head"><div class="list-summary" data-row-start="${start}" role="status">${filtered.length ? `${start + 1}–${start + shown.length}` : '0'} of ${total} matching records · ${state.meta?.counts?.[view] ?? records(view).length} total</div>${bulk}</div>${content}<div class="pagination">${btn('Previous', 'list-page', `data-view="${view}" data-step="-1" ${p.page <= 1 ? 'disabled' : ''}`,'','previousPage')}<span>Page ${p.page} of ${totalPages}</span>${btn('Next', 'list-page', `data-view="${view}" data-step="1" ${start + shown.length >= total ? 'disabled' : ''}`,'','nextPage')}</div>`;
  }
  const shell = view => `${toolbar(view)}<div id="list-results-${view}">${result(view)}</div>`;
  const updateTimers = {};
  function update(view) {
    if(isRemote(view)){clearTimeout(updateTimers[view]);updateTimers[view]=setTimeout(()=>load(view),75);return;}
    const target = $(`#list-results-${view}`); if (!target) return;
    if (records(view).length < 500) { target.innerHTML = result(view); afterUpdate(view); return; }
    clearTimeout(updateTimers[view]);
    updateTimers[view] = setTimeout(async () => {
      beginWork('Filtering and sorting records…', true);
      try { await paint(); const current = $(`#list-results-${view}`); if (current) current.innerHTML = result(view); afterUpdate(view); persistWorkspace(); }
      catch (e) { toast(e.message); } finally { endWork(); }
    }, 75);
  }
  async function load(view) {
    const target=$(`#list-results-${view}`);if(!target||!isRemote(view))return;
    const ticket=tickets[view]=(tickets[view]||0)+1;
    target.setAttribute('aria-busy','true');
    try {
      const p=prefs(view),result=await api(`records?${new URLSearchParams({view,...p,size:Math.min(100,+p.size)})}`);
      if(ticket!==tickets[view]||!$(`#list-results-${view}`))return;
      remoteCache[view]=result;p.page=result.page;p.size=result.size;cacheRecords(view,result.rows);
      $(`#list-results-${view}`).innerHTML=resultHtml(view);afterUpdate(view);persistWorkspace();
    }catch(e){if(ticket===tickets[view]){target.textContent=e.message;toast(e.message);}}finally{target.removeAttribute('aria-busy');}
  }
  const resultHtml=view=>result(view);
  async function exportRecords(view) {
    const result=await api(`records?${new URLSearchParams({view,...prefs(view),all:'1',size:'100000',page:'1'})}`);
    if(result.total>result.rows.length)throw new Error('Export exceeds 100,000 records. Choose a smaller date range.');return result.rows;
  }
  function invalidate(){for(const key of Object.keys(remoteCache))delete remoteCache[key];for(const key of Object.keys(tickets))tickets[key]++;}
  function loadVisible(){for(const view of ['sales','purchases','returns','payments'])if($(`#list-results-${view}`)&&!$(`#list-results-${view}`).closest('[hidden]'))load(view);}
  function inventory() { return `<div class="actions list-actions">${btn('Export filtered product CSV', 'export-medicines')}</div><section class="panel"><h2>Product catalogue</h2>${shell('inventory')}</section><section class="panel"><div class="panel-head"><h2>Batch stock</h2>${manage()?btn('Import stock CSV','transfer-import','data-view="stock"'):''}</div>${shell('batches')}</section>${manage()?MasterView.panels():''}`; }
  function sales() { return shell('sales'); }
  function purchases() { return `<section class="panel">${shell('purchases')}</section>`; }
  function parties(type) { const view = type === 'vendor' ? 'vendors' : 'customers'; return `<section class="panel">${shell(view)}</section><div class="cards register-metrics">${metric(type === 'vendor' ? 'Supplier outstanding' : 'Customer outstanding', cash(state[view].reduce((a, p) => a + Math.max(0, balance(type, p.id)), 0)), 'Across all accounts')}${metric('Total records', state[view].length, 'Opening balances included')}</div>`; }
  function returnsView() { return `<section class="panel">${shell('returns')}<p class="muted register-note">Return credits reference original invoices. Use the party ledger to settle outstanding credits.</p></section>`; }
  function handleControl(event) { const el = event.target.closest('[data-list]'); if (!el) return; const p = prefs(el.dataset.list); p[el.dataset.key] = el.value; p.page = 1; update(el.dataset.list); persistWorkspace(); }
  document.addEventListener('input', handleControl);
  document.addEventListener('change', handleControl);
  document.addEventListener('click', e => { const b = e.target.closest('[data-action="list-reset"], [data-action="list-page"]'); if (!b) return; const view = b.dataset.view; if (b.dataset.action === 'list-reset') { preferences[view] = defaults(view); render(); } else { prefs(view).page += Number(b.dataset.step); scrollPending.add(view); update(view); } persistWorkspace(); });
  function restore(value) {
    for (const key of Object.keys(preferences)) delete preferences[key];
    for (const view of ['inventory','batches','sales','purchases','vendors','customers','returns','payments']) {
      const saved = value?.[view]; if (!saved || typeof saved !== 'object') continue;
      const p = { ...defaults(view) };
      for (const key of ['kind','category','q','sort','order','from','to','stock','expiry','active','manufacturer','schedule','vendorId','cashierId','mode','status','balance','type']) if (typeof saved[key] === 'string' && saved[key].length <= 1000) p[key] = saved[key];
      p.page = Number.isInteger(saved.page) && saved.page > 0 ? saved.page : 1;
      p.size = [25,50,100,100000].includes(+saved.size) ? +saved.size : 25;
      preferences[view] = p;
    }
  }
  return { loadVisible, invalidate, exportRecords, inventory, sales, purchases, parties, returnsView, shell, rows, preferences: () => structuredClone(preferences), restore };
})();
