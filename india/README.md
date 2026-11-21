# PharmaSpot India

An offline-first Indian medical-store edition of PharmaSpot. Original MIT attribution remains in the repository root. This is a new implementation under `india/`; the original application sources remain available separately.

## Run

Requires Node.js 22.13+ (tested with 22.16). The web edition has **no third-party runtime dependencies**.

```powershell
# From repository root
npm run start:web
# Open http://127.0.0.1:3211
```

On first run, create your own owner account (12+ character password). There is no production default username/password. Complete store settings, add products and a vendor, and enter a purchase before making a sale. GST rates must be configured per product from applicable current classifications; the app does not assume that all medicines share one rate.

```powershell
# Desktop edition; first installation needs internet to download Electron
npm --prefix india ci
npm run start:desktop

# Separate synthetic demonstration, never use for real bills
npm run start:demo
# http://127.0.0.1:3212
# demo / Demo-only-India-2026!

# Tests
npm test
```

Once the runtime is installed, billing and all local modules work without internet. No remote fonts, CDNs, analytics, or payment gateway are required. Cash/UPI/card/bank entries are **payment records**, not bank/payment-provider verification.

## Implemented workflows

- First-run owner setup, scrypt password hashing, server-enforced admin/manager/cashier roles, disabled users, password changes, and password visibility controls.
- Medicine master: brand/name, composition, strength, manufacturer, HSN, configurable GST, barcode (leading zeroes preserved), rack, schedule, pack conversion and reorder level.
- Store logo upload in Store settings and medicine photo upload in Add/Edit medicine, with preview, replace/remove, local resizing, authenticated image serving and image-inclusive backup/restore. Logos appear in the fixed header and invoices; medicine photos appear in the catalogue and billing picker.
- Invoices/return notes without a historical logo use the current saved store logo; an existing historical logo keeps precedence. A4 and thermal previews start at the top. The print action embeds the logo locally and waits for image decoding before opening the print dialog, with an error/timeout instead of silently printing a missing logo. Desktop and keyboard print actions use the same preparation path. Physical printer output still requires device acceptance testing.
- Fixed desktop top navigation with large icons and labels, live 12-hour IST clock and human-readable dates. No side navigation is rendered.
- Centered up/down chevron smoothly switches the menu between icons + labels and compact labels only. The layout reclaims the released height and respects reduced-motion preferences.
- A colourful pharmacy theme adds distinct menu accents, tinted summary cards, an inline pharmacy illustration, illustrated empty states and softer chart colours. Graphics are local SVG/CSS, without network requests or additional runtime dependencies. Key card text/background contrast pairs were checked above 4.5:1.
- Refresh restores the open page, compact-menu mode, per-list search/filters/sort/pagination, scroll position, cart, open detail views and unsaved form drafts within the same browser tab, scoped to the signed-in user. Passwords, file selections and unsaved image bytes are excluded; re-enter/re-select those after refresh. Saved images remain in the database. No operation is automatically re-submitted on refresh; financial request IDs are retained for safe retries.
- Indeterminate processing feedback for slow requests, saves, CSV import, backup/restore, image conversion, large list filtering and exports. Submit controls are disabled while saving; completion and errors remove the indicator. No fabricated progress percentage is displayed.
- Live multi-word search, numeric/natural sorting, ascending/descending order, result counts, pagination and reset controls for medicines, batches, sales, purchases, parties, returns and payments. Stock, expiry, manufacturer, schedule, vendor, dates, cashier, payment and balance filters are available where applicable. Sales CSV and medicine CSV exports use the filtered/sorted result set, including all matching pages.
- Purchase invoices: vendor, supplier invoice uniqueness, date, batch, month-end expiry, paid/free units, discount, purchase rate, MRP, tax, and supplier payment.
- Batch inventory: quantities in base units, strip/box conversion, cost distribution including free quantities, expiry blocking, low-stock alerts, and reasoned stock write-offs.
- FEFO billing: automatic earliest-expiry allocation, multiple batches per medicine, line discount, MRP-inclusive GST, CGST/SGST or IGST from place of supply, whole-rupee rounding, financial-year invoice sequence, split payments, and named-customer credit.
- Hold/resume bills without reserving stock; expiry and stock rechecked on checkout.
- Customer and vendor opening balances, ledgers, receipts/payouts, return credits and refund settlement.
- Sales and purchase returns against original invoice lines, quantity caps, inspected restocking, damaged-return disposal, and printable return notes.
- Store identity, drug licence, GSTIN format/state validation, configurable invoice prefix, English/Hindi navigation, A4 invoices, compact 80 mm receipt layout, and browser Print / Save PDF.
- Sales/date/cashier filters, tax exports, cost-based gross margin, stock valuation, operating expenses, write-off costs, prescription register export, and audit history.
- Cash reconciliation by cashier, opening/count/expected/difference, and prevention of further financial entries after daily closing for that cashier.
- Atomic CSV medicine import with template; medicine, sales and prescription CSV exports; CSV spreadsheet-formula protection.
- Manual and configurable automatic integrity-checked backups, pre-restore safety backup, restore validation, and session invalidation after recovery.

