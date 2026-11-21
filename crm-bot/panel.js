const el = id => document.getElementById(id);
const DRAFT_KEY = "crm-bot-review-v2";
let rows = [];
let photos = [];
let pending = null;
let running = false;
let revision = 0;
let backendAvailable = false;
let stopRequested = false;

window.setBotStatus = (message, error = false) => {
  el("status").textContent = message;
  el("status").classList.toggle("error", error);
};

async function request(command, payload) {
  try {
    if (!window.botRequest) throw new Error("Start-CRM-Bot.cmd se bot start karein.");
    const result = await window.botRequest(command, payload ?? null);
    if (result.error || result.message) setBotStatus(result.error || result.message, Boolean(result.error));
    if (result.pending) {
      pending = result.pending;
      el("resolve").hidden = false;
    }
    if ("workflow" in result) setWorkflow(result.workflow);
    return result;
  } catch (error) {
    setBotStatus(String(error), true);
    return {error: String(error)};
  }
}

function settings() {
  return Object.fromEntries(["channel", "product", "activity", "load", "range", "segment", "pincode", "city", "state"].map(key => [key, el(key).value.trim()]));
}

function updateSettings() {
  el("activity-field").hidden = el("channel").value !== "BTL Activity";
  el("activity").required = el("channel").value === "BTL Activity";
  el("batch-summary").textContent = `${el("channel").value} · ${el("product").value}`;
}

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({rows, settings: settings(), text: el("data").value}));
  } catch {
    setBotStatus("Draft browser mein save nahi hua. Page close karne se pehle data copy kar lein.", true);
  }
}

function setWorkflow(workflow) {
  el("workflow").textContent = workflow
    ? (workflow.notes ? "Demo ready. Notes CRM mein fill honge." : "Demo ready. Notes field map karne ke liye demo dobara record karein.")
    : "Abhi demo record karna hai.";
  el("success").value = workflow?.success || "";
}

function updateCounts() {
  const selected = rows.filter(row => row.include).length;
  const errors = rows.filter(row => row.issue).length;
  const repeats = rows.filter(row => row.duplicateOf).length;
  const verify = rows.filter(row => row.fromPhoto && !row.verified).length;
  el("count").textContent = `${rows.length} rows · ${selected} selected · ${errors} errors · ${repeats} repeats skip honge · ${verify} photo rows verify karein`;
  el("table").hidden = !rows.length;
  el("empty-state").hidden = Boolean(rows.length);
  el("total-count").textContent = rows.length;
  el("selected-count").textContent = selected;
  el("review-count").textContent = errors + rows.filter(row => !row.issue && row.fromPhoto && !row.verified).length;
}

function renderRows() {
  el("rows").replaceChildren(...rows.map((row, index) => {
    const tr = document.createElement("tr");
    tr.classList.toggle("review-row", Boolean(row.issue || row.fromPhoto && !row.verified));
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = row.include;
    checkbox.setAttribute("aria-label", `Row ${index + 1} CRM mein bhejein`);
    checkbox.onchange = async () => {
      row.include = checkbox.checked;
      if (checkbox.checked) row.verified = true;
      await validate();
    };
    tr.insertCell().append(checkbox);
    for (const field of ["name", "phone", "notes"]) {
      const input = document.createElement(field === "notes" ? "textarea" : "input");
      if (field !== "notes") input.type = field === "phone" ? "tel" : "text";
      input.value = row[field];
      input.setAttribute("aria-label", `Row ${index + 1} ${field}`);
      input.autocomplete = "off";
      input.disabled = running;
      input.oninput = () => {
        row[field] = input.value;
        revision += 1;
        saveDraft();
      };
      input.onblur = () => validate();
      tr.insertCell().append(input);
    }
    const status = tr.insertCell();
    status.className = "status-cell" + (row.issue ? " error" : "");
    status.textContent = rowStatus(row);
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.disabled = running;
    remove.setAttribute("aria-label", `Row ${index + 1} remove karein`);
    remove.onclick = () => {
      const position = rows.indexOf(row);
      if (position < 0 || running) return;
      rows.splice(position, 1);
      revision += 1;
      // Update the structure immediately; the focused Remove button belongs to the old table.
      renderRows();
      saveDraft();
      validate();
    };
    tr.insertCell().append(remove);
    checkbox.disabled = running;
    return tr;
  }));
  updateCounts();
}

