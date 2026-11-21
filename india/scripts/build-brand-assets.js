'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'.build-cache'),tool=path.join(cache,'brand-assets.exe'),source=path.join(__dirname,'BrandAssets.cs');
fs.mkdirSync(cache,{recursive:true});
if(!fs.existsSync(tool)||fs.statSync(tool).mtimeMs<fs.statSync(source).mtimeMs)execFileSync(path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET/Framework64/v4.0.30319/csc.exe'),['/nologo','/target:exe',`/out:${tool}`,'/reference:System.Drawing.dll',source],{stdio:'inherit',windowsHide:true});
execFileSync(tool,['ico',path.join(root,'public/branding/pharma-one-icon.png'),path.join(root,'public/branding/pharma-one.ico')],{stdio:'inherit',windowsHide:true});
module.exports=tool;
