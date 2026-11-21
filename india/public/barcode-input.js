(function(root){
 'use strict';
 function attach(input,button,status,translate=s=>s){
  if(input.dataset.barcodeReady)return;
  input.dataset.barcodeReady='true';
  const message=text=>{status.textContent=translate(text);};
  button.addEventListener('click',()=>{input.focus();input.select();message('Ready to scan. Scan the product barcode now.');});
  input.addEventListener('input',()=>message(input.value?'Barcode entered. Check the code before saving.':'Click Scan barcode, then scan the product.'));
  input.addEventListener('keydown',event=>{
   // HID scanners commonly finish with Enter. Never submit an incomplete product.
   if(event.key!=='Enter')return;
   event.preventDefault();event.stopPropagation();
   input.value=input.value.trim();
   message(input.value?'Barcode entered. Check the code before saving.':'Ready to scan. Scan the product barcode now.');
   input.select();
  });
 }
 const api={attach};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmaBarcodeInput=api;
})(typeof window==='object'?window:globalThis);
