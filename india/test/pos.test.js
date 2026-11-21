const { test } = require('node:test');
const assert = require('node:assert/strict');
const { barcodeMedicine, addSaleItem, quoteLine } = require('../public/catalog');
const m = { id:'m', active:true, barcode:'00123', schedule:'OTC', stripSize:10, boxStrips:10 };
const batches = [ { medicineId:'m',quantity:2,expiry:'2030-01-01',mrp:300,created:'a' }, { medicineId:'m',quantity:20,expiry:'2031-01-01',mrp:400,created:'b' }, { medicineId:'m',quantity:99,expiry:'2020-01-01',mrp:100 } ];
const today = '2026-10-27';
test('barcode preserves leading zeros and rejects unknown, inactive and ambiguous matches', () => {
  assert.equal(barcodeMedicine([m],' 00123 '),m);
  assert.throws(()=>barcodeMedicine([m],'123'),/not found/);
  assert.throws(()=>barcodeMedicine([{...m,active:false}],'00123'),/not found/);
  assert.throws(()=>barcodeMedicine([m,{...m,id:'duplicate'}],'00123'),/multiple/);
});
test('repeated scans add a single cart line and increase quantity without mutating old cart', () => {
  const first = addSaleItem([],m,batches,today);
  const second = addSaleItem(first,m,batches,today);
  assert.equal(second.length,1); assert.equal(second[0].quantity,2); assert.equal(first[0].quantity,1);
});
test('scanning respects selected unit conversion, expired stock and Schedule X block', () => {
  const cart = [{ medicineId:'m',unit:'strip',quantity:2,discount:0 }];
  assert.throws(()=>addSaleItem(cart,m,batches,today),/22 unexpired/);
  assert.equal(cart[0].quantity,2);
  assert.throws(()=>addSaleItem([],{...m,schedule:'X'},batches,today),/Schedule X/);
  assert.throws(()=>addSaleItem([],m,[batches[2]],today),/0 unexpired/);
});
test('rates and discounted amounts follow FEFO across batch prices and selected units', () => {
  const q = quoteLine(m,batches,{unit:'tablet',quantity:3,discount:10},today);
  assert.deepEqual(q,{total:900,missing:0,minRate:300,maxRate:400});
  const strip = quoteLine(m,batches,{unit:'strip',quantity:1,discount:0},today);
  assert.deepEqual(strip,{total:3800,missing:0,minRate:3000,maxRate:4000});
  assert.equal(quoteLine(m,batches,{unit:'box',quantity:1,discount:0},today).missing,78);
});

test('POS stock status distinguishes mixed expiry, low stock and unavailable stock', () => {
 const { stockStatus }=require('../public/catalog');
 const mixed=stockStatus({...m,minStock:25},batches,today);
 assert.equal(mixed.available,22);assert.equal(mixed.expired,99);assert.equal(mixed.lowStock,true);assert.equal(mixed.outOfStock,false);
 const expired=stockStatus(m,[batches[2]],today);assert.equal(expired.outOfStock,true);assert.equal(expired.expired,99);assert.equal(expired.lowStock,false);
 const empty=stockStatus(m,[],today);assert.equal(empty.outOfStock,true);assert.equal(empty.expired,0);
 assert.equal(stockStatus({...m,minStock:22},batches,today).lowStock,true);
 assert.equal(stockStatus({...m,minStock:21},batches,today).lowStock,false);
 const boundary=stockStatus({...m,minStock:1},[{medicineId:'m',quantity:1,expiry:today}],today);
 assert.equal(boundary.available,1);assert.equal(boundary.expired,0);
});
test('POS supports non-expiring retail stock with general units and FEFO before undated lots',()=>{
 const {stockStatus,saleBatches}=require('../public/catalog');
 const retail={...m,kind:'retail',baseUnit:'bottle',stripSize:6,boxStrips:4,trackExpiry:false,minStock:6};
 const stock=[{medicineId:'m',quantity:5,expiry:'',mrp:1000},{medicineId:'m',quantity:2,expiry:'2030-01-01',mrp:900},{medicineId:'m',quantity:99,expiry:'2020-01-01',mrp:100}];
 assert.equal(stockStatus(retail,stock,today).available,7);assert.equal(stockStatus(retail,stock,today).expired,99);
 assert.equal(saleBatches(stock,'m',today)[0].mrp,900);
 const cart=addSaleItem([],retail,stock,today);assert.equal(cart[0].unit,'unit');
 assert.equal(quoteLine(retail,stock,{unit:'pack',quantity:1,discount:0},today).total,5800);
});
