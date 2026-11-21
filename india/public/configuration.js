(function(root){
  'use strict';
  const accents=['#087f78','#166344','#175c91','#6552a0','#a34327','#8a4f18'];
  const defaults={accent:'#087f78',density:'comfortable',fontScale:100,showProductImages:true,compactMenu:false,defaultProductKind:'medicine',defaultLowStock:20,defaultPaymentMode:'Cash',allowCredit:true,maxDiscountPercent:100,rounding:'rupee',backupHours:24,backupRetentionDays:30,customCategories:[],customBaseUnits:[]};
  const preferences=settings=>({...defaults,...(settings?.preferences||{})});
  function validate(input={},previous={}){
    const next={...defaults,...previous};
    const enumeration=(key,allowed)=>{if(input[key]!==undefined){if(!allowed.includes(input[key]))throw new Error(`Invalid ${key}`);next[key]=input[key];}};
    enumeration('accent',accents);enumeration('density',['comfortable','compact']);enumeration('defaultProductKind',['medicine','retail']);enumeration('defaultPaymentMode',['Cash','UPI','Card','Bank']);enumeration('rounding',['rupee','none']);
    for(const [key,min,max]of[['fontScale',90,130],['defaultLowStock',0,1000000],['maxDiscountPercent',0,100],['backupHours',1,168],['backupRetentionDays',7,365]])if(input[key]!==undefined){const n=Number(input[key]);if(input[key]===''||!Number.isFinite(n)||!Number.isInteger(n)||n<min||n>max)throw new Error(`${key} must be a whole number between ${min} and ${max}`);next[key]=n;}
    for(const key of ['showProductImages','compactMenu','allowCredit'])if(input[key]!==undefined){if(![true,false,'true','false'].includes(input[key]))throw new Error(`Invalid ${key}`);next[key]=input[key]===true||input[key]==='true';}
    for(const [key,maxLength]of[['customCategories',80],['customBaseUnits',32]])if(input[key]!==undefined){const values=Array.isArray(input[key])?input[key]:String(input[key]).split(/\r?\n/);const unique=[...new Set(values.map(v=>String(v).trim()).filter(Boolean))];if(unique.length>50||unique.some(v=>v.length>maxLength||/[<>\x00-\x1f]/.test(v)))throw new Error(`${key}: use up to 50 plain-text entries, one per line`);next[key]=unique;}
    return next;
  }
  const api={defaults,accents,preferences,validate};if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmacyConfiguration=api;
})(typeof window==='object'?window:globalThis);
