"""Offline regression checks: isolated Chrome fixtures, no CRM submissions."""
import sqlite3
import unittest
from html import escape
from playwright.async_api import async_playwright
from bot import Bot, ROOT, CATALOGS, PRODUCTS, CHANNELS
from fields import validate_settings


class SettingsTests(unittest.IsolatedAsyncioTestCase):
    async def test_navigation_remove_and_review_scroll(self):
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(channel="chrome", headless=True)
            context = await browser.new_context(viewport={"width":1366,"height":900}, reduced_motion="reduce")
            context.set_default_timeout(8000)
            await context.route("https://**/*", lambda route: route.fulfill(body="<title>Jarvis fixture</title>"))
            crm = await context.new_page()
            await crm.goto('https://jarvis.eulerlogistics.com/leads/create')
            panel = await context.new_page()
            bot = Bot(panel, sqlite3.connect(':memory:'))
            errors = []
            panel.on('pageerror', lambda error: errors.append(str(error)))
            await panel.expose_binding('botRequest', bot.dispatch)
            await panel.goto((ROOT / 'panel.html').as_uri() + '#setup-heading')
            await panel.wait_for_function('backendAvailable && document.querySelector("#tabs").options.length === 1')
            await panel.locator('.setup-link').click()
            await panel.locator('#select').click()
            await panel.wait_for_function('document.querySelector("#selected").textContent.includes("Jarvis fixture")')
            self.assertIs(bot.crm, crm)
            self.assertNotIn('error', await panel.evaluate('request("tabs")'))
            denied = await bot.dispatch({"frame":crm.main_frame}, 'tabs', None)
            self.assertEqual(denied['error'], 'Batch tab unavailable.')

            await panel.locator('#data').fill('First Lead 9876543210\nSecond Lead 9123456780')
            await panel.locator('#review').click()
            await panel.wait_for_function('!running && document.querySelector("#rows").children.length === 2')
            self.assertTrue(await panel.evaluate('document.activeElement.id === "review-heading" && scrollY > 0'))
            # A focused Remove previously left old DOM rows in place and crashed validation.
            await panel.get_by_label('Row 1 name', exact=True).fill('Edited Lead')
            await panel.get_by_label('Row 1 remove karein', exact=True).click()
            await panel.wait_for_function('document.querySelector("#rows").children.length === 1 && rows.length === 1')
            self.assertEqual(await panel.get_by_label('Row 1 name',exact=True).input_value(), 'Second Lead')
            await panel.get_by_label('Row 1 remove karein', exact=True).click()
            await panel.wait_for_function('rows.length === 0 && !document.querySelector("#empty-state").hidden')
            await panel.reload()
            await panel.wait_for_function('backendAvailable')
            self.assertEqual(await panel.locator('#rows tr').count(), 0)

            await panel.locator('details').filter(has=panel.locator('#ocr-text')).locator('summary').click()
            await panel.locator('#ocr-text').fill('Scanned Lead 9988776655')
            await panel.locator('#import-ocr').click()
            await panel.wait_for_function('document.querySelector("#rows").children.length === 1')
            self.assertTrue(await panel.evaluate('document.activeElement.id === "review-heading" && scrollY > 0'))
            self.assertFalse(await panel.get_by_label('Row 1 CRM mein bhejein',exact=True).is_checked())
            self.assertFalse(errors, errors)
            await browser.close()

    async def test_panel_and_crm_settings(self):
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(channel="chrome", headless=True)
            context = await browser.new_context(viewport={"width": 1366, "height": 900})
            context.set_default_timeout(8000)
            await context.route("https://**/*", lambda route: route.abort())
            crm = await context.new_page()
            def select(label, values):
                return f'<label>{label}<select><option></option>' + ''.join(f'<option value="{escape(v)}">{escape(v)}</option>' for v in values) + '</select></label>'
            html = select("Lead Channel", CHANNELS)
            html += ''.join(f'<button role="radio" aria-checked="false" onclick="this.setAttribute(\'aria-checked\',\'true\')">{escape(v)}</button>' for v in PRODUCTS)
            for key in ("load", "range", "segment"):
                html += select(key, CATALOGS[key])
            html += '''<button role="combobox" aria-label="Activity Type" id="activity-trigger" onclick="document.querySelector('#options').hidden=false">Select activity type</button>
              <div role="listbox" id="options" hidden><button role="option" onclick="document.querySelector('#activity-trigger').textContent=this.textContent;this.parentElement.hidden=true">Stand Promotion</button></div>
              <input placeholder="6-digit pincode">'''
            html += select("State", ["Delhi"]) + select("City", ["New Delhi"])
            await context.route("https://jarvis.eulerlogistics.com/leads/create", lambda route: route.fulfill(body=html,content_type="text/html"))
            await crm.goto("https://jarvis.eulerlogistics.com/leads/create")
            panel = await context.new_page()
            bot = Bot(panel, sqlite3.connect(":memory:"))
            bot.crm = crm
            errors = []
            panel.on("pageerror", lambda error: errors.append(str(error)))
            await panel.expose_binding("botRequest", bot.dispatch)
            await panel.goto((ROOT / "panel.html").as_uri())
            await panel.wait_for_function("document.querySelector('#product').options.length === 9")
            await panel.select_option('#channel', 'BTL Activity')
            await panel.select_option('#activity', 'Stand Promotion')
            await panel.select_option('#load', '500 - 800')
            await panel.select_option('#range', '101 - 150')
            await panel.select_option('#segment', 'Logistics')
            await panel.locator('summary').filter(has_text='Address').click()
            await panel.fill('#pincode', '110001')
            await panel.fill('#state', 'Delhi')
            await panel.fill('#city', 'New Delhi')
            settings = await panel.evaluate('settings()')
            validate_settings(settings)
            await bot.apply_settings(settings)
            self.assertEqual(await crm.locator('#activity-trigger').text_content(), 'Stand Promotion')
            self.assertEqual(await crm.get_by_placeholder('6-digit pincode').input_value(), '110001')
            self.assertEqual(await crm.locator('select:has(option[value="Delhi"])').input_value(), 'Delhi')
            self.assertEqual(await crm.locator('select:has(option[value="New Delhi"])').input_value(), 'New Delhi')
            self.assertEqual(await crm.locator('select:has(option[value="Logistics"])').input_value(), 'Logistics')
            original_workflow = bot.workflow
            bot.workflow = {"actions": [
                {"kind":"fill", "selector":"input[name=phone]", "field":"phone"},
                {"kind":"click", "text":"Agriculture"},
                {"kind":"click", "text":"Select activity type", "setting":"activity"},
                {"kind":"fill", "selector":"input[name=City]", "value":"Old City", "setting":"city"},
            ]}
            self.assertEqual(len(bot.batch_actions(settings)), 1)
            self.assertEqual(len(bot.batch_actions({"channel":"Field Lead", "product":PRODUCTS[0]})), 3)
            bot.workflow = original_workflow
            with self.assertRaisesRegex(ValueError, 'State'):
                await bot.select_setting('state', 'Not an available state')
            for value in ('Old Person 9876543210', 'New Person 9123456780'):
                await panel.evaluate('text => {const e = new Event("paste", {bubbles:true,cancelable:true});e.clipboardData={getData:()=>text};document.querySelector("#data").dispatchEvent(e)}', value)
                await panel.wait_for_function('(name)=>document.querySelector("#rows input[type=text]")?.value===name', arg=value.rsplit(' ',1)[0])
                await panel.wait_for_function('!running')
            self.assertEqual(await panel.locator('#rows tr').count(), 1)
            self.assertEqual(await panel.locator('#load').input_value(), '500 - 800')
            await panel.screenshot(path=str(ROOT / '.local/panel-desktop.png'), full_page=True)
            await panel.reload()
            await panel.wait_for_function('document.querySelector("#city").value === "New Delhi"')
            await panel.locator('.setup-link').click()
            self.assertTrue(await panel.locator('.setup details').evaluate('e=>e.open'))
            await panel.locator('.setup summary').click()
            self.assertEqual(await panel.locator('#rows tr').count(), 1)
            for width in (375, 768, 1024, 1440):
                await panel.set_viewport_size({"width": width, "height": 900})
                self.assertTrue(await panel.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Overflow at {width}')
            await panel.set_viewport_size({"width":375,"height":900})
            await panel.screenshot(path=str(ROOT / '.local/panel-mobile.png'), full_page=True)
            await panel.select_option('#channel', 'Field Lead')
            self.assertFalse(await panel.locator('#activity').is_visible())
            self.assertFalse(errors, errors)
            with self.assertRaisesRegex(ValueError, 'Activity Type'):
                validate_settings({"channel":"BTL Activity", "activity":""})
            with self.assertRaisesRegex(ValueError, '6 digits'):
                validate_settings({"pincode":"123"})
            self.assertEqual(len(CATALOGS['activity']), 31)
            self.assertEqual(len(CATALOGS['segment']), 34)
            await browser.close()


if __name__ == '__main__':
    unittest.main()
