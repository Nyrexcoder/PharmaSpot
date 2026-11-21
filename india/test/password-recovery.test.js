'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Licensing,DAY}=require('../licensing'),{issue}=require('../seller-tools/licence'),{createServer}=require('../server');
const pair=crypto.generateKeyPairSync('ed25519'),device='C'.repeat(32),start=Date.UTC(2026,10,1);
const oldPassword='Synthetic-old-recovery-2026!',newPassword='Synthetic-new-recovery-2026!';
function fixture(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-recovery-'));let now=start,server;
 const licence=new Licensing({directory:path.join(directory,'licence'),device,publicKey:pair.publicKey,clock:()=>now,protect:false,installedAt:start});
 t.after(async()=>{if(server){server.closeIdleConnections();await new Promise(r=>server.close(r));}fs.rmSync(directory,{recursive:true,force:true});});
 return {licence,time:value=>now=value,key:(term='1y',machine=device)=>issue({device:machine,term,customer:'Recovery QA',now,privateKey:pair.privateKey}).key,
  async http(){const service=createServer({dataDir:path.join(directory,'store'),licensing:licence});server=service.server;await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;service.store.setup({store:'Recovery QA',name:'Owner',username:'owner',password:oldPassword});return {...service,get:(route,headers={})=>fetch(base+route,{headers}),post:(route,body,headers={})=>fetch(base+route,{method:'POST',headers:{'content-type':'application/json',connection:'close',...headers},body:JSON.stringify(body)})};}
 };
}
const body=key=>({username:'owner',key,password:newPassword,confirmPassword:newPassword});
test('recovery accepts the exact active annual, five-year and lifetime key without changing activation',t=>{
 for(const term of ['1y','5y','lifetime']){const f=fixture(t),key=f.key(term);assert.throws(()=>f.licence.verifyPasswordRecovery(key),/Trial access/);f.licence.activate(key);assert.ok(f.licence.verifyPasswordRecovery(key).licenseId);assert.equal(f.licence.state.key,key);assert.throws(()=>f.licence.verifyPasswordRecovery(f.key(term)),/same active/);assert.throws(()=>f.licence.verifyPasswordRecovery(f.key(term,'D'.repeat(32))),/Invalid licence/);assert.throws(()=>f.licence.verifyPasswordRecovery(key+'tampered'),/Invalid licence/);}
});
test('expired licences and clock rollback cannot authorize password recovery',t=>{
 const f=fixture(t),key=f.key();f.licence.activate(key);f.time(start+367*DAY);assert.throws(()=>f.licence.verifyPasswordRecovery(key),/currently valid/);
 const g=fixture(t),lifetime=g.key('lifetime');g.licence.activate(lifetime);g.time(start+DAY);g.licence.status();g.time(start);assert.throws(()=>g.licence.verifyPasswordRecovery(lifetime),/currently valid/);
});
test('outside-login reset needs no old password, preserves records and revokes normal and remembered sessions',async t=>{
 const f=fixture(t),key=f.key('lifetime');f.licence.activate(key);const h=await f.http();
 const login=await h.post('/api/login',{username:'owner',password:oldPassword}),auth=await login.json(),cookie=login.headers.get('set-cookie').split(';')[0];
 await h.post('/api/session-preference',{enabled:true},{Cookie:cookie,'x-csrf-token':auth.csrf});
 const before=h.store.read(),response=await h.post('/api/password-reset',body(key));assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.equal(response.headers.get('set-cookie'),null);
 assert.equal((await h.get('/api/state',{Cookie:cookie})).status,401);assert.equal((await h.post('/api/login',{username:'owner',password:oldPassword})).status,401);assert.equal((await h.post('/api/login',{username:'owner',password:newPassword})).status,200);
 const after=h.store.read();assert.deepEqual(after.medicines,before.medicines);assert.deepEqual(after.sales,before.sales);assert.equal(after.users[0].keepSignedIn,false);assert.notEqual(after.users[0].hash,before.users[0].hash);const audit=after.audit.find(a=>a.action==='password-reset');assert.equal(audit.record,auth.user.id);assert.ok(audit.licenseId);assert.ok(!JSON.stringify(after).includes(key));assert.ok(!JSON.stringify(after).includes(newPassword));assert.deepEqual(JSON.parse(fs.readFileSync(path.join(h.dataDir,'remembered-sessions.json'),'utf8')),{});
});
test('missing keys, mismatched confirmation, weak passwords and unavailable accounts leave the password unchanged',async t=>{
 const f=fixture(t),key=f.key();f.licence.activate(key);const h=await f.http(),hash=h.store.read().users[0].hash;
 for(const input of [{...body(key),key:''},{...body(key),confirmPassword:'different'},{...body(key),password:'weak',confirmPassword:'weak'},{...body(key),username:'missing'}]){const response=await h.post('/api/password-reset',input);assert.equal(response.status,400);assert.equal(h.store.read().users[0].hash,hash);}
 assert.equal(h.store.read().audit.some(a=>a.action==='password-reset'),false);
});
test('trial access, a displayed licence number and a different signed key cannot bypass recovery',async t=>{
 const f=fixture(t),h=await f.http(),key=f.key();assert.equal((await h.post('/api/password-reset',body(key))).status,403);f.licence.activate(key);assert.equal((await h.post('/api/password-reset',body(f.licence.status().licenseId))).status,400);assert.equal((await h.post('/api/password-reset',body(f.key()))).status,403);assert.equal((await h.post('/api/login',{username:'owner',password:oldPassword})).status,200);
});
test('reset attempts are rate limited and cross-origin JSON requests are blocked',async t=>{
 const f=fixture(t),key=f.key();f.licence.activate(key);const h=await f.http();assert.equal((await h.post('/api/password-reset',body(key),{Origin:'https://untrusted.invalid'})).status,403);
 for(let i=0;i<5;i++)assert.equal((await h.post('/api/password-reset',body('invalid'))).status,400);
 const blocked=await h.post('/api/password-reset',body(key));assert.equal(blocked.status,429);assert.ok(Number(blocked.headers.get('retry-after'))>0);assert.equal((await h.post('/api/login',{username:'owner',password:oldPassword})).status,200);
});
test('password recovery never re-enables disabled or deleted staff',async t=>{
 const f=fixture(t),key=f.key();f.licence.activate(key);const h=await f.http(),owner=h.store.login('owner',oldPassword);
 const staff=h.store.act(owner,'user',{name:'Past staff',username:'past',role:'cashier',password:oldPassword,active:false});
 assert.equal((await h.post('/api/password-reset',{...body(key),username:'past'})).status,400);
 h.store.act(owner,'delete-staff',{id:staff.id,confirm:true,reason:'left employment'});
 assert.equal((await h.post('/api/password-reset',{...body(key),username:'past'})).status,400);assert.equal(h.store.account(staff.id).active,false);assert.equal(h.store.account(staff.id).deleted,true);
});
