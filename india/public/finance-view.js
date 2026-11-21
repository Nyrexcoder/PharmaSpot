'use strict';
window.FinanceView = (() => {
  let cached=null,ticket=0;
  const remote=()=>!!state.meta?.recent;
  function render() {
    return `<section class="panel finance-panel" id="finance-section"><div class="panel-head"><div><h2>Sales, payments & udhaar report</h2><small>Amounts in INR · timestamps in IST</small></div><button type="button" data-finance-action="export" class="primary">Export full report CSV</button></div><div class="finance-filters"><div><label for="finance-from">Report from</label><input id="finance-from" type="date" data-finance-filter="from" value="${esc(financeFilters.from)}"></div><div><label for="finance-to">Report to</label><input id="finance-to" type="date" data-finance-filter="to" value="${esc(financeFilters.to)}"></div><div><label for="finance-cashier">Report cashier</label><select id="finance-cashier" data-finance-filter="cashierId"><option value="">All cashiers</option>${(state.meta?.cashiers || [...new Map([...state.sales,...state.payments].map(s=>[s.actor,s.cashier || state.users.find(u=>u.id===s.actor)?.name || s.actor])).entries()]).map(([id,name])=>`<option value="${esc(id)}" ${financeFilters.cashierId===id?'selected':''}>${esc(name)}</option>`).join('')}</select></div><div class="actions"><button type="button" data-finance-action="today">Today</button><button type="button" data-finance-action="month">This month</button><button type="button" data-finance-action="all">All dates</button></div></div><div id="finance-output">${output()}</div></section>`;
  }
  function paged(key, rows, headers, cells) {
    const meta=remote()?cached?.pagination?.[key]:null; const count=meta?meta.total:rows.length;
    const pages=meta?meta.pages:Math.max(1,Math.ceil(rows.length/25));
    const page=financePages[key]=meta?meta.page:Math.max(1,Math.min(Number(financePages[key])||1,pages));
    const shown=meta?rows:rows.slice((page-1)*25,page*25);
    return `${table(headers,shown.map(cells))}<div class="pagination"><small>${rows.length} records · page ${page} of ${pages}</small><button type="button" data-finance-action="page" data-table="${key}" data-step="-1" ${page===1?'disabled':''}>Previous</button><button type="button" data-finance-action="page" data-table="${key}" data-step="1" ${page===pages?'disabled':''}>Next</button></div>`;
  }
  function invoicePayments(doc) { if(doc.billingMethods)return PharmacyReports.methods.map(mode=>doc.billingMethods[mode]||0); return PharmacyReports.methods.map(mode => state.payments.filter(p=>p.documentId===doc.id && p.partyType==='customer' && p.direction==='in' && p.mode===mode).reduce((n,p)=>n+p.amount,0)); }
  function paymentParty(p) { return p.partyName || state.customers.find(c=>c.id===p.partyId)?.name || 'Walk-in'; }
  function paymentReference(p) { return p.invoiceNumber || state.sales.find(s=>s.id===p.documentId)?.number || state.returns.find(r=>r.id===p.documentId)?.number || 'Customer ledger'; }
  function output() {
    if (financeFilters.from && financeFilters.to && financeFilters.from>financeFilters.to) return '<p class="error" role="alert">Report from date must be before or equal to Report to date.</p>';
    if(remote()&&!cached)return '<p role="status">Loading payment and udhaar report�</p>';
    const r=remote()?cached:PharmacyReports.finance(state,financeFilters);
    return `<h3>Payment method breakdown</h3>${table(['Method','At billing','Later collections','Total received','Refunds paid','Net receipts'],r.modes.map(m=>row([esc(m.mode),cash(m.atBilling),cash(m.collections),cash(m.received),cash(m.refunded),cash(m.net)])))}<p class="finance-period">${esc(financeFilters.from ? formatDate(financeFilters.from) : 'Beginning')} – ${esc(financeFilters.to ? formatDate(financeFilters.to) : 'Latest')} · ${r.pagination?.invoices.total ?? r.sales.length} bills · gross ${cash(r.gross)} · return credits ${cash(r.returnValue)}</p><p class="muted">Later collections settle earlier customer balances. Refunds are money paid out; a return credit may remain in the customer ledger until settled.</p><div class="cards finance-cards">${r.modes.map(m=>metric(`${m.mode} sales`,cash(m.atBilling),'Collected at original billing')).join('')}${metric('Net sales',cash(r.netSales),'Gross invoices less return credits in period')}${metric('New udhaar',cash(r.creditAtBilling),'Unpaid amount at original billing in period')}${metric('Customer receipts',cash(r.received),'Billing receipts plus later ledger collections')}${metric('Outstanding udhaar',cash(r.outstanding),'All customers & cashiers · as of report end date')}</div><details open class="finance-details"><summary>Invoice-wise sales · ${r.pagination?.invoices.total ?? r.sales.length} bills</summary>${paged('invoices',r.sales.slice().sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date)||b.number.localeCompare(a.number)),['Invoice / time (IST)','Customer / mobile','Bill total',...PharmacyReports.methods,'Udhaar at billing',''],s=>row([`<strong>${esc(s.number)}</strong><small>${esc(entryDate(s))}</small>`,`${esc(s.customer.name)}<br><small>${esc(s.customer.phone||'')}</small>`,cash(s.total),...invoicePayments(s).map(cash),cash(s.due),actionButton('View / print','receipt',s.id,'link')]))}</details><details class="finance-details"><summary>Daily summary · ${r.pagination?.daily.total ?? r.daily.length} days</summary>${paged('daily',r.daily,['Date','Bills','Gross sales','Return credits','New udhaar',...PharmacyReports.methods.map(m=>`${m} net receipts`)],d=>row([formatDate(d.date),d.bills,cash(d.gross),cash(d.returns),cash(d.credit),...PharmacyReports.methods.map(m=>cash(d[m]))]))}</details><details class="finance-details"><summary>Customer collections & refunds · ${r.pagination?.payments.total ?? r.payments.length} entries</summary>${paged('payments',r.payments.slice().sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date)),['Time (IST)','Customer','Invoice / ledger','Method','Direction','Reference','Amount'],p=>row([esc(entryDate(p)),esc(paymentParty(p)),esc(paymentReference(p)),esc(p.mode),p.direction==='in'?'Received':'Refund paid',esc(p.reference),cash(p.amount)]))}</details><details class="finance-details"><summary>Outstanding customer balances · ${r.pagination?.dues.total ?? r.dues.length} accounts</summary><p class="muted">As of ${esc(financeFilters.to ? formatDate(financeFilters.to) : 'latest')}, across all dates and cashiers: opening + bills − return credits − net payments. Negative balances are customer credit. Total customer credit: ${cash(r.customerCredit)}.</p>${paged('dues',r.dues,['Customer','Mobile','Opening','Bills','Return credits','Net paid','Balance',''],c=>row([esc(c.name),esc(c.phone),cash(c.opening),cash(c.billed),cash(c.returned),cash(c.received),cash(c.balance),btn('Ledger','ledger',`data-id="${esc(c.id)}" data-type="customer"`,'link')]))}</details>`;
  }
  function updateOutput() {
    const opened = $$('#finance-output details').map(el=>el.open); $('#finance-output').innerHTML=output();
    $$('#finance-output details').forEach((el,i)=>{ if(opened[i] !== undefined) el.open=opened[i]; }); window.PageTabs?.finance($('#finance-output'));
  }
  function exportRows(report) {
    const r=report || PharmacyReports.finance(state,financeFilters), rupees=value=>(value||0)/100;
    return [
      ['SALES, PAYMENTS & UDHAAR REPORT','INR','Time zone: IST'],['From',financeFilters.from||'Beginning','To',financeFilters.to||'Latest','Cashier',financeFilters.cashierId||'All'],
      ['SUMMARY','Gross sales','Return credits','Net sales','New udhaar','Customer receipts','Refunds paid','Outstanding as of end (all cashiers)'],['',...['gross','returnValue','netSales','creditAtBilling','received','refunded','outstanding'].map(k=>rupees(r[k]))],
      [],['PAYMENT METHOD','At billing','Later collections','Total received','Refunds paid','Net receipts'],...r.modes.map(m=>[m.mode,...['atBilling','collections','received','refunded','net'].map(k=>rupees(m[k]))]),
      [],['INVOICE','Date','Recorded time IST','Customer','Mobile','Cashier','Total',...PharmacyReports.methods,'Udhaar at billing'],...r.sales.map(s=>[s.number,s.date,entryDate(s),s.customer.name,s.customer.phone,s.cashier,rupees(s.total),...invoicePayments(s).map(rupees),rupees(s.due)]),
      [],['DAILY','Bills','Gross sales','Return credits','New udhaar',...PharmacyReports.methods.map(m=>`${m} net receipts`)],...r.daily.map(d=>[d.date,d.bills,...['gross','returns','credit',...PharmacyReports.methods].map(k=>rupees(d[k]))]),
      [],['PAYMENTS: Recorded time IST','Customer','Invoice / ledger','Method','Direction','Reference','Amount'],...r.payments.map(p=>[entryDate(p),paymentParty(p),paymentReference(p),p.mode,p.direction,p.reference,rupees(p.amount)]),
      [],['CUSTOMER BALANCES (all cashiers, as of report end)','Mobile','Opening','Billed','Return credits','Net paid','Balance'],...r.dues.map(c=>[c.name,c.phone,...['opening','billed','returned','received','balance'].map(k=>rupees(c[k]))])
    ];
  }
  async function fetchReport(all=false){return api(`finance?${new URLSearchParams({...financeFilters,...financePages,all:all?'1':'0'})}`);}
  async function load(){
    if(!remote()){if($('#finance-output'))updateOutput();return;}
    const current=++ticket;
    if(financeFilters.from&&financeFilters.to&&financeFilters.from>financeFilters.to){cached=null;updateOutput();return;}
    try{const result=await fetchReport();if(current!==ticket||!$('#finance-output'))return;cached=result;updateOutput();persistWorkspace();}
    catch(e){if(current===ticket&&$('#finance-output')){$('#finance-output').textContent=e.message;toast(e.message);}}
  }
  function invalidate(){cached=null;ticket++;}
  document.addEventListener('change',event=>{
    const key=event.target.dataset.financeFilter; if(!key)return;
    financeFilters[key]=event.target.value; financePages={}; cached=null; updateOutput(); load(); persistWorkspace();
  });
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-finance-action]'); if(!button)return;
    const action=button.dataset.financeAction;
    if(action==='export') {
      if(financeFilters.from && financeFilters.to && financeFilters.from>financeFilters.to) return toast('Correct the report date range first.');
      beginWork('Preparing full payment and udhaar report…'); button.disabled=true;
      try { await paint(); download(`sales-payment-udhaar-${day()}.csv`,csv(exportRows(remote()?await fetchReport(true):undefined)),'text/csv;charset=utf-8'); } catch(e){toast(e.message);} finally {endWork();button.disabled=false;} return;
    }
    if(action==='page') { const key=button.dataset.table; financePages[key]=(financePages[key]||1)+Number(button.dataset.step); updateOutput(); load(); }
    else {
      financeFilters.from=action==='all'?'':action==='month'?day().slice(0,7)+'-01':day(); financeFilters.to=action==='all'?'':day(); financePages={};
      cached=null; $('#finance-section').outerHTML=render(); load();
    }
    persistWorkspace();
  });
  return {render,exportRows,load,invalidate};
})();
