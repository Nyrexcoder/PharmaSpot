'use strict';
window.TransferView=(()=>{
 let pending=null;
 const supported=view=>['products','stock','customers','vendors','purchases'].includes(view);
 const schemaFor=view=>view==='stock'?'purchases':view;
 const isPurchase=view=>schemaFor(view)==='purchases';
 const payload=(view,items)=>['products','purchases'].includes(schemaFor(view))?{items}:{type:view==='customers'?'customer':'vendor',items};
 const noun=view=>isPurchase(view)?'invoice':view==='products'?'product':view==='customers'?'customer':'vendor';
 const label=(view,count)=>noun(view)+(count===1?'':'s');
 const action=view=>isPurchase(view)?'import-purchases':view==='products'?'import-products':'import-parties';
 function form(view){
  if(!supported(view)||!manage())return toast('Manager access is required for CSV import.');pending=null;
  const purchase=isPurchase(view),products=view==='products',required=PharmacyTransfers.schemas[schemaFor(view)].required;
  const subtitle=purchase?'One row per product and batch. Rows with the same supplier and bill number are grouped into one purchase.':products?'Create multiple catalogue products. Use Import stock CSV afterwards to receive quantities.':'Adds new records only. Existing customer/vendor details and opening balances are never overwritten.';
  const guidance=purchase?'Use an existing supplier name or ID and an existing product name, barcode or ID. Dates can be YYYY-MM-DD or DD/MM/YYYY. For expiry, use YYYY-MM or MM/YYYY. Enter payment details once per bill.':products?'Product name and GST rate are required. Fill in the barcode and pack sizes where applicable. Keep barcode cells as Text in Excel.':view==='customers'?'Customer mobile numbers are required and must be unique.':'Vendor name is required. Duplicate names, phones or GSTINs are rejected.';
  modal(`Import ${view} CSV`,subtitle,`<form id="transfer-import" data-view="${view}"><div class="actions">${btn('Download CSV template','transfer-template',`data-view="${view}"`)}${purchase?btn('Export product IDs','transfer-product-ids'):''}</div><p class="muted">Required columns: ${required.map(esc).join(', ')}. Maximum 1,000 rows / 1 MB.</p><p class="notice">${guidance}</p><div class="backup-file"><label for="transfer-csv">Choose UTF-8 CSV file</label><input id="transfer-csv" name="file" type="file" accept=".csv,text/csv" required></div><div id="transfer-preview" hidden></div><div class="toolbar">${btn('Cancel','close')}${btn('Choose another file','transfer-reset','hidden')}<button type="submit" class="primary" id="transfer-submit">Validate & preview</button></div></form>`);
 }
 function template(view){if(!supported(view))return;download(`${view}-import-template.csv`,csv([PharmacyTransfers.schemas[schemaFor(view)].columns]),'text/csv;charset=utf-8');}
 function reset(form){pending=null;form.elements.file.disabled=false;$('#transfer-preview').hidden=true;$('#transfer-submit').textContent='Validate & preview';$('[data-action="transfer-reset"]',form).hidden=true;$('#form-error').textContent='';}
 async function submit(form){
  if(form.dataset.submitting==='true')return;form.dataset.submitting='true';const button=$('#transfer-submit');button.disabled=true;$('#form-error').textContent='';
  try{
   const view=form.dataset.view;
   if(!pending){const file=form.elements.file.files[0];if(!file)throw Error('Choose a CSV file');if(file.size>1000000)throw Error('CSV must be smaller than 1 MB');const items=PharmacyTransfers.read(await file.text(),schemaFor(view)),input=payload(view,items),preview=await act(action(view),{...input,preview:true});pending={view,input,requestId:uid()};
    const purchase=isPurchase(view),products=view==='products';
    const headers=purchase?['Supplier invoice','Vendor','Date','Lines','Stock units','Total','Paid','Mode']:products?['Product name','Barcode','Sell by','GST %']:['Name','Phone','Opening'];
    const records=preview.records.slice(0,20).map(p=>row(purchase?[esc(p.invoice),esc(p.vendor),esc(formatDate(p.date)),p.lines,p.units,cash(p.total),cash(p.paid),esc(p.paid?p.mode:'Credit / unpaid')]:products?[esc(p.name),esc(p.barcode),esc(p.unit),esc(p.gst)]:[esc(p.name),esc(p.phone),cash(p.opening)]));
    const totals=purchase?`${preview.units} stock units · Total ${cash(preview.total)}`:products?'':`Total opening balance ${cash(preview.totalOpening)}`;
    const target=$('#transfer-preview');target.hidden=false;target.innerHTML=`<div class="notice"><strong>Validation passed · ${preview.count} ${label(view,preview.count)} · ${preview.rows} CSV ${preview.rows===1?'row':'rows'}.</strong>${totals?`<br>${totals}`:''}<br>Nothing has been saved. Confirm to import the entire file.</div>${table(headers,records)}${preview.count>20?'<p class="muted">Showing the first 20 records; all validated records will be imported.</p>':''}`;
    form.elements.file.disabled=true;button.textContent=`Confirm import (${preview.count})`;$('[data-action="transfer-reset"]',form).hidden=false;
   }else{const result=await act(action(pending.view),{...pending.input,requestId:pending.requestId});pending=null;$('#modal').close();modalContext=null;await refresh();toast(`${result.count} ${label(view,result.count)} imported successfully.`);}
  }catch(error){$('#form-error').textContent=error.message;}finally{button.disabled=false;delete form.dataset.submitting;}
 }
 async function exportFile(view){
  if(!['customers','vendors','purchases'].includes(view))return;let rows;
  if(view==='purchases'){const docs=await ListViews.exportRecords(view);rows=PharmacyTransfers.purchaseRows(docs,state.vendors,state.batches,state.medicines);}
  else rows=PharmacyTransfers.partyRows(view,ListViews.rows(view));
  download(`${view}-${day()}.csv`,csv(rows),'text/csv;charset=utf-8');
 }
 function productIds(){download('purchase-product-reference.csv',csv([['product','barcode','productName','unitCodes','unitLabels'],...state.medicines.filter(m=>m.active).map(m=>[m.id,m.barcode,m.name,PharmacyProducts.options(m).map(([key])=>key).join(' / '),PharmacyProducts.options(m).map(([,label])=>label).join(' / ')])]),'text/csv;charset=utf-8');}
 document.addEventListener('change',event=>{if(event.target.id==='transfer-csv')reset(event.target.form);});
 return {form,template,submit,reset,exportFile,productIds};
})();
