const {test}=require('node:test');
const assert=require('node:assert/strict');
const {finance,findInvoices,timestamp}=require('../public/reports');
function fixture(){return {
 customers:[{id:'c',name:'Test Customer',phone:'9999999910',opening:500},{id:'d',name:'Other',phone:'9999999911',opening:0}],vendors:[{id:'v',name:'Test Vendor',phone:'9999999912'}],audit:[],purchases:[{id:'buy',number:'PUR-0001',invoice:'SUP-77',vendorId:'v',date:'2026-10-27'}],
 sales:[{id:'old',number:'INV-0001',customerId:'c',customer:{name:'Test Customer',phone:'9999999910'},date:'2026-10-26',at:'2026-10-26T12:00:00Z',actor:'a',total:2000,due:2000},{id:'now',number:'INV-0002',customerId:'c',customer:{name:'Test Customer',phone:'9999999910'},date:'2026-10-27',at:'2026-10-26T20:00:00Z',actor:'a',total:10000,due:4000},{id:'card',number:'INV-0003',customerId:'d',customer:{name:'Other'},date:'2026-10-27',actor:'b',total:2000,due:0}],
 returns:[{id:'r',documentId:'now',number:'SR-1',type:'sale',partyId:'c',date:'2026-10-27',actor:'a',total:1200}],
 payments:[{documentId:'now',partyId:'c',partyType:'customer',direction:'in',date:'2026-10-27',actor:'a',mode:'Cash',amount:3000},{documentId:'now',partyId:'c',partyType:'customer',direction:'in',date:'2026-10-27',actor:'a',mode:'UPI',amount:3000},{documentId:'card',partyId:'d',partyType:'customer',direction:'in',date:'2026-10-27',actor:'b',mode:'Card',amount:2000},{partyId:'c',partyType:'customer',direction:'in',date:'2026-10-27',actor:'a',mode:'Cash',amount:1000},{partyId:'c',partyType:'customer',direction:'out',date:'2026-10-27',actor:'a',mode:'UPI',amount:500},{partyId:'v',partyType:'vendor',direction:'out',date:'2026-10-27',actor:'a',mode:'Cash',amount:99000}]
};}
test('invoice search finds invoice, customer mobile/name and supplier reference across all records',()=>{
 const s=fixture(); assert.equal(findInvoices(s,'sale','INV-0002')[0].id,'now');assert.equal(findInvoices(s,'sale','0002')[0].id,'now');
 assert.equal(findInvoices(s,'sale','test 9999999910').length,2);
 assert.equal(findInvoices(s,'sale','+91 99999 99910').length,2);
 assert.equal(findInvoices(s,'purchase','SUP-77')[0].id,'buy');
 assert.equal(findInvoices(s,'purchase','9999999912')[0].id,'buy');
 assert.equal(findInvoices(s,'sale','missing').length,0);
 s.sales=Array.from({length:50},(_,i)=>({...s.sales[0],id:String(i),number:`INV-${i}`}));
 assert.equal(findInvoices(s,'sale','INV-49')[0].id,'49');
});
test('payment report reconciles split billing, later collections and refunds without vendor cash',()=>{
 const r=finance(fixture(),{from:'2026-10-27',to:'2026-10-27'});
 assert.equal(r.gross,12000);assert.equal(r.netSales,10800);assert.equal(r.creditAtBilling,4000);assert.equal(r.received,9000);assert.equal(r.refunded,500);
 assert.deepEqual(r.modes[0],{mode:'Cash',atBilling:3000,collections:1000,received:4000,refunded:0,net:4000});
 assert.equal(r.modes[1].net,2500);assert.equal(r.modes[2].atBilling,2000);
 assert.equal(r.daily[0].Cash,4000);assert.equal(r.daily[0].UPI,2500);
});
test('outstanding is an as-of customer ledger including opening, prior bills, returns and repayments',()=>{
 const s=fixture();const before=finance(s,{from:'2026-10-26',to:'2026-10-26'});
 assert.equal(before.outstanding,2500);
 const now=finance(s,{from:'2026-10-27',to:'2026-10-27',cashierId:'b'});
 assert.equal(now.outstanding,4800);assert.equal(now.gross,2000);assert.equal(now.received,2000);
 assert.equal(now.dues.length,1);assert.equal(now.dues[0].balance,4800);
});
test('customer return credit is distinct from outstanding debt and dates are inclusive',()=>{
 const s=fixture();s.returns[0].total=9000;const r=finance(s,{from:'2026-10-27',to:'2026-10-27'});
 assert.equal(r.customerCredit,3000);assert.equal(r.outstanding,0);assert.equal(r.sales.length,2);
 assert.equal(finance(s,{from:'2026-10-28'}).sales.length,0);
});
test('timestamps use recorded/audit/billing time and never invent unknown historical time',()=>{
 const s=fixture();assert.equal(timestamp(s,s.sales[1]),'2026-10-26T20:00:00Z');
 assert.equal(timestamp(s,s.payments[0]),'2026-10-26T20:00:00Z');
 assert.equal(timestamp(s,{id:'unknown',date:'2026-10-01'}),'');
 s.audit.push({record:'legacy',at:'2026-10-27T10:15:00Z'});assert.equal(timestamp(s,{id:'legacy'}),'2026-10-27T10:15:00Z');
});

test('full report export contains all invoices beyond the visible page and payment/debt sections',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const s=fixture();s.sales=Array.from({length:30},(_,i)=>({...s.sales[0],id:`extra-${i}`,number:`EXPORT-${i}`}));
 const context={window:{},document:{addEventListener(){}},state:s,financeFilters:{},entryDate:r=>r.at||r.date,PharmacyReports:require('../public/reports')};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/finance-view.js'),'utf8'),context);
 const rows=context.window.FinanceView.exportRows();
 assert.equal(rows.filter(row=>String(row[0]).startsWith('EXPORT-')).length,30);
 assert.ok(rows.some(row=>row[0]==='PAYMENT METHOD'));
 assert.ok(rows.some(row=>String(row[0]).startsWith('CUSTOMER BALANCES')));
 assert.ok(rows.some(row=>String(row[0]).startsWith('PAYMENTS:')));
});
