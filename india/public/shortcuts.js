(function(root){
 'use strict';
 const actions={search:'Find / scan product',checkout:'Checkout bill',hold:'Hold current bill',heldBills:'Open held bills',fullScreen:'Toggle full-screen billing',newSale:'Go to point of sale',dashboard:'Open overview',inventory:'Open products & stock',purchases:'Open purchases',vendors:'Open vendors',customers:'Open customers',returns:'Open returns',reports:'Open reports',closing:'Open cash & closing',labels:'Open label printing',settings:'Open settings',newProduct:'Add product',newPurchase:'Add purchase',newCustomer:'Add customer',newVendor:'Add vendor',newReturn:'Create return',writeOff:'Write off stock',expense:'Record expense',closeCounter:'Close counter',help:'Open help',shortcutSettings:'Open keyboard shortcuts'};
 const entryActions={entryAddRow:'Add entry row',entryRemoveRow:'Remove focused entry row',entrySave:'Save current form'};
 const contextActions={pageSearch:'Search this page',previousPage:'Previous results page',nextPage:'Next results page',editRecord:'Edit focused record',viewRecord:'View focused record',payRecord:'Pay focused account',closeView:'Close current dialog or entry',printInvoice:'Print invoice or return',saveInvoicePdf:'Save invoice or return as PDF'};
 Object.assign(actions,entryActions,contextActions);
 const defaults={
  search:'F2',checkout:'F8',hold:'F6',heldBills:'F7',fullScreen:'F9',newSale:'Ctrl+Shift+B',
  dashboard:'Alt+Shift+O',inventory:'Alt+Shift+I',purchases:'Alt+Shift+P',vendors:'Alt+Shift+V',customers:'Alt+Shift+C',returns:'Alt+Shift+R',reports:'Alt+Shift+T',closing:'Alt+Shift+G',labels:'Ctrl+Shift+L',settings:'Alt+Shift+S',
  newProduct:'Alt+Shift+N',newPurchase:'Alt+Shift+U',newCustomer:'Alt+Shift+B',newVendor:'Alt+Shift+D',newReturn:'Alt+Shift+Y',writeOff:'Alt+Shift+W',expense:'Alt+Shift+E',closeCounter:'Alt+Shift+Z',help:'Alt+Shift+H',shortcutSettings:'Alt+Shift+K',
  entryAddRow:'Alt+Enter',entryRemoveRow:'Alt+Delete',entrySave:'Ctrl+Enter',pageSearch:'Alt+Shift+F',previousPage:'Alt+PageUp',nextPage:'Alt+PageDown',editRecord:'Alt+Shift+M',viewRecord:'Alt+Shift+L',payRecord:'Alt+Shift+A',closeView:'Alt+Shift+X',printInvoice:'Ctrl+P',saveInvoicePdf:'Alt+Shift+J'
 };
 const reserved=new Set(['Escape','F5','F11','F12','Ctrl+R','Ctrl+Shift+R','Ctrl+W','Ctrl+Shift+W','Ctrl+T','Ctrl+Shift+T','Ctrl+N','Ctrl+Shift+N','Ctrl+L','Ctrl+P','Ctrl+F','Ctrl+S','Ctrl+O','Ctrl+Q','Ctrl+Tab','Alt+F4','Alt+Space','Alt+Tab','Alt+Left','Alt+Right','Alt+Home']);
 function normalize(value,action){
  if(value==='')return '';if(typeof value!=='string'||value.length>40)throw Error('Use a function key or a Ctrl / Alt key combination.');
  const parts=value.trim().split('+'),raw=parts.pop(),mods=new Set(parts.map(p=>p.toLowerCase()));
  if(parts.length!==mods.size||[...mods].some(p=>!['ctrl','alt','shift'].includes(p)))throw Error('Use Ctrl, Alt and Shift modifiers only.');
  const special=['Enter','Delete','Insert','Escape','PageUp','PageDown'].find(key=>key.toLowerCase()===raw.toLowerCase());
  const key=/^f(?:[1-9]|1[0-2])$/i.test(raw)||/^[a-z0-9]$/i.test(raw)?raw.toUpperCase():special||'';
  if(!key||(!/^F\d+$/.test(key)&&!mods.has('ctrl')&&!mods.has('alt')))throw Error('Use a function key or a Ctrl / Alt key combination.');
  const result=[...['ctrl','alt','shift'].filter(m=>mods.has(m)).map(m=>({ctrl:'Ctrl',alt:'Alt',shift:'Shift'}[m])),key].join('+');
  if((reserved.has(result)&&!(result==='Ctrl+P'&&action==='printInvoice'))||key==='Escape'||key==='F5'||key==='F11'||key==='F12'||(mods.has('ctrl')&&mods.has('alt')))throw Error('This key is reserved by the browser or Windows. Choose another shortcut.');
  return result;
 }
 function validate(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!Object.hasOwn(actions,k)))throw Error('Invalid shortcut settings.');
  const settings={...defaults},used=new Map();
  for(const action of Object.keys(actions)){
   if(input[action]===undefined)continue;
   const key=settings[action]=normalize(input[action],action);
   if(key&&used.has(key))throw Error(`${key} is already assigned to ${actions[used.get(key)]}.`);
   if(key)used.set(key,action);
  }
  for(const action of Object.keys(actions)){
   if(input[action]!==undefined||!settings[action])continue;
   const key=settings[action];
   if(used.has(key)){
    if(['search','checkout','hold','heldBills','fullScreen','newSale','entryAddRow','entryRemoveRow','entrySave'].includes(action))throw Error(`${key} is already assigned to ${actions[action]}.`);
    settings[action]='';
   }else used.set(key,action);
  }
  return settings;
 }
 function eventKey(event){
  if(event.isComposing||['Control','Shift','Alt','Meta','AltGraph'].includes(event.key))return null;
  let key=event.key;if(event.code&&/^Key[A-Z]$/.test(event.code))key=event.code.slice(3);else if(event.code&&/^Digit[0-9]$/.test(event.code))key=event.code.slice(5);
  return [(event.ctrlKey||event.metaKey)?'Ctrl':null,event.altKey?'Alt':null,event.shiftKey?'Shift':null,key.length===1?key.toUpperCase():key].filter(Boolean).join('+');
 }
 function match(event,settings=defaults){if(event.repeat||event.isComposing)return null;const key=eventKey(event);return Object.keys(actions).find(action=>settings[action]&&settings[action]===key)||null;}
 const api={actions,entryActions,contextActions,defaults,normalize,validate,eventKey,match};if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmacyShortcuts=api;
})(typeof window==='object'?window:globalThis);
