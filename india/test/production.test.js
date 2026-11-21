'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {Store}=require('../store'),Configuration=require('../public/configuration'),Maintenance=require('../maintenance'),Analytics=require('../analytics');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-production-'));const store=new Store(path.join(dir,'store.sqlite'));t.after(()=>{store.close();const target=path.resolve(dir);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pharma-production-'))throw new Error('Unsafe test cleanup');fs.rmSync(target,{recursive:true});});store.setup({username:'owner',password:'Production-test-2026!',name:'Owner',store:'Production tests'});const user=store.login('owner','Production-test-2026!');const act=(a,p)=>store.act(user,a,p);act('settings',{name:'Production tests',phone:'0000000000',address:'Test address',drugLicense:'TEST-ONLY',stateCode:'27',invoicePrefix:'TEST'});return {dir,store,user,act};}
test('legacy snapshot migrates once, preserves accounts and makes a database safety copy',t=>{
 const {dir,store}=fixture(t);const original=store.read(),legacyFile=path.join(dir,'legacy.sqlite');const db=new DatabaseSync(legacyFile);db.exec('CREATE TABLE state(id INTEGER PRIMARY KEY,payload TEXT NOT NULL)');db.prepare('INSERT INTO state VALUES(1,?)').run(JSON.stringify(original));db.close();
 let migrated=new Store(legacyFile);assert.deepEqual(migrated.read(),original);assert.equal(migrated.login('owner','Production-test-2026!').name,'Owner');assert.equal(migrated.repository.meta('schema'),2);migrated.close();
 const copies=fs.readdirSync(dir).filter(n=>n.startsWith('legacy.sqlite.before-record-storage-'));assert.equal(copies.length,1);
 migrated=new Store(legacyFile);assert.deepEqual(migrated.read(),original);migrated.close();assert.equal(fs.readdirSync(dir).filter(n=>n.startsWith('legacy.sqlite.before-record-storage-')).length,1);
});
test('one financial append writes individual records rather than rewriting thousands of bills',t=>{
 const {store,act}=fixture(t);store.transaction(s=>{s.sales=Array.from({length:3000},(_,i)=>({id:`old-${i}`,number:`OLD-${i}`,date:'2025-01-01',total:100,paid:100,customer:{name:'Old test'},items:[]}));});
 const before=store.db.prepare('SELECT total_changes() n').get().n;act('expense',{description:'Small append',amount:1,mode:'Cash'});const writes=store.db.prepare('SELECT total_changes() n').get().n-before;
 assert.ok(writes<10,`${writes} changes is not a bounded append`);assert.equal(store.repository.count('sales'),3000);
});
test('indexed register paging/search reads historical invoice and party names beyond bootstrap window',t=>{
 const {store}=fixture(t);store.transaction(s=>{s.customers.push({id:'c',name:'Historical Buyer',phone:'9999999911',opening:0});s.sales=Array.from({length:225},(_,i)=>({id:`sale-${i}`,number:`INV-${String(i).padStart(4,'0')}`,customerId:'c',customer:{name:'Historical Buyer',phone:'9999999911'},date:'2026-01-01',at:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),total:100,paid:i%2?100:0,due:i%2?0:100,items:[]}));});
 const page=store.repository.query('sales',{page:2,size:25,order:'asc'});assert.equal(page.rows.length,25);assert.equal(page.total,225);assert.equal(page.page,2);
 assert.equal(store.repository.query('sales',{q:'INV-0001'}).rows[0].id,'sale-1');assert.equal(store.repository.query('sales',{q:'9999999911'}).total,225);assert.equal(store.repository.query('sales',{q:'Historical Buyer'}).total,225);
 assert.equal(store.repository.query('sales',{status:'credit'}).total,113);
 const recent=store.snapshot(store.login('owner','Production-test-2026!'),true);assert.equal(recent.sales.length,100);assert.equal(recent.meta.counts.sales,225);assert.equal(recent.meta.overview.gross,22500);
});
test('customization validates server rules, additional units and persisted appearance',t=>{
 const {act,store}=fixture(t);const settings=store.read().settings;
 const changed=act('settings',{...settings,preferences:{accent:'#6552a0',density:'compact',fontScale:110,customCategories:'Your range\nYour range',customBaseUnits:'jar\ncan',defaultProductKind:'retail',defaultPaymentMode:'UPI',backupHours:6}});
 assert.equal(changed.preferences.accent,'#6552a0');assert.deepEqual(changed.preferences.customCategories,['Your range']);assert.equal(changed.preferences.backupHours,6);
 const product=act('medicine',{name:'Jar product',kind:'retail',category:'Your range',baseUnit:'jar',trackExpiry:false,gst:0,stripSize:1,boxStrips:1,minStock:1});assert.equal(product.baseUnit,'jar');
 assert.throws(()=>act('settings',{...settings,preferences:{maxDiscountPercent:101}}),/maxDiscountPercent/);assert.throws(()=>Configuration.validate({accent:'red; color:black'}),/accent/);assert.throws(()=>Configuration.validate({backupHours:0}),/backupHours/);
 assert.equal(store.read().settings.preferences.accent,'#6552a0');
});
test('credit/discount/rounding policies are enforced by the server, not just the form',t=>{
 const {store,act}=fixture(t);const vendor=act('party',{type:'vendor',name:'Test supplier'}),customer=act('party',{type:'customer',name:'Test buyer',phone:'9999999912'}),product=act('medicine',{name:'Policy product',kind:'retail',baseUnit:'piece',trackExpiry:false,gst:0,stripSize:1,boxStrips:1,minStock:0});
 act('purchase',{vendorId:vendor.id,invoice:'POLICY',items:[{medicineId:product.id,quantity:10,unit:'unit',rate:5,mrp:10.49}]});
 act('settings',{...store.read().settings,preferences:{allowCredit:false,maxDiscountPercent:10,rounding:'none'}});
 const input={customerId:customer.id,items:[{medicineId:product.id,quantity:1,unit:'unit',discount:0}]};
 assert.throws(()=>act('sale',{...input,paymentMode:'Credit'}),/Credit sales are disabled/);assert.throws(()=>act('sale',{...input,paymentMode:'Cash',items:[{...input.items[0],discount:11}]}),/Discount/);
 const sale=act('sale',{...input,paymentMode:'UPI'});assert.equal(sale.total,1049);assert.equal(sale.paid,1049);assert.equal(sale.roundOff,0);assert.deepEqual(sale.paymentDetails,[{mode:'UPI',amount:1049,reference:''}]);assert.deepEqual(store.repository.byId('sales',sale.id).paymentDetails,sale.paymentDetails);
});
test('automatic backup policy, integrity diagnostics and isolated restore drill succeed',t=>{
 const {store,dir}=fixture(t);const first=Maintenance.automaticBackup(store,dir);assert.ok(first.filename.startsWith('auto-backup-'));assert.equal(Maintenance.automaticBackup(store,dir),null);
 const result=Maintenance.recoveryCheck(store,dir);assert.equal(result.ok,true);assert.equal(result.counts.sales,0);const health=Maintenance.health(store,dir);assert.equal(health.ok,true);assert.equal(health.storageVersion,2);assert.equal(health.lastRecoveryCheck.sha256,result.sha256);assert.equal(fs.readdirSync(dir).some(n=>n.startsWith('recovery-check-')),false);
});
test('database aggregate outstanding/report agrees with the canonical ledger calculation',t=>{
 const {store,act}=fixture(t);const c=act('party',{type:'customer',name:'Ledger test',phone:'9999999913',opening:10});store.transaction(s=>{s.sales.push({id:'bill',number:'TEST-1',customerId:c.id,customer:{name:c.name,phone:c.phone},date:'2026-01-01',actor:'owner',total:2000,paid:500,due:1500,items:[]});s.payments.push({id:'pay',documentId:'bill',partyId:c.id,partyType:'customer',direction:'in',amount:500,mode:'Cash',date:'2026-01-01',actor:'owner'});});
 const balance=Analytics.balances(store.repository,'customer')[0];assert.equal(balance.balance,2500);const report=Analytics.finance(store.repository,{from:'2026-01-01',to:'2026-01-01'});assert.equal(report.outstanding,2500);assert.equal(report.modes[0].atBilling,500);assert.equal(report.creditAtBilling,1500);assert.equal(report.pagination.invoices.total,1);
});

test('all-time margin, stock losses and daily chart include records outside recent history',t=>{
 const {store,user}=fixture(t);const date=require('../store').today();store.transaction(s=>{
 s.sales=Array.from({length:150},(_,i)=>({id:`margin-${i}`,number:`M-${i}`,date,at:`${date}T10:00:00Z`,total:1000,paid:1000,items:[{units:5,taxable:1000,cost:600}]}));
 s.adjustments.push({id:'loss',date,cost:200});s.returns.push({id:'ret',type:'sale',date,total:200,items:[{units:1,taxable:200,cost:120,restocked:false}]});});
 const summary=store.snapshot(user,true).meta.overview;assert.equal(summary.margin,59920);assert.equal(summary.stockLosses,320);assert.equal(summary.trend[date],150000);assert.equal(summary.gross,150000);
});

test('desktop store location persists explicitly and preserves an existing legacy store',t=>{
 const Runtime=require('../runtime-config'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-location-')),before={config:process.env.PHARMASPOT_CONFIG,data:process.env.PHARMASPOT_DATA};
 process.env.PHARMASPOT_CONFIG=path.join(dir,'runtime.json');delete process.env.PHARMASPOT_DATA;
 t.after(()=>{for(const [key,value]of [['PHARMASPOT_CONFIG',before.config],['PHARMASPOT_DATA',before.data]])if(value===undefined)delete process.env[key];else process.env[key]=value;const target=path.resolve(dir);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pharma-location-'))throw Error('Unsafe cleanup');fs.rmSync(target,{recursive:true});});
 const legacy=path.join(dir,'legacy');fs.mkdirSync(legacy);fs.writeFileSync(path.join(legacy,'store.sqlite'),'Existing store sentinel');assert.equal(Runtime.dataDirectory(legacy),legacy);
 const selected=path.join(dir,'selected');Runtime.setDataDirectory(selected);assert.equal(Runtime.dataDirectory(legacy),selected);assert.equal(fs.readFileSync(path.join(legacy,'store.sqlite'),'utf8'),'Existing store sentinel');
 process.env.PHARMASPOT_DATA=path.join(dir,'explicit');assert.equal(Runtime.dataDirectory(legacy),process.env.PHARMASPOT_DATA);delete process.env.PHARMASPOT_DATA;
 if(process.platform==='win32')assert.throws(()=>Runtime.setDataDirectory('\\\\server\\shared-store'),/local folder/);
 fs.writeFileSync(process.env.PHARMASPOT_CONFIG,'broken');assert.throws(()=>Runtime.dataDirectory(legacy),/configuration is invalid/);
});

test('lazy transaction reads see newly appended and modified records before commit',t=>{
 const {store}=fixture(t);store.transaction(s=>{s.customers.push({id:'new-party',name:'New',phone:'9999999916',opening:0});assert.equal(s.customers.byId('new-party').name,'New');assert.equal(s.customers.find(c=>c.id==='new-party').phone,'9999999916');s.payments.push({id:'new-payment',partyId:'new-party',amount:100});assert.equal(s.payments.where('partyId','new-party').length,1);s.payments.byId('new-payment').amount=200;assert.equal(s.payments.where('partyId','new-party')[0].amount,200);});assert.equal(store.repository.byId('payments','new-payment').amount,200);
});

test('custom masters reject duplicates, rename linked products and retain historical unit snapshots',t=>{
 const {store,act}=fixture(t),Masters=require('../public/master-data');
 const category=act('master',{type:'categories',name:'Custom medical supplies',active:true}),unit=act('master',{type:'units',name:'canister',active:true});
 assert.throws(()=>act('master',{type:'categories',name:' CUSTOM MEDICAL SUPPLIES ',active:true}),/already exists/);
 const product=act('medicine',{name:'Custom unit product',kind:'retail',category:category.name,baseUnit:unit.name,stripSize:1,boxStrips:1,trackExpiry:false,gst:0,minStock:0});
 const vendor=act('party',{type:'vendor',name:'Master QA supplier'});act('purchase',{vendorId:vendor.id,invoice:'MASTER-QA',items:[{medicineId:product.id,quantity:10,unit:'unit',rate:5,mrp:10}]});
 const bill=act('sale',{checkoutCustomer:{name:'Master QA customer',phone:'9999999917'},paymentMode:'Cash',items:[{medicineId:product.id,quantity:2,unit:'unit',discount:0}]});
 act('master',{type:'categories',id:category.id,name:'Renamed supplies',active:true});act('master',{type:'units',id:unit.id,name:'container',active:true});
 const current=store.repository.byId('medicines',product.id);assert.equal(current.category,'Renamed supplies');assert.equal(current.baseUnit,'container');assert.equal(store.repository.byId('sales',bill.id).items[0].baseUnit,'canister');assert.equal(store.repository.all('batches')[0].quantity,8);
 assert.throws(()=>act('master',{type:'units',id:unit.id,operation:'delete'}),/used by products/);
 act('master',{type:'units',id:unit.id,name:'container',active:false});assert.equal(Masters.rows(store.read().settings,store.read().medicines,'units').find(r=>r.id===unit.id).active,false);
 assert.throws(()=>act('medicine',{name:'New inactive unit',kind:'retail',category:'Other',baseUnit:'container',stripSize:1,boxStrips:1,trackExpiry:false,gst:0,minStock:0}),/supported base unit/);
 act('settings',{...store.read().settings,footer:'Settings saved after master changes'});assert.equal(store.read().settings.masters.units.find(r=>r.id===unit.id).active,false);assert.equal(store.read().settings.masters.categories.find(r=>r.id===category.id).name,'Renamed supplies');
 const unused=act('master',{type:'racks',name:'R-99',active:true});act('master',{type:'racks',id:unused.id,operation:'delete'});assert.equal(store.read().settings.masters.racks.some(r=>r.id===unused.id),false);
 assert.throws(()=>store.act({id:'not-owner',role:'cashier'},'master',{type:'units',name:'blocked'}),/Permission denied/);
});

test('master registry preserves legacy custom values and cannot archive its final active unit',t=>{
 const {store,act}=fixture(t);act('settings',{...store.read().settings,preferences:{customBaseUnits:['jar'],customCategories:['Legacy custom']}});
 const Masters=require('../public/master-data');assert.ok(Masters.rows(store.read().settings,[],'categories').some(r=>r.name==='Legacy custom'));assert.ok(Masters.rows(store.read().settings,[],'units').some(r=>r.name==='jar'));
 store.transaction(s=>{s.settings.masters={units:[{id:'last',name:'piece',active:true}]};});assert.throws(()=>act('master',{type:'units',id:'last',name:'piece',active:false}),/at least one active/);assert.equal(store.read().settings.masters.units[0].active,true);
});
