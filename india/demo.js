'use strict';
// Explicit, disposable demo environment. Never adds sample records to an existing store.
const path = require('node:path');
const { Store } = require('./store');
const dataDir = process.env.PHARMASPOT_DEMO_DATA || path.join(__dirname, '.demo-data');
const store = new Store(path.join(dataDir, 'store.sqlite'));
try {
  if (!store.read().users.length) {
    store.setup({ username: 'demo', password: 'Demo-only-India-2026!', name: 'Demo Owner', store: 'Green Cross Medical · DEMO' });
    const user = store.login('demo', 'Demo-only-India-2026!');
    const act = (a, p) => store.act(user, a, p);
    act('settings', { name: 'Green Cross Medical · DEMO', address: 'Sample address, Pune, Maharashtra', phone: '0000000000', drugLicense: 'DEMO-NOT-A-LICENCE', gstRegistered: false, gstin: '', stateCode: '27', invoicePrefix: 'DEMO', footer: 'DEMONSTRATION ONLY — not a valid commercial invoice' });
    const vendor = act('party', { type: 'vendor', name: 'Sample Pharma Distributors', address: 'Sample warehouse, Pune', opening: 0 });
    const customer = act('party', { type: 'customer', name: 'Sample Customer', phone: '0000000000', opening: 0 });
    const samples = [ ['Paracetamol', 'Paracetamol', '500 mg', 'A1', 300, 30, 2030], ['Vitamin C', 'Ascorbic acid', '500 mg', 'A2', 200, 80, 2031], ['ORS sachet', 'Oral rehydration salts', '20.5 g', 'B1', 10, 20, 2030], ['Antacid tablets', 'Calcium carbonate', '500 mg', 'B2', 400, 60, 2030] ];
    for (let i = 0; i < samples.length; i++) {
      const [name, composition, strength, rack, units, mrp, year] = samples[i];
      const m = act('medicine', { name, composition, strength, rack, barcode: `00000000${i + 1}`, manufacturer: 'Sample Manufacturer', gst: 0, hsn: '3004', stripSize: name.includes('sachet') ? 1 : 10, boxStrips: 10, minStock: 20, schedule: 'OTC' });
      act('purchase', { vendorId: vendor.id, invoice: `SAMPLE-${i + 1}`, paid: 0, items: [{ medicineId: m.id, quantity: units / m.stripSize, unit: 'strip', batch: `DEMO-B${i + 1}`, expiry: `${year}-06`, rate: mrp / 2, mrp, free: 0, discount: 0 }] });
    }
    const m = store.read().medicines[0];
    act('sale', { customerId: customer.id, payments: [{ mode: 'Cash', amount: 30 }], items: [{ medicineId: m.id, quantity: 1, unit: 'strip', discount: 0 }] });
  }
} finally { store.close(); }
process.env.PHARMASPOT_DATA = dataDir;
const { createServer } = require('./server');
const { server } = createServer({ dataDir });
const port = Number(process.env.PHARMASPOT_PORT || 3212);
server.listen(port, '127.0.0.1', () => console.log(`Disposable demo: http://127.0.0.1:${port}\nInitial username: demo\nInitial password: Demo-only-India-2026! (use your chosen password if changed)\nSample data only. Not for real sales.`));
