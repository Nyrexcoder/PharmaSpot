'use strict';
// Owner-only tool. Never include this directory or the private key in customer releases.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),privateDir=path.join(root,'.seller-private'),privateFile=path.join(privateDir,'signing-private.pem'),publicFile=path.join(root,'licence-public.pem');
function expiry(start,term){if(term==='lifetime')return null;const d=new Date(start),month=d.getUTCMonth(),day=d.getUTCDate();d.setUTCFullYear(d.getUTCFullYear()+Number.parseInt(term,10),month,1);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate()));return d.getTime();}
function issue({device,customer,term,now=Date.now(),privateKey}){
 if(!/^[A-F0-9]{32}$/.test(device)||!customer?.trim()||customer.length>160||!(term==='lifetime'||/^(?:[1-9]|[1-4][0-9]|50)y$/.test(term)))throw Error('Provide a 32-character Machine ID, customer name, and term: 1y–50y or lifetime.');
 const p={product:'pharmaspot-india',id:crypto.randomUUID(),device,customer:customer.trim(),term,issuedAt:now,notBefore:now,expiresAt:expiry(now,term)};
 const payload=Buffer.from(JSON.stringify(p)).toString('base64url');return {key:`PSI1.${payload}.${crypto.sign(null,Buffer.from(payload),privateKey).toString('base64url')}`,details:p};
}
if(require.main===module){
 try{
 const [command,device,term,...names]=process.argv.slice(2);
 if(command==='init'){
  if(fs.existsSync(privateFile)||fs.existsSync(publicFile))throw Error('Signing identity already exists. Never overwrite it: existing installations trust its public key.');
  fs.mkdirSync(privateDir,{recursive:true});const keys=crypto.generateKeyPairSync('ed25519');fs.writeFileSync(privateFile,keys.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});fs.writeFileSync(publicFile,keys.publicKey.export({type:'spki',format:'pem'}));console.log('Signing identity created. Back up .seller-private securely. Never distribute it.');
 }else if(command==='issue'){
  const result=issue({device:device?.toUpperCase(),term,customer:names.join(' '),privateKey:fs.readFileSync(privateFile)});const file=path.join(privateDir,`licence-${result.details.id}.json`);fs.writeFileSync(file,JSON.stringify(result,null,2),{mode:0o600});console.log(`Customer: ${result.details.customer}\nTerm: ${term}\nExpires: ${result.details.expiresAt?new Date(result.details.expiresAt).toISOString():'Lifetime'}\n\n${result.key}\n\nSaved: ${file}`);
 }else throw Error('Usage: node india/seller-tools/licence.js issue MACHINE_ID 1y|5y|lifetime "Customer name"');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={issue,expiry};
