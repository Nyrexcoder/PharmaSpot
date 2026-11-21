(function(){
 'use strict';
 const paths={
  add:'M12 5v14M5 12h14',edit:'m16 3 5 5L8 21H3v-5L16 3Zm-2 2 5 5',save:'M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8',close:'m6 6 12 12M6 18 18 6',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',filter:'M3 4h18l-7 8v7l-4 2V12L3 4Z',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',print:'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7v-7Z',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
  cart:'M2 3h3l3 12h10l3-9H6M10 21h.01M18 21h.01',box:'m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 9v10M3 8l9 4 9-4M7 5l9 5',money:'M3 5h18v14H3V5Zm9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM6 8h.01M18 16h.01',card:'M3 5h18v14H3V5ZM3 10h18M6 15h4',receipt:'M5 3h14v19l-3-2-4 2-4-2-3 2V3Zm4 5h6M9 12h6M9 16h4',pause:'M8 4v16M16 4v16',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2',expand:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',collapse:'M3 8h5V3M16 3v5h5M3 16h5v5M21 16h-5v5',keyboard:'M2 5h20v14H2V5Zm4 4h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M6 16h12',
  users:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm9-6a4 4 0 0 1 0 8m1 3a4 4 0 0 1 3 3v3',vendor:'M3 21V7l9-4 9 4v14H3Zm6 0v-8h6v8M7 8h.01M17 8h.01',return:'M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v3',chart:'M3 3v18h18M8 16v-4M13 16V8M18 16V5',settings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',lock:'M5 10h14v11H5V10Zm3 0V6a4 4 0 0 1 8 0v4M12 14v3',shield:'m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 10 3 3 5-6',help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 8a3 3 0 1 1 4 3c-1 1-1 1-1 3M12 17h.01',mail:'M3 5h18v14H3V5Zm0 0 9 8 9-8',phone:'m7 3 3 5-3 2c1 3 4 6 7 7l2-3 5 3c0 3-2 4-4 4C10 21 3 14 3 7c0-2 1-4 4-4Z',chat:'M21 11a9 9 0 0 1-13 8l-6 3 2-6a9 9 0 1 1 17-5ZM8 11h.01M12 11h.01M16 11h.01',arrow:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',check:'m4 12 5 5L20 6',eye:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',logout:'M9 3H3v18h6M9 12h12m-5-5 5 5-5 5',tag:'M3 3h9l9 9-9 9-9-9V3Zm5 5h.01',ruler:'m3 17 14-14 4 4L7 21l-4-4Zm10-10 2 2M9 11l2 2M5 15l2 2',shelf:'M3 3v18M21 3v18M3 9h18M3 17h18M7 4v5M12 4v5M17 12v5M8 12v5',clipboard:'M8 4H4v18h16V4h-4M8 2h8v5H8V2Zm0 10h8M8 16h8'
 };
 const actions={
  'forgot-password':['lock','Recover your account using this computer\'s active licence key.','इस कंप्यूटर की सक्रिय लाइसेंस कुंजी से खाते का पासवर्ड रीसेट करें।'],
  'back-to-login':['back','Return to the sign-in screen.','लॉगिन स्क्रीन पर वापस जाएँ।'],
  'pos-fullscreen':['expand','Hide navigation and use the entire screen for billing.','नेविगेशन छिपाकर पूरी स्क्रीन पर बिल बनाएँ।'],
  'pos-fullscreen-exit':['collapse','Restore navigation without losing the current bill.','वर्तमान बिल सुरक्षित रखते हुए सामान्य स्क्रीन पर लौटें।'],
  checkout:['card','Check customer and payment details, then save the bill.','ग्राहक और भुगतान की जानकारी जाँचकर बिल सहेजें।'],
  hold:['pause','Save this unfinished bill to continue it later.','अधूरा बिल रोककर रखें और बाद में पूरा करें।'],holds:['clock','Choose a previously held bill to resume.','पहले रोका गया बिल चुनकर दोबारा खोलें।'],
  'delete-hold':['trash','Delete this saved held bill after confirmation.','पुष्टि करने के बाद यह रोका हुआ बिल हटाएँ।'],
  'add-cart':['add','Add this product to the current bill.','इस उत्पाद को वर्तमान बिल में जोड़ें।'], 'remove-cart':['trash','Remove this product from the current bill.','इस उत्पाद को वर्तमान बिल से हटाएँ।'],
  'open-shortcuts':['keyboard','Create and save your own billing key combinations.','बिलिंग के लिए अपनी पसंद की कुंजियाँ तय करें और सहेजें।'],
  'shortcut-clear':['close','Disable this shortcut for your account.','अपने खाते के लिए यह शॉर्टकट हटाएँ।'],'shortcut-defaults':['reset','Fill in the default keys; save to apply them.','सामान्य कुंजियाँ वापस भरें; लागू करने के लिए सहेजें।'],
  'label-print':['print','Print labels using the selected paper size.','चुने हुए कागज़ के आकार पर लेबल प्रिंट करें।'],
  'label-pdf':['download','Save the label sheets as a PDF.','लेबल की शीट पीडीएफ़ में सहेजें।'],
  'label-queue-add':['add','Add the current product or series and its label count to the bulk job.','इस उत्पाद या सीरीज़ को उसकी लेबल संख्या के साथ बल्क प्रिंट में जोड़ें।'],
  'label-queue-remove':['trash','Remove this group of labels from the bulk job.','इस समूह को बल्क प्रिंट से हटाएँ।'],
  medicine:['box','Create or update a product; receive stock through Purchases.','उत्पाद जोड़ें या बदलें; उसका स्टॉक खरीद में दर्ज करें।'],purchase:['receipt','Record a supplier invoice and receive product stock.','सप्लायर का बिल दर्ज करके उत्पाद का स्टॉक प्राप्त करें।'],
  party:['users','Add or update this customer or supplier account.','ग्राहक या सप्लायर का खाता जोड़ें अथवा बदलें।'],payment:['money','Record money received or paid against this account.','इस खाते में प्राप्त या दिए गए भुगतान को दर्ज करें।'],
  return:['return','Return goods against their original invoice.','मूल बिल के आधार पर सामान की वापसी दर्ज करें।'],
  backup:['download','Download a safety copy of store data.','दुकान के डेटा की सुरक्षा प्रति डाउनलोड करें।'],restore:['upload','Restore store data from a verified backup.','जाँचे गए बैकअप से दुकान का डेटा बहाल करें।'],
  'system-health':['shield','Check database integrity and storage health.','डेटाबेस और संग्रह की स्थिति जाँचें।'],'recovery-test':['shield','Test recovery using a separate copy of the backup.','अलग बैकअप प्रति पर डेटा बहाली की जाँच करें।'],
  password:['lock','Change the password for your own account.','अपने खाते का पासवर्ड बदलें।'],logout:['logout','Sign out of the current account.','वर्तमान खाते से लॉगआउट करें।'],
  'toggle-nav':['collapse','Show or hide menu icons to change workspace height.','जगह के अनुसार मेनू के आइकन दिखाएँ या छिपाएँ।'],
  close:['close','Close this window and return to your work.','यह विंडो बंद करके अपने कार्य पर लौटें।'],
  'cancel-invoice':['close','Cancel this bill with a reason and a reversing credit/debit note.','कारण और उलटी जमा / नामे प्रविष्टि के साथ इस बिल को रद्द करें।'],
  adjustment:['box','Record damaged, expired or missing stock with a reason.','खराब, एक्सपायर या गायब स्टॉक की हानि कारण सहित दर्ज करें।'],
  closing:['lock','Count cash and close your counter for the day.','नकदी गिनकर आज का काउंटर बंद करें।'],expense:['money','Record a store operating expense.','दुकान का संचालन खर्च दर्ज करें।'],
  'toggle-password':['eye','Show or hide the password you entered.','भरा गया पासवर्ड दिखाएँ या छिपाएँ।'],
  'image-view':['eye','Open the saved image at a larger size.','सहेजे गए चित्र को बड़े आकार में देखें।'],
 };
 function svg(name){return `<svg class="ui-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${paths[name]||paths.clipboard}"/></svg>`;}
 function english(element){return (window.PharmacyI18n?.originalText(element)||element.textContent||'').trim().replace(/\s+/g,' ');}
 function nameFor(label){const s=label.toLowerCase();for(const [regex,key]of[[/whatsapp/,'chat'],[/email/,'mail'],[/call|phone|mobile/,'phone'],[/shortcut|keyboard/,'keyboard'],[/full.screen/,'expand'],[/print|invoice|receipt|bill/,'receipt'],[/customer|staff|user|account/,'users'],[/vendor|supplier/,'vendor'],[/report|margin|sales|overview/,'chart'],[/backup|download|export/,'download'],[/import|restore|upload/,'upload'],[/return|refund/,'return'],[/expens|cash|payment|amount|balance/,'money'],[/product|stock|batch|medicine/,'box'],[/categor|brand/,'tag'],[/unit/,'ruler'],[/rack|shelf/,'shelf'],[/licen|health|recover/,'shield'],[/password/,'lock'],[/help|support/,'help'],[/setting|appearance/,'settings'],[/save|confirm|activate/,'save'],[/add|new|create/,'add'],[/edit|rename|change/,'edit'],[/delete|remove/,'trash'],[/reset|retry/,'reset'],[/previous/,'back'],[/next|resume|open/,'arrow'],[/close|cancel|disable/,'close'],[/search|find/,'search']])if(regex.test(s))return key;return 'clipboard';}
 function details(el){const action=el.dataset.action,label=english(el),hi=window.PharmacyI18n?.language()==='hi',t=value=>window.PharmacyI18n?.translate(value)||value;
  if(el.hasAttribute('data-language-picker'))return {icon:'settings',help:hi?'अपने खाते के लिए पूरे सॉफ्टवेयर की भाषा बदलें।':'Change the software language for your own account.'};
  if(action==='record-manage')return {icon:el.dataset.operation==='delete'?'trash':el.dataset.operation==='restore'?'reset':'box',help:hi?'रिकॉर्ड को हटाने या संग्रह में रखने से पहले कारण भरकर पुष्टि करें।':'Review the record and confirm the reason before deleting, archiving or restoring it.'};
  if(el.id==='sale-search')return {icon:'search',help:hi?'उत्पाद का नाम, सॉल्ट या बारकोड भरें। स्कैन के बाद Enter दबाएँ; दोबारा स्कैन करने पर मात्रा बढ़ती है।':'Type a product name, salt or barcode. Press Enter after scanning; scanning again increases quantity.'};
  if(actions[action])return {icon:actions[action][0],help:actions[action][hi?2:1]};
  const icon=nameFor(label);
  if(el.hasAttribute('data-shortcut-input'))return {icon:'keyboard',help:hi?'इस बॉक्स पर क्लिक करके अपनी पसंद की कुंजियाँ दबाएँ।':'Click this box and press the shortcut keys you want to assign.'};
  if(el.readOnly)return {icon:'clipboard',help:hi?'यह जानकारी केवल देखने या कॉपी करने के लिए है।':'This information can be viewed or copied; it cannot be edited here.'};
  if(el.type==='checkbox')return {icon:'check',help:hi?'इस विकल्प को चालू या बंद करें।':'Enable or disable this option.'};
  if(el.matches('input,select,textarea')){const title=el.labels?.[0]?english(el.labels[0]):el.getAttribute('aria-label')||el.getAttribute('placeholder')||label;return {icon,help:hi?(el.tagName==='SELECT'?`${t(title)} का विकल्प चुनें।`:`${t(title)} की जानकारी यहाँ भरें।`):(el.tagName==='SELECT'?`Choose an option for ${title}.`:`Enter ${title} here.`)};}
  if(el.dataset.page||el.getAttribute('role')==='tab')return {icon,help:hi?`${t(label)} खोलकर संबंधित जानकारी देखें।`:`Open ${label} to view and manage its records.`};
  if(el.type==='submit')return {icon:'save',help:hi?'भरी गई जानकारी जाँचकर सहेजें।':'Validate and save the information entered in this form.'};
  if(/export|download/i.test(action||label))return {icon:'download',help:hi?'दिखाए गए फ़िल्टर के अनुसार रिकॉर्ड की फ़ाइल डाउनलोड करें।':'Download the records matching your current filters.'};
  if(/import/i.test(action||label))return {icon:'upload',help:hi?'फ़ाइल चुनकर जानकारी जाँचें और नए रिकॉर्ड जोड़ें।':'Choose a file, validate its contents and import new records.'};
  if(/print/i.test(action||label))return {icon:'print',help:hi?'दस्तावेज़ का प्रिंट या पीडीएफ बनाएँ।':'Print this document or save it as a PDF.'};
  if(/reset/i.test(action||label))return {icon:'reset',help:hi?'फ़िल्टर हटाकर सभी रिकॉर्ड फिर दिखाएँ।':'Clear the current filters and show all records again.'};
  if(el.classList.contains('support-card'))return {icon,help:hi?`${t(label.split(' ')[0])} से सहायता टीम से संपर्क करें।`:label};
  return {icon,help:hi?`${t(label)} विकल्प का उपयोग करें।`:`Use ${label} for this record.`};
 }
 function decorate(root){
  for(const el of root.querySelectorAll('button,a[href],summary,input:not([type=hidden]),select,textarea,[role=tab]')){
   if(el.closest('svg,[data-no-icons]')||el.closest('#app')===null&&el.closest('dialog')===null)continue;
   if(el.matches('button')&&el.type==='submit'&&el.form&&!el.closest('.login-wrap')&&!el.querySelector('kbd')&&shortcutSettings().entrySave){
    const key=shortcutSettings().entrySave,hint=document.createElement('kbd');hint.textContent=key;
    el.append(' ',hint);el.setAttribute('aria-keyshortcuts',key.replace('Ctrl+','Control+'));
   }
   const spec=details(el);if(spec.help&&el.dataset.uiHelp!==spec.help)el.dataset.uiHelp=spec.help;
   if(el.matches('input,select,textarea,.pos-product,.image-button')||el.querySelector('svg,img')||!english(el))continue;
   if(english(el)==='×'){const text=document.createElement('span');text.className='visually-hidden';while(el.firstChild)text.append(el.firstChild);el.append(text);el.classList.add('ui-icon-only');}
   el.insertAdjacentHTML('afterbegin',svg(spec.icon));el.classList.add('ui-has-icon');
  }
  for(const el of root.querySelectorAll('.panel h2,#dialog-content>h2,.dialog-header h2,.page-head h1'))if(!el.querySelector(':scope>svg')){el.insertAdjacentHTML('afterbegin',svg(nameFor(english(el))));el.classList.add('ui-heading-icon');}
  for(const el of root.querySelectorAll('.pos-no-image'))if(!el.querySelector('svg'))el.insertAdjacentHTML('afterbegin',svg('box'));
 }
 let tooltip,active,timer;
 function hide(){clearTimeout(timer);if(tooltip)tooltip.hidden=true;if(active){const ids=(active.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='feature-tooltip');if(ids.length)active.setAttribute('aria-describedby',ids.join(' '));else active.removeAttribute('aria-describedby');}active=null;}
 function show(el){hide();if(!el.dataset.uiHelp)return;active=el;timer=setTimeout(()=>{if(!active||!active.isConnected)return;if(!tooltip){tooltip=document.createElement('div');tooltip.id='feature-tooltip';tooltip.className='feature-tooltip';tooltip.setAttribute('role','tooltip');}const host=active.closest('dialog[open]')||document.body;if(tooltip.parentElement!==host)host.append(tooltip);tooltip.textContent=active.dataset.uiHelp;tooltip.hidden=false;const r=active.getBoundingClientRect(),t=tooltip.getBoundingClientRect();tooltip.style.left=`${Math.max(8,Math.min(document.documentElement.clientWidth-t.width-8,r.left+r.width/2-t.width/2))}px`;tooltip.style.top=`${r.bottom+t.height+12>document.documentElement.clientHeight?Math.max(8,r.top-t.height-9):r.bottom+9}px`;active.setAttribute('aria-describedby',((active.getAttribute('aria-describedby')||'')+' feature-tooltip').trim());},240);}
 document.addEventListener('pointerover',event=>{const el=event.target.closest('[data-ui-help]');if(el&&el!==active)show(el);});document.addEventListener('pointerout',event=>{if(active&&!active.contains(event.relatedTarget))hide();});document.addEventListener('focusin',event=>{const el=event.target.closest('[data-ui-help]');if(el)show(el);});document.addEventListener('focusout',hide);document.addEventListener('keydown',hide);window.addEventListener('scroll',hide,true);
 window.PharmaInterface={decorate,svg};
})();
