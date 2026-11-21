(function(root){
 'use strict';
 const Products=typeof module==='object'&&module.exports?require('./products'):root.PharmacyProducts;
 const specs={categories:{field:'category',label:'Categories',limit:80,defaults:Products.categories},units:{field:'baseUnit',label:'Units',limit:32,defaults:Products.baseUnits},manufacturers:{field:'manufacturer',label:'Brands & manufacturers',limit:80,defaults:[]},racks:{field:'rack',label:'Racks & shelves',limit:80,defaults:[]}};
 const fold=s=>String(s||'').trim().toLocaleLowerCase('en-IN');
 function rows(settings,products,type){const spec=specs[type];if(!spec)throw Error('Invalid master type');const configured=settings?.masters?.[type];const names=Array.isArray(configured)?[]:[...spec.defaults,...(settings?.preferences?.[type==='categories'?'customCategories':type==='units'?'customBaseUnits':'']||[])];const result=Array.isArray(configured)?configured.map(r=>({...r})):[];for(const name of [...names,...products.map(p=>p[spec.field]||(type==='categories'?'Medicines':type==='units'?Products.baseUnit(p):''))])if(name&&!result.some(r=>fold(r.name)===fold(name)))result.push({id:`${type}:${fold(name)}`,name,active:true});return result;}
 const api={specs,rows,fold};if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmacyMasters=api;
})(typeof window==='object'?window:globalThis);
