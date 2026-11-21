'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Sessions}=require('../sessions'),{createServer}=require('../server'),{Licensing}=require('../licensing');
test('only opted-in sessions survive restart and bearer tokens are never persisted',t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-sessions-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));let sessions=new Sessions(dir);const value={userId:'u',csrf:'csrf',expires:Date.now()+100000,passwordHash:'hash'};sessions.set('normal-token',value);sessions.set('remember-token',{...value,remember:true});assert.doesNotMatch(fs.readFileSync(sessions.file,'utf8'),/remember-token|normal-token/);sessions=new Sessions(dir);assert.equal(sessions.get('normal-token'),undefined);assert.equal(sessions.get('remember-token').userId,'u');sessions.delete('remember-token');assert.equal(new Sessions(dir).get('remember-token'),undefined);});
test('remembered HTTP login survives app restart, remains opt-in and is revoked by password changes and sign out',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pharma-session-http-'));let server,store;
 const start=async()=>{({server,store}=createServer({dataDir:dir,licensing:new Licensing({directory:path.join(dir,'licence'),device:'A'.repeat(32),protect:false,installedAt:Date.now()})}));await new Promise(r=>server.listen(0,'127.0.0.1',r));return `http://127.0.0.1:${server.address().port}`;};
 let base=await start();t.after(async()=>{if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});});
 store.setup({store:'QA',username:'owner',name:'Owner',password:'Synthetic-session-2026!'});
 const post=(route,body,headers={})=>fetch(base+route,{method:'POST',headers:{'content-type':'application/json',connection:'close',...headers},body:JSON.stringify(body)});
 let response=await post('/api/login',{username:'owner',password:'Synthetic-session-2026!'});assert.doesNotMatch(response.headers.get('set-cookie'),/Max-Age/);let cookie=response.headers.get('set-cookie').split(';')[0],auth=await response.json();
 response=await post('/api/session-preference',{enabled:true},{Cookie:cookie,'X-CSRF-Token':auth.csrf});assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/Max-Age=7776000/);
 await new Promise(r=>server.close(r));base=await start();assert.equal((await (await fetch(base+'/api/status',{headers:{Cookie:cookie}})).json()).user.username,'owner');
 const owner=store.login('owner','Synthetic-session-2026!');store.act(owner,'user',{id:owner.id,username:'owner',name:'Owner',role:'admin',active:true,password:'Synthetic-session-new-2026!'});assert.equal((await (await fetch(base+'/api/status',{headers:{Cookie:cookie}})).json()).user,null);
 response=await post('/api/login',{username:'owner',password:'Synthetic-session-new-2026!'});cookie=response.headers.get('set-cookie').split(';')[0];auth=await response.json();assert.match(response.headers.get('set-cookie'),/Max-Age=7776000/);
 assert.equal((await post('/api/logout',{}, {Cookie:cookie,'X-CSRF-Token':auth.csrf})).status,200);await new Promise(r=>server.close(r));base=await start();assert.equal((await (await fetch(base+'/api/status',{headers:{Cookie:cookie}})).json()).user,null);
});
