'use strict';
function settingsSection(title, content, open = false) {
  return `<details class="settings-section" ${open?'open':''}><summary>${esc(title)}</summary><div class="settings-section-body">${content}</div></details>`;
}

function invoicePrintSettings(settings) {
  const config = PrintCodes.options(settings.invoiceOptions);
  return settingsSection('Payment QR & bill terms', `
    ${field('Online licence website (HTTPS)','portalUrl','url',settings.portalUrl || portalUrl,'placeholder="https://your-pharma-one-site.example"')}
    <div class="fields">
      <label><input type="checkbox" name="upiEnabled" ${config.upiEnabled?'checked':''}>Show UPI payment QR on sale bills</label>
      <label><input type="checkbox" name="upiAmountEnabled" ${config.upiAmountEnabled?'checked':''}>Pre-fill bill amount in UPI QR</label>
      <span class="muted">When enabled, the QR includes the amount due at billing, or the bill total for fully paid bills.</span>
      ${field('UPI ID','upiId','text',config.upiId,'maxlength="120" placeholder="shop@bank" autocomplete="off"')}
      ${field('Payee name (optional)','upiName','text',config.upiName,'maxlength="100"')}
    </div>
    <label><input type="checkbox" name="termsEnabled" ${config.termsEnabled?'checked':''}>Show terms on sale bills</label>
    <label for="bill-terms">Terms & conditions</label>
    <textarea id="bill-terms" name="terms" maxlength="2000" rows="4">${esc(config.terms)}</textarea>
  `);
}

function shortcutsPanel() {
  const {actions,entryActions,contextActions}=PharmacyShortcuts;
  const groups = [
    ['Product & stock entry',Object.keys(entryActions)],
    ['Search, records & printing',Object.keys(contextActions)],
    ['Point of sale',['search','checkout','hold','heldBills','fullScreen','newSale']],
    ['Navigation',['dashboard','inventory','purchases','vendors','customers','returns','reports','closing','labels','settings','help','shortcutSettings']],
    ['Common actions',['newProduct','newPurchase','newCustomer','newVendor','newReturn','writeOff','expense','closeCounter']]
  ];
  const sections=groups.map(([title,keys],index)=>settingsSection(title,`<div class="shortcut-fields">${keys.map(key=>`<div class="shortcut-setting"><label for="shortcut-${key}">${esc(actions[key])}</label><div><input id="shortcut-${key}" name="${key}" value="${esc(shortcutSettings()[key])}" data-shortcut-input readonly placeholder="Not assigned" aria-describedby="shortcut-capture-hint">${btn('Disable','shortcut-clear',`data-shortcut="${key}" aria-label="Disable shortcut for ${esc(actions[key])}"`)}</div></div>`).join('')}</div>`,index===0)).join('');
  return `<section class="panel settings-panel shortcuts-panel" data-tab-key="keyboard-shortcuts"><h2>Keyboard shortcuts</h2><p id="shortcut-capture-hint" class="muted">Focus a shortcut box and press a function key or Ctrl / Alt combination. Press Delete on its own to clear it.</p><form id="shortcuts"><div class="error" id="shortcut-error" role="alert"></div>${sections}<div class="actions settings-actions"><button class="primary" type="submit">Save my shortcuts</button>${btn('Restore default keys','shortcut-defaults')}</div></form></section>`;
}

function customizationFields(settings) {
  const p=PharmacyConfiguration.preferences(settings),bool=[['true','Yes'],['false','No']];
  return `${settingsSection('Appearance & workspace', `<div class="fields three">${select('Accent colour','pref_accent',PharmacyConfiguration.accents.map((color,i)=>[color,['Teal','Green','Blue','Purple','Terracotta','Amber'][i]]),p.accent)}${select('Layout density','pref_density',[['comfortable','Comfortable'],['compact','Compact']],p.density)}${field('Text size %','pref_fontScale','number',p.fontScale,'required min="90" max="130" step="1"')}${select('Show product images','pref_showProductImages',bool,String(p.showProductImages))}${select('Compact menu by default','pref_compactMenu',bool,String(p.compactMenu))}</div>`)}${settingsSection('Product & billing defaults', `<div class="fields three">${select('Default product type','pref_defaultProductKind',[['medicine','Medicine'],['retail','Retail / general product']],p.defaultProductKind)}${field('Default minimum stock','pref_defaultLowStock','number',p.defaultLowStock,'required min="0" max="1000000" step="1"')}${select('Default payment method','pref_defaultPaymentMode',modes,p.defaultPaymentMode)}${select('Allow credit / udhaar','pref_allowCredit',bool,String(p.allowCredit))}${field('Maximum sale discount %','pref_maxDiscountPercent','number',p.maxDiscountPercent,'required min="0" max="100" step="1"')}${select('Bill rounding','pref_rounding',[['rupee','Nearest rupee'],['none','Keep paise']],p.rounding)}</div><p class="notice">Manage categories, units, brands and racks from Products & stock. Add, rename, deactivate or remove unused entries there.</p>`)}${settingsSection('Automatic backup policy', `<div class="fields">${field('Backup interval · hours','pref_backupHours','number',p.backupHours,'required min="1" max="168" step="1"')}${field('Keep automatic backups · days','pref_backupRetentionDays','number',p.backupRetentionDays,'required min="7" max="365" step="1"')}</div><p class="muted">Automatic backups run while the application is open. Retention applies only to managed automatic backups; manual and migration safety copies are retained. Saving these settings applies billing rules on the server as well as the screen.</p>`)}`;
}
function applyAppearance() {
  PharmacyI18n.setLanguage(state.settings.language);
  const p=PharmacyConfiguration.preferences(state.settings),root=document.documentElement;
  root.style.setProperty('--green',p.accent);root.style.setProperty('--green-dark',`color-mix(in srgb, ${p.accent} 78%, black)`);
  root.style.fontSize=`${15*p.fontScale/100}px`;
  document.body.classList.toggle('workspace-compact',p.density==='compact');
  document.body.classList.toggle('hide-product-images',!p.showProductImages);
}

document.addEventListener('invalid', event => {
  const section = event.target.closest('.settings-section');
  if (section) section.open = true;
}, true);
