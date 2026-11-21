'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store, today, expiry } = require('../store');
const password = 'A-secure-password-123!';
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pharma-test-'));
  const store = new Store(path.join(dir, 'store.sqlite'));
  t.after(() => { store.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  store.setup({ username: 'owner', name: 'Owner', store: 'India Medical', password });
  const user = store.login('owner', password);
  const act = (action, p) => store.act(user, action, p);
  act('settings', { name: 'India Medical', address: 'Pune, Maharashtra', phone: '9876543210', drugLicense: 'DL-TEST', gstin: '27ABCDE1234F1Z5', gstRegistered: true, stateCode: '27', invoicePrefix: 'INV', footer: 'Thanks' });
  const medicine = act('medicine', { name: 'Test medicine', gst: 5, hsn: '3004', barcode: '001234', stripSize: 10, boxStrips: 10, minStock: 20, schedule: 'OTC' });
  const vendor = act('party', { type: 'vendor', name: 'Supplier', opening: 0 });
  const customer = act('party', { type: 'customer', name: 'Customer', phone:'9999999901', opening: 0 });
  let sequence = 0;
  const purchase = (changes = {}, lineChanges = {}) => act('purchase', { vendorId: vendor.id, invoice: `BILL-${++sequence}`, paid: 0, mode: 'Cash', items: [{ medicineId: medicine.id, quantity: 10, free: 0, unit: 'strip', batch: `B${sequence}`, expiry: '2035-12', rate: 50, mrp: 100, ...lineChanges }], ...changes });
  const sale = (changes = {}, lineChanges = {}) => act('sale', { customerId: customer.id, payments: [], items: [{ medicineId: medicine.id, quantity: 1, unit: 'strip', discount: 0, ...lineChanges }], ...changes });
  return { store, dir, user, act, medicine, vendor, customer, purchase, sale };
}
test('first-run setup requires strong credentials and happens only once', t => {
  const { store } = fixture(t);
  assert.throws(() => store.setup({}), /already configured/);
  assert.throws(() => store.login('owner', 'wrong'), /Incorrect/);
  assert.equal(store.login('OWNER', password).role, 'admin');
});
test('month expiry covers the last calendar day including leap years', () => {
  assert.equal(expiry('2028-02'), '2028-02-29');
  assert.equal(expiry('2027-02'), '2027-02-28');
  assert.throws(() => expiry('2026-13'), /Invalid/);
});
test('purchase receives free units and distributes their cost', t => {
  const { store, purchase, vendor } = fixture(t);
  const p = purchase({}, { quantity: 10, free: 2 });
  const b = store.read().batches[0];
  assert.equal(b.quantity, 120); assert.equal(b.cost, 50000 / 120);
  assert.equal(p.total, 52500); assert.equal(store.balance(store.read(), 'vendor', vendor.id), 52500);
});
test('duplicate supplier bill is rejected without receiving duplicate stock', t => {
  const { purchase, store } = fixture(t); purchase({ invoice: 'DUP' });
  assert.throws(() => purchase({ invoice: 'dup' }), /already entered/);
  assert.equal(store.read().batches.length, 1);
});
test('FEFO chooses earliest unexpired batches and splits allocation', t => {
  const { purchase, sale, store } = fixture(t);
  purchase({}, { expiry: '2036-01', quantity: 1 }); purchase({}, { expiry: '2030-01', quantity: 1 });
  const s = sale({}, { quantity: 15, unit: 'tablet' });
  assert.equal(s.items.length, 2); assert.equal(s.items[0].expiry, '2030-01-31');
  assert.equal(s.items[0].units, 10); assert.equal(s.items[1].units, 5);
  assert.equal(store.read().batches.reduce((a, b) => a + b.quantity, 0), 5);
});
test('insufficient-stock sale rolls back all items, invoices and payments', t => {
  const { purchase, sale, store, medicine } = fixture(t); purchase({}, { quantity: 1 });
  const before = store.read();
  assert.throws(() => sale({ items: [{ medicineId: medicine.id, quantity: 1, unit: 'tablet' }, { medicineId: medicine.id, quantity: 100, unit: 'tablet' }] }), /Insufficient/);
  assert.deepEqual(store.read(), before);
});
test('expired inventory cannot be sold', t => {
  const { purchase, sale } = fixture(t); purchase({}, { expiry: '2020-01' });
  assert.throws(() => sale(), /Insufficient/);
});
test('split payments and intra-state GST reconcile with rounded invoice', t => {
  const { purchase, sale } = fixture(t); purchase();
  const s = sale({ customerId: '', payments: [{ mode: 'Cash', amount: 40 }, { mode: 'UPI', amount: 60 }] });
  assert.equal(s.total, 10000); assert.equal(s.paid, 10000); assert.equal(s.due, 0);
  assert.equal(s.taxable + s.cgst + s.sgst + s.igst + s.roundOff, s.total);
  assert.equal(s.igst, 0); assert.ok(s.cgst > 0);
});
test('inter-state invoice uses IGST and no CGST/SGST', t => {
  const { purchase, sale } = fixture(t); purchase(); const s = sale({ stateCode: '29' });
  assert.equal(s.cgst, 0); assert.equal(s.sgst, 0); assert.ok(s.igst > 0);
});
test('unregistered store does not charge GST', t => {
  const { purchase, sale, act, store } = fixture(t); act('settings', { ...store.read().settings, gstRegistered: false }); purchase();
  const s = sale(); assert.equal(s.cgst + s.sgst + s.igst, 0); assert.equal(s.taxable, s.total);
});
test('credit requires a named customer and overpayments are rejected', t => {
  const { purchase, sale, store } = fixture(t); purchase(); const before = store.read();
  assert.throws(() => sale({ customerId: '' }), /Select a customer/);
  assert.throws(() => sale({ payments: [{ mode: 'Cash', amount: 1000 }] }), /exceeds bill/);
  assert.deepEqual(store.read(), before);
});
test('sale retry is idempotent and rejects changed payload under same request ID', t => {
  const { purchase, sale, store } = fixture(t); purchase();
  const first = sale({ requestId: 'retry-1' }); const again = sale({ requestId: 'retry-1' });
  assert.equal(first.id, again.id); assert.equal(store.read().sales.length, 1);
  assert.throws(() => sale({ requestId: 'retry-1' }, { quantity: 2 }), /different data/);
});
test('sales return restores inspected stock, adjusts ledger and prevents overreturn', t => {
  const { purchase, sale, store, act, customer } = fixture(t); purchase(); const s = sale();
  act('return', { type: 'sale', documentId: s.id, reason: 'Unopened pack', restock: true, items: [{ lineId: s.items[0].id, units: 5 }] });
  assert.equal(store.read().batches[0].quantity, 95);
  assert.equal(store.balance(store.read(), 'customer', customer.id), 5000);
  assert.throws(() => act('return', { type: 'sale', documentId: s.id, reason: 'Duplicate', items: [{ lineId: s.items[0].id, units: 6 }] }), /exceeds/);
});
test('damaged sale returns refund value without putting medicine back on shelf', t => {
  const { purchase, sale, act, store } = fixture(t); purchase(); const s = sale({ customerId: '', payments: [{ mode: 'Cash', amount: 100 }] });
  const r = act('return', { type: 'sale', documentId: s.id, reason: 'Damaged', restock: false, mode: 'Cash', items: [{ lineId: s.items[0].id, units: 10 }] });
  assert.equal(store.read().batches[0].quantity, 90); assert.equal(r.total, 10000);
  assert.equal(store.read().payments.at(-1).direction, 'out');
});
test('supplier return reduces stock and payable at original cost including tax', t => {
  const { purchase, act, store, vendor } = fixture(t); const p = purchase();
  act('return', { type: 'purchase', documentId: p.id, reason: 'Expiry return', items: [{ lineId: p.items[0].batchId, units: 10 }] });
  assert.equal(store.read().batches[0].quantity, 90);
  assert.equal(store.balance(store.read(), 'vendor', vendor.id), 47250);
});
test('customer collections and vendor payments settle balances without overpayment', t => {
  const { purchase, sale, act, store, vendor, customer } = fixture(t); purchase(); sale();
  act('payment', { partyType: 'customer', partyId: customer.id, amount: 100, mode: 'UPI' });
  act('payment', { partyType: 'vendor', partyId: vendor.id, amount: 525, mode: 'Bank' });
  assert.equal(store.balance(store.read(), 'customer', customer.id), 0); assert.equal(store.balance(store.read(), 'vendor', vendor.id), 0);
  assert.throws(() => act('payment', { partyType: 'vendor', partyId: vendor.id, amount: 1, mode: 'Cash' }), /exceeds/);
});
test('prescription required for H1 and retained on invoice; Schedule X blocked', t => {
  const f = fixture(t); f.act('medicine', { ...f.medicine, schedule: 'H1' }); f.purchase();
  assert.throws(() => f.sale(), /Prescription/);
  const rx = { patient: 'Patient', doctor: 'Dr Test', address: 'Clinic Pune', reference: 'RX123' };
  assert.equal(f.sale({ prescription: rx }).prescription.reference, 'RX123');
  f.act('medicine', { ...f.medicine, schedule: 'X' }); assert.throws(() => f.sale({ prescription: rx }), /Schedule X/);
});
test('cashier access enforced server-side and password hashes never exposed', t => {
  const { act, store, vendor } = fixture(t);
  const cashier = act('user', { username: 'cash', name: 'Cashier', role: 'cashier', password });
  assert.throws(() => store.act(cashier, 'purchase', {}), /Permission/);
  assert.throws(() => store.act(cashier, 'settings', {}), /Permission/);
  assert.throws(() => store.act(cashier, 'payment', { partyType: 'vendor', partyId: vendor.id }), /customer accounts/);
  assert.equal(JSON.stringify(store.snapshot(cashier)).includes('"hash"'), false);
  assert.equal(store.snapshot(cashier).users.length, 0);
});
test('disabled users cannot mutate and admin cannot disable own account', t => {
  const { act, store, user } = fixture(t);
  assert.throws(() => act('user', { ...user, active: false }), /Cannot disable/);
  const u = act('user', { name: 'Manager', username: 'm', role: 'manager', password });
  act('user', { ...u, active: false }); assert.throws(() => store.act(u, 'medicine', {}), /Permission/);
});
test('pack conversions cannot be changed after receipt and barcodes preserve zeros', t => {
  const { purchase, act, medicine, store } = fixture(t); purchase();
  assert.throws(() => act('medicine', { ...medicine, stripSize: 20 }), /Pack conversion/);
  assert.equal(store.read().medicines[0].barcode, '001234');
});
test('counter closing includes cash expenses and prevents later financial entries', t => {
  const { purchase, sale, act } = fixture(t); purchase(); sale({ payments: [{ mode: 'Cash', amount: 100 }] });
  act('expense', { description: 'Courier', amount: 20, mode: 'Cash' });
  const close = act('closing', { opening: 200, counted: 275 });
  assert.equal(close.expected, 28000); assert.equal(close.difference, -500);
  assert.throws(() => sale(), /counter is closed/);
  assert.throws(() => act('closing', { opening: 0, counted: 0 }), /Already closed/);
});
test('CSV medicine batch import is atomic on validation failure', t => {
  const { act, store, medicine } = fixture(t); const before = store.read();
  assert.throws(() => act('import', { items: [{ ...medicine, id: undefined, name: 'New', barcode: 'new' }, { name: '' }] }), /required/);
  assert.deepEqual(store.read(), before);
});
test('SQLite state survives reopen and integrity-checked backup restores data', t => {
  const { store, dir, purchase } = fixture(t); purchase();
  const file = store.backup(path.join(dir, 'backups')); const pack = fs.readFileSync(file, 'utf8');
  const before = store.read(); const other = new Store(path.join(dir, 'second.sqlite'));
  try {
    other.restore(pack); assert.deepEqual(other.read(), before);
    const tampered = JSON.parse(pack); tampered.payload += ' ';
    assert.throws(() => other.restore(JSON.stringify(tampered)), /integrity/);
  } finally { other.close(); }
});
test('parallel counter connections see committed stock and reject overselling', t => {
  const { dir, store, purchase, sale, user, medicine, customer } = fixture(t); purchase({}, { quantity: 1 });
  const second = new Store(path.join(dir, 'store.sqlite'));
  try {
    sale({}, { quantity: 7, unit: 'tablet' });
    assert.throws(() => second.act(user, 'sale', { customerId: customer.id, payments: [], items: [{ medicineId: medicine.id, quantity: 4, unit: 'tablet' }] }), /Insufficient/);
    assert.equal(store.read().batches[0].quantity, 3);
  } finally { second.close(); }
});
test('write-offs reduce stock with a reason and cannot remove more than stock', t => {
  const { store, purchase, act } = fixture(t); purchase();
  const batchId = store.read().batches[0].id;
  const adjustment = act('adjustment', { batchId, units: 5, reason: 'Damaged packaging' });
  assert.equal(adjustment.cost, 2500); assert.equal(store.read().batches[0].quantity, 95);
  assert.throws(() => act('adjustment', { batchId, units: 96, reason: 'Invalid' }), /exceeds/);
});
test('rounding on full sales return never refunds more than original invoice', t => {
  const { purchase, sale, act, store } = fixture(t); purchase({}, { mrp: 10.49, rate: 5 });
  const s = sale({}, { quantity: 1, unit: 'strip' });
  const r = act('return', { type: 'sale', documentId: s.id, reason: 'Full return', items: [{ lineId: s.items[0].id, units: s.items[0].units }] });
  assert.equal(s.total, 1000); assert.equal(r.total, s.total);
  assert.equal(store.read().returns.length, 1);
});
test('reopening a counter is audited and allows further billing', t => {
  const { act, sale, purchase, store } = fixture(t); purchase();
  const closing = act('closing', { opening: 0, counted: 0 });
  assert.throws(() => sale(), /counter is closed/);
  act('reopen', { id: closing.id, reason: 'Customer arrived after closing' });
  assert.ok(sale().number); assert.equal(store.read().audit.at(-2).action, 'reopen');
});
test('password changes require the current password and replace credentials', t => {
  const { store, act } = fixture(t);
  assert.throws(() => act('password', { currentPassword: 'wrong', password: 'Another-strong-password!' }), /Current password/);
  act('password', { currentPassword: password, password: 'Another-strong-password!' });
  assert.throws(() => store.login('owner', password), /Incorrect/);
  assert.equal(store.login('owner', 'Another-strong-password!').role, 'admin');
});
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN7sAAAAASUVORK5CYII=';
test('logo and medicine photos persist, survive backup/restore and support removal', t => {
  const { store, act, medicine, dir } = fixture(t);
  const settings = act('settings', { ...store.read().settings, logoData: pixel });
  const m = act('medicine', { ...medicine, imageData: pixel });
  assert.match(settings.logo, /^[a-f0-9]{64}$/); assert.equal(m.image, settings.logo);
  assert.equal(store.image(m.image).mime, 'image/png');
  const file = store.backup(path.join(dir, 'images-backup')); const saved = fs.readFileSync(file, 'utf8');
  const other = new Store(':memory:');
  try { other.restore(saved); assert.equal(other.read().settings.logo, settings.logo); assert.equal(other.image(m.image).bytes.length, store.image(m.image).bytes.length); } finally { other.close(); }
  const unchanged = act('medicine', { ...m, name: 'Renamed medicine' }); assert.equal(unchanged.image, m.image);
  assert.equal(act('medicine', { ...unchanged, clearImage: 'true' }).image, '');
  assert.equal(act('settings', { ...store.read().settings, clearLogo: 'true' }).logo, '');
});
test('SVG, fake image signatures and oversized uploads are rejected atomically', t => {
  const { store, act, medicine } = fixture(t); const before = store.read();
  assert.throws(() => act('medicine', { ...medicine, imageData: 'data:image/svg+xml;base64,PHN2Zz4=' }), /valid PNG/);
  assert.throws(() => act('medicine', { ...medicine, imageData: 'data:image/png;base64,aGVsbG8=' }), /valid PNG/);
  assert.throws(() => act('medicine', { ...medicine, imageData: 'x'.repeat(800000) }), /valid PNG/);
  assert.deepEqual(store.read(), before);
});
test('backup with modified or missing referenced images cannot replace store data', t => {
  const { store, act, dir } = fixture(t); act('settings', { ...store.read().settings, logoData: pixel });
  const pack = JSON.parse(fs.readFileSync(store.backup(path.join(dir, 'image-integrity')), 'utf8'));
  const before = store.read(); pack.images = [];
  assert.throws(() => store.restore(JSON.stringify(pack)), /missing a referenced image/); assert.deepEqual(store.read(), before);
});
test('checkout creates customer and full selected payment atomically with retry safety', t => {
  const { store, purchase, sale } = fixture(t); purchase();
  const input = { customerId:'', checkoutCustomer:{name:'Walk-in Test',phone:'+91 99999 99903'},paymentMode:'UPI',reference:'TEST-REF',requestId:'simple-checkout' };
  const first = sale(input); const retry = sale(input);
  assert.equal(first.id,retry.id); assert.equal(first.customer.name,'Walk-in Test'); assert.equal(first.customer.phone,'9999999903');
  assert.equal(first.paid,first.total); assert.equal(first.due,0);
  assert.equal(store.read().customers.filter(c=>c.phone==='9999999903').length,1);
  const payment = store.read().payments.find(p=>p.documentId===first.id);
  assert.equal(payment.mode,'UPI'); assert.equal(payment.reference,'TEST-REF'); assert.equal(payment.amount,first.total);
});
test('required name and mobile, normalized duplicate prevention and failed sale rollback', t => {
  const { store, purchase, sale, act } = fixture(t); purchase();
  const before = store.read().customers.length;
  const input = {customerId:'',paymentMode:'Cash',checkoutCustomer:{name:'New',phone:'9999999904'}};
  assert.throws(()=>sale({...input,checkoutCustomer:{name:'',phone:'9999999904'}}),/Customer name/);
  assert.throws(()=>sale({...input,checkoutCustomer:{name:'New',phone:''}}),/mobile/);
  assert.throws(()=>sale({...input,checkoutCustomer:{name:'New',phone:'123'}}),/10 digits/);
  assert.throws(()=>sale(input,{quantity:1000}),/Insufficient/);
  assert.equal(store.read().customers.length,before);
  sale(input);
  assert.throws(()=>sale({...input,checkoutCustomer:{name:'Duplicate',phone:'+91 99999-99904'}}),/already exists/);
  assert.throws(()=>act('party',{type:'customer',name:'Duplicate',phone:'9999999904'}),/already exists/);
});
test('simplified checkout supports credit and uses final rounded server amount', t => {
  const {purchase,sale,customer} = fixture(t); purchase({}, {mrp:100.49});
  const paid = sale({paymentMode:'Card',payments:undefined});
  assert.equal(paid.paid,paid.total); assert.equal(paid.due,0);
  const credit = sale({customerId:customer.id,paymentMode:'Credit',payments:undefined});
  assert.equal(credit.paid,0); assert.equal(credit.due,credit.total);
});
test('default print format persists and invalid formats are rejected', t => {
  const {store,act} = fixture(t);
  const settings = store.read().settings;
  assert.equal(act('settings',{...settings,printFormat:'80mm'}).printFormat,'80mm');
  assert.equal(store.read().settings.printFormat,'80mm');
  assert.throws(()=>act('settings',{...settings,printFormat:'invalid'}),/A4 or 80/);
  assert.equal(store.read().settings.printFormat,'80mm');
});
test('financial entries and nested payment records retain a UTC timestamp as well as date', t => {
  const {store,purchase,sale,act,customer}=fixture(t);
  const purchaseDoc=purchase({paid:1,mode:'Cash'});
  const doc=sale({paymentMode:'UPI'});
  const credit=sale({paymentMode:'Credit'});
  const payment=act('payment',{partyType:'customer',partyId:customer.id,amount:1,mode:'Cash'});
  const returned=act('return',{type:'sale',documentId:doc.id,reason:'Test return',restock:true,items:[{lineId:doc.items[0].id,units:1}]});
  const expense=act('expense',{description:'Test expense',amount:1,mode:'Cash'});
  for(const entry of [purchaseDoc,doc,credit,payment,returned,expense,...store.read().payments]) {
    assert.match(entry.at,/^\d{4}-\d{2}-\d{2}T.*Z$/);assert.ok(Number.isFinite(Date.parse(entry.at)));assert.match(entry.date,/^\d{4}-\d{2}-\d{2}$/);
  }
});
test('retail products support piece/pack/case stock without expiry, barcode billing and returns', t => {
 const {act,store,vendor,customer}=fixture(t);
 const p=act('medicine',{kind:'retail',category:'Medical devices',name:'Digital thermometer',baseUnit:'device',packLabel:'pack',caseLabel:'carton',trackExpiry:false,barcode:'000-DEVICE',gst:0,hsn:'9025',stripSize:5,boxStrips:2,minStock:3});
 const received=act('purchase',{vendorId:vendor.id,invoice:'DEVICE-1',items:[{medicineId:p.id,quantity:1,free:0,unit:'case',rate:500,mrp:1000,discount:0}]});
 assert.equal(received.items[0].units,10);assert.equal(received.items[0].expiry,'');assert.match(received.items[0].batch,/^LOT-/);
 const sale=act('sale',{customerId:customer.id,paymentMode:'Cash',items:[{medicineId:p.id,quantity:1,unit:'pack',discount:0}]});
 assert.equal(sale.total,50000);assert.equal(sale.items[0].units,5);assert.equal(sale.items[0].baseUnit,'device');assert.equal(sale.items[0].unitLabel,'pack');assert.equal(sale.prescription,null);
 const returned=act('return',{type:'sale',documentId:sale.id,reason:'Unopened',restock:true,items:[{lineId:sale.items[0].id,units:1}]});
 assert.equal(returned.items[0].baseUnit,'device');assert.equal(returned.items[0].restocked,true);assert.equal(store.read().batches.find(b=>b.medicineId===p.id).quantity,6);
 assert.throws(()=>act('sale',{customerId:customer.id,paymentMode:'Cash',items:[{medicineId:p.id,quantity:1,unit:'tablet',discount:0}]}),/Invalid unit/);
});
test('general consumables track expiry when configured while medicines always require expiry', t=>{
 const {act,vendor}=fixture(t);
 const retail=act('medicine',{kind:'retail',category:'Personal care',name:'Skin lotion',baseUnit:'bottle',trackExpiry:true,gst:0,stripSize:1,boxStrips:1,minStock:2});
 const purchase=id=>act('purchase',{vendorId:vendor.id,invoice:'EXPIRY-'+id,items:[{medicineId:id,quantity:1,free:0,unit:id===retail.id?'unit':'tablet',rate:10,mrp:20}]});
 assert.throws(()=>purchase(retail.id),/expiry/);
 const medicine=act('medicine',{kind:'medicine',name:'Test capsule',baseUnit:'capsule',trackExpiry:false,gst:0,stripSize:10,boxStrips:10,minStock:1,schedule:'H'});
 assert.equal(medicine.trackExpiry,true);assert.throws(()=>purchase(medicine.id),/expiry/);
 assert.throws(()=>act('medicine',{...retail,schedule:'H'}),/Retail products cannot/);
});
test('mixed medicine/retail bills retain product units and independent tax rates', t=>{
 const {act,purchase,medicine,vendor,customer}=fixture(t);purchase();
 const retail=act('medicine',{kind:'retail',category:'Baby care',name:'Baby care pack',baseUnit:'packet',trackExpiry:false,gst:18,hsn:'9619',stripSize:1,boxStrips:1,minStock:1});
 act('purchase',{vendorId:vendor.id,invoice:'MIXED-1',items:[{medicineId:retail.id,quantity:2,free:0,unit:'unit',rate:50,mrp:118}]});
 const bill=act('sale',{customerId:customer.id,paymentMode:'UPI',items:[{medicineId:medicine.id,quantity:1,unit:'tablet',discount:0},{medicineId:retail.id,quantity:1,unit:'unit',discount:0}]});
 assert.equal(bill.items[0].gst,5);assert.equal(bill.items[1].gst,18);assert.equal(bill.items[1].taxable,10000);assert.equal(bill.items[1].baseUnit,'packet');assert.equal(bill.paid,bill.total);
});
test('stock receipt locks retail classification/conversions and backups preserve non-expiring stock',t=>{
 const {act,store,vendor,dir}=fixture(t);
 const p=act('medicine',{kind:'retail',category:'Hygiene & wellness',name:'Reusable kit',baseUnit:'kit',trackExpiry:false,gst:0,stripSize:2,boxStrips:3,minStock:1});
 act('purchase',{vendorId:vendor.id,invoice:'KIT-1',items:[{medicineId:p.id,quantity:1,free:0,unit:'case',rate:30,mrp:60}]});
 assert.throws(()=>act('medicine',{...p,kind:'medicine'}),/cannot change after stock/);
 assert.throws(()=>act('medicine',{...p,trackExpiry:true}),/cannot change after stock/);
 assert.throws(()=>act('medicine',{...p,baseUnit:'piece'}),/cannot change after stock/);
 const backup=store.backup(path.join(dir,'retail-backup'));store.restore(fs.readFileSync(backup,'utf8'));
 const restored=store.read().medicines.find(x=>x.id===p.id);assert.equal(restored.kind,'retail');assert.equal(restored.baseUnit,'kit');assert.equal(restored.trackExpiry,false);
 assert.equal(store.read().batches.find(b=>b.medicineId===p.id).expiry,'');
});
test('CSV retail product import accepts explicit no-expiry and custom category',t=>{
 const {act,store}=fixture(t);
 act('import',{items:[{kind:'retail',name:'Care tube',category:'Store care range',baseUnit:'tube',trackExpiry:'false',barcode:'000008',gst:'0',stripSize:'6',boxStrips:'4',minStock:'5'}]});
 const p=store.read().medicines.find(x=>x.barcode==='000008');assert.equal(p.category,'Store care range');assert.equal(p.trackExpiry,false);assert.equal(p.baseUnit,'tube');
});
test('held bills can be deleted by billing staff with retry safety and stock unchanged',t=>{
 const {store,act,user,medicine,purchase}=fixture(t);
 purchase();
 const before=store.read().batches.map(b=>[b.id,b.quantity]);
 const cashier=act('user',{username:'holdcashier',name:'Hold cashier',role:'cashier',password,active:true});
 const staff=store.login(cashier.username,password);
 const hold=store.act(staff,'hold',{name:'Delete this draft',cart:[{medicineId:medicine.id,quantity:2,unit:'strip',discount:0}]});
 const keep=act('hold',{name:'Keep this draft',cart:[{medicineId:medicine.id,quantity:1,unit:'strip',discount:0}]});
 const request={id:hold.id,requestId:'delete-held-request'};
 const result=store.act(staff,'unhold',request);
 assert.equal(result.id,hold.id);
 assert.deepEqual(store.act(staff,'unhold',request),result);
 assert.deepEqual(store.read().holds.map(h=>h.id),[keep.id]);
 assert.deepEqual(store.read().batches.map(b=>[b.id,b.quantity]),before);
 assert.equal(store.read().audit.filter(a=>a.action==='unhold'&&a.record===hold.id).length,1);
 assert.equal(store.read().sales.length,0);
});
