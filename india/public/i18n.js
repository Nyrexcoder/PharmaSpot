(function(root){
 'use strict';
 const dictionary=typeof module==='object'&&module.exports?require('./hi'):root.PharmaHindi;
 const folded=new Map(Object.entries(dictionary).map(([k,v])=>[k.toLowerCase(),v]));let language='en',observer,queued=false;
 const texts=new WeakMap(),attributes=new WeakMap();
 const patterns=[
  [/^(\d+) items?$/i,m=>`${m[1]} वस्तुएँ`],[/^(\d+) bills? today$/i,m=>`आज ${m[1]} बिल`],[/^(\d+) expired batches blocked$/i,m=>`${m[1]} एक्सपायर बैच की बिक्री रोकी गई`],
  [/^(\d+) bills issued today$/i,m=>`आज ${m[1]} बिल बनाए गए`],[/^(\d+) alerts$/i,m=>`${m[1]} सूचनाएँ`],[/^(\d+) units left$/i,m=>`${m[1]} इकाइयाँ बाकी`],
  [/^(\d+) valid units$/i,m=>`${m[1]} वैध इकाइयाँ`],[/^(\d+) (tablet|capsule|piece|bottle|tube|sachet|packet|pair|roll|kit|device|strip|box|pack|carton)$/i,m=>`${m[1]} ${translate(m[2],'hi')}`],
  [/^(Phone|Mobile|Invoice|Date|Cashier|Drug licence|DL|GSTIN|Original invoice|Reason|Total credit|Place of supply|Patient|Prescriber|Rx): (.+)$/i,m=>`${translate(m[1],'hi')}: ${translate(m[2],'hi')}`],
  [/^(HSN|GST|MRP\/unit|Disc|Taxable|Batch|Rack) (.+)$/i,m=>`${translate(m[1],'hi')} ${translate(m[2],'hi')}`],
  [/^Item (\d+)$/i,m=>`उत्पाद ${m[1]}`],[/^Quantity for (.+)$/i,m=>`${m[1]} की मात्रा`],[/^Unit for (.+)$/i,m=>`${m[1]} की इकाई`],[/^Discount percent for (.+)$/i,m=>`${m[1]} पर छूट प्रतिशत`],[/^Remove (.+)$/i,m=>`${m[1]} हटाएँ`],
  [/^Return quantity for (.+)$/i,m=>`${m[1]} की वापसी मात्रा`],
  [/^Search product, salt, category, or scan barcode \+ Enter(.*)$/i,m=>`उत्पाद, सॉल्ट, श्रेणी खोजें या बारकोड स्कैन करके Enter दबाएँ${m[1]}`],
  [/^Rack (.+) · (\d+) valid units$/i,m=>`रैक ${m[1]} · ${m[2]} वैध इकाइयाँ`],[/^Expired · (\d+) units blocked$/i,m=>`एक्सपायरी समाप्त · ${m[1]} इकाइयों की बिक्री रुकी`],[/^Low stock · only (\d+) units left$/i,m=>`कम स्टॉक · केवल ${m[1]} इकाइयाँ बाकी`],
  [/^Expiry: (.+)$/i,m=>`एक्सपायरी: ${m[1]}`],[/^Rate (.+)$/i,m=>`कीमत ${translate(m[1],'hi')}`],[/^Amount (₹.+)$/i,m=>`राशि ${m[1]}`],
  [/^15-day trial · (\d+) day\(s\) remaining$/i,m=>`15 दिन का ट्रायल · ${m[1]} दिन बाकी`],[/^([1-9][0-9]*)-year licence active$/i,m=>`${m[1]} वर्ष का लाइसेंस सक्रिय है`],[/^Valid until: (.+)$/i,m=>`वैधता की अंतिम तारीख: ${translate(m[1],'hi')}`],[/^Licence number: (.+)$/i,m=>`लाइसेंस नंबर: ${m[1]}`],
  [/^Page (\d+) of (\d+)$/i,m=>`${m[2]} में से पेज ${m[1]}`],[/^([\d,]+)[–-]([\d,]+) of ([\d,]+) matching records · ([\d,]+) total$/i,m=>`${m[3]} मिलते-जुलते रिकॉर्ड में ${m[1]}–${m[2]} · कुल ${m[4]}`],
  [/^([\d,]+) of ([\d,]+) matching records · ([\d,]+) total$/i,m=>`${m[2]} मिलते-जुलते रिकॉर्ड में ${m[1]} · कुल ${m[3]}`],
  [/^(Good morning|Good afternoon|Good evening), (.+)$/i,m=>`${translate(m[1],'hi')}, ${m[2]}`],
  [/^(.+) is required$/i,m=>`${translate(m[1],'hi')} आवश्यक है`],[/^Choose (.+)$/i,m=>`${translate(m[1],'hi')} चुनें`],[/^Invalid (.+)$/i,m=>`${translate(m[1],'hi')} सही नहीं है`],
  [/^(.+) is required \(maximum 1000 characters\)$/i,m=>`${translate(m[1],'hi')} आवश्यक है (अधिकतम 1000 अक्षर)`],
  [/^(.+) must be between (.+) and (.+)$/i,m=>`${translate(m[1],'hi')} ${m[2]} और ${m[3]} के बीच होना चाहिए`],[/^(.+) must be a whole number$/i,m=>`${translate(m[1],'hi')} पूर्णांक होना चाहिए`],
  [/^Insufficient unexpired stock for (.+)$/i,m=>`${m[1]} का पर्याप्त वैध स्टॉक नहीं है`],[/^(.+) is inactive$/i,m=>`${m[1]} निष्क्रिय है`],[/^Set HSN for (.+)$/i,m=>`${m[1]} का एचएसएन भरें`],
  [/^CSV row (\d+): (.+)$/i,m=>`सीएसवी की पंक्ति ${m[1]}: ${translate(m[2],'hi')}`],
  [/^(.+) not found$/i,m=>`${translate(m[1],'hi')} नहीं मिला`],[/^(.+) must be positive$/i,m=>`${translate(m[1],'hi')} शून्य से अधिक होना चाहिए`],
  [/^(.+) is already assigned to (.+)\.$/i,m=>`${m[1]} पहले से ${translate(m[2],'hi')} के लिए तय है।`],
  [/^Export (.+) CSV$/i,m=>`${translate(m[1],'hi')} की सीएसवी निकालें`],[/^Import (.+) CSV$/i,m=>`सीएसवी से ${translate(m[1],'hi')} जोड़ें`],
  [/^Add (category|unit|brand|manufacturer|rack)$/i,m=>`${translate(m[1],'hi')} जोड़ें`],[/^Edit (category|unit|brand|manufacturer|rack)$/i,m=>`${translate(m[1],'hi')} बदलें`],[/^Save (category|unit|brand|manufacturer|rack)$/i,m=>`${translate(m[1],'hi')} सहेजें`],
  [/^Preparing (.+)…$/i,m=>`${translate(m[1],'hi')} तैयार किया जा रहा है…`],[/^Processing (.+)…$/i,m=>`${translate(m[1],'hi')} पर कार्य जारी है…`],
  [/^Disable shortcut for (.+)$/i,m=>`${translate(m[1],'hi')} की कुंजी हटाएँ`],
  [/^\/ (.+) · incl\. GST$/i,m=>`/ ${translate(m[1],'hi')} · जीएसटी सहित`],
  [/^(.+) \/ (tablet|capsule|piece|bottle|tube|sachet|packet|pair|roll|kit|device|strip|box|pack|carton)(.*)$/i,m=>`${m[1]} / ${translate(m[2],'hi')}${m[3]}`],
 ];
 function translate(value,lang=language){
  if(lang!=='hi'||typeof value!=='string'||!value.trim())return value;
  const content=value.trim(),exact=dictionary[content]||folded.get(content.toLowerCase());let result=exact;
  if(!result){for(const [regex,format]of patterns){const match=content.match(regex);if(match){result=format(match);break;}}}
  if(!result&&content.includes(' · ')){const chunks=content.split(' · ');const changed=chunks.map(c=>translate(c,'hi'));if(changed.some((c,i)=>c!==chunks[i]))result=changed.join(' · ');}
  if(!result&&/^\d/.test(content)&&/\b(am|pm)\b/i.test(content))result=content.replace(/\bam\b/gi,'पूर्वाह्न').replace(/\bpm\b/gi,'अपराह्न');
  return result?value.slice(0,value.indexOf(content))+result+value.slice(value.indexOf(content)+content.length):value;
 }
 function originalText(element){let value='';const visit=node=>{if(node.nodeType===3)value+=(texts.get(node)?.source||node.nodeValue);else if(node.nodeType===1&&!node.matches('svg,.ui-action-icon,kbd'))node.childNodes.forEach(visit);};visit(element);return value;}
 function localize(element){
  if(!element||element.nodeType!==1||element.closest('[data-no-translate],script,style,svg,textarea'))return;
  for(const attr of ['placeholder','aria-label','aria-description','title'])if(element.hasAttribute(attr)){
   let cache=attributes.get(element);if(!cache){cache={};attributes.set(element,cache);}const current=element.getAttribute(attr),previous=cache[attr];
   if(!previous||current!==previous.last)cache[attr]={source:current,last:current};const entry=cache[attr],next=translate(entry.source);if(next!==current)element.setAttribute(attr,next);entry.last=next;
  }
  for(const node of [...element.childNodes]){
   if(node.nodeType===1)localize(node);else if(node.nodeType===3){const current=node.nodeValue;let entry=texts.get(node);if(!entry||current!==entry.last){entry={source:current,last:current};texts.set(node,entry);}const next=translate(entry.source);if(next!==current)node.nodeValue=next;entry.last=next;}
  }
 }
 function apply(){if(typeof document==='undefined')return;localize(document.body);root.PharmaInterface?.decorate(document.body);}
 function setLanguage(next){language=next==='hi'?'hi':'en';if(typeof document!=='undefined'){document.documentElement.lang=language;try{localStorage.setItem('pharma-one.interface-language',language);}catch{}apply();}}
 const hiNumbers='शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
 function numberWords(n){if(n<100)return hiNumbers[n];for(const [size,name]of[[10000000,'करोड़'],[100000,'लाख'],[1000,'हज़ार'],[100,'सौ']])if(n>=size)return `${numberWords(Math.floor(n/size))} ${name}${n%size?' '+numberWords(n%size):''}`;}
 function amountInWords(amount){if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid invoice amount');return `${numberWords(Math.floor(amount/100))} रुपये${amount%100?' और '+numberWords(amount%100)+' पैसे':''} मात्र`;}
 const api={translate,setLanguage,language:()=>language,apply,originalText,amountInWords};
 if(typeof module==='object'&&module.exports)module.exports=api;else{
  root.PharmacyI18n=api;try{language=localStorage.getItem('pharma-one.interface-language')==='hi'?'hi':'en';}catch{}
  const start=()=>{apply();observer=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;apply();});});observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','aria-description','title']});};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
  document.addEventListener('input',event=>{if(event.target.setCustomValidity)event.target.setCustomValidity('');});
  document.addEventListener('invalid',event=>{if(language!=='hi'||!event.target.setCustomValidity)return;const v=event.target.validity;event.target.setCustomValidity(v.valueMissing?'कृपया यह जानकारी भरें।':v.typeMismatch?'कृपया सही जानकारी भरें।':v.rangeUnderflow?'यह मान न्यूनतम सीमा से कम है।':v.rangeOverflow?'यह मान अधिकतम सीमा से अधिक है।':v.patternMismatch?'कृपया बताए गए प्रारूप में जानकारी भरें।':'कृपया इस जानकारी को ठीक करें।');},true);
 }
})(typeof window==='object'?window:globalThis);
