'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {resolveLogo,waitForImages} = require('../public/print-support');
const PrintCodes = require('../public/print-codes');
const Labels = require('../public/labels');
const oldLogo='a'.repeat(64), currentLogo='b'.repeat(64);
test('print document isolates the bill and preserves each selected paper size',()=>{
  const {documentStyles}=require('../public/print-support');
  const a4=documentStyles(false), roll=documentStyles(true,277);
  assert.match(a4, /size:A4;margin:10mm/);
  assert.match(roll, /size:80mm 277mm;margin:2mm/);
  assert.match(roll, /#invoice-print-document \.thermal table\{table-layout:fixed/);
  assert.match(a4, /body>\*:not\(#invoice-print-document\),#modal\[open\]/);
  assert.match(a4, /page:auto!important/);
});
test('invoices created before logo upload use the current saved store logo',()=>{
  assert.equal(resolveLogo(undefined,currentLogo),currentLogo);
  assert.equal(resolveLogo('',currentLogo),currentLogo);
  assert.equal(resolveLogo('invalid',currentLogo),currentLogo);
});
test('an existing historical invoice logo takes precedence over the current branding',()=>{
  assert.equal(resolveLogo(oldLogo,currentLogo),oldLogo);
  assert.equal(resolveLogo(undefined,undefined),'');
});
test('printing waits for the logo decode to complete',async()=>{
  let release; const image={naturalWidth:0,decode:()=>new Promise(resolve=>{release=()=>{image.naturalWidth=100;resolve();};})};
  let ready=false; const preparation=waitForImages([image]).then(()=>{ready=true;});
  await Promise.resolve(); assert.equal(ready,false); release(); await preparation; assert.equal(ready,true);
});
test('broken images block printing rather than silently omit the logo',async()=>{
  await assert.rejects(waitForImages([{naturalWidth:0,decode:()=>Promise.reject(new Error('broken'))}]),/could not load/);
});
test('a stuck image has a bounded timeout and cannot leave processing active forever',async()=>{
  await assert.rejects(waitForImages([{naturalWidth:0,decode:()=>new Promise(()=>{})}],20),/still loading/);
});

test('invoice amount words use Indian grouping and preserve paise exactly',()=>{
 const {amountInWords}=require('../public/print-support');
 assert.equal(amountInWords(0),'Rupees Zero Only');
 assert.equal(amountInWords(7200),'Rupees Seventy Two Only');
 assert.equal(amountInWords(1049),'Rupees Ten and Forty Nine Paise Only');
 assert.equal(amountInWords(123456789),'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Eighty Nine Paise Only');
 assert.equal(amountInWords(1000000000),'Rupees One Crore Only');
 assert.throws(()=>amountInWords(-1),/Invalid invoice amount/);
});

test('sale and purchase scan values route to their respective original bill numbers',()=>{
  for (const [type,number] of [['sale','INV-2627-000009'],['purchase','PUR-2627-000010']]) {
    assert.deepEqual(PrintCodes.parseBillCode(PrintCodes.billCode(type,number)+'\r\n'),{type,number});
  }
  assert.equal(PrintCodes.parseBillCode('0001234567890'),null);
  assert.equal(PrintCodes.parseBillCode('PO:S:INV-2627-000010-<img>'),null);
});

test('UPI QR stores merchant details without locking a payment amount, and terms retain newlines',()=>{
  const config=PrintCodes.options({upiEnabled:true,upiId:'shop@bank',upiName:'दवा & Store',termsEnabled:true,terms:'First line\nSecond line'});
  const link = new URL(PrintCodes.upiLink(config,'Default shop'));
  assert.equal(link.protocol,'upi:');
  assert.equal(link.host,'pay');
  assert.equal(link.searchParams.get('pa'),'shop@bank');
  assert.equal(link.searchParams.get('pn'),'दवा & Store');
  assert.equal(link.searchParams.get('cu'),'INR');
  assert.equal(link.searchParams.has('am'),false);
  assert.equal(PrintCodes.options({upiEnabled:false},config).terms,'First line\nSecond line');
  assert.throws(()=>PrintCodes.options({upiEnabled:true,upiId:'invalid'}),/valid UPI ID/);
  assert.throws(()=>PrintCodes.options({termsEnabled:true}),/Enter the terms/);
});

test('label sheet layout counts pages and rejects labels that cannot fit',()=>{
  const a4=Labels.layout({...Labels.defaults,paper:'a4',width:60,height:35,margin:8,gap:2,copies:25});
  assert.deepEqual([a4.columns,a4.rows,a4.pages],[3,7,2]);
  const custom=Labels.layout({...Labels.defaults,paper:'custom',paperWidth:55,paperHeight:32,width:50,height:25,margin:2,gap:0,copies:3});
  assert.deepEqual([custom.columns,custom.rows,custom.pages],[1,1,3]);
  assert.match(Labels.printStyles(55,32), /@page\{size:55mm 32mm;margin:0\}/);
  assert.throws(()=>Labels.layout({...Labels.defaults,paper:'roll',paperHeight:35,width:90}),/does not fit/);
});

test('UPI amount setting adds exact rupees and disabling it restores a static payment QR',()=>{
  const config={upiEnabled:true,upiAmountEnabled:true,upiId:'shop@bank',upiName:'Pharma One'};
  assert.equal(new URL(PrintCodes.upiLink(config,'Store',50000)).searchParams.get('am'),'500.00');
  assert.equal(new URL(PrintCodes.upiLink(config,'Store',12345)).searchParams.get('am'),'123.45');
  assert.equal(new URL(PrintCodes.upiLink({...config,upiAmountEnabled:false},'Store',50000)).searchParams.has('am'),false);
  assert.equal(new URL(PrintCodes.upiLink(config,'Store',-100)).searchParams.has('am'),false);
  assert.equal(PrintCodes.options({upiAmountEnabled:true},config).upiAmountEnabled,true);
});

test('indexed label media use one page per row and continuous rolls use the cut length',()=>{
  const media = Labels.presetValues('50x25-2');
  const gap = Labels.layout({...Labels.defaults,...media,copies:50});
  assert.deepEqual([gap.paper.width,gap.paper.height,gap.columns,gap.rows,gap.pages],[104,25,2,1,25]);
  const mark = Labels.layout({...Labels.defaults,...media,paper:'blackmark',copies:51});
  assert.equal(mark.pages,26);
  const continuous = Labels.layout({...Labels.defaults,...media,paper:'continuous',paperHeight:53,rowGap:3,copies:50});
  assert.deepEqual([continuous.rows,continuous.pages],[2,13]);
  assert.throws(()=>Labels.layout({...Labels.defaults,...media,paperWidth:103}),/does not fit/);
});

test('50 labels can repeat a code or use a zero-padded barcode series',()=>{
  assert.deepEqual(Labels.labelCodes({copies:50},'0001234'),Array(50).fill('0001234'));
  const series = Labels.labelCodes({mode:'series',copies:50,serialPrefix:'PH-',serialStart:'0001',copiesPerCode:2});
  assert.deepEqual(series.slice(0,4),['PH-0001','PH-0001','PH-0002','PH-0002']);
  assert.equal(series.at(-1),'PH-0025');
  assert.deepEqual(Labels.labelCodes({mode:'series',copies:3,serialPrefix:'',serialStart:'0099',copiesPerCode:2}),['0099','0099','0100']);
  assert.throws(()=>Labels.labelCodes({mode:'series',copies:50,serialPrefix:'',serialStart:'-1',copiesPerCode:1}),/digits/);
  assert.throws(()=>Labels.labelCount(501),/500/);
});

test('saved label designs keep valid printer media preferences and migrate older layouts',()=>{
  const design = Labels.saveDesign({...Labels.defaults,preset:'50x25-2',...Labels.presetValues('50x25-2'),printer:'Thermal Printer',copies:'50'});
  assert.equal(design.printer,'Thermal Printer');
  assert.equal(design.copies,50);
  assert.equal(Labels.restoreDesign({paper:'a4',showStore:false}).paper,'diecut');
  assert.equal(Labels.restoreDesign({paper:'custom',paperWidth:104,paperHeight:28,width:50,height:25,gap:2,margin:1}).columns,2);
  assert.throws(()=>Labels.saveDesign({...design,paper:'a4'}),/Invalid label design/);
});
