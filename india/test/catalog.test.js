'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { filterRows } = require('../public/catalog');
const rows = [
  { id: 1, name: 'Medicine 10', search: 'Medicine 10 paracetamol A1 00123', stock: 5, minStock: 10, date: '2026-10-27', expiry: '2026-11-15', amount: 900, schedule: 'OTC', active: true, balance: 400, modes: ['Cash'], status: 'partial' },
  { id: 2, name: 'Medicine 2', search: 'Medicine 2 vitamin b2 00456', stock: 50, minStock: 10, date: '2026-10-20', expiry: '2027-05-01', amount: 100, schedule: 'H', active: false, balance: 0, modes: ['UPI'], status: 'paid' },
  { id: 3, name: 'Antacid', search: 'Antacid calcium B2', stock: 0, minStock: 10, date: '2026-09-01', expiry: '2026-09-30', amount: 1200, schedule: 'OTC', active: true, balance: -100, modes: ['Card'], status: 'credit' }
];
test('search combines case-insensitive words across medicine and barcode fields', () => {
  assert.deepEqual(filterRows(rows, { q: 'PARA 00123' }, '2026-10-27').map(x => x.id), [1]);
  assert.equal(filterRows(rows, { q: 'absent' }, '2026-10-27').length, 0);
});
test('numeric prices and natural medicine names sort correctly both directions', () => {
  assert.deepEqual(filterRows(rows, { sort: 'amount', order: 'desc' }, '2026-10-27').map(x => x.id), [3,1,2]);
  assert.deepEqual(filterRows(rows.slice(0,2), { sort: 'name', order: 'asc' }, '2026-10-27').map(x => x.id), [2,1]);
});
test('stock, active status, schedule and expiry filters compose', () => {
  assert.deepEqual(filterRows(rows, { stock: 'low', active: 'active', schedule: 'OTC', expiry: 'soon30' }, '2026-10-27').map(x => x.id), [1]);
  assert.deepEqual(filterRows(rows, { expiry: 'expired', stock: 'out' }, '2026-10-27').map(x => x.id), [3]);
});
test('date boundaries are inclusive and party/payment filters are exact', () => {
  assert.deepEqual(filterRows(rows, { from: '2026-10-20', to: '2026-10-27', mode: 'UPI', status: 'paid' }, '2026-10-27').map(x => x.id), [2]);
  assert.deepEqual(filterRows(rows, { balance: 'credit' }, '2026-10-27').map(x => x.id), [3]);
  assert.deepEqual(filterRows(rows, { balance: 'settled' }, '2026-10-27').map(x => x.id), [2]);
});