## Security and persistence

The Node server owns a SQLite database in WAL mode. Each mutation uses `BEGIN IMMEDIATE`, lazily reads dependent records, validates the operation and commits its changed records together. A failed sale cannot leave stock partially decremented. Invoice numbering and idempotency results commit in the same transaction. SQLite locking protects against two server connections updating the same database at once.

Storage version 2 stores one JSON body per business record with indexed date, reference, party, actor and parent columns. Changed records commit atomically; history is not rewritten on each sale. Existing India snapshots migrate once with a database safety copy. Registers and finance tables use server pagination, while summary figures cover full history. A 50,000-invoice synthetic benchmark passed its local gates; see `benchmarks/latest.json`. Reports and full exports require a date range below 100,000 matching records per collection. Keep SQLite on the server's local disk; never share its file over SMB/OneDrive as the multi-counter mechanism.

Images are content-addressed BLOBs in a separate SQLite table; snapshots and invoices retain only their IDs. Browser uploads accept PNG/JPEG/WebP up to 5 MB and re-encode/rescale to at most 640 px. The server independently validates allowed MIME/signatures and caps stored images at 512 KB. SVG uploads are rejected. Image bytes are included and verified in backups; removing a photo from a current record does not delete historical invoice logos.

Desktop renderers have Node integration off, context isolation and sandboxing on, a restrictive CSP, permission denial, and external navigation/window blocking. HTTP endpoints use HttpOnly SameSite cookies, CSRF tokens, Origin/Host checks, login throttling and server-side role checks. Sessions expire after eight hours, after password changes and on server restart. Sensitive hashes/idempotency data are omitted from API snapshots.

The default server binds only to localhost. For other counters, use one central server over a trusted LAN with a valid certificate trusted by every client:

```powershell
$env:PHARMASPOT_HOST = '192.168.1.10' # Actual server IP, not a wildcard
$env:PHARMASPOT_CERT = 'C:\certificates\store.crt'
$env:PHARMASPOT_KEY = 'C:\certificates\store.key'
npm run start:web
# Clients open https://192.168.1.10:3211
```

Non-local binding is refused without TLS. No firewall rules are changed automatically. LAN/certificate provisioning and physical multi-counter tests remain site-specific. The central computer must stay on; individual clients do not maintain disconnected replicas.

## Data and recovery

- Browser-server default: `%LOCALAPPDATA%\PharmaSpotIndia\store.sqlite` on Windows.
- Desktop default: the same local data root, while an existing legacy Electron `userData/india/store.sqlite` takes precedence to preserve existing installations.
- `PHARMASPOT_DATA` overrides the directory; the owner can choose/copy a local data folder from the desktop application menu. The chosen location is saved in `%LOCALAPPDATA%\PharmaSpotIndia\runtime.json`. Explicitly launched workspace/demo stores remain separate.
- Demo: `india/.demo-data/`, separate from real data.
- Backups: `backups/` beside the database. Automatic backup runs while the app is open at the configured interval (default 24 hours), with configurable automatic-copy retention (default 30 days). Manual copies are retained. It cannot run while the machine/app is off. Store settings includes System health and Verify backup recovery.
- Backups include private customer/prescription data and password hashes. They are integrity checked, **not encrypted**. Protect the OS account/drive and keep a protected copy on another device. A backup beside the database alone does not protect against drive failure.
- Restore accepts India-edition envelopes only. The SHA-256 checksum detects corruption; it is not proof of a trusted sender. Restoring replaces all current India data and signs out all sessions; a safety backup is retained first.
- Existing NeDB data is **not automatically migrated**. Medicine masters can be imported through CSV. Historical invoices/batches/ledgers need a separately validated migration; do not mix original and India databases.

