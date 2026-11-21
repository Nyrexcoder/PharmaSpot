'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
// Remembered tokens are stored only as SHA-256 digests, never as bearer credentials.
class Sessions{
 constructor(directory){this.file=path.join(directory,'remembered-sessions.json');this.live=new Map();this.saved={};try{this.saved=JSON.parse(fs.readFileSync(this.file,'utf8'));}catch{}for(const [key,value]of Object.entries(this.saved))if(!value||value.expires<=Date.now())delete this.saved[key];}
 key(token){return crypto.createHash('sha256').update(String(token)).digest('hex');}
 persist(){fs.mkdirSync(path.dirname(this.file),{recursive:true});const temp=this.file+'.tmp';fs.writeFileSync(temp,JSON.stringify(this.saved),{mode:0o600});fs.renameSync(temp,this.file);}
 get(token){if(!token)return;return this.live.get(token)||this.saved[this.key(token)];}
 set(token,session){this.live.set(token,session);const key=this.key(token);if(session.remember){this.saved[key]=session;this.persist();}else if(this.saved[key]){delete this.saved[key];this.persist();}}
 delete(token){this.live.delete(token);const key=this.key(token);if(this.saved[key]){delete this.saved[key];this.persist();}}
 forgetUser(id){for(const [token,s]of this.live)if(s.userId===id)this.live.delete(token);let changed=false;for(const [key,s]of Object.entries(this.saved))if(s.userId===id){delete this.saved[key];changed=true;}if(changed)this.persist();}
 clear(){this.live.clear();if(Object.keys(this.saved).length){this.saved={};this.persist();}}
}
module.exports={Sessions};
