(function(root){
  'use strict';
  const defaultUrl = 'http://127.0.0.1:8088';
  function origin(value) {
    const url = new URL(value || defaultUrl);
    if (url.username || url.password || url.search || url.hash || url.pathname!=='/' ||
        !(url.protocol==='https:' || url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))) throw Error('Use an HTTPS website address or a localhost development address.');
    return url.origin;
  }
  function purchase(value,device,store,startedAt) {
    const url=new URL('/checkout',origin(value));
    if (/^[A-F0-9]{32}$/i.test(device)) url.searchParams.set('machine',device);
    if (store) url.searchParams.set('store',String(store).slice(0,160));
    if (Number.isSafeInteger(startedAt) && startedAt > 0) url.searchParams.set('trial_started',new Date(startedAt).toISOString().slice(0,10));
    return url.toString();
  }
  const api={origin,purchase,defaultUrl};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PharmaPortal=api;
})(typeof window==='object'?window:globalThis);
