(function(root){
 'use strict';
 const schemas={
  products:{columns:['name','composition','strength','manufacturer','hsn','gst','barcode','rack','schedule','stripSize','boxStrips','minStock','kind','category','baseUnit','packLabel','caseLabel','trackExpiry'],required:['name','gst']},
  customers:{columns:['name','phone','address','gstin','opening'],required:['name','phone']},
  vendors:{columns:['name','phone','address','gstin','drugLicense','opening'],required:['name']},
  purchases:{columns:['invoice','date','vendor','product','unit','quantity','free','batch','expiry','rate','mrp','discount','gst','paid','mode','reference'],required:['invoice','vendor','product','quantity','rate','mrp']}
 };
 function parse(content){const rows=[];let row=[],value='',quoted=false,closed=false;content=content.replace(/^\uFEFF/,'');for(let i=0;i<content.length;i++){const c=content[i];if(quoted){if(c==='"'){if(content[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;}else if(c==='"'){if(value||closed)throw Error('Invalid CSV quote');quoted=true;}else if(c===','){row.push(value);value='';closed=false;}else if(c==='\n'||c==='\r'){if(c==='\r'&&content[i+1]==='\n')i++;row.push(value);if(row.some(v=>v.trim()))rows.push(row);row=[];value='';closed=false;}else{if(closed)throw Error('Unexpected text after a quoted CSV field');value+=c;}}if(quoted)throw Error('Unclosed CSV quote');row.push(value);if(row.some(v=>v.trim()))rows.push(row);return rows;}
 const key = header => header.toLowerCase().replace(/[^a-z0-9]/g,'');
 const aliases = {
  products:{productname:'name',product:'name',gstrate:'gst',producttype:'kind',sellby:'baseUnit',shelf:'rack'},
  purchases:{billno:'invoice',supplierbillno:'invoice',supplierinvoice:'invoice',billdate:'date',supplier:'vendor',productname:'product',barcode:'product',buyby:'unit',qty:'quantity',qtybilled:'quantity',freeqty:'free',batchno:'batch',buyrate:'rate',amountpaid:'paid',paidby:'mode',paymentreference:'reference'}
 };
 function read(content,type){
  const schema=schemas[type];if(!schema)throw Error('Invalid CSV import type');
  const [raw,...rows]=parse(content);if(!raw)throw Error('CSV is empty');
  const columns=new Map(schema.columns.map(column=>[key(column),column]));
  // Explicit template columns take precedence over aliases in an export file.
  const canonical=new Set(raw.map(header=>columns.get(key(header))));
  const hasProductName=type==='purchases'&&raw.some(header=>key(header)==='productname');
  const headers=raw.map(h=>{
   const normalized=key(h),alias=aliases[type]?.[normalized];
   if(normalized==='barcode'&&hasProductName)return 'barcode';
   return columns.get(normalized)||(alias&&!canonical.has(alias)?alias:h.trim());
  });
  if(headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error('CSV headers must be unique and non-empty');
  const missing=schema.required.filter(h=>!headers.includes(h));if(missing.length)throw Error('Missing required columns: '+missing.join(', '));
  if(!rows.length||rows.length>1000)throw Error('Import 1–1,000 rows at once');
  return rows.map((row,i)=>{if(row.length!==headers.length)throw Error(`CSV row ${i+2}: expected ${headers.length} columns, found ${row.length}`);return Object.fromEntries(headers.map((h,j)=>[h,row[j].trim()]));});
 }
 function partyRows(view,parties){const columns=[...schemas[view].columns,'currentBalance','id'];return [columns,...parties.map(p=>columns.map(k=>k==='opening'?((p.opening||0)/100).toFixed(2):k==='currentBalance'?((p.balance||0)/100).toFixed(2):p[k]||''))];}
 function purchaseRows(docs,vendors,batches,products=[]){const columns=[...schemas.purchases.columns,'purchaseNumber','vendorName','vendorPhone','vendorGstin','productName','barcode','lineTaxable','lineTax','lineTotal','enteredAt'],byVendor=new Map(vendors.map(v=>[v.id,v])),byBatch=new Map(batches.map(b=>[b.id,b])),byProduct=new Map(products.map(p=>[p.id,p]));const rows=[];
 for(const doc of docs){const vendor=byVendor.get(doc.vendorId)||{},payments=doc.paymentDetails||[],paid=payments.reduce((n,p)=>n+p.amount,0);doc.items.forEach((line,index)=>{const batch=byBatch.get(line.batchId),conversion=line.conversion||1;const data={invoice:doc.invoice,date:doc.date,vendor:doc.vendorId,product:line.medicineId,unit:line.unit,quantity:line.quantity,free:line.free||0,batch:line.batch,expiry:line.expiry||'',rate:(line.rate/100).toFixed(2),mrp:batch?((batch.mrp*conversion)/100).toFixed(2):'',discount:line.discount||0,gst:line.gst,paid:index===0?(paid/100).toFixed(2):'',mode:index===0?[...new Set(payments.map(p=>p.mode))].join(' + '):'',reference:index===0?payments.map(p=>p.reference).filter(Boolean).join(' / '):'',purchaseNumber:doc.number,vendorName:vendor.name||'',vendorPhone:vendor.phone||'',vendorGstin:vendor.gstin||'',productName:line.name,barcode:line.barcode||byProduct.get(line.medicineId)?.barcode||'',lineTaxable:(line.taxable/100).toFixed(2),lineTax:(line.tax/100).toFixed(2),lineTotal:(line.total/100).toFixed(2),enteredAt:doc.at||''};rows.push(columns.map(k=>data[k]??''));});}return [columns,...rows];
 }
 const api={schemas,parse,read,partyRows,purchaseRows};if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmacyTransfers=api;
})(typeof window==='object'?window:globalThis);
