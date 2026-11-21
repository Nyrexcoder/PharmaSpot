'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{performance}=require('node:perf_hooks');
const {Store}=require('../store'),Analytics=require('../analytics');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-benchmark-')),file=path.join(root,'store.sqlite');
const store=new Store(file),report={at:new Date().toISOString(),runtime:process.version,synthetic:true,dataset:{products:2000,customers:1000,sales:50000,payments:50000},measurements:{}};
function measure(name,run,repeats=1){const values=[];let result;for(let i=0;i<repeats;i++){const start=performance.now();result=run();values.push(performance.now()-start);}values.sort((a,b)=>a-b);report.measurements[name]={medianMs:Number(values[Math.floor(values.length/2)].toFixed(2)),p95Ms:Number(values[Math.min(values.length-1,Math.ceil(values.length*.95)-1)].toFixed(2))};return result;}
try {
 store.setup({username:'benchmark',password:'Synthetic-benchmark-only!',name:'Benchmark',store:'Synthetic load test'});const user=store.login('benchmark','Synthetic-benchmark-only!');
 const actor=user.id;
 measure('seed',()=>store.transaction(s=>{
  s.medicines=Array.from({length:2000},(_,i)=>({id:`p${i}`,name:`Load product ${i}`,barcode:`LOAD${String(i).padStart(8,'0')}`,kind:'retail',category:'Load test',baseUnit:'piece',stripSize:1,boxStrips:1,trackExpiry:false,gst:0,hsn:'9999',minStock:5,schedule:'OTC',active:true}));
  s.batches=s.medicines.map((p,i)=>({id:`b${i}`,medicineId:p.id,batch:`LOAD-${i}`,expiry:'',quantity:100000,cost:500,mrp:1000,gst:0,created:'2026-01-01T00:00:00Z'}));
  s.customers=Array.from({length:1000},(_,i)=>({id:`c${i}`,name:`Load customer ${i}`,phone:String(9000000000+i),opening:0}));
  s.sales=Array.from({length:50000},(_,i)=>({id:`s${i}`,number:`LOAD-2627-${String(i).padStart(6,'0')}`,customerId:`c${i%1000}`,customer:{name:`Load customer ${i%1000}`,phone:String(9000000000+i%1000)},actor,cashier:'Benchmark',date:`2026-01-${String(i%28+1).padStart(2,'0')}`,at:`2026-01-${String(i%28+1).padStart(2,'0')}T10:00:00Z`,total:1000,paid:1000,due:0,taxable:1000,cgst:0,sgst:0,igst:0,roundOff:0,items:[{id:`line${i}`,medicineId:`p${i%2000}`,name:`Load product ${i%2000}`,baseUnit:'piece',batchId:`b${i%2000}`,batch:`LOAD-${i%2000}`,expiry:'',units:1,quantity:1,mrp:1000,total:1000,taxable:1000,gst:0,cost:500,returned:0}]}));
  s.payments=s.sales.map((d,i)=>({id:`pay${i}`,documentId:d.id,partyId:d.customerId,partyType:'customer',direction:'in',amount:1000,mode:i%2?'UPI':'Cash',date:d.date,at:d.at,actor}));
 }));
 console.log('Seeded 2,000 products and 50,000 invoices/payments.');
 const page=measure('pagedHistory',()=>store.repository.query('sales',{page:800,size:25,order:'desc'}),5);if(page.rows.length!==25||page.total!==50000)throw new Error('Paging returned incomplete counts');
 const search=measure('invoiceSearch',()=>store.repository.query('sales',{q:'LOAD-2627-049999',size:12}),3);if(search.total!==1)throw new Error('Historical invoice search failed');
 measure('financialAppend',()=>store.act(user,'expense',{description:'Synthetic benchmark',amount:1,mode:'Cash'}),10);
 const snapshot=measure('boundedBootstrap',()=>store.snapshot(user,true),2);report.bootstrapBytes=Buffer.byteLength(JSON.stringify(snapshot));if(snapshot.sales.length!==100||snapshot.meta.counts.sales!==50000)throw new Error('Bootstrap history was not bounded');
 const finance=measure('fullHistoryReport',()=>Analytics.finance(store.repository,{from:'2026-01-01',to:'2026-01-31'}));if(finance.gross!==50000000||finance.pagination.invoices.total!==50000||finance.sales.length!==25)throw new Error('Report totals or pagination failed');
 report.databaseBytes=fs.statSync(file).size;report.peakRssBytes=process.memoryUsage().rss;
 report.gates={pagedHistory:report.measurements.pagedHistory.p95Ms<1000,invoiceSearch:report.measurements.invoiceSearch.p95Ms<1500,financialAppend:report.measurements.financialAppend.p95Ms<1000,boundedBootstrap:report.measurements.boundedBootstrap.p95Ms<5000,fullHistoryReport:report.measurements.fullHistoryReport.p95Ms<15000};report.ok=Object.values(report.gates).every(Boolean);
 const output=path.resolve(__dirname,'../benchmarks/latest.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(!report.ok)process.exitCode=1;
}finally{store.close();const target=path.resolve(root);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pharma-benchmark-'))throw new Error('Unsafe benchmark cleanup');fs.rmSync(target,{recursive:true});}
