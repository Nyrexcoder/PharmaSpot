(function (root) {
  'use strict';
  function createWorkspace(storage, userId) {
    const key = `pharmaspot.workspace.v1.${userId}`;
    function read() {
      try { const value = JSON.parse(storage.getItem(key) || 'null'); return value && value.version === 1 && typeof value.data === 'object' && value.data !== null ? value.data : {}; } catch { return {}; }
    }
    function write(data) { try { storage.setItem(key, JSON.stringify({ version: 1, data })); return true; } catch { return false; } }
    return { read, write };
  }
  function formValues(elements) {
    const values = {};
    for (const el of elements) {
      const name = el.name || (el.dataset?.returnLine ? `$return:${el.dataset.returnLine}` : '');
      if (!name || ['password', 'file', 'submit', 'button'].includes(el.type) || /password|imageData|logoData|csrf/i.test(name)) continue;
      if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) continue;
      if (String(el.value || '').length > 2000) continue;
      values[name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    return values;
  }
  const api = { createWorkspace, formValues };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.PharmacyWorkspace = api;
})(typeof window === 'object' ? window : globalThis);
