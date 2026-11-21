'use strict';
const Products=require('./public/products');
const Masters=require('./public/master-data');
const {schemas}=require('./public/transfers');
const fail=message=>{throw Object.assign(new Error(message),{status:400});};
const fold=value=>String(value||'').trim().toLocaleLowerCase('en-IN');
const digits=value=>String(value||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
function inputRows(input){if(!Array.isArray(input.items)||!input.items.length||input.items.length>1000)fail('Import 1–1,000 CSV rows at once');return input.items.map((row,i)=>{if(!row||typeof row!=='object'||Array.isArray(row))fail(`CSV row ${i+2}: invalid record`);return row;});}
function atRow(number,run){try{return run();}catch(error){if(error.status===400)fail(`CSV row ${number}: ${error.message}`);throw error;}}
function products(store,s,input){
 const items=inputRows(input);
 const records=items.map((row,index)=>atRow(index+2,()=>{
  if(String(row.gst??'').trim()==='')fail('GST rate is required');
  const kind=fold(row.kind)||'medicine';
  const normalized=Object.fromEntries(schemas.products.columns.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
  Object.assign(normalized,{kind:kind==='general item'?'retail':kind,stripSize:row.stripSize||1,boxStrips:row.boxStrips||1,minStock:row.minStock||0});
  if(!String(row.trackExpiry??'').trim())delete normalized.trackExpiry;
  for(const [key,type] of [['category','categories'],['manufacturer','manufacturers'],['rack','racks'],['baseUnit','units']]){
   if(row[key])normalized[key]=Masters.rows(s.settings,s.medicines,type).find(item=>item.active&&fold(item.name)===fold(row[key]))?.name||row[key];
  }
  const product=store.medicine(s,normalized);
  return {name:product.name,barcode:product.barcode,unit:product.baseUnit,gst:product.gst};
 }));
 return {count:records.length,rows:items.length,records};
}
function parties(store,s,input){
 if(!['customer','vendor'].includes(input.type))fail('Choose customers or vendors');
 const items=inputRows(input),collection=input.type==='customer'?s.customers:s.vendors,records=[];
 items.forEach((row,i)=>atRow(i+2,()=>{
  if(input.type==='vendor'){
   const phone=digits(row.phone),gstin=fold(row.gstin),name=fold(row.name);
   if(row.phone&&!/^\d{7,15}$/.test(phone))fail('Vendor phone must contain 7–15 digits');
   if(collection.some(p=>(gstin&&fold(p.gstin)===gstin)||(phone&&digits(p.phone)===phone)||(name&&fold(p.name)===name)))fail('Vendor already exists (matching name, phone or GSTIN)');
  }
  const record=store.party(s,{type:input.type,name:row.name,phone:row.phone,address:row.address,gstin:row.gstin,drugLicense:row.drugLicense,opening:row.opening||0});record.at=new Date().toISOString();
  records.push({name:record.name,phone:record.phone,opening:record.opening});
 }));
 return {count:records.length,rows:items.length,records,totalOpening:records.reduce((n,p)=>n+p.opening,0),name:`Imported ${records.length} ${input.type} records`};
}
function resolve(rows,reference,fields,label){const value=String(reference||'').trim();if(!value)fail(`${label} is required`);const id=rows.find(r=>r.id===value);if(id)return id;const matched=rows.filter(r=>fields.some(key=>r[key]&&fold(r[key])===fold(value)));if(matched.length!==1)fail(matched.length?`${label} matches multiple records. Use its ID or unique barcode/GSTIN.`:`${label} not found: ${value}. Create it first or use its ID.`);return matched[0];}
function invoiceDate(value){
 const local=value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
 return local?`${local[3]}-${local[2].padStart(2,'0')}-${local[1].padStart(2,'0')}`:value;
}
function expiryDate(value){
 const month=String(value||'').trim().match(/^(\d{1,2})[/-](\d{4})$/);
 return month?`${month[2]}-${month[1].padStart(2,'0')}`:invoiceDate(String(value||'').trim());
}
function purchases(store,s,input,user){
 const items=inputRows(input),groups=new Map();
 items.forEach((row,i)=>atRow(i+2,()=>{
  const vendor=resolve(s.vendors,row.vendor,['name','phone','gstin'],'Vendor');
  const product=resolve(s.medicines,row.product,['barcode','name'],'Product');if(product.active===false)fail('Product is inactive');
  const invoice=String(row.invoice||'').trim();if(!invoice)fail('Supplier invoice is required');
  const key=vendor.id+'|'+fold(invoice);let group=groups.get(key);if(!group){group={vendorId:vendor.id,vendorName:vendor.name,invoice,firstRow:i+2,items:[],header:{}};groups.set(key,group);}
  for(const field of ['date','paid','mode','reference'])if(row[field]!==undefined&&String(row[field]).trim()!==''){
   let value=String(row[field]).trim();if(field==='paid'){value=Number(value);if(!Number.isFinite(value)||value<0)fail('Paid amount must be a valid non-negative number');}
   if(field==='mode'){value=['Cash','UPI','Card','Bank'].find(mode=>fold(mode)===fold(value));if(!value)fail('Payment mode must be Cash, UPI, Card or Bank');}
   if(field==='date')value=invoiceDate(value);
   if(group.header[field]!==undefined&&group.header[field]!==value)fail(`Conflicting ${field} for the same supplier invoice`);group.header[field]=value;
  }
  const unitInput=String(row.unit||Products.defaultUnit(product)).trim(),options=Products.options(product);let unit=options.find(([key])=>fold(key)===fold(unitInput))?.[0];if(!unit){const labels=options.filter(([,label])=>fold(label)===fold(unitInput));if(labels.length!==1)fail('Choose a valid purchase unit or unit code');unit=labels[0][0];}
  group.items.push({medicineId:product.id,unit,quantity:row.quantity,free:row.free||0,batch:row.batch||'',expiry:expiryDate(row.expiry),rate:row.rate,mrp:row.mrp,discount:row.discount||0,...(row.gst!==undefined&&String(row.gst).trim()!==''?{gst:row.gst}:{})});
 }));
 const records=[];for(const group of groups.values())atRow(group.firstRow,()=>{
  if(Number(group.header.paid||0)>0&&!group.header.mode)fail('Payment mode is required when a paid amount is entered');
  const doc=store.purchase(s,{vendorId:group.vendorId,invoice:group.invoice,...group.header,items:group.items},user);doc.at=new Date().toISOString();
  records.push({number:doc.number,invoice:doc.invoice,vendor:group.vendorName,date:doc.date,lines:doc.items.length,units:doc.items.reduce((n,l)=>n+l.units,0),total:doc.total,paid:Math.round(Number(group.header.paid||0)*100),mode:group.header.mode||''});
 });
 return {count:records.length,rows:items.length,records,units:records.reduce((n,p)=>n+p.units,0),total:records.reduce((n,p)=>n+p.total,0),name:`Imported ${records.length} purchases (${records.map(r=>r.number).slice(0,10).join(', ')})`};
}
module.exports={products,parties,purchases};
