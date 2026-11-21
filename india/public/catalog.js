(function (root) {
  'use strict';
  const Products = typeof module === 'object' && module.exports ? require('./products') : root.PharmacyProducts;
  const normalize = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en-IN');
  function filterRows(rows, options = {}, today) {
    const words = normalize(options.q).trim().split(/\s+/).filter(Boolean);
    const until = days => new Date(Date.parse(`${today}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
    const filtered = rows.filter(r => {
      if (!words.every(word => normalize(r.search ?? r.name).includes(word))) return false;
      if (options.from && (!r.date || r.date < options.from)) return false;
      if (options.to && (!r.date || r.date > options.to)) return false;
      for (const key of ['category', 'kind', 'schedule', 'vendorId', 'cashierId', 'manufacturer', 'status', 'type']) if (options[key] && r[key] !== options[key]) return false;
      if (options.active && (options.active === 'active') !== (r.active !== false)) return false;
      if (options.stock === 'out' && r.stock > 0) return false;
      if (options.stock === 'low' && !(r.stock > 0 && r.stock <= r.minStock)) return false;
      if (options.stock === 'in' && !(r.stock > 0)) return false;
      if (options.expiry === 'expired' && !(r.expiry && r.expiry < today)) return false;
      if (options.expiry === 'valid' && !((!r.expiry || r.expiry >= today))) return false;
      if (options.expiry?.startsWith('soon') && !((!r.expiry || r.expiry >= today) && r.expiry <= until(Number(options.expiry.slice(4))))) return false;
      if (options.balance === 'owed' && !(r.balance > 0)) return false;
      if (options.balance === 'credit' && !(r.balance < 0)) return false;
      if (options.balance === 'settled' && r.balance !== 0) return false;
      if (options.mode && !(r.modes || []).includes(options.mode)) return false;
      return true;
    });
    const key = options.sort || 'name'; const direction = options.order === 'desc' ? -1 : 1;
    return filtered.map((row, i) => ({ row, i })).sort((a, b) => {
      const x = a.row[key], y = b.row[key];
      const compared = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en-IN', { numeric: true, sensitivity: 'base' });
      return compared * direction || a.i - b.i;
    }).map(x => x.row);
  }
  const unitSize = Products.conversion;
  function saleBatches(batches, medicineId, today) {
    return batches.filter(b => b.medicineId === medicineId && b.quantity > 0 && Products.validBatch(b,today)).sort(Products.compareBatches);
  }
  function stockStatus(medicine, batches, today) {
    const valid = saleBatches(batches, medicine.id, today);
    const available = valid.reduce((n,b) => n + b.quantity, 0);
    const expired = batches.filter(b => b.medicineId === medicine.id && b.quantity > 0 && b.expiry && b.expiry < today).reduce((n,b) => n + b.quantity, 0);
    return { available, expired, outOfStock:available === 0, lowStock:available > 0 && available <= medicine.minStock, nextExpiry:valid[0]?.expiry || '' };
  }
  function quoteLine(medicine, batches, line, today) {
    const conversion = unitSize(medicine, line.unit);
    let remaining = line.quantity * conversion, total = 0;
    const rates = [];
    for (const b of saleBatches(batches, medicine.id, today)) {
      const units = Math.min(remaining, b.quantity);
      if (units <= 0) break;
      rates.push(b.mrp * conversion);
      total += Math.round(Math.round(units * b.mrp) * (1 - line.discount / 100));
      remaining -= units;
    }
    return { total, missing: remaining, minRate: rates.length ? Math.min(...rates) : null, maxRate: rates.length ? Math.max(...rates) : null };
  }
  function addSaleItem(cart, medicine, batches, today) {
    if (!medicine?.active) throw new Error('Medicine is inactive or unavailable.');
    if (medicine.schedule === 'X') throw new Error('Schedule X dispensing is not enabled.');
    const next = cart.map(line => ({ ...line }));
    let line = next.find(x => x.medicineId === medicine.id);
    if (line) line.quantity++; else { line = { medicineId:medicine.id, quantity:1, unit:Products.defaultUnit(medicine), discount:0 }; next.push(line); }
    const stock = saleBatches(batches, medicine.id, today).reduce((sum,b) => sum + b.quantity, 0);
    const requested = next.filter(x => x.medicineId === medicine.id).reduce((sum,x) => sum + x.quantity * unitSize(medicine,x.unit), 0);
    if (requested > stock) throw new Error(`Only ${stock} unexpired base units available. Quantity was not increased.`);
    return next;
  }
  function barcodeMedicine(medicines, value) {
    const code = String(value).trim();
    const matches = medicines.filter(m => m.active && code && m.barcode === code);
    if (matches.length > 1) throw new Error('Barcode matches multiple medicines. Select the correct medicine by name.');
    if (!matches.length) throw new Error('Barcode not found for an active medicine. Check Medicines & batches.');
    return matches[0];
  }
  const api = { filterRows, normalize, saleBatches, stockStatus, quoteLine, addSaleItem, barcodeMedicine };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.PharmacyCatalog = api;
})(typeof window === 'object' ? window : globalThis);
