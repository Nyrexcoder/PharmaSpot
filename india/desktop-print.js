'use strict';
const {BrowserWindow,dialog}=require('electron');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {documentStyles}=require('./public/print-support');
const {paperSize,printStyles:labelStyles}=require('./public/labels');

async function createInvoiceWindow(owner,document){
  const label=document?.format==='label';
  const valid=label?/^<article id="label-print-document" class="label-print-document"[ >]/:/^<article class="(?:receipt|return-receipt)(?: thermal)?"[ >]/;
  if (!document || typeof document.markup!=='string' || document.markup.length>20_000_000 || !valid.test(document.markup)) {
    throw new Error('Open an invoice or return note before printing.');
  }
  const thermal=document.format==='80mm';
  const height=thermal?Number(document.height):297;
  if (!Number.isInteger(height)||height<50||height>2000) throw new Error('Invalid invoice paper size.');
  const lang=document.lang==='hi'?'hi':'en';
  const paper=label?paperSize(document.width,document.height):null;
  const styles=label?labelStyles(paper.width,paper.height):documentStyles(thermal,height);
  const markup=label?document.markup:`<section id="invoice-print-document">${document.markup}</section>`;
  const pageSize=paper?{width:Math.round(paper.width*1000),height:Math.round(paper.height*1000)}:thermal?{width:80000,height:height*1000}:'A4';
  const html=`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><title>Pharma One</title><style>${styles}html,body{margin:0}</style><body>${markup}</body></html>`;
  const window=new BrowserWindow({parent:owner,show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',event=>event.preventDefault());
  try{
    if(label){
      const folder=await fs.mkdtemp(path.join(os.tmpdir(),'pharma-label-'));
      const file=path.join(folder,'job.html');
      try{
        await fs.writeFile(file,html,{flag:'wx'});
        await window.loadFile(file);
      } finally {
        await fs.rm(file,{force:true});
        await fs.rmdir(folder);
      }
    }else await window.loadURL(`data:text/html;base64,${Buffer.from(html).toString('base64')}`);
    return {window,thermal,height,pageSize};
  }catch{window.destroy();throw new Error('Unable to prepare the print document.');}
}

async function invoiceOutput(owner,kind,document){
  if(!['print','pdf'].includes(kind))throw new Error('Invalid print action.');
  const {window,pageSize}=await createInvoiceWindow(owner,document);
  try{
    if(kind==='print'){
      const label=document.format==='label';
      const options={pageSize,printBackground:true};
      if(label){
        options.margins={marginType:'none'};
        options.copies=1;
        if(document.printer){
          const printers=await window.webContents.getPrintersAsync();
          if(!printers.some(printer=>printer.name===document.printer))throw new Error('The selected label printer is unavailable. Choose another printer.');
          options.deviceName=document.printer;
        }
      }
      return await new Promise((resolve,reject)=>window.webContents.print(options,(success,reason)=>{
        if(success||/cancel/i.test(reason||''))resolve({saved:false});
        else reject(new Error(reason||'Print job failed.'));
      }));
    }
    const pdf=await window.webContents.printToPDF({preferCSSPageSize:true,printBackground:true});
    const filename=String(document.title||'invoice').replace(/[^\w.-]/g,'-').slice(0,80)||'invoice';
    const result=await dialog.showSaveDialog(owner,{defaultPath:`${filename}.pdf`,filters:[{name:'PDF',extensions:['pdf']}]});
    if(result.canceled||!result.filePath)return {saved:false};
    await fs.writeFile(result.filePath,pdf);
    return {saved:true};
  }finally{if(!window.isDestroyed())window.destroy();}
}

module.exports={createInvoiceWindow,invoiceOutput};
