# Pharma One 2.5.0 release acceptance

## Offline licensing and Setup EXE

Windows Setup EXE includes a 15-day machine trial, signed Ed25519 activation for one year, five years or lifetime, activation from login and Settings, server-side expiry gates and automatic return to login. Account passwords remain required. Store data is preserved. Windows DPAPI protects activation state outside the store database; an installer machine trial anchor survives uninstall. Seller tools and the private signing key are excluded from customer packages. See `seller-tools/README.md` for issuing and renewing keys and offline protection limits.

The Setup EXE requires administrator permission once to install program files and the shared machine trial record. It supplies Start menu/desktop shortcuts and an uninstaller. Uninstall retains store data and licensing state. The EXE is unsigned; obtain a trusted signing certificate before broader commercial distribution. ZIP/portable scripts below describe the earlier distribution route; customer trial distribution should use the Setup EXE.

## Completed software work

- Configurable store identity/logo, invoice size, theme colour, compact spacing, font size, menu icons, product images, default product kind/payment mode, reorder threshold, extra categories/whole-unit names, maximum discounts, credit policy and rounding. Business policies are validated on the server.
- Medicine and retail product masters; batch purchases, supplier/customer ledgers, FEFO sales, returns, cash/UPI/card/bank/credit reports and dated/timed financial records. Existing legacy product units and historical invoices retain their original interpretation.
- Record-wise SQLite storage with indexed dates, parties, invoice references and parent documents. Financial appends update changed records instead of rewriting all history. Legacy India snapshots migrate transactionally, keeping a pre-migration database safety copy.
- Server pagination for sales, purchases, returns, payments and finance report tables; historical invoice/customer/mobile lookup; explicit full CSV exports. Bootstrap includes only 100 recent rows per history collection; totals, balances, chart and margin are computed from complete history.
- Configurable automatic backup interval/retention, manual backups, integrity diagnostics and isolated backup/restore verification from Store settings. Manual and migration safety copies are not pruned by automatic retention.
- Windows x64 desktop runtime, sandboxed renderer, graceful shutdown, per-user installation/upgrade script, portable launch, file checksums, and owner-only data-folder selection. Data remains separate from program files. Existing data directories/accounts are preserved.

## Verification

- 112 automated Node tests passed, including HTTP authentication/CSRF/role boundaries, remembered sessions across restart/password changes, staff deletion, atomic bulk deletion, shortcuts, storage migration, accounting, expiry and backup recovery.
- Reproducible synthetic benchmark: 2,000 products, 1,000 customers, 50,000 invoices and 50,000 payments. All five timing gates passed; exact evidence is in `benchmarks/latest.json`. On this PC: paged history p95 532 ms, exact invoice lookup p95 433 ms, financial append p95 43 ms, bounded bootstrap 3.00 s, full-history finance report 5.55 s. These are measured local results, not a performance guarantee for other hardware.
- Electron 45.0.0 startup exercised with an isolated store: local service, built-in SQLite integrity, rendered page, unavailable renderer Node integration and invoice API presence passed. The official runtime archive SHA-256 matched the pinned package checksum.
- Browser acceptance used an isolated QA store for customization, product defaults/units, payment policy, reports and recovery. Test transactions were not added to the live store.
- Live and demonstration services restarted with separate databases; migration preserves account hashes and business records. Recovery proof and desktop/package proof are retained separately from user credentials.

## Deliverable and operation

Run `npm --prefix india run build` to create the versioned Windows folder and ZIP under `release/`. Extract the whole ZIP, then run `Install-PharmaSpotIndia.cmd`; no administrator rights are required. Run `app/PharmaSpotIndia.exe` for portable use. Close the application before upgrading program files. Installation does not overwrite store data. The package is unsigned; a signed executable/MSI and automatic signed updater are not included.

The first production launch creates an owner account; there is no default production password. Existing desktop stores are detected before selecting the default local data directory. An explicit `PHARMASPOT_DATA` launch override has priority. The owner can use the application menu to open/copy a store to a local folder; original files remain available. Keep the active SQLite database on a non-synced local disk. This workspace's explicitly configured live folder has not been silently relocated.

## Agreed exclusions and boundaries

- Physical printer and barcode scanner acceptance is deferred at the user's request. A4/80 mm layouts and keyboard-scan behaviour are implemented; physical devices were not tested.
- One report/export request supports up to 100,000 matching records per collection. Choose narrower date ranges for larger histories; a capped report raises an error rather than silently dropping rows. Expenses, closing records, write-offs and audit screens show recent history; all-time summary figures include full history.
- Quantities are integer packaged units. Weighed/fractional products and serial-number/warranty tracking are outside this version.
- Schedule X billing remains blocked. This is not a pharmacy licence, GST filing service, payment gateway confirmation, or legal compliance certification. Product tax/schedule settings and operational opening balances are supplied by the responsible store operator.
- Backups contain private data and are not encrypted; protect them and retain a separate-device copy. Local restore verification is not a separate-device disaster-recovery test. LAN certificates, simultaneous physical counters and a full cash-counter business day were not accepted in this environment.
- Hindi covers navigation, forms, reports, dialogs and invoice labels. Stored business names and import/export column identifiers retain their original values. External integrations and multi-branch replication are not included.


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
