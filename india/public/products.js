(function(root){
  'use strict';
  const categories=['Medicines','Personal care','Baby care','Nutrition & supplements','Medical devices','First aid','Hygiene & wellness','Other'];
  const baseUnits=['tablet','capsule','piece','bottle','tube','sachet','packet','pair','roll','kit','device'];
  const isMedicine=p=>p.kind!=='retail';
  const baseUnit=p=>p.baseUnit || (isMedicine(p)?'tablet':'piece');
  const options=p=>isMedicine(p) ? [['tablet',baseUnit(p)],['strip',p.packLabel||'strip'],['box',p.caseLabel||'box']] : [['unit',baseUnit(p)],['pack',p.packLabel||'pack'],['case',p.caseLabel||'carton']];
  const defaultUnit=p=>options(p)[0][0];
  const label=(p,unit)=>options(p).find(([key])=>key===unit)?.[1] || unit;
  function conversion(p,unit){
    const entries=options(p);if(!entries.some(([key])=>key===unit))throw new Error('Invalid unit for this product');
    return unit===entries[0][0]?1:unit===entries[1][0]?p.stripSize:p.stripSize*p.boxStrips;
  }
  const validBatch=(b,today)=>!b.expiry || b.expiry>=today;
  const compareBatches=(a,b)=>(a.expiry||'9999-12-31').localeCompare(b.expiry||'9999-12-31') || String(a.created||'').localeCompare(String(b.created||''));
  const tracksExpiry=p=>isMedicine(p) || p.trackExpiry!==false;
  const api={categories,baseUnits,isMedicine,baseUnit,options,defaultUnit,label,conversion,validBatch,compareBatches,tracksExpiry};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmacyProducts=api;
})(typeof window==='object'?window:globalThis);
