'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const Keys=require('../public/shortcuts'),{Store}=require('../store');
test('shortcut definitions reject typing keys, duplicate assignments and reserved browser/system keys',()=>{
 assert.equal(Keys.normalize('ctrl+shift+b'),'Ctrl+Shift+B');assert.equal(Keys.normalize('f8'),'F8');
 for(const key of ['B','Shift+B','Ctrl+P','Alt+F4','F5','F11','F12','Ctrl+Alt+B','Escape','Ctrl+Ctrl+B'])assert.throws(()=>Keys.normalize(key));
 assert.throws(()=>Keys.validate({checkout:'F2'}),/already assigned/);assert.throws(()=>Keys.validate({unknown:'F3'}),/Invalid/);
 assert.equal(Keys.validate({checkout:''}).checkout,'');assert.deepEqual(Keys.validate({}),Keys.defaults);
 assert.equal(Keys.defaults.entryAddRow,'Alt+Enter');
 assert.equal(Keys.normalize('alt+delete'),'Alt+Delete');
 assert.equal(Keys.validate({entryAddRow:'ctrl+shift+a'}).entryAddRow,'Ctrl+Shift+A');
 assert.throws(()=>Keys.validate({entryAddRow:'F8'}),/already assigned/);
 assert.equal(Keys.normalize('ctrl+p','printInvoice'),'Ctrl+P');
 assert.equal(Keys.normalize('alt+pageup'),'Alt+PageUp');
 const migrated=Keys.validate({newPurchase:'Alt+Shift+I'});
 assert.equal(migrated.newPurchase,'Alt+Shift+I');
 assert.equal(migrated.inventory,'');
});
test('shortcut matching ignores barcode text, key repeat and composition, and supports physical modified keys',()=>{
 assert.equal(Keys.validate({newPurchase:'Ctrl+Shift+U',reports:'Alt+R'}).newPurchase,'Ctrl+Shift+U');
 assert.equal(Keys.match({key:'r',code:'KeyR',altKey:true},Keys.validate({reports:'Alt+R'})),'reports');
 assert.equal(Keys.match({key:'F8'}),'checkout');assert.equal(Keys.match({key:'F8',repeat:true}),null);assert.equal(Keys.match({key:'F8',isComposing:true}),null);
 assert.equal(Keys.match({key:'b',code:'KeyB',ctrlKey:true,shiftKey:true}),'newSale');assert.equal(Keys.match({key:'8',code:'Digit8'}),null);assert.equal(Keys.match({key:'Enter'}),null);
 assert.equal(Keys.match({key:'F8'},{...Keys.defaults,checkout:''}),null);assert.equal(Keys.eventKey({key:'Control'}),null);
});
test('cashier shortcuts persist in the database, remain account-scoped and roll back invalid saves',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-shortcuts-')),file=path.join(dir,'store.sqlite');let store=new Store(file);
 t.after(()=>{store.close();assert.ok(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep));fs.rmSync(dir,{recursive:true,force:true});});
 store.setup({store:'Shortcut QA',username:'owner',name:'Owner',password:'Synthetic-shortcuts-2026!'});const owner=store.login('owner','Synthetic-shortcuts-2026!');
 store.act(owner,'user',{username:'cashier',name:'Cashier',role:'cashier',password:'Synthetic-cashier-2026!'});let cashier=store.login('cashier','Synthetic-cashier-2026!');
 store.act(cashier,'shortcuts',{userId:owner.id,shortcuts:{search:'F3'}});assert.equal(store.snapshot(cashier,true).shortcuts.search,'F3');assert.equal(store.snapshot(owner,true).shortcuts.search,'F2');assert.deepEqual(store.snapshot(cashier,true).users,[]);
 assert.throws(()=>store.act(cashier,'shortcuts',{shortcuts:{checkout:'F2'}}),/already assigned/);assert.equal(store.account(cashier.id).shortcuts.search,'F3');assert.throws(()=>store.act(cashier,'settings',{}),/Permission denied/);
 store.close();store=new Store(file);cashier=store.login('cashier','Synthetic-cashier-2026!');assert.equal(store.snapshot(cashier,true).shortcuts.search,'F3');
});
