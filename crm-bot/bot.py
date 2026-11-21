import asyncio
import json
import re
import sqlite3
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4
from scan import scan_image
from fields import CATALOGS, LABELS, validate_settings

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT / ".local"
PRODUCT = "HiLoad 2.O"
PRODUCTS = ["3WC", "3WP", "3WPHC", "3WPHR", "Storm", "Storm LR", "Turbo", PRODUCT, "HiRange 2.O"]
CHANNELS = ["Field Lead", "Field Referral", "BTL Activity"]
PHONE = re.compile(
    r"(?<!\d)(?:\+91[ -]*)?(?:\d{8,13}|\d{5}[ -]+\d{5}|"
    r"\d{3}[ -]+\d{3}[ -]+\d{4}|\d{4}[ -]+\d{3}[ -]+\d{3}|"
    r"\d{2}(?:[ -]+\d{2}){4})(?!\w)"
)
VEHICLE = re.compile(r"(?<!\w)(?:3\s*w(?:heeler)?|xr|hiload\s+2\.o)(?!\w)", re.I)
MARKERS = {"Demo Lead": "name", "9000000000": "phone", "Demo note": "notes"}


def normalize_phone(value):
    phone = re.sub(r"[\s()+-]", "", value.strip())
    if len(phone) == 12 and phone.startswith("91"):
        phone = phone[2:]
    return phone


def row_key(row):
    return (row["phone"], " ".join(row["name"].split()).casefold(),
            " ".join(row["notes"].split()).casefold())


def validate_rows(source, product=None):
    rows = []
    seen = {}
    for item in source:
        row = {key: str(item.get(key, "")).strip() for key in ("name", "phone", "product", "notes")}
        row["phone"] = normalize_phone(row["phone"])
        row["product"] = product if product is not None else row["product"]
        row["include"] = item.get("include", True) is True
        row["fromPhoto"] = item.get("fromPhoto", False) is True
        row["verified"] = item.get("verified", not row["fromPhoto"]) is True
        row["duplicateOf"] = None
        issues = []
        if not row["name"]:
            issues.append("Name missing")
        if not re.fullmatch(r"[0-9]{10}", row["phone"]):
            issues.append("10-digit number chahiye")
        if row["product"] not in PRODUCTS:
            issues.append("Product select karein")
        if row["include"] and not issues:
            if row["phone"] in seen:
                first_index = seen[row["phone"]]
                if row_key(rows[first_index]) == row_key(row):
                    row["duplicateOf"] = first_index + 1
                else:
                    issues.append(f"Same phone par details alag hain. Row {first_index + 1} ya ye row select karein.")
            else:
                seen[row["phone"]] = len(rows)
        row["issue"] = ", ".join(issues)
        rows.append(row)
    return rows


def merge_import(existing, incoming, product):
    keys = {row_key(row) for row in validate_rows(existing, product)
            if row["name"] and re.fullmatch(r"[0-9]{10}", row["phone"])}
    added = []
    skipped = 0
    for row in validate_rows(incoming, product):
        key = row_key(row)
        if not row["issue"] and key in keys:
            skipped += 1
            continue
        added.append(row)
        if not row["issue"]:
            keys.add(key)
    return added, skipped


def remove_repeated_rows(source, product):
    kept = []
    positions = {}
    for row in validate_rows(source, product):
        key = row_key(row)
        # Preserve conflicting details and invalid records for manual correction.
        valid_identity = bool(row["name"] and re.fullmatch(r"[0-9]{10}", row["phone"]))
        if valid_identity and key in positions:
            original = kept[positions[key]]
            original["include"] = original["include"] or row["include"]
            original["verified"] = original["verified"] or row["verified"]
            continue
        if valid_identity:
            positions[key] = len(kept)
        kept.append(row)
    return validate_rows(kept, product), len(source) - len(kept)


def parse_rows(raw, product=None):
    rows = []
    for line in re.split(r"[\n\\]+", raw):
        line = line.strip()
        if not line:
            continue
        match = PHONE.search(line)
        name = line[:match.start()].strip(" ,;-\t") if match else line
        name = re.sub(r"^\d+[.)]\s*", "", name)
        phone = match.group() if match else ""
        tail = line[match.end():] if match else ""
        detected_product = PRODUCT if VEHICLE.search(tail) else ""
        notes = VEHICLE.sub("", tail).strip(" ,;-\t")
        if not name and notes:
            name, notes = notes, ""
        rows.append(dict(name=name, phone=phone, product=detected_product, notes=notes))
    return validate_rows(rows, product)


