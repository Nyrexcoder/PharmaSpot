(function (root) {
  'use strict';
  function options(input = {}, previous = {}) {
    const {upiEnabled = false, upiAmountEnabled = false, upiId = '', upiName = '', termsEnabled = false, terms = ''} = {...previous, ...input};
    const id = String(upiId).trim(), name = String(upiName).trim(), text = String(terms).trim();
    if (id.length > 120 || ((upiEnabled || id) && !/^[a-z\d._-]+@[a-z\d.-]+$/i.test(id))) throw Error('Enter a valid UPI ID, such as shop@bank.');
    if (name.length > 100) throw Error('UPI payee name cannot exceed 100 characters.');
    if (name && upiLink({upiId:id,upiName:name},'').length > 420) throw Error('Use a shorter UPI payee name.');
    if (text.length > 2000) throw Error('Bill terms cannot exceed 2000 characters.');
    if (termsEnabled && !text) throw Error('Enter the terms to print on bills.');
    return {upiEnabled: upiEnabled === true, upiAmountEnabled: upiAmountEnabled === true, upiId:id, upiName:name, termsEnabled: termsEnabled === true, terms:text};
  }
  function upiLink(settings, storeName, amountPaise) {
    const amount = settings.upiAmountEnabled && Number.isSafeInteger(amountPaise) && amountPaise > 0 ? {am:(amountPaise/100).toFixed(2)} : {};
    const build = pn => 'upi://pay?' + new URLSearchParams({pa:settings.upiId, pn, cu:'INR',...amount}).toString().replace(/\+/g,'%20');
    const url = build(settings.upiName || storeName);
    return !settings.upiName && url.length > 420 ? build(settings.upiId) : url;
  }
  const billPattern = /^PO:([SP]):([A-Z0-9-]{1,40})$/i;
  function billCode(type, number) {
    const value = `PO:${type === 'purchase' ? 'P' : 'S'}:${number}`;
    return billPattern.test(value) ? value : '';
  }
  function parseBillCode(value) {
    const match = billPattern.exec(String(value).trim());
    return match ? {type:match[1].toUpperCase() === 'P' ? 'purchase' : 'sale', number:match[2]} : null;
  }
  function barcode(value, owner = root.document) {
    if (!/^[\x20-\x7e]{1,50}$/.test(value)) throw Error('Use 1–50 printable characters for the barcode.');
    const canvas = owner.createElement('canvas');
    root.JsBarcode(canvas, value, {format:'CODE128', width:4, height:88, margin:40, marginTop:0, marginBottom:0, displayValue:false});
    return {src:canvas.toDataURL(), modules:canvas.width / 4};
  }
  function qr(value) {
    if (!value || new TextEncoder().encode(value).length > 420) throw Error('Enter QR content up to 420 UTF-8 bytes.');
    root.qrcode.stringToBytes = text => Array.from(new TextEncoder().encode(text));
    const code = root.qrcode(0, 'M');
    code.addData(value, 'Byte');
    code.make();
    return {src:code.createDataURL(6,24), modules:code.getModuleCount()+8};
  }
  const api = {options, upiLink, billCode, parseBillCode, barcode, qr};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PrintCodes = api;
})(typeof window === 'object' ? window : globalThis);
