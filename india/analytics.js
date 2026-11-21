'use strict';
const Reports=require('./public/reports');
function balances(repository,type='customer',to='') {
  const db=repository.db,parties=repository.all(type==='customer'?'customers':'vendors');
  function group(collection,expression,extra='') {const args=[collection];let condition='collection=?';if(to){condition+=' AND date<=?';args.push(to);}if(extra)condition+=' AND '+extra;return new Map(db.prepare(`SELECT party,SUM(${expression}) AS value FROM records WHERE ${condition} GROUP BY party`).all(...args).map(r=>[r.party,r.value||0]));}
  const value="CAST(json_extract(body,'$.total') AS REAL)",bill=group(type==='customer'?'sales':'purchases',value),credits=group('returns',value,`json_extract(body,'$.type')='${type==='customer'?'sale':'purchase'}'`),paid=group('payments',`CAST(json_extract(body,'$.amount') AS REAL)*CASE WHEN direction='${type==='customer'?'in':'out'}' THEN 1 ELSE -1 END`,`json_extract(body,'$.partyType')='${type}'`);
  return parties.map(p=>({...p,billed:bill.get(p.id)||0,returned:credits.get(p.id)||0,received:paid.get(p.id)||0,balance:(p.opening||0)+(bill.get(p.id)||0)-(credits.get(p.id)||0)-(paid.get(p.id)||0)}));
}
function overview(repository,today) {
  const db=repository.db;
  const scalar=(sql,args=[])=>db.prepare(sql).get(...args).n||0;
  const gross=scalar("SELECT SUM(CAST(json_extract(body,'$.total') AS REAL)) n FROM records WHERE collection='sales'");
  const returned=scalar("SELECT SUM(CAST(json_extract(body,'$.total') AS REAL)) n FROM records WHERE collection='returns' AND json_extract(body,'$.type')='sale'");
  const margin=scalar("SELECT SUM(CAST(json_extract(i.value,'$.taxable') AS REAL)-CAST(json_extract(i.value,'$.cost') AS REAL)) n FROM records r,json_each(r.body,'$.items') i WHERE r.collection='sales'")-scalar("SELECT SUM(CAST(json_extract(i.value,'$.taxable') AS REAL)-CAST(json_extract(i.value,'$.cost') AS REAL)) n FROM records r,json_each(r.body,'$.items') i WHERE r.collection='returns' AND json_extract(r.body,'$.type')='sale'");
  const trend=Object.fromEntries(db.prepare("SELECT date,SUM(CAST(json_extract(body,'$.total') AS REAL)) value FROM records WHERE collection='sales' AND date>=date(?,'-6 days') AND date<=? GROUP BY date").all(today,today).map(r=>[r.date,r.value]));
  const stockLosses=scalar("SELECT SUM(CAST(json_extract(body,'$.cost') AS REAL)) n FROM records WHERE collection='adjustments'")+scalar("SELECT SUM(CAST(json_extract(i.value,'$.cost') AS REAL)) n FROM records r,json_each(r.body,'$.items') i WHERE r.collection='returns' AND json_extract(r.body,'$.type')='sale' AND NOT json_extract(i.value,'$.restocked')");
  return {gross,returned,margin,trend,stockLosses,expenses:scalar("SELECT SUM(CAST(json_extract(body,'$.amount') AS REAL)) n FROM records WHERE collection='expenses'"),todaySales:scalar("SELECT SUM(CAST(json_extract(body,'$.total') AS REAL)) n FROM records WHERE collection='sales' AND date=? AND COALESCE(json_extract(body,'$.cancelled'),0)=0",[today]),todayBills:scalar("SELECT COUNT(*) n FROM records WHERE collection='sales' AND date=? AND COALESCE(json_extract(body,'$.cancelled'),0)=0",[today])};
}
function finance(repository,filter={},pages={},all=false) {
  const read=c=>{const result=repository.query(c,{...filter,size:100000,all:true});if(result.total>100000)throw Object.assign(new Error('Report exceeds 100,000 records. Choose a smaller date range.'),{status:400});return result.rows;};
  const sales=read('sales'),returns=read('returns'),payments=read('payments').filter(p=>p.partyType==='customer');
  const r=Reports.finance({sales,returns,payments,customers:[],purchases:[],vendors:[],audit:[]},filter);
  const parties=repository.all('customers');const byParty=new Map(parties.map(c=>[c.id,c]));
  const billing=new Map();for(const p of payments)if(p.documentId&&p.direction==='in'){const methods=billing.get(p.documentId)||{};methods[p.mode]=(methods[p.mode]||0)+p.amount;billing.set(p.documentId,methods);}
  for(const s of r.sales)s.billingMethods=billing.get(s.id)||{};
  const docs=new Map([...sales,...returns].map(d=>[d.id,d]));
  for(const p of r.payments){p.partyName=byParty.get(p.partyId)?.name||'Walk-in';p.invoiceNumber=(p.documentId&&(docs.get(p.documentId)||repository.byId('sales',p.documentId)||repository.byId('returns',p.documentId))?.number)||'Customer ledger';}
  r.dues=balances(repository,'customer',filter.to).filter(c=>c.balance!==0).sort((a,b)=>b.balance-a.balance);
  r.outstanding=r.dues.reduce((n,c)=>n+Math.max(0,c.balance),0);r.customerCredit=r.dues.reduce((n,c)=>n-Math.min(0,c.balance),0);
  r.sales.sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date));r.payments.sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date));
  r.pagination={};for(const [key,rows]of Object.entries({invoices:r.sales,daily:r.daily,payments:r.payments,dues:r.dues})){const page=Math.max(1,Math.min(Number(pages[key])||1,Math.max(1,Math.ceil(rows.length/25))));r.pagination[key]={total:rows.length,page,pages:Math.max(1,Math.ceil(rows.length/25))};if(!all)r[key==='invoices'?'sales':key]=rows.slice((page-1)*25,page*25);}
  return r;
}
module.exports={balances,overview,finance};
