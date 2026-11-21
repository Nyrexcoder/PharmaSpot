'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const home=()=>path.join(process.env.LOCALAPPDATA||os.homedir(),'PharmaSpotIndia');
const configFile=()=>process.env.PHARMASPOT_CONFIG||path.join(home(),'runtime.json');
function read(){try{return JSON.parse(fs.readFileSync(configFile(),'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw new Error(`Store location configuration is invalid: ${configFile()}`);}}
function dataDirectory(legacy){if(process.env.PHARMASPOT_DATA)return path.resolve(process.env.PHARMASPOT_DATA);const configured=read().dataDirectory;if(configured)return path.resolve(configured);if(legacy&&fs.existsSync(path.join(legacy,'store.sqlite')))return legacy;return home();}
function setDataDirectory(directory){const target=path.resolve(directory);if(target.startsWith('\\\\'))throw new Error('Choose a local folder, not a network database share');fs.mkdirSync(path.dirname(configFile()),{recursive:true});const pending=configFile()+'.pending';fs.writeFileSync(pending,JSON.stringify({dataDirectory:target},null,2),{mode:0o600});fs.renameSync(pending,configFile());return target;}
module.exports={dataDirectory,setDataDirectory,configFile};
