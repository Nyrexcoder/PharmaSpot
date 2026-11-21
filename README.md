
# PharmaSpot Point of Sale

## Customized India edition

The customized offline medical-store edition is in [`india/`](india/README.md). It adds batch inventory, purchases, vendor/customer ledgers, Indian tax invoices, loose-unit sales, returns, secure staff accounts, reports and recovery workflows. Run `npm run start:web` for the local browser edition or see the India README for desktop setup, demonstration data, tests and operating boundaries. Original source files are retained; original NeDB records are not automatically migrated.

![GitHub package.json version](https://img.shields.io/github/package-json/v/drkNsubuga/PharmaSpot) ![GitHub all releases](https://img.shields.io/github/downloads/drkNsubuga/PharmaSpot/total) [![Build](https://github.com/drkNsubuga/PharmaSpot/actions/workflows/build.yml/badge.svg)](https://github.com/drkNsubuga/PharmaSpot/actions/workflows/build.yml) [![Release](https://github.com/drkNsubuga/PharmaSpot/actions/workflows/release.yml/badge.svg)](https://github.com/drkNsubuga/PharmaSpot/actions/workflows/release.yml) [![GitHub issues](https://img.shields.io/github/issues/drkNsubuga/PharmaSpot)](https://github.com/drkNsubuga/PharmaSpot) [![License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/drkNsubuga/PharmaSpot/blob/main/LICENSE)

![PharmaSpot Logo](assets/images/logo.svg)

PharmaSpot is a cross-platform Point of Sale system designed for pharmacies and built to streamline operations and enhance customer service.

The upstream download/login instructions below describe the original legacy app. The customized India edition starts with `npm run start:web` and requires your own owner account; it has no production default password.

## Features

✔️ **Multi-PC Support:** Allows multiple computers on a network to access a central database, ensuring data consistency across all locations.

✔️ **Receipt Printing:** Generate professional receipts for your customers, making transactions more convenient.

✔️ **Product Search:** Quickly find products by scanning barcodes, simplifying inventory management.

✔️ **Staff Accounts and Permissions:** Create user accounts with various permission levels to control access and actions within the system.

✔️ **Product and Category Management:** Easily manage your products and categorize them for efficient organization.

✔️ **User Management:** Administer and maintain user accounts for your staff members.

✔️ **Basic Stock Management:** Keep track of your inventory and update stock levels as needed.

✔️ **Open Tabs and Orders:** Manage open tabs and orders to accommodate customer preferences.

✔️ **Customer Database:** Maintain a customer database to personalize interactions and build loyalty.

✔️ **Transaction History:** Access a comprehensive record of all transactions for reference and reporting.

✔️ **Transaction Filtering:** Filter transactions by till, cashier, or status, providing valuable insights into your sales.

✔️ **Date Range Filtering:** Narrow down transactions based on specific date ranges for in-depth analysis.

✔️ **Custom Barcode Support:** Define custom barcodes for products, enhancing flexibility in inventory management.

✔️ **Product Expiry Date Tracking:** Keep an eye on product expiry dates to prevent sales of expired items.

✔️ **Profit Calculation:** Calculate profit per item and total profit, helping you make informed business decisions.

✔️ **Low Stock Alerts:** Receive alerts for low stock levels to avoid running out of popular products.

✔️ **Expiry Date Alerts:** Stay informed about product expiration dates, reducing waste and potential liabilities.

✔️ **Improved UI** Enjoy a fresh, modern look with enhanced display quality, making the user experience more appealing.


## Demo

https://github.com/user-attachments/assets/9b066b96-f06c-4b37-8211-58fd1fea5f01

| **Point of Sale** |  **Payment Point** |
|--|--|
|<img src="screenshots/pos.png" alt="PharmaSpot Demo - POS" width="80%"/>  |<img src="screenshots/payment.png" alt="PharmaSpot Demo - Payment" width="80%"/>|
| **Receipt** |  **Transactions** |
| <img src="screenshots/receipt.png" alt="PharmaSpot Demo-Receipt" width="80%"/>| <img src="screenshots/transactions.png" alt="PharmaSpot Demo - Transactions" width="80%"/>|
| **Status Alerts** | **More on the Roadmap** |
|<img src="screenshots/alerts.png" alt="PharmaSpot Demo - Status Alerts" width="80%"/>| <ul><li>Auto Updates</li><li>Back up</li><li>Restore</li><li>Export to excel</li></ul>


## Getting Started
- Download [PharmaSpot](https://github.com/drkNsubuga/PharmaSpot/releases/latest)
- Unzip the package to a location of your choice.
- Click the ``PharmaSpot`` executable in the folder
- Login for default user:

	- ``username:`` admin
	- ``password:`` admin

## For Developers
- Clone this project.
- Open terminal and navigate into the cloned folder.
- Run ```npm install``` to install dependencies.
- Run ```npm run start```.
- Run ```gulp``` to bundle css and js assets
- Run ```npm run test``` to run tests
  
## Credits

Adapted from [tngoman](https://github.com/tngoman/Store-POS).

Feel free to report any issues or suggest enhancements via [GitHub Issues](https://github.com/drkNsubuga/PharmaSpot/issues). 

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change. Take a moment to review the [Contributing Guidelines](https://github.com/drkNsubuga/PharmaSpot/blob/main/CONTRIBUTING.md).

## License

PharmaSpot Point of Sale is licensed under the [MIT License](https://github.com/drkNsubuga/PharmaSpot/blob/main/LICENSE).

POS: enlarged medicine images, FEFO batch MRP per base unit and strip, and cart rates/amounts. Focus the scan field (F2); keyboard/USB scanners configured with an Enter suffix add the barcode match. Repeat scans increment the existing line in its selected unit, with stock checks. Unknown/inactive/ambiguous barcodes show an error. Physical scanner hardware has not been verified.

Checkout: customer suggestions by name/mobile, inline customer creation with required name and 10-digit mobile (+91 accepted), normalized duplicate mobile protection, single payment method and optional reference. Customer creation, payment and sale commit atomically; retries are idempotent. Settings > Default invoice print size selects A4 or 80 mm; saving a bill opens that preview. Enter in the preview opens the print dialog. Physical printers remain an acceptance check.

Returns now use a keyboard-accessible searchable invoice selector (invoice / supplier bill number, customer or vendor name, mobile); only 12 suggestions render at once. Financial entries retain UTC `at` timestamps alongside business dates and display in IST. Historical timestamps are recovered from recorded audit/billing links when available; unknown times remain marked unavailable. Reports & registers includes date/cashier filters, original-billing Cash/UPI/Card/Bank receipts, new credit sales, subsequent ledger collections/refunds, daily and invoice-level registers, as-of customer outstanding balances (all cashiers), pagination and full CSV export. Return credits and paid refunds remain distinct; later ledger payments are not allocated to individual invoices.

Return notes (customer credit notes and supplier debit notes) open in the saved default A4/80 mm format, with both format buttons in the preview. Temporary switching leaves the saved preference unchanged; Enter and Print use the visible format. The 80 mm note uses compact medicine/quantity/credit columns with tax details under each medicine.

POS stock cards show red expired-unit warnings, gray disabled cards when no unexpired stock is available, and orange low-stock warnings at or below each medicine's Minimum stock threshold. Expired units never count toward available stock. Mixed expired/fresh stock remains saleable only from valid batches.

The India edition now has medicine/retail product types, configurable categories and package units, explicit expiry policy, mixed-product purchases/billing/returns, and product CSV filters. See india/PRODUCTION-READINESS.md for measured validation and outstanding release acceptance.
