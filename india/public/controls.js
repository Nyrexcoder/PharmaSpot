/* Progressive enhancements keep native form values and validation as the source of truth. */
window.PharmaControls=(()=>{
 const selected=new Map(),t=s=>window.PharmacyI18n?.translate(s)||s;
 function selection(view){if(!selected.has(view))selected.set(view,new Set());return selected.get(view);}
 function searchable(select){
  if(select.dataset.searchableReady||select.hasAttribute('data-native-select')||select.closest('#invoice-print-document')||select.multiple)return;
  if(!select.name||(!select.hasAttribute('data-search-select')&&!/^(batchId|medicineId|vendorId|customerId|manufacturer|rack|category|baseUnit)(?:-\d+)?$/.test(select.name)&&select.options.length<12))return;
  if(select.closest('.list-controls')||select.matches('[data-language-picker]'))return;
  select.dataset.searchableReady='true';
  const box=document.createElement('div');box.className='searchable-select';select.before(box);box.append(select);
  const input=document.createElement('input');input.type='text';input.autocomplete='off';input.id=select.id+'-search';input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
  input.placeholder=t(select.name.startsWith('medicineId-')?'Search or scan barcode':'Type to search…');input.required=select.required;input.disabled=select.disabled;
  const label=document.querySelector(`label[for="${CSS.escape(select.id)}"]`);if(label)label.htmlFor=input.id;
  const list=document.createElement('div');list.className='searchable-options';list.id=input.id+'-options';list.setAttribute('role','listbox');list.hidden=true;input.setAttribute('aria-controls',list.id);
  select.classList.add('native-search-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true');box.append(input,list);
  const grid=select.closest('.entry-grid');
  const floating=!!grid&&typeof list.showPopover==='function';
  if(floating)list.setAttribute('popover','manual');
  let options=[],active=-1,chosen=select.value;
  const sync=()=>{chosen=select.value;input.value=grid&&select.required&&!chosen?'':select.selectedOptions[0]?.textContent||'';input.setCustomValidity('');};sync();
  function close(){if(floating){if(list.matches(':popover-open'))list.hidePopover();grid.removeEventListener('scroll',close);}list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
  function choose(option){select.value=option.value;sync();close();select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));input.focus();}
  function show(all=false){const query=all?'':input.value.trim().toLocaleLowerCase();options=[...select.options].filter(o=>!o.disabled&&(!grid||!select.required||o.value)&&`${o.textContent} ${o.dataset.search||''}`.toLocaleLowerCase().includes(query));if(query&&grid)options.sort((a,b)=>Number(b.dataset.search?.toLocaleLowerCase()===query)-Number(a.dataset.search?.toLocaleLowerCase()===query));options=options.slice(0,60);list.replaceChildren();active=-1;
   const boundary=select.closest('.dialog-scroll')?.getBoundingClientRect().bottom||window.innerHeight;box.classList.toggle('open-above',input.getBoundingClientRect().bottom+200>boundary&&input.getBoundingClientRect().top>220);
   for(const [i,o]of options.entries()){const button=document.createElement('button');button.type='button';button.id=list.id+'-'+i;button.setAttribute('role','option');button.textContent=o.textContent;button.addEventListener('pointerdown',e=>e.preventDefault());button.addEventListener('click',()=>choose(o));list.append(button);}
   if(!options.length){const empty=document.createElement('p');empty.textContent=t('No matching records');list.append(empty);}list.hidden=false;input.setAttribute('aria-expanded','true');
   if(floating){const rect=input.getBoundingClientRect(),width=Math.min(window.innerWidth,Math.max(rect.width,235)),above=window.innerHeight-rect.bottom<200&&rect.top>200;Object.assign(list.style,{position:'fixed',inset:'auto',margin:'0',left:`${Math.max(0,Math.min(rect.left,window.innerWidth-width))}px`,width:`${width}px`,top:above?'auto':`${rect.bottom}px`,bottom:above?`${window.innerHeight-rect.top}px`:'auto',maxHeight:`${Math.min(220,above?rect.top:window.innerHeight-rect.bottom)}px`});if(!list.matches(':popover-open'))list.showPopover();grid.addEventListener('scroll',close);}
  }
  input.addEventListener('focus',()=>{if(grid)input.select();show(true);});input.addEventListener('input',()=>{select.value='';input.setCustomValidity(t('Choose a suggestion from the list.'));show();});
  input.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();if(list.hidden)show(true);active=Math.max(0,Math.min(options.length-1,active+(e.key==='ArrowDown'?1:-1)));[...list.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===active)));const button=list.children[active];if(button){input.setAttribute('aria-activedescendant',button.id);button.scrollIntoView({block:'nearest'});}}
   else if(e.key==='Enter'&&!list.hidden){e.preventDefault();e.stopPropagation();if(options[active<0?0:active])choose(options[active<0?0:active]);}else if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();select.value=chosen;sync();close();}});
  input.addEventListener('blur',()=>setTimeout(close,150));select.addEventListener('change',sync);
  select.addEventListener('invalid',e=>{e.preventDefault();input.setCustomValidity(t('Choose a suggestion from the list.'));input.reportValidity();});
 }
 function dialog(){const root=document.querySelector('#dialog-content');if(!root||root.dataset.fixedDialog==='true'||!root.firstChild)return;root.dataset.fixedDialog='true';
  const header=document.createElement('div');header.className='dialog-header';for(const el of [...root.children].filter(n=>n.matches('h2,.subtitle')))header.append(el);root.prepend(header);
  const form=root.querySelector(':scope>form');const parent=form||root;const body=document.createElement('div');body.className='dialog-scroll';
  for(const node of [...parent.childNodes])if(node!==header&&!(node.nodeType===1&&node.classList.contains('toolbar')))body.append(node);
  if(form){form.classList.add('dialog-form');form.prepend(body);const error=root.querySelector(':scope>#form-error');if(error)body.prepend(error);}else root.insertBefore(body,root.querySelector(':scope>.toolbar'));
 }
 function tables(){for(const table of document.querySelectorAll('.table-wrap>table')){
  if(table.closest('.receipt,.return-receipt,#invoice-print-document,form')||table.dataset.enhancedTable)return;table.dataset.enhancedTable='true';
  const body=table.tBodies[0],head=table.tHead?.rows[0];if(!body||!head)return;
  const register=table.closest('[id^="list-results-"]');
  if(register){const start=Number(register.querySelector('[data-row-start]')?.dataset.rowStart)||0;const th=document.createElement('th');th.textContent=t('Sr.');head.prepend(th);[...body.rows].forEach((row,i)=>{const td=document.createElement('td');td.className='row-number';td.textContent=String(start+i+1);row.prepend(td);});}
  if(register||table.closest('.finance-panel')||body.rows.length<=25)return;
  const rows=[...body.rows],pager=document.createElement('div');pager.className='pagination local-pagination';let page=0;
  const previous=document.createElement('button'),next=document.createElement('button'),status=document.createElement('span');previous.type=next.type='button';previous.textContent=t('Previous');next.textContent=t('Next');
  function draw(){rows.forEach((row,i)=>row.hidden=i<page*25||i>=(page+1)*25);previous.disabled=page===0;next.disabled=(page+1)*25>=rows.length;status.textContent=`${page+1} / ${Math.ceil(rows.length/25)}`;}
  function turn(step){page+=step;draw();table.parentElement.scrollTop=0;table.parentElement.scrollIntoView({block:'start',behavior:'smooth'});}previous.onclick=()=>turn(-1);next.onclick=()=>turn(1);pager.append(previous,status,next);table.parentElement.after(pager);draw();
 }}
 let queued=false;function enhance(){dialog();for(const field of document.querySelectorAll('[data-barcode-field]'))window.PharmaBarcodeInput.attach(field.querySelector('input'),field.querySelector('[data-barcode-scan]'),field.querySelector('[data-barcode-status]'),t);document.querySelectorAll('select').forEach(searchable);tables();}
 new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;enhance();});}).observe(document.body,{subtree:true,childList:true});
 document.addEventListener('change',e=>{const box=e.target.closest('[data-row-select]');if(box){const set=selection(box.dataset.view);box.checked?set.add(box.value):set.delete(box.value);box.closest('tr').classList.toggle('row-selected',box.checked);updateSelection(box.dataset.view);}const all=e.target.closest('[data-select-page]');if(all){const view=all.dataset.selectPage,checked=all.checked;document.querySelectorAll(`[data-row-select][data-view="${view}"]`).forEach(box=>{box.checked=checked;box.dispatchEvent(new Event('change',{bubbles:true}));});}});
 function updateSelection(view){const set=selection(view),status=document.querySelector(`[data-selected-count="${view}"]`),button=document.querySelector(`[data-action="bulk-delete"][data-view="${view}"]`);if(status)status.textContent=String(set.size);if(button)button.disabled=!set.size;const boxes=[...document.querySelectorAll(`[data-row-select][data-view="${view}"]`)],all=document.querySelector(`[data-select-page="${view}"]`);if(all){all.checked=!!boxes.length&&boxes.every(b=>b.checked);all.indeterminate=boxes.some(b=>b.checked)&&!all.checked;}}
 function scrollTable(view){const target=document.querySelector('#list-results-'+view);if(!target)return;target.querySelector('.table-wrap')?.scrollTo({top:0});target.scrollIntoView({block:'start',behavior:'smooth'});}
 document.addEventListener('keydown',e=>{if(!e.target.closest('#checkout')||!['customerName','customerPhone'].includes(e.target.name))return;const list=document.querySelector('#customer-suggestions'),buttons=[...list.querySelectorAll('button')];if(!buttons.length)return;let index=buttons.findIndex(b=>b.getAttribute('aria-selected')==='true');if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();index=Math.max(0,Math.min(buttons.length-1,index+(e.key==='ArrowDown'?1:-1)));buttons.forEach((b,i)=>b.setAttribute('aria-selected',String(i===index)));buttons[index].scrollIntoView({block:'nearest'});}else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();buttons[index<0?0:index].click();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();list.replaceChildren();e.target.setAttribute('aria-expanded','false');}},true);
 document.addEventListener('click',e=>{if(!e.target.closest('[data-master-page],[data-finance-action="page"]'))return;const panel=e.target.closest('[role=tabpanel],.panel');requestAnimationFrame(()=>{panel?.querySelectorAll('.table-wrap').forEach(w=>w.scrollTop=0);panel?.scrollIntoView({block:'start',behavior:'smooth'});});});
 function syncSelectLabels(){for(const select of document.querySelectorAll('select[data-searchable-ready]')){const input=select.nextElementSibling;if(input&&!input.validity.customError&&select.selectedOptions.length&&(!select.required||select.value))input.value=select.selectedOptions[0].textContent;}}
 return {enhance,selection,updateSelection,scrollTable,syncSelectLabels};
})();