async function validate() {
  const current = ++revision;
  const result = await request("validate", {rows, product: settings().product});
  if (!result.rows || current !== revision) return false;
  result.rows.forEach((row, index) => Object.assign(rows[index], row));
  // Preserve focused edits while validation updates other cells.
  if (!el("rows").contains(document.activeElement) || el("rows").children.length !== rows.length) renderRows();
  else {
    [...el("rows").children].forEach((tr, index) => {
      const row = rows[index];
      tr.children[4].textContent = rowStatus(row);
      tr.children[4].classList.toggle("error", Boolean(row.issue));
      tr.classList.toggle("review-row", Boolean(row.issue || row.fromPhoto && !row.verified));
    });
    updateCounts();
  }
  saveDraft();
  return true;
}

function rowStatus(row) {
  if (row.issue) return row.issue;
  if (row.duplicateOf) return `Row ${row.duplicateOf} ka repeat · skip hoga`;
  return row.fromPhoto && !row.verified ? "Photo se verify karein" : "Ready";
}

function showReview() {
  const heading = el("review-heading");
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
  heading.closest("section").scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block: "start",
  });
}

async function importRows(incoming, replace = false) {
  const result = await request("merge", {existing: replace ? [] : rows, incoming, product: settings().product});
  if (!result.rows) return null;
  rows = replace ? result.rows : [...rows, ...result.rows];
  revision += 1;
  if (replace) {
    photos.forEach(photo => URL.revokeObjectURL(photo.url));
    photos = [];
    el("ocr-text").value = "";
    el("scan-status").textContent = "";
    el("scan-status").classList.remove("error");
    renderPhotos();
  }
  await validate();
  renderRows();
  if (result.rows.length) showReview();
  if (replace) {
    setBotStatus(`Purani draft reset. ${result.rows.length} rows ki nayi list load hui.` +
      (result.skipped ? ` ${result.skipped} exact repeats skip hue.` : ""));
  } else if (result.skipped) {
    setBotStatus(`${result.rows.length} nayi rows jodi. ${result.skipped} exact repeated rows dobara nahi jodi.`);
  }
  return result;
}

async function appendText(text, fromPhoto = false) {
  if (!text.trim()) return setBotStatus("Pehle text paste karein.", true);
  const result = await request("parse", {text, product: settings().product, scanned: fromPhoto});
  if (!result.rows) return false;
  return Boolean(await importRows(result.rows.map(row => ({
    ...row, fromPhoto, verified: !fromPhoto, include: !fromPhoto,
  })), !fromPhoto));
}

async function loadDigitalText(text) {
  if (running || !text.trim()) return;
  setBusy(true);
  try {
    if (await appendText(text)) {
      el("data").value = "";
      saveDraft();
    }
  } finally {
    setBusy(false);
  }
}

async function refresh() {
  const {tabs} = await request("tabs");
  if (!tabs) return;
  el("tabs").replaceChildren(...tabs.map(tab => new Option(tab.label, tab.id)));
  el("select").disabled = !tabs.length;
  if (!tabs.length) el("selected").textContent = "Chrome mein CRM kholein, phir Refresh tabs dabayein.";
}

function setBusy(value) {
  running = value;
  if (value) stopRequested = false;
  for (const control of document.querySelectorAll("button,input,textarea,select")) {
    if (control.id !== "stop") control.disabled = value;
  }
  el("stop").disabled = !value;
}

