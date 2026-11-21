'use strict';
window.PageTabs=(()=>{
 let selected={};
 const sidebarLayout=window.matchMedia('(min-width: 1050px)');
 function settingsOrientation(list){list.setAttribute('aria-orientation',sidebarLayout.matches?'vertical':'horizontal');}
 sidebarLayout.addEventListener('change',()=>{
  const list=document.querySelector('[data-tab-group="settings"]');
  if(list)settingsOrientation(list);
 });
 const labels={'Sales, payments & udhaar report':'Sales & payments','Prescription register · Schedule H / H1':'Prescriptions','Stock losses & operating costs':'Stock losses','Store identity & invoices':'Store & invoices','Recent counter closing records':'Counter closing','Customer collections & refunds':'Collections & refunds','Outstanding customer balances':'Customer dues','Invoice-wise sales':'Invoices'};
 const slug=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'section';
 function select(button,focus=false){
  const list=button.closest('[role=tablist]');selected[list.dataset.tabGroup]=button.dataset.tabKey; if(list.dataset.tabGroup==='inventory')contextActions(button.dataset.tabKey);
  for(const tab of list.querySelectorAll('[role=tab]')){const active=tab===button;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;document.getElementById(tab.getAttribute('aria-controls')).hidden=!active;}
  if(focus)button.focus();if(typeof persistWorkspace==='function')persistWorkspace();
 }
 function group(container,key,groups){
  if(!groups.length)return;const list=document.createElement('div');list.className='page-tabs';list.setAttribute('role','tablist');list.setAttribute('aria-label',key==='reports-finance'?'Finance report views':'Page sections');list.dataset.tabGroup=key;
  if(key==='settings')settingsOrientation(list);
  const chosen=groups.some(g=>g.key===selected[key])?selected[key]:groups[0].key;selected[key]=chosen;
  const fragment=document.createDocumentFragment();fragment.append(list);
  groups.forEach(g=>{const button=document.createElement('button'),panel=document.createElement('div'),id=`tabs-${key}-${g.key}`;button.type='button';button.id=id;button.setAttribute('role','tab');button.dataset.tabKey=g.key;button.setAttribute('aria-controls',id+'-panel');button.setAttribute('aria-selected',String(g.key===chosen));button.tabIndex=g.key===chosen?0:-1;button.textContent=labels[g.label]||g.label;
    const shortcut=key==='settings'&&({help:'help','keyboard-shortcuts':'shortcutSettings'}[g.key]);
    const binding=shortcut&&shortcutSettings()[shortcut];
    if(binding){const hint=document.createElement('kbd');hint.textContent=binding;button.append(' ',hint);button.setAttribute('aria-keyshortcuts',binding.replace('Ctrl+','Control+'));}
    list.append(button);panel.id=id+'-panel';panel.className='page-tab-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',id);panel.tabIndex=0;panel.hidden=g.key!==chosen;for(const node of g.nodes)panel.append(node);fragment.append(panel);});
  container.append(fragment);
 }
 function contextActions(key){const actions=document.querySelector('.page-head .actions');if(actions)actions.hidden=['categories','units','manufacturers','racks'].includes(key);}
 function mount(page,root){
  if(!root)return;
  if(page==='inventory'){const actions=root.querySelector(':scope > .list-actions'),panel=root.querySelector(':scope > .panel'),heading=panel?.querySelector('h2');if(actions&&heading){const header=document.createElement('div');header.className='panel-head';panel.prepend(header);header.append(heading,actions);}}
  if(['dashboard','closing'].includes(page))for(const grid of [...root.children].filter(n=>n.classList.contains('grid')))grid.replaceWith(...grid.children);
  const groups=[];for(const node of [...root.children]){
   if(node.classList.contains('panel')||node.classList.contains('cart-layout')){const title=node.classList.contains('cart-layout')?'Billing':node.querySelector('h2')?.textContent||'Records';groups.push({key:node.dataset.tabKey||slug(title),label:title,nodes:[node]});}
   else if(page==='reports'&&node.tagName==='H2'&&node.nextElementSibling?.classList.contains('cards'))groups.push({key:'store-totals',label:'Store totals',nodes:[node,node.nextElementSibling]});
  }
  if(groups.length)group(root,page,groups);if(page==='inventory')contextActions(selected[page]);
  if(page==='dashboard')for(const summary of root.querySelectorAll(':scope > .dashboard-welcome,:scope > .cards'))root.append(summary);
  if(page==='vendors'||page==='customers'){const summary=root.querySelector(':scope > .register-metrics');if(summary)root.append(summary);}
  if(page==='reports')finance(root.querySelector('#finance-output'));
 }
 function finance(root){
  if(!root||root.querySelector('[role=tablist]'))return;const details=[...root.querySelectorAll(':scope > details')];if(!details.length)return;
  const groups=[],heading=root.querySelector(':scope > h3');if(heading){const nodes=[];let n=heading;while(n&&n.tagName!=='DETAILS'){nodes.push(n);n=n.nextElementSibling;}groups.push({key:'payment-methods',label:'Payment methods',nodes});}
  details.forEach((detail,i)=>{const summary=detail.querySelector('summary');groups.push({key:['invoices','daily','collections','dues'][i],label:summary.textContent.split(' · ')[0],nodes:[...detail.children].filter(n=>n!==summary)});detail.remove();});group(root,'reports-finance',groups);
 }
 document.addEventListener('click',event=>{const tab=event.target.closest('[role=tab][data-tab-key]');if(!tab)return;select(tab);ListViews.loadVisible?.();if(page==='reports'&&tab.closest('[role=tablist]').dataset.tabGroup==='reports'&&!document.querySelector('#finance-section')?.closest('[hidden]'))FinanceView.load?.();});
 document.addEventListener('keydown',event=>{
  const tab=event.target.closest('[role=tab][data-tab-key]');
  if(!tab)return;
  const vertical=tab.parentElement.getAttribute('aria-orientation')==='vertical';
  const back=vertical?'ArrowUp':'ArrowLeft',forward=vertical?'ArrowDown':'ArrowRight';
  if(![back,forward,'Home','End'].includes(event.key))return;
  event.preventDefault();
  const tabs=[...tab.parentElement.querySelectorAll('[role=tab]')],at=tabs.indexOf(tab);
  const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(at+(event.key===forward?1:-1)+tabs.length)%tabs.length;
  tabs[index].click();tabs[index].focus();
 });
 document.addEventListener('invalid',event=>{let panel=event.target.closest('[role=tabpanel]');while(panel){const button=document.getElementById(panel.getAttribute('aria-labelledby'));if(panel.hidden&&button)select(button);panel=panel.parentElement.closest('[role=tabpanel]');}},true);
 return {mount,finance,snapshot:()=>({...selected}),restore:value=>{selected=value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([k,v])=>typeof v==='string'&&k.length<100&&v.length<100)):{};},activate:(key,value)=>{selected[key]=value;}};
})();
