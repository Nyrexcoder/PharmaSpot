'use strict';
const fail=message=>{throw Object.assign(Error(message),{status:400});};
function manage(store,s,p,user){
 if(user.role!=='admin')fail('Owner access required');
 const collection={product:'medicines',customer:'customers',vendor:'vendors'}[p.type];if(!collection)fail('Invalid record type');
 const record=s[collection].find(r=>r.id===p.id);if(!record)fail('Record not found');
 const reason=String(p.reason||'').trim();if(reason.length<3||reason.length>500)fail('Enter a reason of 3–500 characters');
 if(!['delete','archive','restore'].includes(p.operation))fail('Invalid record operation');
 if(p.confirm!==true)fail('Confirm this action');
 if(p.operation==='restore'){record.archived=false;if(p.type==='product')record.active=true;return {id:record.id,name:record.name,operation:p.operation};}
 const used=p.type==='product'?s.batches.some(b=>b.medicineId===record.id)||s.holds.some(h=>h.cart.some(l=>l.medicineId===record.id)):record.opening!==0||s[p.type==='customer'?'sales':'purchases'].some(d=>d[p.type==='customer'?'customerId':'vendorId']===record.id)||s.payments.some(x=>x.partyType===p.type&&x.partyId===record.id)||s.returns.some(x=>x.partyId===record.id);
 if(p.operation==='delete'){if(used)fail('This record has transaction history. Archive it instead.');s[collection]=s[collection].filter(r=>r.id!==record.id);}
 else {if(p.type!=='product'&&store.balance(s,p.type,record.id)!==0)fail('Settle the outstanding balance before archiving this account');record.archived=true;record.archivedAt=new Date().toISOString();if(p.type==='product')record.active=false;}
 return {id:record.id,name:record.name,operation:p.operation,reason};
}
function cancel(store,s,p,user){
 if(user.role!=='admin')fail('Owner access required');if(!['sale','purchase'].includes(p.type))fail('Invalid invoice type');
 const original=s[p.type==='sale'?'sales':'purchases'].find(d=>d.id===p.id);if(!original)fail('Invoice not found');if(original.cancelled)fail('Invoice is already cancelled');
 const reason=String(p.reason||'').trim();if(reason.length<3||reason.length>500)fail('Enter a reason of 3–500 characters');if(p.confirmStock!==true)fail('Confirm that the goods are in the store');
 if(original.items.some(l=>l.returned>0)||s.returns.some(r=>r.documentId===original.id))fail('This invoice already has returns. Use the remaining-quantity return workflow.');
 if(p.type==='sale'&&!original.customerId&&p.confirmRefund!==true)fail('Confirm the walk-in refund before cancelling');
 const note=store.returnGoods(s,{type:p.type,documentId:original.id,reason,restock:true,mode:p.mode||'Cash',items:original.items.map(l=>({lineId:p.type==='sale'?l.id:l.batchId,units:l.units}))},user);
 if(p.type==='sale')for(const line of note.items)if(!line.restocked){const batch=s.batches.find(b=>b.id===line.batchId);batch.quantity+=line.units;line.restocked=true;}
 note.cancellation=true;note.at=new Date().toISOString();original.cancelled=true;original.cancellation={reason,at:note.at,actor:user.id,noteId:note.id,number:note.number};
 return {id:original.id,name:original.number,noteId:note.id,number:note.number,cancelled:true};
}
module.exports={manage,cancel};
