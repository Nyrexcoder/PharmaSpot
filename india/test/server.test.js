'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer: originalCreateServer } = require('../server');
const {Licensing}=require('../licensing');
function createServer(options={}){if(options.host&&options.host!=='127.0.0.1')return originalCreateServer(options);return originalCreateServer({...options,licensing:new Licensing({directory:path.join(options.dataDir,'licence-test'),device:'A'.repeat(32),protect:false,installedAt:Date.now()})});}
test('HTTP authentication, CSRF, roles and hardened local asset delivery', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pharma-http-'));
  const { server } = createServer({ dataDir: dir });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (url, body, headers = {}) => fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  assert.equal((await fetch(base + '/api/state')).status, 401);
  assert.equal((await fetch(base + '/api/images/' + 'a'.repeat(64))).status, 401);
  const main = await fetch(base); assert.equal(main.status, 200); assert.match(main.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(await main.text(), /print-support\.js/);
  assert.equal((await fetch(base + '/print-support.js')).status, 200);
  // Print CSS must be an allowed same-origin resource: inline <style> is blocked by CSP.
  const a4Print = await fetch(base + '/invoice-print.css?format=a4');
  assert.equal(a4Print.status, 200);
  assert.match(a4Print.headers.get('content-type'), /text\/css/);
  assert.match(a4Print.headers.get('content-security-policy'), /style-src 'self'/);
  assert.match(await a4Print.text(), /@page\{size:A4;margin:10mm\}/);
  const rollPrint = await fetch(base + '/invoice-print.css?format=80mm&height=438');
  assert.match(await rollPrint.text(), /@page\{size:80mm 438mm;margin:2mm\}/);
  assert.match(await (await fetch(base + '/invoice-print.css?format=80mm&height=invalid')).text(), /size:80mm 200mm/);
  assert.equal((await fetch(base + '/reports.js')).status, 200);
  for(const asset of ['/products.js','/page-tabs.js','/master-data.js','/masters-view.js','/transfers.js','/transfer-view.js','/brand.js','/shortcuts.js','/pos.css','/hi.js','/i18n.js','/interface.js','/interface.css'])assert.equal((await fetch(base+asset)).status,200);
  for(const asset of ['/branding/pharma-one-logo.png','/branding/pharma-one-icon.png']){const response=await fetch(base+asset);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/image\/png/);assert.equal(Buffer.from(await response.arrayBuffer()).subarray(1,4).toString(),'PNG');}
  const icon=await fetch(base+'/branding/pharma-one.ico');assert.equal(icon.status,200);assert.equal(Buffer.from(await icon.arrayBuffer()).readUInt16LE(2),1);
  assert.equal((await fetch(base + '/finance-view.js')).status, 200);
  assert.equal((await post('/api/setup', { username: 'owner', name: 'Owner', store: 'Shop', password: 'secure-password-1234' })).status, 201);
  assert.equal((await post('/api/setup', {})).status, 400);
  const login = await post('/api/login', { username: 'owner', password: 'secure-password-1234' });
  const cookie = login.headers.get('set-cookie').split(';')[0]; const { csrf } = await login.json();
  assert.match(login.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await post('/api/action', { action: 'party', input: {} }, { Cookie: cookie })).status, 403);
  assert.equal((await post('/api/action', { action: 'party', input: { type: 'customer', name: 'Test', phone:'9999999902', opening: 0 } }, { Cookie: cookie, 'X-CSRF-Token': csrf })).status, 200);
  assert.equal((await post('/api/login', {}, { Origin: 'https://evil.example' })).status, 403);
  const state = await (await fetch(base + '/api/state', { headers: { Cookie: cookie } })).json();
  assert.equal(state.customers.length, 1); assert.equal('hash' in state.users[0], false);
  const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN7sAAAAASUVORK5CYII=';
  const settings = await post('/api/action', { action: 'settings', input: { name: 'Shop', address: 'Pune', phone: '0000000000', drugLicense: 'TEST', stateCode: '27', invoicePrefix: 'INV', gstRegistered: false, logoData: pixel } }, { Cookie: cookie, 'X-CSRF-Token': csrf });
  assert.equal(settings.status, 200); const { logo } = await settings.json();
  const photo = await fetch(base + '/api/images/' + logo, { headers: { Cookie: cookie } });
  assert.equal(photo.status, 200); assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'), pixel.split(',')[1]);
  assert.equal((await post('/api/logout', {}, { Cookie: cookie, 'X-CSRF-Token': csrf })).status, 200);
  assert.equal((await fetch(base + '/api/state', { headers: { Cookie: cookie } })).status, 401);
});
test('non-local binding refuses plaintext to protect counter credentials', () => {
  assert.throws(() => createServer({ host: '192.168.1.10' }), /requires TLS/);
});

