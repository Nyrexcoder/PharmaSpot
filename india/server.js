'use strict';
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { Store, today } = require('./store');
const Maintenance=require('./maintenance');
const Analytics=require('./analytics');
const Runtime=require('./runtime-config');
const {Licensing}=require('./licensing');
const appVersion=require('./package.json').version;

function createServer({ dataDir = Runtime.dataDirectory(), host = '127.0.0.1', tls, licensing } = {}) {
  if (host !== '127.0.0.1' && !tls) throw new Error('LAN binding requires TLS certificate and key. Localhost works without TLS.');
  const store = new Store(path.join(dataDir, 'store.sqlite'));
  const licence=licensing||new Licensing();
  const sessions = new (require('./sessions').Sessions)(dataDir); const attempts = new Map();
  const publicDir = path.join(__dirname, 'public');
  const send = (res, status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(value)); };
  const backupDir = path.join(dataDir, 'backups');
  function scheduledBackup() { return Maintenance.automaticBackup(store,dataDir); }
  scheduledBackup();
  const timer = setInterval(() => { try { if(!licence.status().active)sessions.clear();scheduledBackup(); } catch (e) { sessions.clear();console.error('Maintenance failed:', e.message); } }, 60_000);
  timer.unref();
  const handler = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const address = req.headers.host || '';
      const allowedHosts = new Set([`127.0.0.1:${server.address()?.port}`, `localhost:${server.address()?.port}`]);
      if (host !== '127.0.0.1') allowedHosts.add(`${host}:${server.address()?.port}`);
      if (!allowedHosts.has(address)) return send(res, 403, { error: 'Unrecognized host' });
      const protocol = tls ? 'https' : 'http';
      if (req.headers.origin && req.headers.origin !== `${protocol}://${address}`) return send(res, 403, { error: 'Cross-origin requests blocked' });
      if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'Cross-site requests blocked' });
      const url = new URL(req.url, `http://${address}`);
      let body = {};
      if (req.method === 'POST') {
        if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'JSON required' });
        const chunks = []; let size = 0;
        const maxBytes = url.pathname === '/api/restore' ? 100_000_000 : 10_000_000;
        for await (const chunk of req) { size += chunk.length; if (size > maxBytes) throw Object.assign(new Error('Request too large'), { status: 413 }); chunks.push(chunk); }
        try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
      }
      const cookie = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('pharma_session='))?.slice(15);
      const session = sessions.get(cookie);
      let user = null;
      if (session && session.expires > Date.now()) {
        const found = store.account(session.userId);
        if (found?.active && found.hash === session.passwordHash) { const { hash, ...safe } = found; user = safe; }
      } else if (cookie) sessions.delete(cookie);
      if(url.pathname==='/api/password-reset'&&req.method==='POST'){
        const bucket='password-reset:'+req.socket.remoteAddress,now=Date.now();
        let limit=attempts.get(bucket);if(!limit||limit.until<=now)limit={count:0,until:now+15*60_000};
        if(limit.count>=5){res.setHeader('Retry-After',String(Math.ceil((limit.until-now)/1000)));return send(res,429,{error:'Too many password reset attempts. Try again after 15 minutes.'});}
        limit.count++;attempts.set(bucket,limit);
        // A trial or merely knowing the displayed licence number cannot authorize recovery.
        const verified=licence.verifyPasswordRecovery(body.key);
        if(typeof body.password!=='string'||body.password!==body.confirmPassword)return send(res,400,{error:'New password and confirmation must match.'});
        const recovered=store.resetPassword(body.username,body.password,verified.licenseId);
        sessions.forgetUser(recovered.id);
        if(session?.userId===recovered.id)res.setHeader('Set-Cookie',`pharma_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${tls?'; Secure':''}`);
        return send(res,200,{ok:true});
      }
      if(url.pathname.startsWith('/api/')){
        if(url.pathname==='/api/licence'&&req.method==='POST')return send(res,200,{licence:licence.activate(body.key)});
        const entitlement=licence.status();
        if(!entitlement.active){sessions.clear();user=null;}
        if(url.pathname==='/api/status'&&req.method==='GET')return send(res,200,{configured:!!store.configured(),user,licence:entitlement,appVersion,portalUrl:require('./public/portal-link').origin(store.repository.meta('settings')?.portalUrl || process.env.PHARMA_PORTAL_URL),language:user?.language||store.repository.meta('settings').language||'en'});
        if(!entitlement.active)return send(res,403,{code:'LICENCE_REQUIRED',error:entitlement.message,licence:entitlement});
      }
      if (url.pathname === '/api/setup' && req.method === 'POST') return send(res, 201, store.setup(body));
      if (url.pathname === '/api/login' && req.method === 'POST') {
        const remote = req.socket.remoteAddress; const now = Date.now();
        const limit = attempts.get(remote) || { count: 0, until: now + 15 * 60_000 };
        if (limit.until < now) { limit.count = 0; limit.until = now + 15 * 60_000; }
        if (limit.count >= 10) return send(res, 429, { error: 'Too many login attempts. Try again after 15 minutes.' });
        limit.count++; attempts.set(remote, limit);
        const loggedIn = store.login(body.username, body.password); attempts.delete(remote);
        const token = crypto.randomBytes(32).toString('hex');
        const csrf = crypto.randomBytes(24).toString('hex');
        const remember=!!loggedIn.keepSignedIn,seconds=remember?90*86400:8*3600;
        sessions.set(token, { userId: loggedIn.id, passwordHash: store.account(loggedIn.id).hash, csrf, remember, expires: now + seconds * 1000 });
        res.setHeader('Set-Cookie', `pharma_session=${token}; HttpOnly; SameSite=Strict; Path=/${remember?'; Max-Age='+seconds:''}${tls ? '; Secure' : ''}`);
        return send(res, 200, { user: loggedIn, csrf });
      }
      if (url.pathname.startsWith('/api/')) {
        if (!user) return send(res, 401, { error: 'Please sign in' });
        if (req.method === 'POST' && req.headers['x-csrf-token'] !== session.csrf) return send(res, 403, { error: 'Session verification failed; sign in again' });
        if (url.pathname === '/api/session') return send(res, 200, { user, csrf: session.csrf });
        if(url.pathname==='/api/session-preference'&&req.method==='POST'){
          const result=store.act(user,'session-preference',{enabled:body.enabled});
          sessions.forgetUser(user.id);const seconds=body.enabled?90*86400:8*3600;
          sessions.set(cookie,{...session,remember:body.enabled,expires:Date.now()+seconds*1000});
          res.setHeader('Set-Cookie',`pharma_session=${cookie}; HttpOnly; SameSite=Strict; Path=/${body.enabled?'; Max-Age='+seconds:''}${tls?'; Secure':''}`);
          return send(res,200,result);
        }
        if (url.pathname === '/api/state' && req.method === 'GET') return send(res, 200, store.snapshot(user,url.searchParams.get('recent')==='1'));
        if(url.pathname==='/api/records' && req.method==='GET'){
          const view=url.searchParams.get('view');if(!['sales','purchases','returns','payments'].includes(view))return send(res,400,{error:'Invalid register'});
          if(user.role==='cashier'&&['purchases','returns'].includes(view))return send(res,403,{error:'Manager access required'});
          const options=Object.fromEntries(url.searchParams);options.all=options.all==='1';options.customerOnly=user.role==='cashier'&&view==='payments';
          const result=store.repository.query(view,options);
          for(const doc of result.rows){if(view==='sales'||view==='purchases'){const paid=store.repository.where('payments','documentId',doc.id).filter(p=>p.direction===(view==='sales'?'in':'out'));doc.modes=paid.map(p=>p.mode);doc.paymentDetails=doc.paymentDetails||paid.map(p=>({mode:p.mode,amount:p.amount,reference:p.reference||''}));doc.status=doc.cancelled?'cancelled':(view==='sales'?doc.paid:paid.reduce((n,p)=>n+p.amount,0))>=doc.total?'paid':(view==='sales'?doc.paid:paid.reduce((n,p)=>n+p.amount,0))?'partial':'credit';}if(user.role==='cashier'&&doc.items)doc.items=doc.items.map(({cost,...line})=>line);}
          return send(res,200,result);
        }
        if(url.pathname==='/api/invoices'&&req.method==='GET'){
          const type=url.searchParams.get('type')==='purchase'?'purchase':'sale';if(user.role==='cashier'&&type==='purchase')return send(res,403,{error:'Manager access required'});
          let q=url.searchParams.get('q')||'';if(/^[+\d\s()-]+$/.test(q))q=q.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
          const result=store.repository.query(type==='sale'?'sales':'purchases',{q,size:12,sort:'date',order:'desc'});
          if(user.role==='cashier')result.rows=result.rows.map(d=>({...d,items:d.items.map(({cost,...line})=>line)}));
          return send(res,200,result);
        }
        if(url.pathname==='/api/ledger'&&req.method==='GET'){
          const type=url.searchParams.get('type')==='vendor'?'vendor':'customer',id=url.searchParams.get('id');if(user.role==='cashier'&&type==='vendor')return send(res,403,{error:'Customer accounts only'});
          const party=store.repository.byId(type==='vendor'?'vendors':'customers',id);if(!party)return send(res,404,{error:'Account not found'});
          const docs=store.repository.where(type==='vendor'?'purchases':'sales',type==='vendor'?'vendorId':'customerId',id),returns=store.repository.where('returns','partyId',id).filter(r=>r.type===(type==='vendor'?'purchase':'sale')),payments=store.repository.where('payments','partyId',id).filter(p=>p.partyType===type);
          const balance=party.opening+docs.reduce((n,d)=>n+d.total,0)-returns.reduce((n,d)=>n+d.total,0)-payments.reduce((n,p)=>n+(p.direction===(type==='vendor'?'out':'in')?p.amount:-p.amount),0);
          if(user.role==='cashier')for(const d of [...docs,...returns])d.items=d.items.map(({cost,...line})=>line);
          return send(res,200,{party,docs,returns,payments,balance});
        }
        if(url.pathname==='/api/finance'&&req.method==='GET'){
          if(user.role==='cashier')return send(res,403,{error:'Manager access required'});
          const filter={from:url.searchParams.get('from')||'',to:url.searchParams.get('to')||'',cashierId:url.searchParams.get('cashierId')||''};
          if(filter.from&&filter.to&&filter.from>filter.to)return send(res,400,{error:'Invalid report date range'});
          const pages=Object.fromEntries(['invoices','daily','payments','dues'].map(k=>[k,url.searchParams.get(k)||1]));return send(res,200,Analytics.finance(store.repository,filter,pages,url.searchParams.get('all')==='1'));
        }
        if(url.pathname==='/api/health'&&req.method==='GET'){if(user.role!=='admin')return send(res,403,{error:'Admin only'});return send(res,200,Maintenance.health(store,dataDir));}
        if(url.pathname==='/api/recovery-test'&&req.method==='POST'){if(user.role!=='admin')return send(res,403,{error:'Admin only'});return send(res,200,Maintenance.recoveryCheck(store,dataDir));}
        if (url.pathname.startsWith('/api/images/') && req.method === 'GET') {
          const image = store.image(url.pathname.slice('/api/images/'.length));
          if (!image) return send(res, 404, { error: 'Image not found' });
          res.writeHead(200, { 'Content-Type': image.mime }); res.end(Buffer.from(image.bytes)); return;
        }
        if (url.pathname === '/api/logout' && req.method === 'POST') { sessions.delete(cookie); res.setHeader('Set-Cookie', 'pharma_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return send(res, 200, { ok: true }); }
        if (url.pathname === '/api/backup' && req.method === 'POST') {
          if (user.role !== 'admin') return send(res, 403, { error: 'Admin only' });
          const file = store.backup(backupDir); return send(res, 200, { filename: path.basename(file), content: fs.readFileSync(file, 'utf8') });
        }
        if (url.pathname === '/api/restore' && req.method === 'POST') {
          if (user.role !== 'admin') return send(res, 403, { error: 'Admin only' });
          if (body.confirm !== 'RESTORE') return send(res, 400, { error: 'Type RESTORE to confirm' });
          store.backup(backupDir); store.restore(body.content); sessions.clear(); return send(res, 200, { ok: true });
        }
        if (url.pathname === '/api/action' && req.method === 'POST') return send(res, 200, store.act(user, body.action, body.input));
        return send(res, 404, { error: 'API not found' });
      }
      if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
      if (url.pathname === '/label-print.css') {
        let css;
        try { css = require('./public/labels').printStyles(url.searchParams.get('width'),url.searchParams.get('height')); }
        catch(e) { return send(res,400,{error:e.message}); }
        res.writeHead(200, { 'Content-Type':'text/css; charset=utf-8' });
        return res.end(css);
      }
      if (url.pathname === '/invoice-print.css') {
        const thermal = url.searchParams.get('format') === '80mm';
        const height = Math.min(10000, Math.max(50, Math.ceil(Number(url.searchParams.get('height')) || 200)));
        res.writeHead(200, { 'Content-Type':'text/css; charset=utf-8' });
        return res.end(require('./public/print-support').documentStyles(thermal, height));
      }
      const files = { '/portal-link.js':['portal-link.js','text/javascript'],
        '/vendor/jsbarcode-code128.js':['vendor/jsbarcode-code128.js','text/javascript'],
        '/vendor/qrcode-generator.js':['vendor/qrcode-generator.js','text/javascript'],
        '/print-codes.js':['print-codes.js','text/javascript'], '/labels.js':['labels.js','text/javascript'],
        '/labels.css':['labels.css','text/css'], '/desktop-theme.css':['desktop-theme.css','text/css'], '/entry.js':['entry.js','text/javascript'], '/barcode-input.js':['barcode-input.js','text/javascript'], '/controls.js':['controls.js','text/javascript'], '/controls.css':['controls.css','text/css'], '/workflow.css':['workflow.css','text/css'], '/hi.js':['hi.js','text/javascript'], '/i18n.js':['i18n.js','text/javascript'], '/interface.js':['interface.js','text/javascript'], '/interface.css':['interface.css','text/css'], '/pos.css':['pos.css','text/css'], '/shortcuts.js':['shortcuts.js','text/javascript'], '/brand.js':['brand.js','text/javascript'], '/branding/pharma-one-logo.png':['branding/pharma-one-logo.png','image/png'], '/branding/pharma-one-icon.png':['branding/pharma-one-icon.png','image/png'], '/branding/pharma-one.ico':['branding/pharma-one.ico','image/x-icon'], '/transfers.js':['transfers.js','text/javascript'], '/transfer-view.js':['transfer-view.js','text/javascript'], '/page-tabs.js':['page-tabs.js','text/javascript'], '/master-data.js':['master-data.js','text/javascript'], '/masters-view.js':['masters-view.js','text/javascript'], '/settings-view.js':['settings-view.js','text/javascript'], '/configuration.js':['configuration.js','text/javascript'], '/products.js':['products.js','text/javascript'], '/finance-view.js': ['finance-view.js','text/javascript'], '/reports.js': ['reports.js','text/javascript'], '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/catalog.js': ['catalog.js', 'text/javascript'], '/workspace.js': ['workspace.js', 'text/javascript'], '/print-support.js': ['print-support.js', 'text/javascript'], '/lists.js': ['lists.js', 'text/javascript'], '/styles.css': ['styles.css', 'text/css'] };
      const entry = files[url.pathname];
      if (!entry) return send(res, 404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': `${entry[1]}; charset=utf-8` }); res.end(fs.readFileSync(path.join(publicDir, entry[0])));
    } catch (e) { if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'Operation failed. Check server logs.' }); if (!e.status) console.error(e); }
  };
  const server = tls ? https.createServer(tls, handler) : http.createServer(handler);
  server.headersTimeout=15000;server.requestTimeout=120000;
  server.on('close', () => { clearInterval(timer); store.close(); });
  return { server, store, dataDir };
}
if (require.main === module) {
  const host = process.env.PHARMASPOT_HOST || '127.0.0.1';
  const tls = process.env.PHARMASPOT_CERT && process.env.PHARMASPOT_KEY ? { cert: fs.readFileSync(process.env.PHARMASPOT_CERT), key: fs.readFileSync(process.env.PHARMASPOT_KEY) } : undefined;
  const { server, dataDir } = createServer({ host, tls });
  let stopping=false; const stop=()=>{if(stopping)return;stopping=true;server.close(()=>process.exit(0));server.closeIdleConnections();};process.on('SIGINT',stop);process.on('SIGTERM',stop);
  server.listen(Number(process.env.PHARMASPOT_PORT || 3211), host, () => console.log(`Pharma One: ${tls ? 'https' : 'http'}://${host}:${server.address().port}\nData: ${dataDir}`));
}
module.exports = { createServer };
