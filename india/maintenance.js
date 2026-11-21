'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const Configuration=require('./public/configuration');
function automaticBackup(store,dataDir,now=Date.now()) {
  if(!store.configured())return null;
  const preferences=Configuration.preferences(store.repository.meta('settings'));
  const last=store.repository.meta('lastAutomaticBackup');
  if(last && now-Date.parse(last.at)<preferences.backupHours*3600000)return null;
  const dir=path.join(dataDir,'backups');const automatic=store.backup(dir,'auto-backup');
  const record={at:new Date(now).toISOString(),filename:path.basename(automatic),sha256:crypto.createHash('sha256').update(fs.readFileSync(automatic)).digest('hex')};
  store.repository.setMeta('lastAutomaticBackup',record);
  for(const entry of fs.readdirSync(dir,{withFileTypes:true}))if(entry.isFile()&&/^auto-backup-[\w.:-]+\.json$/.test(entry.name)){
    const target=path.resolve(dir,entry.name);if(path.dirname(target)!==path.resolve(dir))throw new Error('Unsafe backup path');
    if(target!==path.resolve(automatic)&&now-fs.statSync(target).mtimeMs>preferences.backupRetentionDays*86400000)fs.unlinkSync(target);
  }
  return record;
}
function recoveryCheck(store,dataDir) {
  const {Store}=require('./store');
  const backup=store.backup(path.join(dataDir,'backups'));
  const envelope=fs.readFileSync(backup,'utf8'),expected=JSON.parse(JSON.parse(envelope).payload);
  const folder=fs.mkdtempSync(path.join(dataDir,'recovery-check-'));let copy;
  try {
    copy=new Store(path.join(folder,'store.sqlite'));copy.restore(envelope);
    if(!isDeepStrictEqual(copy.read(),expected))throw new Error('Restored records do not match the verified backup');
    if(copy.db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw new Error('Restored SQLite integrity check failed');
    const result={ok:true,at:new Date().toISOString(),backup:path.basename(backup),sha256:crypto.createHash('sha256').update(envelope).digest('hex'),counts:Object.fromEntries(['medicines','batches','customers','vendors','sales','purchases','payments','returns'].map(c=>[c,copy.repository.count(c)]))};
    store.repository.setMeta('lastRecoveryCheck',result);return result;
  } finally {
    copy?.close();
    const root=path.resolve(dataDir),target=path.resolve(folder);
    if(!target.startsWith(root+path.sep)||!path.basename(target).startsWith('recovery-check-'))throw new Error('Unsafe recovery cleanup path');
    for(const name of ['store.sqlite','store.sqlite-wal','store.sqlite-shm']){const file=path.join(target,name);if(fs.existsSync(file))fs.unlinkSync(file);}
    fs.rmdirSync(target);
  }
}
function health(store,dataDir){return {ok:store.db.prepare('PRAGMA quick_check').get().quick_check==='ok',storageVersion:store.repository.meta('schema'),dataDirectory:path.resolve(dataDir),databaseBytes:fs.statSync(path.join(dataDir,'store.sqlite')).size,counts:Object.fromEntries(['medicines','batches','sales','purchases','payments','returns','customers','vendors'].map(c=>[c,store.repository.count(c)])),lastAutomaticBackup:store.repository.meta('lastAutomaticBackup')||null,lastRecoveryCheck:store.repository.meta('lastRecoveryCheck')||null,runtime:process.versions.node};}
module.exports={automaticBackup,recoveryCheck,health};