async function operation(command) {
  if (running || !backendAvailable) return;
  if (command !== "teach") {
    if (el("channel").value === "BTL Activity" && !el("activity").value) {
      el("activity").focus();
      return setBotStatus("BTL Activity ke liye Activity Type select karein.", true);
    }
    if (!el("pincode").checkValidity()) {
      el("pincode").reportValidity();
      return;
    }
    await validate();
    const selected = rows.filter(row => row.include && !row.duplicateOf);
    if (!selected.length) return setBotStatus("Table mein kam se kam ek row select karein.", true);
    if (selected.some(row => row.issue || row.fromPhoto && !row.verified)) {
      el("count").tabIndex = -1;
      el("count").focus();
      return setBotStatus("Selected rows ke errors correct karein aur photo rows verify karein.", true);
    }
  }
  setBusy(true);
  setBotStatus(command === "teach" ? "CRM tab mein demo record karein." : "Selected leads CRM mein khul rahi hain.");
  try {
    await request(command, {rows, settings: settings(), success: el("success").value});
  } finally {
    setBusy(false);
  }
}

function renderPhotos() {
  el("photo-list").replaceChildren(...photos.map((photo, index) => {
    const figure = document.createElement("figure");
    figure.className = "photo";
    const image = document.createElement("img");
    image.src = photo.url;
    image.alt = photo.file.name;
    const caption = document.createElement("figcaption");
    caption.textContent = photo.file.name + (photo.scanned ? " · Scanned" : "");
    const zoom = document.createElement("button");
    zoom.textContent = photo.enhanced ? "Enhanced photo zoom" : "Photo zoom";
    zoom.disabled = running;
    zoom.onclick = () => {
      el("photo-large").src = photo.enhanced || photo.url;
      el("photo-large").style.width = "100%";
      el("photo-zoom").value = "100";
      el("photo-dialog").showModal();
    };
    const remove = document.createElement("button");
    remove.textContent = "Photo remove karein";
    remove.disabled = running;
    remove.onclick = () => {
      URL.revokeObjectURL(photo.url);
      photos.splice(index, 1);
      renderPhotos();
    };
    figure.append(image, caption, zoom, remove);
    return figure;
  }));
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Photo read nahi hui."));
    reader.readAsDataURL(file);
  });
}

async function scanPhotos() {
  const mode = el("scan-mode").value;
  const queue = photos.filter(photo => !photo.scanned || photo.scannedMode !== mode);
  if (!queue.length) return setBotStatus("Nayi photo choose karein. Uploaded photos scan ho chuki hain.", true);
  setBusy(true);
  let scanned = 0;
  let phoneCount = 0;
  try {
    for (const [index, photo] of queue.entries()) {
      if (stopRequested) break;
      el("scan-status").textContent = `${index + 1}/${queue.length} · ${photo.file.name} scan ho rahi hai…`;
      const image = await readPhoto(photo.file);
      const result = await request("scan", {image, product: settings().product, mode});
      if (result.error) {
        el("scan-status").textContent = `${photo.file.name} · ${result.error}`;
        break;
      }
      el("ocr-text").value += (el("ocr-text").value ? "\n" : "") + result.ocrText;
      const imported = await importRows(result.rows.map(row => ({...row, fromPhoto: true, verified: false, include: false})));
      if (!imported) {
        el("scan-status").textContent = "Scanned rows table mein add nahi hui. Dobara try karein.";
        break;
      }
      scanned += 1;
      phoneCount += result.phoneCount || 0;
      photo.scanned = (result.phoneCount || 0) > 0;
      photo.scannedMode = mode;
      photo.enhanced = result.preview;
      renderPhotos();
      await validate();
    }
    if (scanned === queue.length) {
      el("scan-status").textContent = phoneCount
        ? `${scanned} photos process hui · ${phoneCount} complete phone candidates. Har digit photo se verify karein.`
        : "Koi complete phone number read nahi hua. Scan verify nahi hui. Original photo ka saaf crop ya corrected text use karein.";
      el("scan-status").classList.toggle("error", !phoneCount);
    } else if (stopRequested) {
      el("scan-status").textContent = `Scan ruki. ${scanned} photos process hui.`;
    }
  } catch (error) {
    setBotStatus(String(error), true);
  } finally {
    setBusy(false);
    renderRows();
    renderPhotos();
  }
}

