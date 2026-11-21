'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Store}=require('../store'),Transfers=require('../public/transfers');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-import-')),store=new Store(path.join(dir,'store.sqlite'));t.after(()=>{store.close();const target=path.resolve(dir);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pharma-import-'))throw Error('Unsafe cleanup');fs.rmSync(target,{recursive:true});});store.setup({username:'owner',password:'Synthetic-import-2026!',name:'Owner',store:'Import tests'});const user=store.login('owner','Synthetic-import-2026!'),act=(action,input)=>store.act(user,action,input);return {store,user,act};}
function inventory(t){const f=fixture(t),vendor=f.act('party',{type:'vendor',name:'Import supplier',phone:'9999999920'}),p=f.act('medicine',{name:'First product',barcode:'000100',kind:'retail',baseUnit:'piece',stripSize:5,boxStrips:2,trackExpiry:false,gst:0,minStock:0}),q=f.act('medicine',{name:'Second product',barcode:'000101',kind:'retail',baseUnit:'bottle',stripSize:1,boxStrips:1,trackExpiry:false,gst:0,minStock:0});return {...f,vendor,p,q};}
const rows=f=>[{invoice:'IMP-1',vendor:f.vendor.id,product:'000100',unit:'pack',quantity:'2',free:'1',rate:'10',mrp:'20',paid:'10',mode:'upi',reference:'R10'},{invoice:'imp-1',vendor:'Import supplier',product:'Second product',unit:'bottle',quantity:'3',rate:'5',mrp:'10'},{invoice:'IMP-2',vendor:f.vendor.id,product:f.p.id,unit:'unit',quantity:'1',rate:'2',mrp:'4'}];
test('customer/vendor import previews write nothing; commits are atomic and reject duplicate identities',t=>{
 const {store,act}=fixture(t),before=store.read(),revision=store.repository.meta('revision'),input={type:'customer',items:[{name:'CSV customer',phone:'+91 9999999921',opening:'10.50',address:'Pune, Maharashtra'}]};
 assert.throws(()=>act('import-parties',{...input,preview:'true'}),/Preview must be true or false/);const preview=act('import-parties',{...input,preview:true});assert.equal(preview.count,1);assert.equal(preview.totalOpening,1050);assert.deepEqual(store.read(),before);assert.equal(store.repository.meta('revision'),revision);
 act('import-parties',{...input,requestId:'customer-file-1'});assert.equal(store.read().customers[0].phone,'9999999921');assert.equal(store.read().customers[0].opening,1050);assert.equal(store.read().customers[0].address,'Pune, Maharashtra');
 act('import-parties',{...input,requestId:'customer-file-1'});assert.equal(store.read().customers.length,1);
 const committed=store.read();assert.throws(()=>act('import-parties',{type:'customer',items:[{name:'Would be new',phone:'9999999922'},{name:'Duplicate',phone:'9999999921'}]}),/CSV row 3.*already exists/);assert.deepEqual(store.read(),committed);
 act('import-parties',{type:'vendor',items:[{name:'CSV supplier',phone:'9999999923',opening:'25',drugLicense:'TEST-DL'}]});const after=store.read();assert.throws(()=>act('import-parties',{type:'vendor',items:[{name:' csv SUPPLIER ',phone:'9999999924'}]}),/Vendor already exists/);assert.deepEqual(store.read(),after);assert.equal(store.read().vendors[0].drugLicense,'TEST-DL');
});
test('purchase import groups invoice lines, previews stock/accounts safely and posts payment once',t=>{
 const f=inventory(t),{store,act}=f,input={items:rows(f)},before=store.read();const preview=act('import-purchases',{...input,preview:true});assert.equal(preview.count,2);assert.equal(preview.rows,3);assert.equal(preview.units,19);assert.equal(preview.total,3700);assert.deepEqual(store.read(),before);
 const result=act('import-purchases',{...input,requestId:'purchase-file-1'}),s=store.read();assert.equal(result.count,2);assert.equal(s.purchases.length,2);assert.equal(s.purchases[0].items.length,2);assert.equal(s.purchases[0].total,3500);assert.ok(s.purchases[0].at);assert.equal(s.batches.reduce((n,b)=>n+b.quantity,0),19);assert.equal(s.payments.length,1);assert.equal(s.payments[0].amount,1000);assert.equal(s.payments[0].mode,'UPI');assert.equal(s.payments[0].reference,'R10');assert.equal(store.balance(s,'vendor',f.vendor.id),2700);
 act('import-purchases',{...input,requestId:'purchase-file-1'});assert.equal(store.read().batches.length,3);assert.throws(()=>act('import-purchases',input),/Supplier invoice already entered/);assert.deepEqual(store.read(),s);
});
test('invalid purchase row or inconsistent invoice fields roll back the complete file',t=>{
 const f=inventory(t),before=f.store.read();const bad=rows(f);bad[2].mrp='0';assert.throws(()=>f.act('import-purchases',{items:bad}),/MRP|positive/);assert.deepEqual(f.store.read(),before);
 const conflicts=rows(f);conflicts[1].paid='11';assert.throws(()=>f.act('import-purchases',{items:conflicts}),/CSV row 3.*Conflicting paid/);assert.deepEqual(f.store.read(),before);
 const missing=rows(f);missing[0].mode='';assert.throws(()=>f.act('import-purchases',{items:missing}),/Payment mode is required/);assert.deepEqual(f.store.read(),before);
 const unknown=rows(f);unknown[0].product='No such product';assert.throws(()=>f.act('import-purchases',{items:unknown}),/CSV row 2.*Product not found/);assert.deepEqual(f.store.read(),before);
 f.act('closing',{opening:0,counted:0});assert.throws(()=>f.act('import-purchases',{items:rows(f),preview:true}),/counter is closed/);
});
test('imports enforce roles and do not turn an existing ID into an update',t=>{
 const {store,user,act}=fixture(t);assert.throws(()=>store.act({...user,role:'cashier'},'import-parties',{type:'customer',items:[]}),/Permission denied/);assert.throws(()=>store.act({...user,role:'cashier'},'import-purchases',{items:[]}),/Permission denied/);
 const c=act('party',{type:'customer',name:'Existing',phone:'9999999925',opening:5});assert.throws(()=>act('import-parties',{type:'customer',items:[{id:c.id,name:'Overwrite attempt',phone:c.phone,opening:100}]}),/already exists/);assert.equal(store.read().customers[0].opening,500);
});
test('CSV parsing preserves quoted commas/newlines and phone zeroes while rejecting malformed files',()=>{
 const parsed=Transfers.read('\uFEFFname,phone,address,opening\r\n"Buyer, One",0000000001,"Line 1\nLine ""2""",10.50','customers');assert.equal(parsed[0].name,'Buyer, One');assert.equal(parsed[0].phone,'0000000001');assert.equal(parsed[0].address,'Line 1\nLine "2"');
 for(const content of ['name,name,phone\na,b,c','name,phone\na','name,phone\n"Unclosed,123','name\na','name,phone\n"a"oops,123'])assert.throws(()=>Transfers.read(content,'customers'));
 assert.throws(()=>Transfers.read('name,phone\n'+'a,123\n'.repeat(1001),'customers'),/1,000/);
});
test('product CSV accepts readable headers, previews without saving and rolls back a duplicate barcode',t=>{
 const {store,act}=fixture(t);
 const items=Transfers.read('\uFEFFProduct Name,GST %,Barcode,Product Type,Sell By\nTest bottle,0,0000123,General item,BOTTLE\nTest tablet,5,0000456,Medicine,Tablet','products');
 const before=store.read();
 const preview=act('import-products',{items,preview:true});
 assert.deepEqual(preview.records.map(p=>[p.barcode,p.unit]),[['0000123','bottle'],['0000456','tablet']]);
 assert.deepEqual(store.read(),before);
 assert.throws(()=>act('import-products',{items:[...items,{...items[0],name:'Duplicate'}]}),/CSV row 4.*Barcode already exists/);
 assert.deepEqual(store.read(),before);
 act('import-products',{items,requestId:'product-csv'});
 act('import-products',{items,requestId:'product-csv'});
 assert.equal(store.read().medicines.length,2);
});
test('supplier sheet headers and Indian date formats work for batch stock imports',t=>{
 const {store,act}=inventory(t);
 const items=Transfers.read('Bill No.,Bill Date,Supplier,Product Name,Barcode,Qty Billed,Buy By,Batch No.,Expiry,Buy Rate ₹,MRP\nBILL-A,01/01/2025,Import supplier,First product,000100,2,pack,BATCH-1,12/2030,10,20','purchases');
 act('import-purchases',{items});
 const s=store.read();
 assert.equal(s.purchases[0].date,'2025-01-01');
 assert.equal(s.batches[0].expiry,'2030-12-31');
 assert.equal(s.batches[0].quantity,10);
});
test('CSV exports preserve rupee values, importable purchase units and once-per-invoice payments',t=>{
 const f=inventory(t);f.act('import-purchases',{items:rows(f)});const s=f.store.read(),docs=s.purchases.map(p=>({...p,paymentDetails:s.payments.filter(pay=>pay.documentId===p.id)})),output=Transfers.purchaseRows(docs,s.vendors,s.batches),headers=output[0],at=(row,column)=>row[headers.indexOf(column)];assert.equal(output.length,4);assert.equal(at(output[1],'quantity'),2);assert.equal(at(output[1],'mrp'),'20.00');assert.equal(at(output[1],'rate'),'10.00');assert.equal(at(output[1],'paid'),'10.00');assert.equal(at(output[2],'paid'),'');assert.equal(at(output[1],'mode'),'UPI');assert.equal(at(output[1],'reference'),'R10');assert.equal(at(output[1],'unit'),'pack');assert.equal(at(output[2],'unit'),'unit');assert.equal(at(output[1],'gst'),0);
 const parties=Transfers.partyRows('customers',[{name:'Buyer',phone:'0000000001',opening:1050,balance:1500,id:'c'}]);assert.equal(parties[1][parties[0].indexOf('opening')],'10.50');assert.equal(parties[1][parties[0].indexOf('currentBalance')],'15.00');
});
