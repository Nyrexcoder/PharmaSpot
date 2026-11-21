'use strict';
const {app,BrowserWindow,Menu,session,dialog,shell,ipcMain}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {createServer}=require('./server'),Runtime=require('./runtime-config'),Brand=require('./public/brand');
const {invoiceOutput}=require('./desktop-print');
const smoke=process.env.PHARMASPOT_SMOKE==='1';
// Keep the pre-rebrand Electron data location so upgrades retain existing stores.
const previousDataLocations=['PharmaSpot India','pharmaspot-india'].map(name=>path.join(app.getPath('appData'),name));
const legacyUserData=smoke&&process.env.PHARMASPOT_DATA?path.join(path.resolve(process.env.PHARMASPOT_DATA),'desktop-profile'):previousDataLocations.find(dir=>fs.existsSync(path.join(dir,'india/store.sqlite')))||previousDataLocations.find(dir=>fs.existsSync(dir))||previousDataLocations[0];
fs.mkdirSync(legacyUserData,{recursive:true});
app.setPath('userData',legacyUserData);
app.setName(Brand.name);
if(process.platform==='win32')app.setAppUserModelId('PharmaOne.Desktop');
let service,win,quitting=false;
function portalLinkAllowed(value){
 try{
  const portal=require('./public/portal-link'),url=new URL(value);
  return url.origin===portal.origin(service?.store.repository.meta('settings')?.portalUrl || process.env.PHARMA_PORTAL_URL)&&url.pathname==='/checkout'&&!url.username&&!url.password;
 }catch{return false;}
}
function finishSmoke(result){fs.writeFileSync(process.env.PHARMASPOT_SMOKE_OUTPUT,JSON.stringify(result,null,2));app.exit(result.ok?0:1);}
async function chooseFolder(){
 if(!await win.webContents.executeJavaScript('Boolean(window.pharmaspotAdmin?.())'))return dialog.showMessageBox(win,{message:'Sign in as the owner to change the store data folder.'});
 if(process.env.PHARMASPOT_DATA)return dialog.showMessageBox(win,{message:'This launch uses PHARMASPOT_DATA. Change that launch configuration to choose another folder.'});
 const picked=await dialog.showOpenDialog(win,{title:'Choose a local store data folder',properties:['openDirectory','createDirectory']});if(picked.canceled)return;
 const target=path.resolve(picked.filePaths[0]);if(target===path.resolve(service.dataDir))return;
 if(target.startsWith('\\\\'))throw Error('Choose a local disk folder.');
 const existing=fs.existsSync(path.join(target,'store.sqlite'));
 const answer=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel',existing?'Open this store':'Copy current store and restart'],defaultId:0,cancelId:0,message:existing?'Switch to the store already in this folder?':'Copy the current store to this folder?',detail:`${target}\nThe original store folder will be preserved. The application will restart.`});if(answer.response!==1)return;
 if(!existing&&service.store.configured()){
  const backup=service.store.backup(path.join(service.dataDir,'backups'));const {Store}=require('./store');const copy=new Store(path.join(target,'store.sqlite'));
  try{copy.restore(fs.readFileSync(backup,'utf8'));if(copy.db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Copied store failed integrity verification');}finally{copy.close();}
 }
 Runtime.setDataDirectory(target);app.relaunch();app.quit();
}
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(async()=>{
 if(smoke&&(!process.env.PHARMASPOT_DATA||!process.env.PHARMASPOT_SMOKE_OUTPUT))throw Error('Smoke mode requires an isolated data folder and result path.');
 service=createServer({dataDir:Runtime.dataDirectory(path.join(app.getPath('userData'),'india'))});
 await new Promise((resolve,reject)=>{service.server.once('error',reject);service.server.listen(0,'127.0.0.1',resolve);});
 const origin=`http://127.0.0.1:${service.server.address().port}`;
 win=new BrowserWindow({show:!smoke,width:1440,height:960,minWidth:850,minHeight:650,title:'Pharma One',icon:path.join(__dirname,'public/branding/pharma-one.ico'),webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,preload:path.join(__dirname,'print-preload.js')}});
 function assertPrintWindow(event){
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||new URL(event.senderFrame.url).origin!==origin)throw new Error('Invalid print window.');
 }
 ipcMain.handle('pharma-label-printers',async event=>{
  assertPrintWindow(event);
  return (await win.webContents.getPrintersAsync()).map(({name,displayName})=>({name,displayName}));
 });
 ipcMain.handle('pharma-invoice-output',(event,kind,document)=>{
  assertPrintWindow(event);
  return invoiceOutput(win,kind,document);
 });
 session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
 win.webContents.setWindowOpenHandler(({url})=>{if(Object.values(Brand.links).includes(url)||portalLinkAllowed(url))shell.openExternal(url).catch(error=>dialog.showErrorBox('Unable to open support link',error.message));return {action:'deny'};});
 win.webContents.on('enter-html-full-screen',()=>win.setMenuBarVisibility(false));
 win.webContents.on('leave-html-full-screen',()=>win.setMenuBarVisibility(true));
 win.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==origin)event.preventDefault();});
 const safe=fn=>()=>Promise.resolve().then(fn).catch(error=>dialog.showErrorBox('Unable to complete operation',error.message));
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Pharma One',submenu:[{label:'Print invoice',click:safe(()=>win.webContents.executeJavaScript('window.pharmaspotPrint()'))},{type:'separator'},{label:'Open data folder',click:safe(async()=>{if(await win.webContents.executeJavaScript('Boolean(window.pharmaspotAdmin?.())'))await shell.openPath(service.dataDir);else await dialog.showMessageBox(win,{message:'Sign in as the owner first.'});})},{label:'Choose data folder…',click:safe(chooseFolder)},{role:'quit'}]},{role:'editMenu'},{role:'viewMenu'}]));
 await win.loadURL(origin);
 if(smoke){
  await win.webContents.executeJavaScript("new Promise((resolve,reject)=>{const deadline=Date.now()+10000;function ready(){if(document.querySelector('#login,#setup'))resolve(true);else if(Date.now()>deadline)reject(Error('Startup screen did not render'));else setTimeout(ready,50);}ready();})");
  const renderer=await win.webContents.executeJavaScript(`({title:document.title,print:typeof window.pharmaspotPrint,admin:typeof window.pharmaspotAdmin,body:document.body.innerText.length,screen:document.querySelector('#login')?'login':document.querySelector('#setup')?'setup':'unknown',node:typeof require})`);
  const integrity=service.store.db.prepare('PRAGMA quick_check').get().quick_check;
  await new Promise(resolve=>service.server.close(resolve));service=null;
  finishSmoke({ok:integrity==='ok'&&renderer.print==='function'&&renderer.admin==='function'&&renderer.node==='undefined'&&renderer.body>100&&['login','setup'].includes(renderer.screen),at:new Date().toISOString(),versions:process.versions,integrity,renderer});
 }
}).catch(error=>{if(smoke)finishSmoke({ok:false,error:error.stack});else{dialog.showErrorBox('Unable to start Pharma One',error.message);app.exit(1);}});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',event=>{if(service&&!quitting){event.preventDefault();quitting=true;service.server.close(()=>{service=null;app.quit();});service.server.closeIdleConnections();}});