el("photos").onchange = () => {
  for (const file of el("photos").files) {
    if (file.size > 15 * 1024 * 1024) {
      setBotStatus(`${file.name} 15 MB se badi hai.`, true);
      continue;
    }
    photos.push({file, url: URL.createObjectURL(file)});
  }
  el("photos").value = "";
  renderPhotos();
};
el("refresh").onclick = refresh;
document.querySelector(".setup-link").onclick = () => {
  document.querySelector(".setup details").open = true;
};
el("select").onclick = async () => {
  if (!el("tabs").value) return;
  const result = await request("select", Number(el("tabs").value));
  if (result.message) el("selected").textContent = el("tabs").selectedOptions[0].textContent;
};
el("review").onclick = () => loadDigitalText(el("data").value);
el("data").onpaste = event => {
  const text = event.clipboardData?.getData("text/plain");
  if (running || !text?.trim()) return;
  event.preventDefault();
  el("data").value = text;
  loadDigitalText(text);
};
el("scan").onclick = scanPhotos;
el("photo-close").onclick = () => el("photo-dialog").close();
el("photo-zoom").oninput = () => { el("photo-large").style.width = el("photo-zoom").value + "%"; };
el("import-ocr").onclick = () => appendText(el("ocr-text").value, true);
el("add-row").onclick = () => {
  rows.push({name: "", phone: "", notes: "", include: true, verified: true});
  validate().then(renderRows);
};
el("select-ready").onclick = async () => {
  await validate();
  for (const row of rows) {
    if (!row.issue) { row.include = true; row.verified = true; }
  }
  await validate();
  renderRows();
};
el("clear-selection").onclick = () => {
  rows.forEach(row => { row.include = false; });
  validate().then(renderRows);
};
el("deduplicate").onclick = async () => {
  const result = await request("deduplicate", {rows, product: settings().product});
  if (!result.rows) return;
  rows = result.rows;
  revision += 1;
  renderRows();
  saveDraft();
};
el("clear-rows").onclick = () => { rows = []; revision += 1; renderRows(); saveDraft(); };
el("product").onchange = () => { updateSettings(); validate().then(renderRows); };
for (const key of ["channel", "activity", "load", "range", "segment", "pincode", "city", "state"]) {
  el(key).onchange = () => { updateSettings(); saveDraft(); };
  if (["pincode", "city", "state"].includes(key)) el(key).oninput = saveDraft;
}
el("data").oninput = saveDraft;
el("teach").onclick = () => operation("teach");
el("preview").onclick = () => operation("preview");
el("run").onclick = () => operation("run");
el("stop").onclick = () => {
  stopRequested = true;
  request("stop");
};
for (const [id, saved] of [["found", true], ["missing", false]]) {
  el(id).onclick = async () => {
    if (!pending || running) return;
    const result = await request("resolve", {phone: pending, saved});
    if (result.message) { pending = null; el("resolve").hidden = true; }
  };
}

(async () => {
  const result = await request("init");
  if (result.error) return;
  backendAvailable = true;
  el("channel").replaceChildren(...result.channels.map(value => new Option(value, value)));
  el("product").replaceChildren(...result.products.map(value => new Option(value, value)));
  for (const [key, values] of Object.entries(result.catalogs || {})) {
    el(key).replaceChildren(new Option("Select…", ""), ...values.map(value => new Option(value, value)));
  }
  el("channel").value = result.settings?.channel || "Field Lead";
  el("product").value = result.settings?.product || "HiLoad 2.O";
  let draft;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { draft = null; }
  if (draft) {
    rows = Array.isArray(draft.rows) ? draft.rows : [];
    if (result.channels.includes(draft.settings?.channel)) el("channel").value = draft.settings.channel;
    if (result.products.includes(draft.settings?.product)) el("product").value = draft.settings.product;
    el("data").value = draft.text || "";
  } else {
    el("data").value = result.text || "";
  }
  const savedSettings = draft?.settings || result.settings || {};
  for (const key of ["activity", "load", "range", "segment", "pincode", "city", "state"]) {
    el(key).value = savedSettings[key] || "";
  }
  updateSettings();
  await refresh();
  await validate();
  renderRows();
})();