def parse_scanned_rows(raw, product):
    rows = []
    for line in raw.splitlines():
        line = re.sub(r"^\s*\(?\d{1,3}[).:]\s*", "", line).strip()
        if not line:
            continue
        matches = [match for match in re.finditer(r"(?<!\d)\+?\d[\d\s().-]*\d(?!\d)", line)
                   if 8 <= len(re.sub(r"\D", "", match.group())) <= 13]
        if not matches:
            rows.extend(parse_rows(line, product))
            continue
        match = max(matches, key=lambda item: len(re.sub(r"\D", "", item.group())))
        rows.append(dict(name=line[:match.start()].strip(" ,;-"),
                         phone=re.sub(r"[().\s-]", "", match.group()),
                         notes=VEHICLE.sub("", line[match.end():]).strip(" ,;-")))
    return validate_rows(rows, product)


def crm_origin(url):
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"} or not parts.hostname or parts.username is not None:
        raise ValueError("CRM tab mein pehle login karke Leads page kholein.")
    return f"{parts.scheme}://{parts.netloc}"


def compile_workflow(url, recording):
    actions = recording["actions"]
    targets = {}
    for action in actions:
        if action["kind"] != "fill":
            continue
        field = action.get("field") or MARKERS.get(action["value"])
        if not field:
            continue
        key = action["route"], action["selector"]
        if key in targets and targets[key] != field:
            raise ValueError("Har demo value uske apne field mein bharein.")
        targets[key] = field
    mapped = set(targets.values())
    if not {"name", "phone"} <= mapped:
        raise ValueError("Demo mein CRM ke name aur phone fields bharein.")
    for action in [*actions, recording["save"]]:
        if crm_origin(action["route"]) != crm_origin(url):
            raise ValueError("Demo ke saare steps ek hi CRM site par hone chahiye.")
        key = action["route"], action["selector"]
        if action["kind"] == "fill" and key in targets:
            action["field"] = targets[key]
            del action["value"]
    return {"url": url, "actions": actions, "save": recording["save"], "notes": "notes" in mapped}


