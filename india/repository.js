'use strict';
const fs=require('node:fs');
const collections=['users','medicines','batches','vendors','customers','purchases','sales','returns','payments','expenses','closings','holds','adjustments','audit'];
const clone=value=>JSON.parse(JSON.stringify(value));
class Repository {
  constructor(db,filename,defaults) {
    this.db=db;this.defaults=defaults;
    db.exec(`CREATE TABLE IF NOT EXISTS storage_meta(key TEXT PRIMARY KEY,body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS records(collection TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,date TEXT NOT NULL DEFAULT '',at TEXT NOT NULL DEFAULT '',ref TEXT NOT NULL DEFAULT '',party TEXT NOT NULL DEFAULT '',actor TEXT NOT NULL DEFAULT '',mode TEXT NOT NULL DEFAULT '',direction TEXT NOT NULL DEFAULT '',parent TEXT NOT NULL DEFAULT '',search TEXT NOT NULL DEFAULT '',PRIMARY KEY(collection,id));
      CREATE INDEX IF NOT EXISTS records_date ON records(collection,date DESC,at DESC);
      CREATE INDEX IF NOT EXISTS records_ref ON records(collection,ref);
      CREATE INDEX IF NOT EXISTS records_party ON records(collection,party,date);
      CREATE INDEX IF NOT EXISTS records_actor ON records(collection,actor,date);
      CREATE INDEX IF NOT EXISTS records_parent ON records(collection,parent);
      CREATE INDEX IF NOT EXISTS records_external_ref ON records(collection,lower(json_extract(body,'$.invoice')));
      CREATE TABLE IF NOT EXISTS request_keys(key TEXT PRIMARY KEY,body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS counters(key TEXT PRIMARY KEY,body TEXT NOT NULL);`);
    this.put=db.prepare('INSERT INTO records(collection,id,body,date,at,ref,party,actor,mode,direction,parent,search) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(collection,id) DO UPDATE SET body=excluded.body,date=excluded.date,at=excluded.at,ref=excluded.ref,party=excluded.party,actor=excluded.actor,mode=excluded.mode,direction=excluded.direction,parent=excluded.parent,search=excluded.search');
    if(!this.meta('schema')) {
      const legacy=JSON.parse(db.prepare('SELECT payload FROM state WHERE id=1').get().payload);
      if(filename!==':memory:' && legacy.users.length) {
        const safety=`${filename}.before-record-storage-${Date.now()}.bak`;
        db.exec(`VACUUM INTO '${safety.replace(/'/g,"''")}'`);
      }
      db.exec('BEGIN IMMEDIATE');
      try {this.replace(legacy);this.setMeta('schema',2);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
    }
  }
  meta(key){const row=this.db.prepare('SELECT body FROM storage_meta WHERE key=?').get(key);return row?JSON.parse(row.body):undefined;}
  setMeta(key,value){this.db.prepare('INSERT INTO storage_meta VALUES (?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body').run(key,JSON.stringify(value));}
  write(collection,row) {
    const search=[row.name,row.number,row.originalNumber,row.cashier,row.invoice,row.barcode,row.phone,row.category,row.composition,row.customer?.name,row.customer?.phone,row.reference,row.reason,row.batch,row.mode,row.direction,row.username,...(row.items||[]).flatMap(i=>[i.name,i.batch])].filter(Boolean).join(' ').toLowerCase();
    this.put.run(collection,row.id,JSON.stringify(row),String(row.date||'').slice(0,10),row.at||row.created||'',String(row.number||row.barcode||row.username||'').toLowerCase(),row.partyId||row.customerId||row.vendorId||row.medicineId||'',row.actor||'',row.mode||'',row.direction||'',row.documentId||row.purchaseId||'',search);
  }
  all(collection){return this.db.prepare('SELECT body FROM records WHERE collection=? ORDER BY rowid').all(collection).map(r=>JSON.parse(r.body));}
  byId(collection,id){const row=this.db.prepare('SELECT body FROM records WHERE collection=? AND id=?').get(collection,id);return row?JSON.parse(row.body):undefined;}
  count(collection){return this.db.prepare('SELECT count(*) AS n FROM records WHERE collection=?').get(collection).n;}
  query(collection,options={}) {
    if(!collections.includes(collection))throw new Error('Unknown collection');
    const args=[collection],where=['r.collection=?'];
    if(options.id){where.push('r.id=?');args.push(options.id);}
    for(const [field,column]of[['from','date>='],['to','date<='],['cashierId','actor='],['vendorId','party='],['partyId','party='],['parent','parent=']])if(options[field]){where.push('r.'+column+'?');args.push(options[field]);}
    if(options.customerOnly){where.push("json_extract(r.body,'$.partyType')='customer'");}
    const queryText=String(options.q||'').toLowerCase().trim();
    const exact=queryText&&this.db.prepare('SELECT 1 FROM records WHERE collection=? AND ref=? LIMIT 1').get(collection,queryText);
    if(exact){where.push('r.ref=?');args.push(queryText);}
    for(const word of String(exact?'':options.q||'').toLowerCase().trim().split(/\s+/).filter(Boolean).slice(0,10)){
      const pattern='%'+word.replace(/[\\%_]/g,'\\$&')+'%';
      if(['sales','purchases','returns','payments'].includes(collection)){
        const partyCollection=collection==='purchases'?"'vendors'":collection==='sales'?"'customers'":collection==='returns'?"CASE json_extract(r.body,'$.type') WHEN 'purchase' THEN 'vendors' ELSE 'customers' END":"CASE json_extract(r.body,'$.partyType') WHEN 'vendor' THEN 'vendors' ELSE 'customers' END";
        where.push(`(r.search LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM records p WHERE p.collection=${partyCollection} AND p.id=r.party AND p.search LIKE ? ESCAPE '\\'))`);args.push(pattern,pattern);
      }else {where.push("r.search LIKE ? ESCAPE '\\'");args.push(pattern);}
    }
    if(options.type){where.push(collection==='returns'?"json_extract(r.body,'$.type')=?":'r.direction=?');args.push(options.type);}
    if(options.mode){
      if(collection==='sales'||collection==='purchases'){where.push("EXISTS (SELECT 1 FROM records p WHERE p.collection='payments' AND p.parent=r.id AND p.mode=?)");args.push(options.mode);}
      else {where.push('r.mode=?');args.push(options.mode);}
    }
    const paid=collection==='sales'?"COALESCE(json_extract(r.body,'$.paid'),0)":"COALESCE((SELECT SUM(CAST(json_extract(p.body,'$.amount') AS REAL)) FROM records p WHERE p.collection='payments' AND p.parent=r.id AND p.direction='out'),0)";
    if(['sales','purchases'].includes(collection)&&options.status){const total="CAST(json_extract(r.body,'$.total') AS REAL)";if(options.status==='cancelled')where.push("COALESCE(json_extract(r.body,'$.cancelled'),0)=1");else{where.push("COALESCE(json_extract(r.body,'$.cancelled'),0)=0");where.push(options.status==='paid'?`${paid}>=${total}`:options.status==='partial'?`${paid}>0 AND ${paid}<${total}`:`${paid}=0`);}}
    const sqlWhere=where.join(' AND '),sort={date:'r.date',name:'r.ref',amount:"COALESCE(json_extract(r.body,'$.total'),json_extract(r.body,'$.amount'),0)"}[options.sort]||'r.date',direction=options.order==='asc'?'ASC':'DESC';
    const total=this.db.prepare(`SELECT count(*) AS n FROM records r WHERE ${sqlWhere}`).get(...args).n;
    const size=Math.max(1,Math.min(options.all?100000:100,Number(options.size)||25)),pages=Math.max(1,Math.ceil(total/size)),page=Math.max(1,Math.min(pages,Number(options.page)||1));
    const rows=this.db.prepare(`SELECT r.body FROM records r WHERE ${sqlWhere} ORDER BY ${sort} ${direction},r.at ${direction},r.rowid ${direction} LIMIT ? OFFSET ?`).all(...args,size,(page-1)*size).map(r=>JSON.parse(r.body));
    return {rows,total,size,page,pages};
  }
  where(collection,field,value){
    const column={customerId:'party',vendorId:'party',partyId:'party',medicineId:'party',documentId:'parent',actor:'actor'}[field];
    if(!column)throw new Error('Unsupported indexed field');
    return this.db.prepare(`SELECT body FROM records WHERE collection=? AND ${column}=? ORDER BY rowid`).all(collection,value).map(r=>JSON.parse(r.body));
  }
  read(){const s=clone(this.defaults());for(const key of ['version','settings'])s[key]=this.meta(key)??s[key];for(const c of collections)s[c]=this.all(c);for(const table of ['request_keys','counters'])s[table==='request_keys'?'keys':table]=Object.fromEntries(this.db.prepare(`SELECT key,body FROM ${table}`).all().map(r=>[r.key,JSON.parse(r.body)]));return s;}
  replace(s){
    this.db.exec('DELETE FROM records; DELETE FROM request_keys; DELETE FROM counters;');
    for(const c of collections)for(const row of s[c]||[])this.write(c,row);
    this.setMeta('revision',(this.meta('revision')||0)+1);
    this.setMeta('version',s.version);this.setMeta('settings',s.settings);
    for(const [table,key]of[['request_keys','keys'],['counters','counters']]){const put=this.db.prepare(`INSERT INTO ${table} VALUES (?,?)`);for(const [id,body]of Object.entries(s[key]||{}))put.run(id,JSON.stringify(body));}
  }
  mutable() {
    const touched=new Map(), originals=new Map(), removed=new Set(), replaced=new Map();
    const repo=this;
    const remember=(collection,row)=>{if(!row)return row;const key=collection+'|'+row.id;if(touched.has(key))return touched.get(key);touched.set(key,row);originals.set(key,JSON.stringify(row));return row;};
    const arrays={};
    function array(collection){
      let loaded;
      const localRows=()=>[...touched.entries()].filter(([key])=>key.startsWith(collection+'|')).map(([,row])=>row);
      const merge=rows=>{const result=new Map(rows.map(r=>[r.id,remember(collection,r)]));for(const row of localRows())result.set(row.id,row);return [...result.values()];};
      const load=()=>loaded ||= merge(repo.all(collection));
      const target=[];
      return new Proxy(target,{
        get(_target,key){
          if(key==='byId')return id=>touched.get(collection+'|'+id)||remember(collection,repo.byId(collection,id));
          if(key==='where')return(field,value)=>merge(repo.where(collection,field,value)).filter(r=>r[field]===value);
          if(key==='push')return(...rows)=>{for(const row of rows){const id=collection+'|'+row.id;touched.set(id,row);if(loaded)loaded.push(row);}return loaded?loaded.length:repo.count(collection)+rows.length;};
          if(key===Symbol.iterator)return load()[Symbol.iterator].bind(load());
          if(key==='length')return load().length;
          const value=load()[key];return typeof value==='function'?value.bind(load()):value;
        },
        set(_target,key,value){load()[key]=value;replaced.set(collection,loaded);return true;}
      });
    }
    const dictionaries={};
    function dictionary(table){
      const values={},before={};let allLoaded=false;
      const get=key=>{if(!(key in values)){const row=repo.db.prepare(`SELECT body FROM ${table} WHERE key=?`).get(key);values[key]=row?JSON.parse(row.body):undefined;before[key]=row?.body;}return values[key];};
      const proxy=new Proxy(values,{get(_target,key){if(typeof key!=='string')return undefined;return get(key);},set(_target,key,value){get(key);values[key]=value;return true;},ownKeys(){if(!allLoaded){for(const r of repo.db.prepare(`SELECT key,body FROM ${table}`).all())get(r.key);allLoaded=true;}return Reflect.ownKeys(values);},getOwnPropertyDescriptor(){return {enumerable:true,configurable:true};}});
      dictionaries[table]={values,before};return proxy;
    }
    const data={version:repo.meta('version'),settings:repo.meta('settings'),keys:dictionary('request_keys'),counters:dictionary('counters')};
    for(const c of collections){arrays[c]=array(c);data[c]=arrays[c];}
    const beforeSettings=JSON.stringify(data.settings);
    const state=new Proxy(data,{set(target,key,value){if(collections.includes(key))replaced.set(key,value);target[key]=value;return true;},deleteProperty(target,key){removed.add(key);delete target[key];return true;}});
    const commit=()=>{
      if(removed.size){repo.replace(state);return;}
      repo.setMeta('revision',(repo.meta('revision')||0)+1);
      if(JSON.stringify(data.settings)!==beforeSettings)repo.setMeta('settings',data.settings);
      for(const [c,rows]of replaced){repo.db.prepare('DELETE FROM records WHERE collection=?').run(c);for(const row of rows)repo.write(c,row);}
      for(const [key,row]of touched){const collection=key.slice(0,key.indexOf('|'));if(!replaced.has(collection)&&JSON.stringify(row)!==originals.get(key))repo.write(collection,row);}
      for(const [table,tracked]of Object.entries(dictionaries)){const put=repo.db.prepare(`INSERT INTO ${table} VALUES (?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body`);for(const [key,value]of Object.entries(tracked.values)){if(value!==undefined && JSON.stringify(value)!==tracked.before[key])put.run(key,JSON.stringify(value));}}
    };
    return {state,commit};
  }
}
module.exports={Repository,collections};
