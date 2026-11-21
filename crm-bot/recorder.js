(() => {
  if (window.top !== window) return;
  const runId = "__RUN_ID__";
  const key = "__crmBotRecording_" + runId;
  if (window.crmBot?.runId === runId) return;
  const read = () => JSON.parse(sessionStorage.getItem(key) || "null");
  const write = state => sessionStorage.setItem(key, JSON.stringify(state));
  const route = () => location.origin + location.pathname;
  const text = element => (element.textContent || "").trim().replace(/\s+/g, " ");
  let panel;
  let activeSetting;

  function selector(element) {
    const tag = element.localName;
    for (const attribute of ["id", "data-testid", "name", "aria-label", "placeholder"]) {
      const value = element.getAttribute(attribute);
      if (!value) continue;
      if (attribute === "id" && value.startsWith("radix-")) continue;
      const candidate = tag + "[" + attribute + "=" + CSS.escape(value) + "]";
      if (document.querySelectorAll(candidate).length === 1) return candidate;
    }
    const parts = [];
    for (let node = element; node?.parentElement; node = node.parentElement) {
      const position = Array.from(node.parentElement.children).indexOf(node) + 1;
      parts.unshift(node.localName + ":nth-child(" + position + ")");
    }
    return "html > " + parts.join(" > ");
  }

  function action(element, kind, value) {
    const result = {route: route(), selector: selector(element), kind};
    const names = [["activity", /activity.?type/i], ["load", /average.?load/i],
      ["range", /average.?range/i], ["segment", /segment/i], ["pincode", /pincode|postal/i],
      ["city", /^city$/i], ["state", /^state$/i]];
    const identity = [element.id, element.name, element.getAttribute("placeholder"),
      element.getAttribute("aria-label"), ...(element.labels || [])].map(v => typeof v === "object" ? v.textContent : v).filter(Boolean).join(" ");
    const setting = names.find(([, pattern]) => pattern.test(identity))?.[0];
    if (element.getAttribute("role") === "combobox") activeSetting = setting;
    if (setting) result.setting = setting;
    else if (element.closest('[role="listbox"], [cmdk-list]') && activeSetting) result.setting = activeSetting;
    if (value !== undefined) result.value = value;
    if (kind === "click") result.text = text(element).slice(0, 160);
    if (kind === "fill") {
      const identity = [element.id, element.name, element.getAttribute("placeholder"),
        element.getAttribute("aria-label")].filter(Boolean).join(" ").toLowerCase();
      if (/\b(phone|mobile|tel)\b/.test(identity)) result.field = "phone";
      else if (/\b(name|full name)\b/.test(identity)) result.field = "name";
      else if (/\b(notes?|remarks?|description)\b/.test(identity)) result.field = "notes";
    }
    return result;
  }

  function dock() {
    if (panel?.isConnected) return panel.shadowRoot;
    panel = document.createElement("aside");
    const root = panel.attachShadow({mode: "open"});
    root.innerHTML = `<style>
      :host {position:fixed;bottom:12px;right:12px;width:min(410px,calc(100vw - 24px));pointer-events:none;
        z-index:2147483647;color:#0f172a;font:16px/1.45 "Segoe UI",sans-serif}
      section {background:#fff;border:2px solid #2563eb;border-radius:12px;padding:14px;
        box-shadow:0 4px 16px #0f172a30;overflow-wrap:anywhere}
      p {margin:5px 0 8px;white-space:pre-line}
      button {font:inherit;cursor:pointer;pointer-events:auto;min-height:44px;margin:4px 8px 0 0;padding:5px 12px;
        background:#eff6ff;color:#1e3a8a;border:1px solid #93c5fd;border-radius:7px}
      button:focus-visible {outline:3px solid #2563eb;outline-offset:2px}
    </style><section aria-label="CRM Bot"><strong id="title"></strong><p role="status" id="details"></p>
      <div id="controls"></div></section>`;
    document.documentElement.append(panel);
    return root;
  }

  function show(title, details, buttons = []) {
    const root = dock();
    root.getElementById("title").textContent = title;
    root.getElementById("details").textContent = details;
    const controls = root.getElementById("controls");
    controls.replaceChildren();
    for (const [label, handler] of buttons) {
      const button = document.createElement("button");
      button.textContent = label;
      button.onclick = handler;
      controls.append(button);
    }
  }

  function showRecording() {
    const state = read();
    if (!state || state.completed || state.cancelled) return;
    show("CRM Bot · Recording", state.armed
      ? "Ab CRM ka Save button click karein. Demo yahin rukegi."
      : "CRM form bharein. Form taiyar ho jaye to Mark Save dabayein.", [
      ["Mark Save", () => { write({...read(), armed: true}); showRecording(); }],
      ["Cancel", () => { write({...read(), cancelled: true}); panel.remove(); }],
    ]);
    panel.style.top = state.armed ? "12px" : "";
    panel.style.bottom = state.armed ? "auto" : "";
  }

  window.crmBot = {
    runId,
    start() {
      write({actions: [], armed: false, cancelled: false, completed: false});
      showRecording();
    },
    state: read,
    clear() { sessionStorage.removeItem(key); panel?.remove(); },
    progress(title, details) {
      show(title, details, [["Stop batch", () => {
        sessionStorage.setItem(key + "_stop", "yes");
        show("CRM Bot · Stopping", "Current step ke baad batch rukega.");
      }]]);
    },
    stopped: () => sessionStorage.getItem(key + "_stop") === "yes",
    resetStop: () => sessionStorage.removeItem(key + "_stop"),
    finish(title, details) { show(title, details); },
  };

  window.addEventListener("change", event => {
    if (event.composedPath().includes(panel)) return;
    const state = read();
    if (!state || state.completed || state.cancelled) return;
    const field = event.target;
    if (field.matches("select:not([multiple])")) {
      state.actions.push({...action(field, "select", field.value), label: field.selectedOptions[0]?.label});
    } else if (field.matches('input[type=checkbox],input[type=radio]')) {
      state.actions.push(action(field, field.checked ? "check" : "uncheck"));
    } else if (field.matches("input:not([type]),input[type=text],input[type=number],input[type=tel],input[type=email],input[type=search],input[type=date],textarea")) {
      state.actions.push(action(field, "fill", field.value));
    } else {
      return;
    }
    write(state);
  }, true);

  window.addEventListener("click", event => {
    if (event.composedPath().includes(panel)) return;
    const state = read();
    if (!state || state.completed || state.cancelled) return;
    const target = event.target.closest("button,a,[role=button],[role=radio],[role=option],[role=combobox],[role=menuitem],input[type=button],input[type=submit],li");
    if (state.armed) {
      event.preventDefault();
      event.stopImmediatePropagation();
      state.save = action(target || event.target, "click");
      state.completed = true;
      write(state);
      show("CRM Bot · Demo recorded", "Batch tab par wapas jaayein.");
    } else if (target && (target.matches("[role=combobox]:not(select)") ||
        !event.target.matches("input:not([type=button]):not([type=submit]),textarea,select,label"))) {
      state.actions.push(action(target, "click"));
      write(state);
    }
  }, true);

  window.addEventListener("submit", event => {
    const state = read();
    if (!state || state.completed || state.cancelled) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    show("CRM Bot · Recording", "Save record karne ke liye Mark Save dabayein, phir CRM ka Save click karein.");
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", showRecording, {once: true});
  } else {
    showRecording();
  }
})();