## Operating boundaries

- This is a locally tested implementation for a pilot, not a certified pharmacy/accounting/GST filing system. Review configured rates, licence details, invoices, rounding and returns with the store's accountant/pharmacist before real use.
- H/H1 sales require patient, prescriber, prescriber address and prescription reference. Keep the original prescription documents and required records. The software does not classify medicines automatically, establish prescription authenticity or implement retention/attachment/legal-signature workflows.
- Schedule X sale is explicitly blocked pending a dedicated controlled-drug workflow.
- Tax invoice fields and prescription workflows were informed by [CBIC invoice guidance](https://cbic-gst.gov.in/gst-invoice-rules.html), [CDSCO Drugs Rules](https://cdsco.gov.in/opencms/opencms/en/Acts-and-rules/Drugs-Rules/) and [PIB H1 register guidance](https://www.pib.gov.in/newsite/PrintRelease.aspx?lang=2&reg=48&relid=101251). These links are references, not a compliance guarantee.
- No GST filing/e-invoice/e-way-bill service, live UPI confirmation, WhatsApp delivery, cloud sync, multi-branch replication, automatic signed app updater, or signed Windows installer is included.
- Hindi currently covers navigation; full form/report translation remains to be completed.
- CSV works with spreadsheet apps; native XLSX import/export is not included. Imports support product masters, new customers/vendors and purchase invoices. Purchase import is the route for receiving batch stock.
- Printer layouts are implemented; physical thermal-printer calibration, barcode hardware, a full business day and real LAN deployments still need acceptance testing.
- Core writes are audited, but the database administrator can modify local files; this is not a tamper-proof audit service.

## Code map

Verification: 88 automated tests passed. Electron startup and built-in SQLite integrity passed with isolated stores. Browser acceptance covered customization, product defaults, payment policy, finance totals and backup recovery. See PRODUCTION-READINESS.md and benchmarks/ for evidence. Physical printer/scanner acceptance is deferred at the user's request.

- `store.js`: validation, permissions, business transactions, SQLite persistence and backups.
- `server.js`: local HTTP/optional LAN HTTPS, authentication, CSRF and static assets.
- `desktop.js`: isolated Electron window and local service lifecycle.
- `public/`: dependency-free responsive interface; no unsafe HTML from user records.
- `public/catalog.js`, `public/lists.js`: shared filter/sort logic and list controls.
- `images.js`: allowed image-format/size validation and content-addressed identifiers.
- `test/`: transactional, accounting, expiry, access-control, persistence and HTTP tests.

No scripts publish to the original author's repository as part of this workflow. Original root packaging/publishing configurations are inherited upstream and must be reviewed before making a distributable release.


## Medicine and retail product model

Products & stock manages medicine, personal care, baby care, nutrition/supplements, medical devices, first aid, hygiene and custom categories. Classification, GST/HSN and expiry requirements are configured per product, not inferred from its category. Product kinds are medicine and retail; only medicines expose salt, strength and prescription schedule. Medicines always require expiry and batch identifiers. Retail products can require expiry, or explicitly have no expiry; dated retail lots are still blocked after expiry.

Base units include tablet, capsule, piece, bottle, tube, sachet, packet, pair, roll, kit and device. Pack and outer-pack labels and conversion factors are configurable. Purchases, billing, returns and historical invoice snapshots retain their product quantities and labels. Non-expiring lots allocate after dated lots, then by receipt time. Empty retail batch fields receive a unique receipt lot identifier. Barcode scanning adds the product in its base unit; repeat scans increment its existing selected unit. Pack conversions, base units, type and expiry policy cannot change after receipt.

Existing records without new fields remain medicines with their original tablet/strip/box conversion. Existing invoices are not rewritten. Exported product CSV contains the extra classification/unit fields; legacy CSV columns remain accepted. Quantities are whole packaged units; weighed/fractional sales are not implemented.

Use the live store at http://127.0.0.1:3211 with your own owner account, real store identity and inventory. Port 3212 remains a separate synthetic demonstration. No sample product, customer, invoice or default login is created by the live server. Do not re-label demonstration invoices as real transactions.

Production acceptance evidence and remaining release gates are recorded in [PRODUCTION-READINESS.md](PRODUCTION-READINESS.md).


## Customization and Windows package

Store settings → Make it your store controls theme, spacing, font size, images/menu icons, default product/payment choices, custom categories/whole-unit labels, discount ceiling, credit policy, rounding and backup policy. The server enforces business settings.

Run `npm --prefix india run build` after installing Electron to create `release/PharmaSpotIndia-2.3.0-win32-x64.zip`. Extract the whole archive and run `Install-PharmaSpotIndia.cmd` for per-user installation, or launch `app/PharmaSpotIndia.exe` directly. Node.js/SQLite are bundled. Close the app before installing an update; store data/accounts/backups remain outside the program folder. Program files and archive include SHA-256 checksums. This release is unsigned.


## Tabbed pages and managed product options

Page sections open in accessible tabs; POS Billing and Sales history are separate, while the product picker and current bill stay together. Reports separate finance, totals, sales, prescriptions, audit and losses; finance has payment/invoice/day/collection/dues tabs. Settings and cash closing also have separate tabs. Tab selection and master search/status/page survive refresh per signed-in user. Arrow keys, Home and End navigate tabs.

Products & stock now manages Categories, Units, Brands & manufacturers and Racks & shelves. Each supports add, edit, activate/deactivate, search, status filtering and pagination. Duplicate names are blocked without regard to case. Used entries cannot be deleted; inactive entries are omitted from new product selections. Rename updates current product labels without changing stock quantities, pack factors or historical invoice snapshots. Existing custom values are retained. Customer/vendor contact details can also be edited; opening balances stay fixed.

Invoices show the saved customer mobile, total in Indian currency words (including paise), billing payment methods/amounts, payment references and credit balance in both A4 and 80 mm layouts. New invoices snapshot payment details; historical invoices resolve their original billing payments from indexed records.


## Customer, vendor and purchase CSV transfers

Customers, Vendors and Purchases each include Import CSV and Export CSV. Manager/owner access is required for imports. Customer export remains available to cashiers; vendor/purchase pages retain existing permissions. Exports include all rows matching current search/filter/sort settings, across pages.

Download the header template from the import dialog, fill it with UTF-8 CSV data and choose Validate & preview. Preview executes all business checks inside a rolled-back transaction: it does not consume invoice numbers, add records, change stock or modify balances. Confirm import validates again and commits the entire file atomically. File limits are 1 MB / 1,000 rows. File selections and previews must be reselected after refresh. Retry IDs protect a repeated confirmation.

Customer/vendor imports add new records; they do not update existing records or opening balances. Customers require unique ten-digit mobiles (optional +91 on input). Vendor duplicates by case-insensitive name, normalized phone or GSTIN are rejected. Opening amounts are rupees; exported currentBalance is informational and is not imported. Use full backup/restore for complete historical-account migration.

Purchase CSV has one row per product line. Rows sharing vendor and supplier invoice are grouped into one purchase. Create vendor/product masters first. Vendor accepts ID/name/phone/GSTIN; product accepts ID/barcode/exact name. Ambiguous names require a unique identifier. Dates use YYYY-MM-DD; expiry supports YYYY-MM or YYYY-MM-DD. Unit keys follow product type (tablet/strip/box or unit/pack/case); configured unit labels are accepted. Quantity, free quantity, batch, expiry, rate before tax, MRP including tax, discount and GST use normal purchase validation. Rate/MRP are per selected unit, amounts in rupees. Enter invoice paid/mode/reference once, or repeat identical values across its rows. Conflicting invoice values and existing supplier invoices reject the entire file. Import adds stock and vendor liabilities/payments together. Existing counter-closing restrictions apply.

Purchase exports include every matching product line, original unit/quantity/free fields, rupee values, batch/expiry, identifiers and entry timestamp. Payment amount/mode/reference appear on the first line of each invoice to prevent double counting; remaining lines are blank. Customer/vendor exports include opening and current balances. CSV output uses the same spreadsheet-formula protection as existing product exports.
