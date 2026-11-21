(function(root) {
  'use strict';
  const methods = ['Cash','UPI','Card','Bank'];
  const sum = (rows,key) => rows.reduce((n,r) => n + (Number(r[key]) || 0),0);
  const normalized = value => String(value || '').toLocaleLowerCase('en-IN').trim();
  function invoiceParty(state,doc,type) {
    return type === 'sale' ? doc.customer || state.customers.find(c => c.id === doc.customerId) || {} : state.vendors.find(v => v.id === doc.vendorId) || {};
  }
  function findInvoices(state,type,query) {
    const phoneQuery = /^[+\d\s()-]+$/.test(String(query).trim()) ? String(query).replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'') : '';
    const words = normalized(query).split(/\s+/).filter(Boolean);
    return (type === 'sale' ? state.sales : state.purchases).filter(doc => {
      const party = invoiceParty(state,doc,type);
      const search = normalized(`${doc.number} ${doc.invoice || ''} ${party.name || ''} ${party.phone || ''} ${(party.phone || '').replace(/\D/g,'')}`);
      return words.every(word => search.includes(word)) || (!!phoneQuery && (party.phone || '').replace(/\D/g,'').includes(phoneQuery));
    }).slice().sort((a,b) => (b.at || b.date).localeCompare(a.at || a.date) || b.number.localeCompare(a.number));
  }
  function timestamp(state,record) {
    if (record.at) return record.at;
    const audit = state.audit?.find(a => a.record === record.id);
    if (audit?.at) return audit.at;
    if (record.documentId) {
      const doc = [...state.sales,...state.purchases,...state.returns].find(d => d.id === record.documentId);
      if (doc) return doc.at || state.audit?.find(a => a.record === doc.id)?.at || '';
    }
    return '';
  }
  function finance(state,filter={}) {
    const within = r => (!filter.from || r.date >= filter.from) && (!filter.to || r.date <= filter.to) && (!filter.cashierId || r.actor === filter.cashierId);
    const sales = state.sales.filter(within), ids = new Set(sales.map(s => s.id));
    const returns = state.returns.filter(r => r.type === 'sale' && within(r));
    const payments = state.payments.filter(p => p.partyType === 'customer' && within(p));
    const billing = state.payments.filter(p => p.partyType === 'customer' && p.direction === 'in' && ids.has(p.documentId));
    const saleIds = new Set(state.sales.map(s => s.id));
    const modes = methods.map(mode => {
      const entries = payments.filter(p => p.mode === mode), incoming = entries.filter(p => p.direction === 'in'), outgoing = entries.filter(p => p.direction === 'out');
      return {mode, atBilling:sum(billing.filter(p => p.mode === mode),'amount'), collections:sum(incoming.filter(p => !saleIds.has(p.documentId)),'amount'), received:sum(incoming,'amount'), refunded:sum(outgoing,'amount'), net:sum(incoming,'amount')-sum(outgoing,'amount')};
    });
    // Outstanding is a customer ledger balance as of the end date, across all cashiers.
    const until = r => !filter.to || r.date <= filter.to;
    const dues = state.customers.map(c => {
      const invoices = state.sales.filter(s => s.customerId === c.id && until(s));
      const credits = state.returns.filter(r => r.type === 'sale' && r.partyId === c.id && until(r));
      const receipts = state.payments.filter(p => p.partyType === 'customer' && p.partyId === c.id && until(p));
      const billed=sum(invoices,'total'), returned=sum(credits,'total'), received=receipts.reduce((n,p)=>n+(p.direction==='in'?p.amount:-p.amount),0);
      return {...c,billed,returned,received,balance:(c.opening||0)+billed-returned-received};
    }).filter(c => c.balance !== 0).sort((a,b)=>b.balance-a.balance);
    const dates = [...new Set([...sales,...payments,...returns].map(r=>r.date))].sort().reverse();
    const daily = dates.map(date => {
      const bills = sales.filter(s=>s.date===date), credits=returns.filter(r=>r.date===date), entries=payments.filter(p=>p.date===date);
      return {date,bills:bills.length,gross:sum(bills,'total'),returns:sum(credits,'total'),credit:sum(bills,'due'),...Object.fromEntries(methods.map(mode=>[mode,entries.filter(p=>p.mode===mode).reduce((n,p)=>n+(p.direction==='in'?p.amount:-p.amount),0)]))};
    });
    const gross=sum(sales,'total'), returnValue=sum(returns,'total');
    return {sales,returns,payments,modes,dues,daily,gross,returnValue,netSales:gross-returnValue,creditAtBilling:sum(sales,'due'),received:sum(modes,'received'),refunded:sum(modes,'refunded'),outstanding:sum(dues.filter(c=>c.balance>0),'balance'),customerCredit:-sum(dues.filter(c=>c.balance<0),'balance')};
  }
  const api={findInvoices,invoiceParty,timestamp,finance,methods};
  if(typeof module==='object' && module.exports) module.exports=api; else root.PharmacyReports=api;
})(typeof window==='object'?window:globalThis);
