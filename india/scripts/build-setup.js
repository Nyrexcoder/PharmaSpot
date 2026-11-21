'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),version=require('../package.json').version,compiler=process.env.INNO_COMPILER||path.join(root,'.build-cache/inno/ISCC.exe');
const bundle=path.join(root,'release',`PharmaOne-${version}-win32-x64`),code=path.join(bundle,'app/resources/app');
if(!fs.existsSync(code))throw Error('Build the desktop bundle first with PHARMASPOT_SETUP_ONLY=1.');
function inspect(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(/seller|private|\.sqlite|\.qa-data/i.test(entry.name))throw Error('Private/test data found in customer package');const file=path.join(dir,entry.name);if(entry.isDirectory())inspect(file);else if(/\.(js|pem|json|txt|md)$/i.test(entry.name)&&fs.readFileSync(file,'utf8').includes('-----BEGIN PRIVATE KEY-----'))throw Error('Private signing key found in customer package');}}
inspect(code);
execFileSync(compiler,[`/DProductVersion=${version}`,path.join(__dirname,'setup.iss')],{stdio:'inherit',windowsHide:true});
const file=path.join(root,'release',`PharmaOne-Setup-${version}-x64.exe`),sha256=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');fs.writeFileSync(file+'.sha256',`${sha256}  ${path.basename(file)}\n`);console.log(JSON.stringify({file,bytes:fs.statSync(file).size,sha256,privateKeyExcluded:true},null,2));