class Bot:
    def __init__(self, panel, db):
        self.panel = panel
        self.crm = None
        self.tabs = []
        self.initialized = set()
        self.recorder = (ROOT / "recorder.js").read_text(encoding="utf-8").replace("__RUN_ID__", uuid4().hex)
        self.db = db
        self.workflow_path = LOCAL / "workflow.json"
        self.workflow = json.loads(self.workflow_path.read_text(encoding="utf-8")) if self.workflow_path.exists() else None
        self.busy = False
        self.stop = False

    async def dispatch(self, source, command, payload):
        panel_url = urlsplit(self.panel.url)._replace(fragment="").geturl()
        if source["frame"] != self.panel.main_frame or panel_url != (ROOT / "panel.html").as_uri():
            return {"error": "Batch tab unavailable."}
        if command == "init":
            text_path = LOCAL / "leads.txt"
            return {
                "text": text_path.read_text(encoding="utf-8-sig") if text_path.exists() else "",
                "workflow": self.workflow_status(),
                "products": PRODUCTS,
                "channels": CHANNELS,
                "catalogs": CATALOGS,
                "settings": self.workflow.get("settings", {}) if self.workflow else {},
            }
        if command == "parse":
            if isinstance(payload, str):
                return {"rows": parse_rows(payload)}
            if payload.get("scanned"):
                return {"rows": parse_scanned_rows(payload["text"], payload["product"])}
            return {"rows": parse_rows(payload["text"], payload.get("product"))}
        if command == "validate":
            return {"rows": validate_rows(payload["rows"], payload.get("product"))}
        if command == "merge":
            rows, skipped = merge_import(payload["existing"], payload["incoming"], payload["product"])
            return {"rows": rows, "skipped": skipped}
        if command == "deduplicate":
            rows, removed = remove_repeated_rows(payload["rows"], payload["product"])
            return {"rows": rows, "message": f"{removed} exact repeated rows hata di. Alag details wali rows review mein rakhi hain."}
        if command == "stop":
            self.stop = True
            return {}
        if self.busy:
            return {"error": "Current operation chal rahi hai."}
        self.busy = True
        self.stop = False
        try:
            if command == "scan":
                result = await scan_image(payload["image"], LOCAL, payload.get("mode", "handwritten"))
                rows = parse_scanned_rows(result["text"], payload["product"])
                for row in rows:
                    row["include"] = False
                phones = sum(bool(re.fullmatch(r"[0-9]{10}", row["phone"])) for row in rows)
                message = f"{len(rows)} rows, {phones} complete phone candidates. Photo se match karke verify karein."
                if not phones:
                    message = "Photo mein poora phone number read nahi hua. Scan success verify nahi hui. Text edit karein ya saaf crop try karein."
                return {"rows": rows, "ocrText": result["text"], "language": result["language"],
                        "phoneCount": phones, "message": message, "preview": result.get("preview")}
            if command == "tabs":
                return await self.list_tabs()
            if command == "select":
                return await self.select_tab(payload)
            if not self.crm or self.crm.is_closed():
                raise ValueError("List se khula hua CRM tab select karein.")
            if command == "teach":
                return await self.teach()
            if command in {"preview", "run"}:
                return await self.run(payload, preview=command == "preview")
            if command == "resolve":
                return self.resolve(payload)
            return {"error": "Unknown command"}
        except Exception as exc:
            return {"error": str(exc).splitlines()[0] if str(exc) else type(exc).__name__}
        finally:
            self.busy = False

    def workflow_status(self):
        if not self.workflow:
            return None
        return {"notes": self.workflow["notes"], "success": self.workflow.get("success", "")}

    async def list_tabs(self):
        self.tabs = [page for page in self.panel.context.pages
                     if page != self.panel and urlsplit(page.url).scheme in {"http", "https"}]
        return {"tabs": [dict(id=index, label=f"{await page.title()} · {crm_origin(page.url)}")
                         for index, page in enumerate(self.tabs)]}

    async def select_tab(self, index):
        crm = self.tabs[index]
        crm_origin(crm.url)
        if crm not in self.initialized:
            await crm.add_init_script(self.recorder)
            await crm.evaluate(self.recorder)
            self.initialized.add(crm)
        crm.set_default_timeout(6000)
        self.crm = crm
        return {"message": "CRM tab selected. Leads page par Add Lead ka demo record karein."}

    async def update(self, message):
        if not self.panel.is_closed():
            await self.panel.evaluate("(message) => window.setBotStatus(message)", message)

    async def teach(self):
        from playwright.async_api import Error

        url = self.crm.url
        crm_origin(url)
        await self.crm.evaluate("window.crmBot.start()")
        await self.crm.bring_to_front()
        try:
            while True:
                if self.stop or self.panel.is_closed() or self.crm.is_closed():
                    return {"message": "Demo cancelled."}
                if crm_origin(self.crm.url) != crm_origin(url):
                    raise ValueError("CRM tab doosri site par chala gaya. Login karke demo dobara record karein.")
                try:
                    recording = await self.crm.evaluate("window.crmBot?.state()")
                except Error as exc:
                    if "Execution context was destroyed" not in str(exc):
                        raise
                    await asyncio.sleep(0.25)
                    continue
                if recording and recording.get("cancelled"):
                    return {"message": "Demo cancelled."}
                if recording and recording.get("completed"):
                    break
                await asyncio.sleep(0.25)
            workflow = compile_workflow(url, recording)
            if self.workflow and self.workflow["url"] == url:
                workflow["success"] = self.workflow.get("success", "")
            self.save_workflow(workflow)
            return {"message": "Demo recorded.", "workflow": self.workflow_status()}
        finally:
            if not self.crm.is_closed() and crm_origin(self.crm.url) == crm_origin(url):
                await self.crm.evaluate("window.crmBot.clear()")
            if not self.panel.is_closed():
                await self.panel.bring_to_front()

    def save_workflow(self, workflow):
        temporary = self.workflow_path.with_suffix(".tmp")
        temporary.write_text(json.dumps(workflow, ensure_ascii=False, indent=2), encoding="utf-8")
        temporary.replace(self.workflow_path)
        self.workflow = workflow

    async def perform(self, action, row):
        parts = urlsplit(self.crm.url)
        current_route = f"{crm_origin(self.crm.url)}{parts.path or '/'}"
        if current_route != action["route"]:
            raise ValueError("Expected CRM page nahi mili. Login aur demo flow check karein.")
        target = self.crm.locator(action["selector"])
        kind = action["kind"]
        if kind == "click":
            if action["selector"].startswith("button[id=radix-"):
                label = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", action["text"])
                pattern = r"\s*".join(re.escape(word) for word in label.split())
                target = self.crm.get_by_role("button", name=re.compile("^" + pattern + "$"))
            actual = await target.evaluate(r"(el) => (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 160)")
            if actual != action["text"]:
                raise ValueError("CRM button ya option ka label badal gaya. Demo dobara record karein.")
            await target.click()
            if await target.get_attribute("role") == "radio":
                from playwright.async_api import expect
                await expect(target).to_be_checked()
        elif kind == "fill":
            value = row[action["field"]] if "field" in action else action["value"]
            await target.fill(value)
            await target.blur()
        elif kind == "select":
            actual = await target.evaluate("(el, value) => Array.from(el.options).find(o => o.value === value)?.label",
                                           action["value"])
            if actual != action["label"]:
                raise ValueError("CRM dropdown ka option badal gaya. Demo dobara record karein.")
            await target.select_option(value=action["value"])
        else:
            await target.set_checked(kind == "check")

    async def apply_settings(self, settings):
        from playwright.async_api import expect

        channel = self.crm.locator('select:has(option[value="Field Lead"])')
        if await channel.count() != 1:
            raise ValueError("Jarvis Lead Channel dropdown nahi mila. CRM form check karein.")
        await channel.select_option(label=settings["channel"], force=True)
        selected_label = await channel.locator("option:checked").text_content()
        if selected_label.strip() != settings["channel"]:
            raise ValueError("Lead Channel selection confirm nahi hui.")
        product = self.crm.get_by_role("radio", name=settings["product"], exact=True)
        await product.click()
        await expect(product).to_be_checked()
        for key in ("activity", "load", "range", "segment"):
            if settings.get(key) and (key != "activity" or settings["channel"] == "BTL Activity"):
                await self.select_setting(key, settings[key])
        if settings.get("pincode"):
            pin = self.crm.get_by_placeholder("6-digit pincode", exact=True)
            await pin.fill(settings["pincode"])
            await pin.blur()
        # State can determine the available city options.
        for key in ("state", "city"):
            if settings.get(key):
                await self.select_setting(key, settings[key])

    async def select_setting(self, key, value):
        from playwright.async_api import Error
        try:
            await self._select_setting(key, value)
        except Error as exc:
            raise ValueError(f"{LABELS[key]}: '{value}' CRM mein select/confirm nahi hua. Exact option check karein.") from exc

    async def _select_setting(self, key, value):
        from playwright.async_api import expect
        label = LABELS[key]
        # Native selects may be visually hidden behind the CRM's custom trigger.
        selects = self.crm.locator("select")
        matches = []
        for index in range(await selects.count()):
            item = selects.nth(index)
            labels = await item.locator("option").all_text_contents()
            if value in [text.strip() for text in labels]:
                matches.append(item)
        if len(matches) == 1:
            await matches[0].select_option(label=value, force=True)
            await expect(matches[0].locator("option:checked")).to_have_text(value)
            return
        target = self.crm.get_by_role("combobox", name=re.compile(r"^" + re.escape(label) + r"(?:\s|$)", re.I))
        if await target.count() != 1:
            target = self.crm.get_by_role("combobox").filter(has_text=re.compile(
                r"^(?:Select\s+)?" + re.escape(label) + r"(?:\s*\([^)]*\))?$", re.I))
        if await target.count() != 1:
            raise ValueError(f"{label} dropdown nahi mila. CRM form kholkar preview check karein.")
        if await target.evaluate("e => e.tagName") == "SELECT":
            await target.select_option(label=value, force=True)
            await expect(target.locator("option:checked")).to_have_text(value)
            return
        await target.click()
        option = self.crm.get_by_role("option", name=value, exact=True)
        await option.click()
        await expect(target).to_contain_text(value)

    def batch_actions(self, settings):
        if not settings:
            return self.workflow["actions"]
        def overridden(action):
            key = action.get("setting")
            if key and (settings.get(key) or key == "activity" and settings["channel"] != "BTL Activity"):
                return True
            for field, options in CATALOGS.items():
                if not settings.get(field) and not (field == "activity" and settings["channel"] != "BTL Activity"):
                    continue
                if action.get("label") in options or action.get("text") in options:
                    return True
                text = action.get("text", "").casefold()
                if action["kind"] == "click" and text == "select " + LABELS[field].casefold():
                    return True
            return False
        return [action for action in self.workflow["actions"]
                if not (action["kind"] == "select" and action.get("label") in CHANNELS)
                and not (action["kind"] == "click" and action.get("text") in PRODUCTS)
                and not overridden(action)]

    async def stopped(self):
        return self.stop or self.panel.is_closed() or await self.crm.evaluate("window.crmBot.stopped()")

    async def progress(self, title, row):
        if crm_origin(self.crm.url) != crm_origin(self.workflow["url"]):
            raise ValueError("CRM tab doosri site par chala gaya. Login aur demo flow check karein.")
        details = f"{row['name']}  ·  {row['phone']}\n{row['product']}"
        if row["notes"]:
            details += "\n" + row["notes"]
        await self.crm.evaluate("([title, details]) => window.crmBot.progress(title, details)", [title, details])

    async def run(self, payload, preview):
        if not self.workflow:
            raise ValueError("Pehle Teach one entry se CRM demo record karein.")
        if crm_origin(self.crm.url) != crm_origin(self.workflow["url"]):
            raise ValueError("Selected tab recorded CRM site se match nahi karta.")
        settings = payload.get("settings")
        if settings:
            validate_settings(settings)
            if settings.get("channel") not in CHANNELS or settings.get("product") not in PRODUCTS:
                raise ValueError("Lead Channel aur Product Type select karein.")
            if urlsplit(self.workflow["url"]).hostname != "jarvis.eulerlogistics.com":
                raise ValueError("Batch channel/product selection Jarvis CRM ke liye configured hai.")
        product = settings["product"] if settings else None
        source = validate_rows(payload["rows"], product) if "rows" in payload else parse_rows(payload["text"], product)
        selected = [row for row in source if row["include"]]
        if "rows" in payload and any(row["issue"] for row in selected):
            raise ValueError("Selected rows mein errors hain. Name/phone edit karein ya checkbox hataayein.")
        duplicates = sum(row["duplicateOf"] is not None for row in selected)
        rows = [row for row in selected if not row["issue"] and row["duplicateOf"] is None]
        if not rows:
            raise ValueError("Batch mein koi ready lead nahi hai.")
        if settings and not self.workflow["notes"] and any(row["notes"] for row in rows):
            raise ValueError("Notes fill karne ke liye notes field wala demo record karein.")
        success = payload["success"].strip()
        if not preview:
            if not success:
                raise ValueError("CRM ka exact save confirmation text daalein.")
            self.save_workflow({**self.workflow, "success": success, "settings": settings or {}})
        origin = crm_origin(self.workflow["url"])
        states = dict(self.db.execute("SELECT phone, state FROM submissions WHERE crm = ?", (origin,)))
        pending = next((phone for phone, state in states.items() if state == "pending"), None)
        if pending and not preview:
            return {"error": f"{pending} ka save status CRM mein verify karein.", "pending": pending}
        ready = rows[:1] if preview else [row for row in rows if row["phone"] not in states]
        if not ready:
            return {"message": "Ready leads pehle hi is bot se save ho chuki hain."}
        await self.crm.bring_to_front()
        await self.crm.goto(self.workflow["url"], wait_until="domcontentloaded")
        await self.crm.evaluate("window.crmBot.resetStop()")
        saved = 0
        for index, row in enumerate(ready, 1):
            if await self.stopped():
                break
            if index > 1:
                await self.crm.goto(self.workflow["url"], wait_until="domcontentloaded")
            await self.update(f"{index}/{len(ready)} · {row['name']} · {row['phone']}")
            await self.progress(f"CRM Bot · {'Preview' if preview else f'{index}/{len(ready)}'}", row)
            for action in self.batch_actions(settings):
                if await self.stopped():
                    break
                await self.perform(action, row)
                await self.progress(f"CRM Bot · {'Preview' if preview else f'{index}/{len(ready)}'}", row)
            if await self.stopped():
                break
            if settings:
                await self.apply_settings(settings)
                await self.progress(f"CRM Bot · {'Preview' if preview else f'{index}/{len(ready)}'}", row)
            if preview:
                return {"message": "Chrome CRM mein pehli lead fill hai. Preview mein Save click nahi hota."}
            confirmation = self.crm.get_by_text(success, exact=True)
            if await confirmation.filter(visible=True).count():
                raise ValueError("Confirmation text Save se pehle hi dikh raha hai. Koi unique success message use karein.")
            await self.progress(f"CRM Bot · Saving {index}/{len(ready)}", row)
            await asyncio.sleep(0.7)
            if await self.stopped():
                break
            if not self.claim_submission(origin, row["phone"]):
                raise ValueError("Ek aur save pending hai ya ye phone pehle hi save ho chuka hai. Batch dobara check karein.")
            try:
                await self.perform(self.workflow["save"], row)
                await confirmation.filter(visible=True).first.wait_for(state="visible", timeout=8000)
                if crm_origin(self.crm.url) != origin:
                    raise ValueError("CRM changed site while saving.")
            except Exception:
                message = f"{row['phone']} ka save confirm nahi hua. CRM mein check karein."
                if not self.crm.is_closed():
                    await self.crm.evaluate("(m) => window.crmBot.finish('CRM Bot · Check save', m)", message)
                return {"error": message, "pending": row["phone"]}
            self.resolve({"phone": row["phone"], "saved": True})
            saved += 1
        message = f"{saved}/{len(ready)} CRM saves confirmed."
        await self.crm.evaluate("(m) => window.crmBot.finish('CRM Bot · Batch result', m)", message)
        if not preview and len(rows) > len(ready):
            message += f" {len(rows) - len(ready)} pehle se saved."
        if duplicates:
            message += f" {duplicates} repeated rows skip hui."
        return {"message": message}

    def claim_submission(self, origin, phone):
        with self.db:
            insert = self.db.execute(
                """INSERT OR IGNORE INTO submissions
                   SELECT ?, ?, 'pending' WHERE NOT EXISTS
                   (SELECT 1 FROM submissions WHERE crm = ? AND state = 'pending')""",
                (origin, phone, origin),
            )
        return insert.rowcount == 1

    def resolve(self, payload):
        origin = crm_origin(self.workflow["url"])
        phone = payload["phone"]
        with self.db:
            if payload["saved"]:
                self.db.execute("UPDATE submissions SET state = 'saved' WHERE crm = ? AND phone = ? AND state = 'pending'",
                                (origin, phone))
            else:
                self.db.execute("DELETE FROM submissions WHERE crm = ? AND phone = ? AND state = 'pending'",
                                (origin, phone))
        return {"message": "Save status updated. Run batch se aage badhein."}


async def main():
    from playwright.async_api import async_playwright

    LOCAL.mkdir(exist_ok=True)
    db = sqlite3.connect(LOCAL / "submissions.sqlite3")
    db.execute("CREATE TABLE IF NOT EXISTS submissions (crm TEXT, phone TEXT, state TEXT, PRIMARY KEY (crm, phone))")
    try:
        async with async_playwright() as driver:
            print("Chrome mein chrome://inspect/#remote-debugging se Allow remote debugging ON rakhein.", flush=True)
            print("Chrome connection popup mein Allow dabayein.", flush=True)
            browser = await driver.chromium.connect_over_cdp("chrome", no_defaults=True, timeout=60_000)
            panel = await browser.contexts[0].new_page()
            bot = Bot(panel, db)
            await panel.expose_binding("botRequest", bot.dispatch)
            await panel.goto((ROOT / "panel.html").as_uri())
            await panel.bring_to_front()
            done = asyncio.Event()
            panel.on("close", lambda _: done.set())
            browser.on("disconnected", lambda _: done.set())
            await done.wait()
    finally:
        db.close()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
