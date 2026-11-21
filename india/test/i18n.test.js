'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),I18n=require('../public/i18n'),Hindi=require('../public/hi');
test('Hindi covers page content, forms, payment modes, messages and report captions',()=>{
 assert.ok(Object.keys(Hindi).length>800);
 for(const value of ['Find a product','Current bill','Payment method','Cash','UPI','Save bill & open print','Store identity & invoices','Staff access','Sales, payments & udhaar report','Keyboard shortcuts','Your data stays on this computer.','Incorrect username or password']){assert.notEqual(I18n.translate(value,'hi'),value);assert.equal(I18n.translate(value,'en'),value);}
 assert.equal(I18n.translate('QA Product 01','hi'),'QA Product 01');assert.equal(I18n.translate('INV-2627-000001','hi'),'INV-2627-000001');assert.equal(I18n.translate('₹1,234.56','hi'),'₹1,234.56');
});
test('dynamic Hindi labels retain quantities, references and product identities',()=>{
 assert.equal(I18n.translate('20 items','hi'),'20 वस्तुएँ');assert.equal(I18n.translate('Phone: 8292816715','hi'),'फोन: 8292816715');
 assert.equal(I18n.translate('Quantity for Paracetamol','hi'),'Paracetamol की मात्रा');assert.equal(I18n.translate('Insufficient unexpired stock for Paracetamol','hi'),'Paracetamol का पर्याप्त वैध स्टॉक नहीं है');
 assert.equal(I18n.translate('Rack A1 · 10 valid units','hi'),'रैक A1 · 10 वैध इकाइयाँ');assert.equal(I18n.translate('Rate ₹10.00 / piece','hi'),'कीमत ₹10.00 / नग');
});
test('Hindi invoice amount in words follows Indian grouping and retains paise',()=>{
 assert.equal(I18n.amountInWords(0),'शून्य रुपये मात्र');assert.equal(I18n.amountInWords(12345),'एक सौ तेईस रुपये और पैंतालीस पैसे मात्र');assert.equal(I18n.amountInWords(10000000),'एक लाख रुपये मात्र');assert.equal(I18n.amountInWords(1000000000),'एक करोड़ रुपये मात्र');assert.throws(()=>I18n.amountInWords(-1));
});
