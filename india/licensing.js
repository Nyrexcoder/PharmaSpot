'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const DAY=86400000,PRODUCT='pharmaspot-india';
function protectState(value,decrypt=false){
 return Buffer.from(execFileSync(path.join(__dirname,'licence-protect.exe'),[decrypt?'unprotect':'protect'],{input:Buffer.from(value).toString('base64'),encoding:'utf8',windowsHide:true,timeout:15000}).trim(),'base64');
}
function registry(key,value){try{return execFileSync('reg.exe',['query',key,'/v',value],{encoding:'utf8',windowsHide:true,timeout:5000}).split(/\r?\n/).find(x=>x.includes('REG_SZ'))?.split('REG_SZ')[1].trim();}catch{return undefined;}}
function machine(){
 const id=process.platform==='win32'?registry('HKLM\\SOFTWARE\\Microsoft\\Cryptography','MachineGuid'):os.hostname();
 if(!id)throw Error('Windows machine identity could not be read. Contact support.');
 return crypto.createHash('sha256').update(PRODUCT+':'+id).digest('hex').slice(0,32).toUpperCase();
}
function verify(key,publicKey,device,now){
 try{
  if(typeof key!=='string'||key.length>4096)throw Error();
  const [prefix,payload,signature,...extra]=key.trim().split('.');
  if(prefix!=='PSI1'||extra.length||!crypto.verify(null,Buffer.from(payload),publicKey,Buffer.from(signature,'base64url')))throw Error();
  const p=JSON.parse(Buffer.from(payload,'base64url').toString());
  if(p.product!==PRODUCT||p.device!==device||!p.id||!(p.term==='lifetime'||/^(?:[1-9]|[1-4][0-9]|50)y$/.test(p.term))||!Number.isSafeInteger(p.issuedAt)||p.issuedAt>now+5*60000||!Number.isSafeInteger(p.notBefore)||p.notBefore>now||p.notBefore<p.issuedAt-5*60000)throw Error();
  if(p.term==='lifetime'?p.expiresAt!==null:!Number.isSafeInteger(p.expiresAt)||p.expiresAt<=p.notBefore)throw Error();
  return p;
 }catch{throw Object.assign(Error('Invalid licence key, incorrect machine, or activation date is in the future.'),{status:400});}
}
class Licensing{
 constructor({directory,device,publicKey,clock=Date.now,installedAt,protect=process.platform==='win32'}={}){
  this.device=device||machine();this.clock=clock;
  const shared=path.join(process.env.PROGRAMDATA||'C:\\ProgramData','PharmaSpotIndia','Licensing');
  this.directory=directory||(process.platform==='win32'&&fs.existsSync(shared)?shared:path.join(process.env.LOCALAPPDATA||os.homedir(),'PharmaSpotIndia','Licensing'));
  this.publicKey=publicKey||fs.readFileSync(path.join(__dirname,'licence-public.pem'),'utf8');
  this.protect=protect;this.file=path.join(this.directory,'activation.dat');fs.mkdirSync(this.directory,{recursive:true});
  const anchor=installedAt??(process.platform==='win32'?Number(registry('HKLM\\SOFTWARE\\PharmaSpotIndia','TrialStartedAt')):undefined);
  let saved;
  try{const raw=fs.readFileSync(this.file);saved=JSON.parse((protect?protectState(raw,true):raw).toString());if(saved.device!==this.device||!Number.isSafeInteger(saved.startedAt)||!Number.isSafeInteger(saved.lastSeen))throw Error();}
  catch(e){if(e.code!=='ENOENT')throw Error('Licence state is damaged. Contact support; store data is safe.');saved={device:this.device,startedAt:Number.isSafeInteger(anchor)&&anchor>0?anchor:clock(),lastSeen:clock(),key:''};}
  this.state=saved;if(Number.isSafeInteger(anchor)&&anchor>0)this.state.startedAt=Math.min(anchor,this.state.startedAt);
  this.save();
 }
 save(){
  const pending=this.file+`.${process.pid}.${crypto.randomBytes(4).toString('hex')}.pending`;
  let raw=Buffer.from(JSON.stringify(this.state)),protectedRaw=this.protect?protectState(raw):raw;
  if(this.modified!==undefined&&fs.statSync(this.file).mtimeMs!==this.modified){
   const wantedKey=this.state.key,wantedSeen=this.state.lastSeen;this.refresh();
   if(this.activating)this.state.key=wantedKey;this.state.lastSeen=Math.max(this.state.lastSeen,wantedSeen);
   raw=Buffer.from(JSON.stringify(this.state));protectedRaw=this.protect?protectState(raw):raw;
  }
  fs.writeFileSync(pending,protectedRaw,{mode:0o600});fs.renameSync(pending,this.file);this.modified=fs.statSync(this.file).mtimeMs;
 }
 refresh(){const modified=fs.statSync(this.file).mtimeMs;if(modified===this.modified)return;const raw=fs.readFileSync(this.file),saved=JSON.parse((this.protect?protectState(raw,true):raw).toString());if(saved.device!==this.device||!Number.isSafeInteger(saved.startedAt)||!Number.isSafeInteger(saved.lastSeen))throw Error('Licence state is damaged.');saved.startedAt=Math.min(saved.startedAt,this.state.startedAt);saved.lastSeen=Math.max(saved.lastSeen,this.state.lastSeen);this.state=saved;this.modified=modified;}
 status(){
  try{this.refresh();}catch{return {active:false,reason:'damaged',device:this.device,type:'trial',term:'trial',expiresAt:this.state.startedAt+15*DAY,remainingDays:0,message:'Licence state is missing or damaged. Contact support; store data is safe.'};}
  const now=this.clock(),s=this.state;let reason='',p=null,expiresAt=s.startedAt+15*DAY;
  if(now+5*60000<s.lastSeen)reason='clock';
  if(now>s.lastSeen+60000){s.lastSeen=now;this.save();}
  if(s.key){try{p=verify(s.key,this.publicKey,this.device,now);expiresAt=p.expiresAt;}catch{reason=reason||'invalid';}}
  if(!reason&&expiresAt!==null&&now>=expiresAt)reason='expired';
  return {active:!reason,reason,device:this.device,type:p?'licensed':'trial',term:p?.term||'trial',licenseId:p?.id||'',customer:p?.customer||'',startedAt:s.startedAt,expiresAt,remainingDays:expiresAt===null?null:Math.max(0,Math.ceil((expiresAt-now)/DAY)),message:reason==='clock'?'Computer clock moved backwards. Correct the date and time.':reason==='invalid'?'Stored licence is invalid. Contact support.':reason==='expired'?'Trial or licence expired. Enter a valid activation key to continue.':''};
 }
 activate(key){
  try{this.refresh();}catch{throw Object.assign(Error('Licence state is damaged. Contact support.'),{status:400});}
  const now=this.clock(),p=verify(key,this.publicKey,this.device,now);
  if(p.expiresAt!==null&&now>=p.expiresAt)throw Object.assign(Error('This licence has expired.'),{status:400});
  if(now+5*60000<this.state.lastSeen)throw Object.assign(Error('Correct the computer date and time before activation.'),{status:400});
  let current=null;try{if(this.state.key)current=verify(this.state.key,this.publicKey,this.device,Math.max(now,this.state.lastSeen));}catch{}
  if(current&&(current.expiresAt===null&&p.expiresAt!==null||current.expiresAt!==null&&p.expiresAt!==null&&p.expiresAt<current.expiresAt))throw Object.assign(Error('This key would shorten the current licence. Request a renewal key.'),{status:400});
  this.state.key=key.trim();this.state.lastSeen=now;this.activating=true;try{this.save();}finally{this.activating=false;}return this.status();
 }
 verifyPasswordRecovery(key){
  const status=this.status();
  if(!status.active||status.type!=='licensed')throw Object.assign(Error('Password reset requires an activated, currently valid licence. Trial access is not sufficient.'),{status:403});
  const now=this.clock(),payload=verify(key,this.publicKey,this.device,now);
  if(payload.expiresAt!==null&&now>=payload.expiresAt)throw Object.assign(Error('This licence has expired.'),{status:400});
  const digest=value=>crypto.createHash('sha256').update(value).digest();
  if(!crypto.timingSafeEqual(digest(key.trim()),digest(this.state.key)))throw Object.assign(Error('Enter the same active licence key used on this computer.'),{status:403});
  return {licenseId:payload.id};
 }
}
module.exports={Licensing,verify,machine,PRODUCT,DAY};
