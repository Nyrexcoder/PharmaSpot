'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { decodeImage } = require('./images');
const Products = require('./public/products');
const {Repository}=require('./repository');
const Configuration=require('./public/configuration');
const Analytics=require('./analytics');
const Imports=require('./imports');
const Masters=require('./public/master-data');
const Shortcuts=require('./public/shortcuts');
const Labels=require('./public/labels');
const PrintCodes=require('./public/print-codes');
const RecordActions=require('./record-actions');

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const stamp = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
function text(v, label, required = true) {
  const value = String(v ?? '').trim();
  if ((required && !value) || value.length > 1000) fail(`${label} is required (maximum 1000 characters)`);
  return value;
}
function num(v, label, min = 0, max = 1e9) {
  if (v === '' || v === null || v === undefined || typeof v === 'boolean') fail(`${label} is required`);
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) fail(`${label} must be between ${min} and ${max}`);
  return n;
}
const integer = (v, label, min = 0) => { const n = num(v, label, min, 1e7); if (!Number.isInteger(n)) fail(`${label} must be a whole number`); return n; };
const money = (v, label = 'Amount') => Math.round(num(v, label) * 100);
function date(v, label = 'Date') {
  const parsed = new Date(`${v}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '') || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== v) fail(`Invalid ${label}`);
  return v;
}
function expiry(v) {
  if (/^\d{4}-\d{2}$/.test(v || '')) {
    const [y, m] = v.split('-').map(Number);
    if (m < 1 || m > 12) fail('Invalid expiry month');
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  }
  return date(v, 'expiry');
}
const find = (rows, key, label = 'Record') => (rows.byId ? rows.byId(key) : rows.find(x => x.id === key)) || fail(`${label} not found`);
const related = (rows,field,value) => rows.where ? rows.where(field,value) : rows.filter(r=>r[field]===value);
function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) fail('Password must have 12–128 characters');
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
function verifyPassword(password, hash) {
  if (typeof password !== 'string' || password.length > 128) return false;
  const [salt, value] = hash.split(':');
  const result = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(result, Buffer.from(value, 'hex'));
}
const roles = { admin: ['*'], manager: ['read', 'master', 'medicine', 'adjustment', 'import', 'import-products', 'import-parties', 'import-purchases', 'party', 'purchase', 'sale', 'return', 'payment', 'expense', 'closing', 'hold', 'unhold', 'password','shortcuts','label-design'], cashier: ['read', 'sale', 'party', 'payment', 'closing', 'hold', 'unhold', 'password','shortcuts','label-design'] };
function permit(user, action) {
  if(['language','session-preference'].includes(action)&&user&&roles[user.role])return;
  if (!user || !roles[user.role] || (!roles[user.role].includes('*') && !roles[user.role].includes(action))) throw Object.assign(new Error('Permission denied'), { status: 403 });
}
function initial() {
  return { version: 1, settings: { name: 'My Medical Store', address: '', phone: '', gstin: '', drugLicense: '', stateCode: '27', invoicePrefix: 'INV', gstRegistered: false, footer: 'Thank you. Please retain this invoice.', language: 'en' }, users: [], medicines: [], batches: [], vendors: [], customers: [], purchases: [], sales: [], returns: [], payments: [], expenses: [], closings: [], holds: [], adjustments: [], audit: [], keys: {}, counters: {} };
}
class Store {
  constructor(filename) {
    if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
    this.db.exec('CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL)');
    this.db.prepare('INSERT OR IGNORE INTO state VALUES (1, ?)').run(JSON.stringify(initial()));
    this.repository=new Repository(this.db,filename,initial);
  }
  read() { return this.repository.read(); }
  account(id) { return this.repository.byId('users',id); }
  // Internal recovery entry point. The HTTP boundary verifies the active licence first.
  resetPassword(username,password,licenseId) {
    if(typeof username!=='string'||!username.trim()||username.length>1000)fail('Enter the account username');
    return this.transaction(s=>{
      const target=s.users.find(u=>u.username===username.trim().toLowerCase()&&u.active&&!u.deleted);
      if(!target)fail('Account is unavailable for password reset. Check the username or contact the owner.');
      target.hash=hashPassword(password);target.keepSignedIn=false;
      s.audit.push({id:id(),at:stamp(),actor:target.id,user:target.username,action:'password-reset',record:target.id,summary:'Active licence recovery',licenseId});
      return {id:target.id};
    });
  }
  configured() { return this.repository.count('users') > 0; }
  image(id) { return /^[a-f0-9]{64}$/.test(id || '') ? this.db.prepare('SELECT mime, bytes FROM images WHERE id=?').get(id) : null; }
  saveImage(value) { const image = decodeImage(value); this.db.prepare('INSERT OR IGNORE INTO images VALUES (?, ?, ?)').run(image.id, image.mime, image.bytes); return image.id; }
  transaction(fn, options={}) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const mutation=this.repository.mutable();
      const result = fn(mutation.state);
      if(options.preview){this.db.exec('ROLLBACK');return result;}
      mutation.commit();
      this.db.exec('COMMIT');
      return result;
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  setup(input) {
    return this.transaction(s => {
      if (s.users.length) fail('Store is already configured');
      s.users.push({ id: id(), username: text(input.username, 'Username').toLowerCase(), name: text(input.name, 'Owner name'), role: 'admin', hash: hashPassword(input.password), active: true });
      s.settings.name = text(input.store, 'Store name');
      return { ok: true };
    });
  }
  login(username, password) {
    const user = this.repository.all('users').find(x => x.username === String(username).trim().toLowerCase() && x.active);
    if (!user || !verifyPassword(password, user.hash)) throw Object.assign(new Error('Incorrect username or password'), { status: 401 });
    const { hash, ...safe } = user;
    return safe;
  }
  snapshot(user, recent=false) {
    permit(user, 'read');
    const s = recent ? {...initial(),settings:this.repository.meta('settings')} : this.read();
    if(recent){for(const c of ['users','medicines','batches','vendors','customers','holds'])s[c]=this.repository.all(c);for(const c of ['sales','purchases','returns','payments','expenses','closings','adjustments','audit'])s[c]=this.repository.query(c,{size:100,sort:'date',order:'desc'}).rows.reverse();
      const revision=`${this.repository.meta('revision')}:${today()}`;if(this.summaryRevision!==revision){this.summaryCache={cashiers:[...new Map([...this.repository.all('users').map(u=>[u.id,u.name]),...this.db.prepare("SELECT DISTINCT actor,json_extract(body,'$.cashier') name FROM records WHERE collection='sales'").all().filter(r=>r.actor).map(r=>[r.actor,r.name||r.actor])]).entries()],overview:Analytics.overview(this.repository,today()),balances:{customer:Analytics.balances(this.repository,'customer'),vendor:Analytics.balances(this.repository,'vendor')}};this.summaryRevision=revision;}
      s.meta={recent:true,counts:Object.fromEntries(['sales','purchases','returns','payments'].map(c=>[c,this.repository.count(c)])),...structuredClone(this.summaryCache)};delete s.keys;
    }
    delete s.keys;
    s.shortcuts = Shortcuts.validate(s.users.find(u=>u.id===user.id)?.shortcuts || {});
    s.labelDesign = s.users.find(u=>u.id===user.id)?.labelDesign || null;
    s.keepSignedIn = !!s.users.find(u=>u.id===user.id)?.keepSignedIn;
    s.settings={...s.settings,language:s.users.find(u=>u.id===user.id)?.language||s.settings.language};
    s.users = user.role === 'admin' ? s.users.filter(u=>!u.deleted).map(({ hash, ...u }) => u) : [];
    if (user.role === 'cashier') {
      if(s.meta){delete s.meta.overview.margin;delete s.meta.balances.vendor;s.meta.counts.purchases=0;}
      s.audit = []; s.purchases = []; s.vendors = []; s.expenses = []; s.closings = s.closings.filter(x => x.actor === user.id);
      s.batches = s.batches.map(({ cost, ...b }) => b);
      s.sales = s.sales.map(x => ({ ...x, items: x.items.map(({ cost, ...line }) => line) }));
      s.payments = s.payments.filter(x => x.partyType === 'customer');
      s.adjustments = []; s.returns=s.returns.filter(r=>r.type==='sale').map(r=>({...r,items:r.items.map(({cost,...line})=>line)}));
    }
    return s;
  }
  act(user, action, input = {}) {
    permit(user, action);
    if(['import-products','import-parties','import-purchases'].includes(action)&&input.preview!==undefined&&typeof input.preview!=='boolean')fail('Preview must be true or false');
    return this.transaction(s => {
      const current = s.users.find(x => x.id === user.id && x.active);
      permit(current, action);
      const key = input.requestId ? `${action}:${text(input.requestId, 'Request ID')}` : null;
      const digest = crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
      if (key && s.keys[key]) {
        if (s.keys[key].digest !== digest) fail('This request ID was already used for different data');
        return s.keys[key].result;
      }
      if (['sale', 'purchase', 'payment', 'return', 'expense', 'adjustment', 'import-purchases'].includes(action) && s.closings.some(x => x.actor === current.id && x.date === today() && !x.reopened)) fail('Your counter is closed for today. Ask an admin to reopen it.');
      if (current.role === 'cashier' && ((action === 'party' && input.type !== 'customer') || (action === 'payment' && input.partyType !== 'customer'))) throw Object.assign(new Error('Cashiers can access customer accounts only'), { status: 403 });
      let result;
      switch (action) {
        case 'session-preference': if(typeof input.enabled!=='boolean')fail('Choose whether to remember this login');current.keepSignedIn=input.enabled;result={enabled:input.enabled};break;
        case 'delete-staff': {
          const target=find(s.users,input.id,'Staff');
          if(target.id===current.id)fail('You cannot delete your own account');
          if(input.confirm!==true)fail('Confirm this action');
          const reason=text(input.reason,'Reason');if(reason.length<3)fail('Enter a reason of at least 3 characters');
          if(target.role==='admin'&&target.active&&s.users.filter(u=>u.active&&!u.deleted&&u.role==='admin').length<=1)fail('Keep at least one active owner account');
          target.active=false;target.deleted=true;target.deletedAt=stamp();target.deletedBy=current.id;target.deleteReason=reason;result={id:target.id,name:target.name};break;
        }
        case 'bulk-manage-record': {
          if(!Array.isArray(input.ids)||!input.ids.length||input.ids.length>100||new Set(input.ids).size!==input.ids.length)fail('Select 1–100 different records');
          const removed=input.ids.map(recordId=>RecordActions.manage(this,s,{...input,id:recordId,operation:'delete'},current));
          result={name:`${removed.length} records deleted`,ids:removed.map(r=>r.id)};break;
        }
        case 'language': if(!['en','hi'].includes(input.language))fail('Invalid interface language');current.language=input.language;result={language:current.language};break;
        case 'manage-record': result=RecordActions.manage(this,s,input,current);break;
        case 'cancel-invoice': if(s.closings.some(x=>x.actor===current.id&&x.date===today()&&!x.reopened))fail('Your counter is closed for today. Ask an admin to reopen it.');result=RecordActions.cancel(this,s,input,current);break;
        case 'settings': result = this.settings(s, input);if(['en','hi'].includes(input.language))current.language=input.language;break;
        case 'user': result = this.user(s, input, current); break;
        case 'shortcuts': try{current.shortcuts=Shortcuts.validate(input.shortcuts);result={shortcuts:current.shortcuts};}catch(e){fail(e.message);} break;
        case 'label-design': try{current.labelDesign=Labels.saveDesign(input);result=current.labelDesign;}catch(e){fail(e.message);} break;
        case 'password': if (!verifyPassword(input.currentPassword, current.hash)) fail('Current password is incorrect'); current.hash = hashPassword(input.password); result = { ok: true }; break;
        case 'master': result = this.master(s, input); break;
        case 'medicine': result = this.medicine(s, input); break;
        case 'import': if (!Array.isArray(input.items) || !input.items.length || input.items.length > 1000) fail('Import 1–1000 medicine records'); result = { count: input.items.length }; for (const item of input.items) this.medicine(s, item); break;
        case 'import-products': result=Imports.products(this,s,input); break;
        case 'import-parties': result=Imports.parties(this,s,input); break;
        case 'import-purchases': result=Imports.purchases(this,s,input,current); break;
        case 'party': result = this.party(s, input); break;
        case 'purchase': result = this.purchase(s, input, current); break;
        case 'sale': result = this.sale(s, input, current); break;
        case 'return': result = this.returnGoods(s, input, current); break;
        case 'payment': result = this.payment(s, input, current); break;
        case 'expense': result = { id: id(), date: today(), at: stamp(), actor: current.id, description: text(input.description, 'Description'), amount: money(input.amount), mode: this.mode(input.mode) }; if (!result.amount) fail('Expense must be positive'); s.expenses.push(result); break;
        case 'closing': result = this.closing(s, input, current); break;
        case 'reopen': {
          const closing = find(s.closings, input.id, 'Closing');
          if (closing.date !== today() || closing.reopened) fail('Only today’s closed counter can be reopened');
          closing.reopened = true; closing.reopenReason = text(input.reason, 'Reopening reason'); closing.reopenedBy = current.id; closing.reopenedAt = stamp(); result = closing; break;
        }
        case 'hold': {
          if (!Array.isArray(input.cart) || !input.cart.length || input.cart.length > 200) fail('Hold 1–200 cart items');
          const cart = input.cart.map(l => { const m = find(s.medicines, l.medicineId); this.units(m, l.unit); return { medicineId: m.id, quantity: integer(l.quantity, 'Quantity', 1), unit: l.unit, discount: num(l.discount || 0, 'Discount', 0, 100) }; });
          if (input.holdId) s.holds = s.holds.filter(h => h.id !== input.holdId);
          result = { id: id(), actor: current.id, date: stamp(), name: text(input.name, 'Hold name'), cart }; s.holds.push(result); break;
        }
        case 'adjustment': {
          const b = find(s.batches, input.batchId, 'Batch');
          const removed = integer(input.units, 'Units to write off', 1);
          if (removed > b.quantity) fail('Write-off exceeds batch stock');
          result = { id: id(), batchId: b.id, medicineId: b.medicineId, units: removed, cost: Math.round(b.cost * removed), reason: text(input.reason, 'Reason'), actor: current.id, date: today() };
          b.quantity -= removed; s.adjustments.push(result); break;
        }
        case 'unhold': {
          const held=s.holds.find(item=>item.id===input.id);
          s.holds=s.holds.filter(item=>item.id!==input.id);
          result={ok:true,id:held?.id||'',name:held?.name||''};
          break;
        }
        default: fail('Unknown action');
      }
      if (result.id && !result.at) result.at = stamp();
      s.audit.push({ id: id(), at: stamp(), actor: current.id, user: current.username, action, record: result.id || '', summary: result.number || result.name || '' });
      if (key) s.keys[key] = { digest, result };
      return result;
    },{preview:input.preview===true&&['import-products','import-parties','import-purchases'].includes(action)});
  }
  settings(s, p) {
    let invoiceOptions;
    try { invoiceOptions = PrintCodes.options(p.invoiceOptions, s.settings.invoiceOptions); } catch(e) { fail(e.message); }
    let preferences; try { const formPrefs=Object.fromEntries(Object.entries(p).filter(([key])=>key.startsWith('pref_')).map(([key,value])=>[key.slice(5),value])); preferences=Configuration.validate(p.preferences || formPrefs,s.settings.preferences); }catch(e){fail(e.message);}
    const printFormat = p.printFormat || s.settings.printFormat || 'a4';
    if (!['a4', '80mm'].includes(printFormat)) fail('Choose A4 or 80 mm invoice format');
    const logo = p.clearLogo === 'true' ? '' : p.logoData ? this.saveImage(p.logoData) : s.settings.logo || '';
    const stateCode = text(p.stateCode, 'State code');
    if (!/^\d{2}$/.test(stateCode) || +stateCode < 1 || +stateCode > 38) fail('Use a two-digit Indian state code');
    const gstin = text(p.gstin, 'GSTIN', false).toUpperCase();
    if (gstin && (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin) || gstin.slice(0, 2) !== stateCode)) fail('GSTIN format/state mismatch');
    if (p.gstRegistered && !gstin) fail('GSTIN required for GST registration');
    const prefix = text(p.invoicePrefix, 'Invoice prefix').toUpperCase();
    if (!/^[A-Z0-9]{1,4}$/.test(prefix)) fail('Invoice prefix must be 1–4 letters/numbers');
    s.settings = { ...s.settings, name: text(p.name, 'Store name'), address: text(p.address, 'Address'), phone: text(p.phone, 'Phone'), gstin, drugLicense: text(p.drugLicense, 'Drug licence'), stateCode, invoicePrefix: prefix, gstRegistered: !!p.gstRegistered, footer: text(p.footer, 'Footer', false), language: p.language === 'hi' ? 'hi' : 'en' };
    s.settings.logo = logo;
    s.settings.preferences=preferences;
    s.settings.printFormat = printFormat;
    s.settings.invoiceOptions = invoiceOptions;
    if(p.portalUrl !== undefined) {
      try { s.settings.portalUrl = require('./public/portal-link').origin(p.portalUrl); } catch(e) { fail(e.message); }
    }
    return s.settings;
  }
  user(s, p, current) {
    const username = text(p.username, 'Username').toLowerCase();
    if (s.users.some(x => x.username === username && x.id !== p.id)) fail('Username already exists');
    if (!roles[p.role]) fail('Invalid role');
    const u = p.id ? find(s.users, p.id, 'User') : { id: id(), hash: hashPassword(p.password) };
    if(u.deleted)fail('This staff account was deleted');
    if (p.id && p.password) u.hash = hashPassword(p.password);
    if (u.id === current.id && (p.active === false || p.role !== 'admin')) fail('Cannot disable or demote your own admin account');
    Object.assign(u, { username, name: text(p.name, 'Name'), role: p.role, active: p.active !== false });
    if (!p.id) s.users.push(u);
    const { hash, ...safe } = u; return safe;
  }
  master(s,p){
    const spec=Masters.specs[p.type];if(!spec)fail('Invalid master type');
    const rows=Masters.rows(s.settings,s.medicines,p.type),old=p.id?rows.find(r=>r.id===p.id):null;
    if(p.id&&!old)fail('Master record not found');
    const used=old?s.medicines.filter(m=>(m[spec.field]||(p.type==='units'?Products.baseUnit(m):p.type==='categories'?'Medicines':''))===old.name):[];
    if(p.operation==='delete'){if(!old)fail('Choose a master record');if(used.length)fail('This entry is used by products. Deactivate it instead.');rows.splice(rows.indexOf(old),1);}
    else {const name=text(p.name,'Name');if(name.length>spec.limit||/[<>\x00-\x1f]/.test(name))fail('Use a plain-text name of up to '+spec.limit+' characters');if(rows.some(r=>r.id!==old?.id&&Masters.fold(r.name)===Masters.fold(name)))fail('An entry with this name already exists');const item=old||{id:id()};item.name=name;item.active=p.active!==false;if(!old)rows.push(item);else for(const product of used)product[spec.field]=name;}
    if(['categories','units'].includes(p.type)&&!rows.some(r=>r.active))fail('Keep at least one active entry');
    if(rows.length>1000)fail('Maximum 1,000 entries per master');s.settings.masters||={};s.settings.masters[p.type]=rows;
    return old||rows.at(-1);
  }
  medicine(s, p) {
    const oldImage = p.id ? find(s.medicines, p.id, 'Medicine').image || '' : '';
    const image = p.clearImage === 'true' ? '' : p.imageData ? this.saveImage(p.imageData) : oldImage;
    const m = { id: p.id || id(), name: text(p.name, 'Medicine name'), composition: text(p.composition, 'Composition', false), strength: text(p.strength, 'Strength', false), manufacturer: text(p.manufacturer, 'Manufacturer', false), hsn: text(p.hsn, 'HSN', false), barcode: text(p.barcode, 'Barcode', false), rack: text(p.rack, 'Rack', false), schedule: p.schedule || 'OTC', gst: num(p.gst, 'GST rate', 0, 40), stripSize: integer(p.stripSize, 'Tablets per strip', 1), boxStrips: integer(p.boxStrips, 'Strips per box', 1), minStock: integer(p.minStock, 'Minimum stock'), active: p.active !== false };
    m.kind = p.kind || 'medicine';
    if (!['medicine','retail'].includes(m.kind)) fail('Invalid product type');
    m.category = text(p.category || (m.kind === 'medicine' ? 'Medicines' : 'Other'),'Category');
    m.baseUnit = p.baseUnit || (m.kind === 'medicine' ? 'tablet' : 'piece');
    if (!Masters.rows(s.settings,s.medicines,'units').filter(r=>r.active).some(r=>r.name===m.baseUnit) && !(p.id && find(s.medicines,p.id).baseUnit===m.baseUnit)) fail('Choose a supported base unit');
    for(const [type,spec]of Object.entries(Masters.specs))if(s.settings.masters?.[type]&&m[spec.field]&&!Masters.rows(s.settings,s.medicines,type).some(r=>r.active&&r.name===m[spec.field])&&!(p.id&&find(s.medicines,p.id)[spec.field]===m[spec.field]))fail('Choose an active '+spec.label+' entry');
    m.packLabel = text(p.packLabel || (m.kind === 'medicine' ? 'strip' : 'pack'),'Pack label');
    m.caseLabel = text(p.caseLabel || (m.kind === 'medicine' ? 'box' : 'carton'),'Outer pack label');
    m.trackExpiry = m.kind === 'medicine' || ![false,'false','off','0'].includes(p.trackExpiry);
    if (m.kind === 'retail' && p.schedule && p.schedule !== 'OTC') fail('Retail products cannot use a medicine prescription schedule');
    if (m.kind === 'retail') { m.schedule='OTC'; m.composition=''; m.strength=''; }
    if (!['OTC', 'H', 'H1', 'X'].includes(m.schedule)) fail('Invalid schedule');
    m.image = image;
    if (m.hsn && !/^\d{4,8}$/.test(m.hsn)) fail('HSN must contain 4–8 digits');
    if (m.barcode && s.medicines.some(x => x.barcode === m.barcode && x.id !== m.id)) fail('Barcode already exists');
    if (p.id) {
      const old = find(s.medicines, p.id, 'Medicine');
      if (s.batches.some(b => b.medicineId === old.id) && (old.stripSize !== m.stripSize || old.boxStrips !== m.boxStrips || (old.kind || 'medicine') !== m.kind || Products.baseUnit(old) !== m.baseUnit || Products.tracksExpiry(old) !== m.trackExpiry)) fail('Pack conversion, product type, base unit or expiry tracking cannot change after stock receipt; create a new product');
      Object.assign(old, m);
    } else s.medicines.push(m);
    return m;
  }
  party(s, p) {
    if (!['vendor', 'customer'].includes(p.type)) fail('Invalid party type');
    const rows = p.type === 'vendor' ? s.vendors : s.customers;
    const record = { id: p.id || id(), name: text(p.name, 'Name'), phone: text(p.phone, 'Phone', false), address: text(p.address, 'Address', false), gstin: text(p.gstin, 'GSTIN', false).toUpperCase(), drugLicense: text(p.drugLicense, 'Drug licence', false), opening: money(p.opening || 0, 'Opening balance') };
    if (p.type === 'customer') {
      const phone = record.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
      if (!/^\d{10}$/.test(phone)) fail('Customer mobile number must contain 10 digits (optional +91 prefix)');
      if (rows.some(c => c.id !== record.id && c.phone && c.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') === phone)) fail('Customer with this mobile already exists. Search and select that customer.');
      record.phone = phone;
    }
    if (record.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(record.gstin)) fail('Invalid GSTIN format');
    if (p.id) { const old = find(rows, p.id); if (old.opening !== record.opening) fail('Opening balance cannot be changed after creation'); Object.assign(old, record); } else rows.push(record);
    return record;
  }
  units(m, unit) { try { return Products.conversion(m,unit); } catch(e) { fail(e.message); } }
  number(s, prefix) {
    const d = today(); const year = +d.slice(0, 4) - (+d.slice(5, 7) < 4 ? 1 : 0);
    const fy = `${String(year).slice(2)}${String(year + 1).slice(2)}`;
    const key = `${prefix}-${fy}`; s.counters[key] = (s.counters[key] || 0) + 1;
    if (s.counters[key] > 999999) fail('Invoice sequence exhausted');
    return `${key}-${String(s.counters[key]).padStart(6, '0')}`;
  }
  mode(mode) { if (!['Cash', 'UPI', 'Card', 'Bank'].includes(mode)) fail('Invalid payment mode'); return mode; }
  lines(p) { if (!Array.isArray(p.items) || !p.items.length || p.items.length > 200) fail('Add 1–200 items'); return p.items; }
  purchase(s, p, user) {
    const vendor = find(s.vendors, p.vendorId, 'Vendor');
    if(vendor.archived)fail('Restore this archived account before using it');
    const invoice = text(p.invoice, 'Supplier invoice');
    if (related(s.purchases,'vendorId',vendor.id).some(x => x.vendorId === vendor.id && x.invoice.toLowerCase() === invoice.toLowerCase())) fail('Supplier invoice already entered');
    const doc = { id: id(), number: this.number(s, 'PUR'), invoice, vendorId: vendor.id, date: date(p.date || today()), actor: user.id, items: [], total: 0 };
    if (doc.date > today()) fail('Purchase date cannot be in the future');
    for (const line of this.lines(p)) {
      const m = find(s.medicines, line.medicineId, 'Medicine');
      const conversion = this.units(m, line.unit); const quantity = integer(line.quantity, 'Quantity', 1); const free = integer(line.free || 0, 'Free quantity');
      const units = (quantity + free) * conversion; const exp = line.expiry ? expiry(line.expiry) : Products.tracksExpiry(m) ? expiry(line.expiry) : '';
      if (!Number.isSafeInteger(units) || units > 1e9) fail('Purchase quantity is too large');
      const batchNo = line.batch ? text(line.batch, 'Batch') : Products.isMedicine(m) ? text(line.batch,'Batch') : `LOT-${doc.number}-${doc.items.length+1}`;
      if (s.batches.some(x => x.medicineId === m.id && x.batch.toLowerCase() === batchNo.toLowerCase() && x.expiry !== exp)) fail('Same batch has a different expiry date');
      const mrp = money(line.mrp, 'MRP per purchase unit') / conversion;
      const rate = money(line.rate, 'Purchase rate');
      const discount = num(line.discount || 0, 'Discount', 0, 100); const gst = num(line.gst ?? m.gst, 'GST', 0, 40);
      const taxable = Math.round(quantity * rate * (1 - discount / 100)); const tax = Math.round(taxable * gst / 100);
      if (rate <= 0 || mrp <= 0) fail('Purchase rate and MRP must be positive');
      if (mrp * units < taxable + tax) fail('Purchase cost exceeds MRP');
      const b = { id: id(), medicineId: m.id, purchaseId: doc.id, vendorId: vendor.id, batch: batchNo, expiry: exp, quantity: units, received: units, cost: taxable / units, mrp, gst, created: stamp() };
      s.batches.push(b);
      doc.items.push({ batchId: b.id, medicineId: m.id, name: m.name, baseUnit:Products.baseUnit(m), unitLabel:Products.label(m,line.unit), batch: b.batch, expiry: exp, units, unit: line.unit, quantity, free, conversion, rate, discount, gst, taxable, tax, total: taxable + tax, returned: 0 });
      doc.total += taxable + tax;
    }
    num(doc.total, 'Purchase total', 0, 1e12);
    const paid = money(p.paid || 0, 'Paid amount'); if (paid > doc.total) fail('Payment exceeds purchase total');
    if (paid) s.payments.push({ id: id(), documentId: doc.id, partyId: vendor.id, partyType: 'vendor', direction: 'out', amount: paid, mode: this.mode(p.mode), reference: text(p.reference, 'Reference', false), date: doc.date, at: stamp(), actor: user.id });
    s.purchases.push(doc); return doc;
  }
  sale(s, p, user) {
    if (!s.settings.address || !s.settings.drugLicense) fail('Complete store address and drug licence in Settings first');
    let customer = p.customerId ? find(s.customers, p.customerId, 'Customer') : null;
    if(customer?.archived)fail('Restore this archived account before using it');
    if (!customer && p.checkoutCustomer) {
      const name = text(p.checkoutCustomer.name, 'Customer name');
      const phone = text(p.checkoutCustomer.phone, 'Customer mobile number');
      const digits = value => value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
      if (phone && s.customers.some(c => c.phone && digits(c.phone) === digits(phone))) fail('Customer with this phone already exists. Search and select that customer.');
      customer = this.party(s, { type:'customer', name, phone, opening:0 });
    }
    const doc = { id: id(), number: this.number(s, s.settings.invoicePrefix), date: today(), at: stamp(), actor: user.id, cashier: user.name, customerId: customer?.id || '', customer: customer ? { ...customer } : { name: 'Walk-in customer' }, store: { ...s.settings }, stateCode: text(p.stateCode || s.settings.stateCode, 'Place of supply'), items: [], taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0, prescription: null };
    if (!/^\d{2}$/.test(doc.stateCode) || +doc.stateCode < 1 || +doc.stateCode > 38) fail('Invalid place of supply');
    const inter = doc.stateCode !== s.settings.stateCode;
    for (const line of this.lines(p)) {
      const m = find(s.medicines, line.medicineId, 'Medicine'); if (!m.active) fail(`${m.name} is inactive`);
      if (m.schedule === 'X') fail('Schedule X sales are disabled pending a dedicated controlled-drug workflow');
      if (m.schedule !== 'OTC') {
        if (!p.prescription?.patient || !p.prescription?.doctor || !p.prescription?.address || !p.prescription?.reference) fail('Prescription patient, prescriber, address and reference are required');
        doc.prescription = { patient: text(p.prescription.patient, 'Patient'), doctor: text(p.prescription.doctor, 'Prescriber'), address: text(p.prescription.address, 'Prescriber address'), reference: text(p.prescription.reference, 'Prescription reference') };
      }
      if (s.settings.gstRegistered && !m.hsn) fail(`Set HSN for ${m.name}`);
      let remaining = integer(line.quantity, 'Quantity', 1) * this.units(m, line.unit);
      const discount = num(line.discount || 0, 'Discount', 0, Configuration.preferences(s.settings).maxDiscountPercent);
      const batches = s.batches.filter(b => b.medicineId === m.id && b.quantity > 0 && Products.validBatch(b,today()) && (!line.batchId || b.id === line.batchId)).sort(Products.compareBatches);
      for (const b of batches) {
        if (!remaining) break;
        const units = Math.min(remaining, b.quantity);
        const gross = Math.round(units * b.mrp); const total = Math.round(gross * (1 - discount / 100));
        const gst = s.settings.gstRegistered ? b.gst : 0;
        const taxable = Math.round(total * 100 / (100 + gst)); const tax = total - taxable;
        const cgst = inter ? 0 : Math.floor(tax / 2); const sgst = inter ? 0 : tax - cgst; const igst = inter ? tax : 0;
        doc.items.push({ id: id(), medicineId: m.id, name: m.name, composition: m.composition, hsn: m.hsn, schedule: m.schedule, kind:m.kind || 'medicine', category:m.category || 'Medicines', baseUnit:Products.baseUnit(m), unitLabel:Products.label(m,line.unit), batchId: b.id, batch: b.batch, expiry: b.expiry, units, saleUnit: line.unit, conversion: this.units(m, line.unit), mrp: b.mrp, discount, gst, taxable, cgst, sgst, igst, total, cost: b.cost * units, returned: 0 });
        b.quantity -= units; remaining -= units;
        doc.taxable += taxable; doc.cgst += cgst; doc.sgst += sgst; doc.igst += igst; doc.total += total;
      }
      if (remaining) fail(`Insufficient unexpired stock for ${m.name}`);
    }
    num(doc.total, 'Sale total', 0, 1e12);
    const unrounded = doc.total; doc.total = Configuration.preferences(s.settings).rounding==='none' ? doc.total : Math.round(doc.total / 100) * 100; doc.roundOff = doc.total - unrounded;
    if (p.paymentMode) {
      if (p.paymentMode !== 'Credit') this.mode(p.paymentMode);
      if (!customer) fail('Customer name is required for checkout');
      p = { ...p, payments: p.paymentMode === 'Credit' || !doc.total ? [] : [{ mode:p.paymentMode, amount:doc.total / 100, reference:p.reference }] };
    }
    let paid = 0; doc.paymentDetails=[];
    if (!Array.isArray(p.payments)) fail('Payments must be a list');
    for (const pay of p.payments) {
      const amount = money(pay.amount); if (amount <= 0) fail('Payment must be positive'); paid += amount;
      const payment={ id: id(), documentId: doc.id, partyType: 'customer', partyId: customer?.id || '', direction: 'in', amount, mode: this.mode(pay.mode), reference: text(pay.reference, 'Reference', false), date: doc.date, at: stamp(), actor: user.id };
      s.payments.push(payment); doc.paymentDetails.push({mode:payment.mode,amount:payment.amount,reference:payment.reference});
    }
    if (paid < doc.total && !Configuration.preferences(s.settings).allowCredit) fail('Credit sales are disabled in store settings');
    if (paid > doc.total) fail('Payment exceeds bill total; enter amount collected excluding change');
    if (paid < doc.total && !customer) fail('Select a customer for credit/udhaar sale');
    doc.paid = paid; doc.due = doc.total - paid;
    if (p.holdId) s.holds = s.holds.filter(x => x.id !== p.holdId);
    s.sales.push(doc); return doc;
  }
  balance(s, type, partyId) {
    const party = find(type === 'vendor' ? s.vendors : s.customers, partyId);
    const docs = related(type === 'vendor' ? s.purchases : s.sales,type === 'vendor' ? 'vendorId' : 'customerId',partyId);
    let balance = party.opening + docs.filter(x => (type === 'vendor' ? x.vendorId : x.customerId) === partyId).reduce((a, x) => a + x.total, 0);
    balance -= related(s.returns,'partyId',partyId).filter(x => x.type === (type === 'vendor' ? 'purchase' : 'sale') && x.partyId === partyId).reduce((a, x) => a + x.total, 0);
    balance -= related(s.payments,'partyId',partyId).filter(x => x.partyType === type && x.partyId === partyId).reduce((a, x) => a + (x.direction === (type === 'vendor' ? 'out' : 'in') ? x.amount : -x.amount), 0);
    return balance;
  }
  payment(s, p, user) {
    if (!['vendor', 'customer'].includes(p.partyType)) fail('Invalid party type');
    const amount = money(p.amount); const balance = this.balance(s, p.partyType, p.partyId);
    if (!amount || amount > Math.abs(balance)) fail('Amount exceeds outstanding balance');
    const normal = p.partyType === 'vendor' ? 'out' : 'in';
    const entry = { id: id(), partyId: p.partyId, partyType: p.partyType, direction: balance > 0 ? normal : normal === 'in' ? 'out' : 'in', amount, mode: this.mode(p.mode), reference: text(p.reference, 'Reference', false), date: today(), at: stamp(), actor: user.id };
    s.payments.push(entry); return entry;
  }
  returnGoods(s, p, user) {
    if (!['sale', 'purchase'].includes(p.type)) fail('Invalid return type');
    const original = find(p.type === 'sale' ? s.sales : s.purchases, p.documentId, 'Invoice');
    const doc = { id: id(), number: this.number(s, p.type === 'sale' ? 'SR' : 'PR'), documentId: original.id, originalNumber: original.number, originalDate: original.date, store: original.store || { ...s.settings }, customer: original.customer || null, type: p.type, partyId: p.type === 'sale' ? original.customerId : original.vendorId, actor: user.id, date: today(), reason: text(p.reason, 'Return reason'), items: [], total: 0 };
    for (const line of this.lines(p)) {
      const old = original.items.find(x => p.type === 'sale' ? x.id === line.lineId : x.batchId === line.lineId) || fail('Invoice item not found');
      const units = integer(line.units, 'Return units', 1);
      if (units > old.units - old.returned) fail('Return exceeds remaining invoice quantity');
      const batch = find(s.batches, old.batchId, 'Batch');
      if (p.type === 'purchase' && units > batch.quantity) fail('Not enough batch stock for return');
      const invoiceLineTotal = original.items.reduce((a, x) => a + x.total, 0);
      const allocated = invoiceLineTotal ? old.total * original.total / invoiceLineTotal : 0;
      const total = Math.round(allocated * (old.returned + units) / old.units) - Math.round(allocated * old.returned / old.units);
      old.returned += units;
      if (p.type === 'purchase') batch.quantity -= units;
      else if (p.restock === true && Products.validBatch(batch,today())) batch.quantity += units;
      const fraction = units / old.units;
      doc.items.push({ name: old.name, baseUnit:old.baseUnit || 'tablet', hsn: old.hsn || '', gst: old.gst, batch: old.batch, expiry: old.expiry, taxable: Math.round(old.taxable * fraction), cgst: Math.round((old.cgst || 0) * fraction), sgst: Math.round((old.sgst || 0) * fraction), igst: Math.round((old.igst || 0) * fraction), originalLineId: old.id || old.batchId, batchId: batch.id, units, total, cost: p.type === 'sale' ? old.cost * fraction : 0, restocked: p.type === 'sale' && p.restock === true && Products.validBatch(batch,today()) }); doc.total += total;
    }
    if (original.items.every(x => x.returned === x.units)) {
      const prior = related(s.returns,'documentId',original.id).filter(r => r.documentId === original.id).reduce((a, r) => a + r.total, 0);
      const adjustment = original.total - prior - doc.total;
      doc.items.at(-1).total += adjustment; doc.total += adjustment;
    }
    s.returns.push(doc);
    // Walk-in refunds must be settled immediately; named party returns become ledger credit.
    if (p.type === 'sale' && !doc.partyId && doc.total) s.payments.push({ id: id(), documentId: doc.id, partyType: 'customer', partyId: '', direction: 'out', amount: doc.total, mode: this.mode(p.mode), reference: '', date: today(), at: stamp(), actor: user.id });
    return doc;
  }
  closing(s, p, user) {
    const day = today();
    if (s.closings.some(x => x.date === day && x.actor === user.id && !x.reopened)) fail('Already closed today');
    const opening = money(p.opening); const counted = money(p.counted);
    const cash = s.payments.filter(x => x.date === day && x.actor === user.id && x.mode === 'Cash').reduce((a, x) => a + (x.direction === 'in' ? x.amount : -x.amount), 0);
    const expenses = s.expenses.filter(x => x.date === day && x.actor === user.id && x.mode === 'Cash').reduce((a, x) => a + x.amount, 0);
    const expected = opening + cash - expenses;
    const closing = { id: id(), actor: user.id, date: day, opening, counted, expected, difference: counted - expected, note: text(p.note, 'Note', false) };
    s.closings.push(closing); return closing;
  }
  backup(directory,prefix='backup') {
    if(!['backup','auto-backup'].includes(prefix))fail('Invalid backup prefix');
    fs.mkdirSync(directory, { recursive: true });
    this.db.exec('PRAGMA wal_checkpoint(FULL)');
    this.db.exec('BEGIN DEFERRED');
    let payload,images;
    try { payload=JSON.stringify(this.read());
    images = this.db.prepare('SELECT id,mime,bytes FROM images').all().map(x => ({ id: x.id, data: `data:${x.mime};base64,${Buffer.from(x.bytes).toString('base64')}` }));
    this.db.exec('COMMIT'); } catch(e){this.db.exec('ROLLBACK');throw e;}
    const envelope = JSON.stringify({ format: 'pharmaspot-india-v1', sha256: crypto.createHash('sha256').update(payload).digest('hex'), payload, images });
    const filename = path.join(directory, `${prefix}-${stamp().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}.json`);
    fs.writeFileSync(filename, envelope, { mode: 0o600, flag: 'wx' }); return filename;
  }
  restore(envelope) {
    const pack = JSON.parse(envelope);
    if (pack.format !== 'pharmaspot-india-v1' || crypto.createHash('sha256').update(pack.payload || '').digest('hex') !== pack.sha256) fail('Backup integrity check failed');
    const data = JSON.parse(pack.payload);
    data.adjustments ||= [];
    if (data.version !== 1 || !data.users?.some(x => x.role === 'admin' && x.active)) fail('Invalid backup');
    for (const key of Object.keys(initial())) if (!(key in data)) fail(`Backup missing ${key}`);
    for (const key of ['users', 'medicines', 'batches', 'vendors', 'customers', 'purchases', 'sales', 'returns', 'payments', 'expenses', 'closings', 'holds', 'adjustments', 'audit']) if (!Array.isArray(data[key])) fail(`Invalid backup collection: ${key}`);
    for (const u of data.users) if (!roles[u.role] || !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(u.hash || '') || !u.id || !u.username) fail('Invalid backup user');
    for (const b of data.batches) if (!Number.isInteger(b.quantity) || b.quantity < 0 || !Number.isFinite(b.cost) || b.cost < 0 || !Number.isFinite(b.mrp) || b.mrp <= 0) fail('Invalid backup stock');
    if (pack.images !== undefined && (!Array.isArray(pack.images) || pack.images.length > 10000)) fail('Invalid backup images');
    const images = (pack.images || []).map(x => { const decoded = decodeImage(x.data); if (decoded.id !== x.id) fail('Image integrity check failed'); return decoded; });
    const imageIds = new Set(images.map(x => x.id));
    for (const ref of [data.settings.logo, ...data.medicines.map(m => m.image), ...data.sales.map(x => x.store?.logo), ...data.returns.map(x => x.store?.logo)]) if (ref && !imageIds.has(ref)) fail('Backup is missing a referenced image');
    this.transaction(s => { this.db.exec('DELETE FROM images'); for (const image of images) this.db.prepare('INSERT OR IGNORE INTO images VALUES (?,?,?)').run(image.id, image.mime, image.bytes); for (const key of Object.keys(s)) delete s[key]; Object.assign(s, data); });
  }
  close() { this.db.close(); }
}
module.exports = { Store, today, expiry, permit, roles };
