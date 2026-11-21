'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createWorkspace, formValues } = require('../public/workspace');
const memory = () => { const data = new Map(); return { getItem: key => data.get(key) || null, setItem: (key,value) => data.set(key,value) }; };
test('refresh restores page, compact menu, filters, pagination and cart', () => {
  const storage = memory(); const first = createWorkspace(storage, 'owner');
  const data = { page: 'inventory', navCompact: true, filters: { inventory: { q: 'para', stock: 'low', sort: 'stock', order: 'desc', size: 50, page: 2 } }, cart: [{ medicineId: 'm', quantity: 3 }], pendingId: 'request-123' };
  assert.equal(first.write(data), true);
  assert.deepEqual(createWorkspace(storage, 'owner').read(), data);
});
test('workspace drafts are isolated between signed-in staff', () => {
  const storage = memory(); createWorkspace(storage, 'admin').write({ page: 'vendors' });
  assert.deepEqual(createWorkspace(storage, 'cashier').read(), {});
});
test('corrupted storage and storage quota errors do not break navigation', () => {
  assert.deepEqual(createWorkspace({ getItem: () => '{invalid' }, 'owner').read(), {});
  assert.equal(createWorkspace({ setItem: () => { throw new Error('quota'); } }, 'owner').write({}), false);
});
test('drafts retain hidden record IDs, checkbox values and return quantities but exclude credentials/files', () => {
  const element = (name,type,value,extra={}) => ({ name,type,value,tagName:'INPUT',...extra });
  const values = formValues([element('id','hidden','medicine-1'),element('name','text','Paracetamol'),element('active','checkbox','on',{checked:true}),element('password','password','secret'),element('currentPassword','text','revealed-secret'),element('imageData','hidden','data:abc'),element('file','file','image.png'),element('','number','2',{dataset:{returnLine:'line-1'}})]);
  assert.deepEqual(values,{id:'medicine-1',name:'Paracetamol',active:true,'$return:line-1':'2'});
});