test('paged HTTP registers preserve historical access, totals and role boundaries',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-http-paged-'));const {server,store}=createServer({dataDir:dir});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));const target=path.resolve(dir);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pharma-http-paged-'))throw Error('Unsafe cleanup');fs.rmSync(target,{recursive:true});});
 store.setup({username:'owner',name:'Owner',store:'HTTP QA',password:'Synthetic-http-2026!'});const owner=store.login('owner','Synthetic-http-2026!');store.act(owner,'user',{username:'cashier',name:'Cashier',role:'cashier',password:'Synthetic-cashier-2026!'});
 store.transaction(s=>{s.customers.push({id:'buyer',name:'Old buyer',phone:'9999999914',opening:0});s.sales=Array.from({length:150},(_,i)=>({id:`bill-${i}`,number:`QA-${String(i).padStart(4,'0')}`,customerId:'buyer',customer:{name:'Old buyer',phone:'9999999914'},date:'2026-01-01',at:`2026-01-01T10:${String(i%60).padStart(2,'0')}:00Z`,actor:owner.id,total:1000,paid:1000,due:0,items:[{name:'Historical product',units:1,taxable:1000,cost:500}]}));});
 const base=`http://127.0.0.1:${server.address().port}`;
 const post=(url,data,headers={})=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 async function login(username,password){const res=await post('/api/login',{username,password});return {Cookie:res.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':(await res.json()).csrf};}
 const auth=await login('owner','Synthetic-http-2026!'),get=(url,headers=auth)=>fetch(base+url,{headers});
 const snapshot=await(await get('/api/state?recent=1')).json();assert.equal(snapshot.sales.length,100);assert.equal(snapshot.meta.counts.sales,150);assert.equal(snapshot.meta.overview.gross,150000);
 store.transaction(s=>{s.payments.push({id:'legacy-cash',documentId:'bill-0',partyId:'buyer',partyType:'customer',direction:'in',mode:'Cash',amount:400,date:'2026-01-01'},{id:'legacy-upi',documentId:'bill-0',partyId:'buyer',partyType:'customer',direction:'in',mode:'UPI',amount:600,reference:'Legacy-UPI-ref',date:'2026-01-01'});});
 const historical=await(await get('/api/records?view=sales&id=bill-0')).json();assert.deepEqual(historical.rows[0].paymentDetails,[{mode:'Cash',amount:400,reference:''},{mode:'UPI',amount:600,reference:'Legacy-UPI-ref'}]);
 const page=await(await get('/api/records?view=sales&page=6&size=25')).json();assert.equal(page.rows.length,25);assert.equal(page.total,150);
 const found=await(await get('/api/invoices?q=QA-0000')).json();assert.equal(found.rows[0].id,'bill-0');assert.equal((await(await get('/api/invoices?q=%2B919999999914')).json()).total,150);
 assert.equal((await(await get('/api/records?view=sales&q=Historical%20product')).json()).total,150);
 const finance=await(await get('/api/finance?from=2026-01-01&to=2026-01-01')).json();assert.equal(finance.gross,150000);assert.equal(finance.sales.length,25);
 assert.equal((await get('/api/finance?from=2026-02-01&to=2026-01-01')).status,400);
 assert.equal((await post('/api/recovery-test',{}, {Cookie:auth.Cookie})).status,403);assert.equal((await(await post('/api/recovery-test',{},auth)).json()).ok,true);
 const cash=await login('cashier','Synthetic-cashier-2026!');for(const route of ['/api/finance','/api/health','/api/records?view=purchases','/api/invoices?type=purchase','/api/ledger?type=vendor&id=buyer'])assert.equal((await get(route,cash)).status,403,route);
 const safe=await(await get('/api/records?view=sales&q=QA-0000',cash)).json();assert.equal('cost' in safe.rows[0].items[0],false);
 assert.equal((await post('/api/recovery-test',{},cash)).status,403);
 assert.equal((await post('/api/action',{action:'import-parties',input:{type:'customer',items:[{name:'Blocked',phone:'9999999939'}]}},cash)).status,403);
 const preview=await post('/api/action',{action:'import-parties',input:{type:'customer',items:[{name:'HTTP import',phone:'9999999938'}],preview:true}},auth);assert.equal(preview.status,200);assert.equal((await preview.json()).count,1);assert.equal(store.repository.all('customers').some(c=>c.name==='HTTP import'),false);
});
