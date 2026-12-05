# Pharma One website

December 2026 update: admin licence issuance (gateway, wallet, manual receipt, complimentary), wallet checkout for customers and approved sellers, assigned CRM leads/follow-ups, restricted CRM/support staff and scoped customer support tickets. See README-DOKPLOY.md for migration and operation details. The update is verified with local PHP/MySQL tests and browser checks; no Docker build is required for these checks.

Laravel 12, PHP 8.2+, MySQL 8 or compatible MariaDB, Node.js 22+ for the Ed25519 signer. The local preview uses the existing XAMPP MySQL-compatible server and a separate database named pharma_one_portal.

## Local preview

Open http://127.0.0.1:8088. Four local preview accounts are recorded in storage/app/private/local-preview.json. The explicit local-only command php artisan pharma:local-preview creates them. These accounts are for this local development database.

Start the site with php artisan serve --host=127.0.0.1 --port=8088. Run php artisan schedule:work in a separate process for trial, renewal and follow-up reminders.

Paid plans start empty. Sign in as admin, create the desired year-based or lifetime plans, set their final prices and margins, and publish them. A linked distributor receives the difference between distributor and partner margin. Direct distributor sales receive the full distributor margin. An account override replaces the relevant plan rate.

## Production setup

For Docker Compose / Dokploy use **README-DOKPLOY.md**, Dockerfile, docker-compose.yml and .env.dokploy.example. The container setup includes migrations, persistent volumes, readiness checks, a scheduler/worker and a signing-identity guard. It excludes local preview data and private keys from build context.

1. Install Composer dependencies using composer install --no-dev --optimize-autoloader.
2. Set APP_ENV=production, APP_DEBUG=false and APP_URL to the public HTTPS domain. Keep a persistent APP_KEY and keep the environment file outside public access.
3. Configure a dedicated MySQL database and credentials in .env. Run php artisan migrate --force.
4. Point the web server document root at public. Grant the application user write access to storage and bootstrap/cache.
5. Copy the existing seller signing key securely to a private server folder and set PHARMA_SIGNING_KEY to its absolute path. Set PHARMA_PUBLIC_KEY to the matching public key and PHARMA_SIGNING_NODE to the Node executable. Existing desktop installations trust this signing identity. The signing key must stay outside public, downloads and customer packages.
6. Set PHARMA_DOWNLOAD_PATH to the current installer and PHARMA_DESKTOP_VERSION to its version. Desktop 2.7.0 supports the portal buttons and arbitrary year plans.
7. Create an owner using php artisan pharma:owner owner@example.com --name="Owner name" --phone=9876543210. Enter the password at the hidden prompt.
8. In admin, configure SMTP, Renflair, Razorpay and/or Cashfree. Stored secrets are encrypted with APP_KEY and secret inputs remain blank after saving. Keep APP_KEY backed up with the database.
9. Configure gateway webhooks at https://your-domain/webhooks/razorpay and /webhooks/cashfree. Razorpay uses the configured webhook secret, Cashfree uses the PG secret. Keep gateway test/live modes aligned with the provider account.
10. Run the Laravel scheduler every minute using php artisan schedule:run. It builds reminders hourly. Run php artisan pharma:reminders to refresh immediately.
11. Set SESSION_SECURE_COOKIE=true with HTTPS. Use php artisan optimize after deployment.
12. In desktop Store settings, set Online licence website to the public HTTPS origin, or set PHARMA_PORTAL_URL for the desktop launch. The current development default is http://127.0.0.1:8088.

## Payments, renewals and wallets

Orders are priced on the server. Browser checkout completion does not issue a key. The server fetches the gateway's captured/successful payment state and validates amount and INR currency. Duplicate successful callbacks return the same licence and do not duplicate wallet credit. Machine expiry is locked during issuance so renewals extend the recorded expiry.

For an existing offline key issued before this portal, admin first opens Licences and imports its signed key. The signature and machine identity are verified and the existing expiry is used for renewal.

Payout requests move money from available to reserved balance. Admin pays through their bank and enters the actual bank-transfer reference, or rejects the request to release funds. Bank account details are encrypted and a snapshot is retained for each payout. A negative available balance after refunds must be resolved before paying reserved requests.

Full refund events reverse commissions once and mark the portal licence refunded. A previously issued offline key cannot be remotely revoked while the desktop is offline. Partial refunds are recorded for admin reconciliation.

Referral rewards are fixed-value coupons configured by admin and issued once per referred customer after a verified eligible purchase. Public coupons reserve capacity when an order is created. The same saved order can be retried.

## Customer tracking and delivery

Both email and phone OTP verification are required for portal access. Seller applications require admin approval before sales and payouts. OTP codes are hashed, expire in ten minutes and allow five attempts. Resends have a cooldown and route rate limits.

Anonymous installer downloads have no customer identity. Customers link their desktop Machine ID and actual trial start through the portal, or a seller records the trial. Reminders use these recorded dates, while the desktop enforces its own trial.

The portal generates in-app reminders. Actual email/phone delivery requires configured providers and balance. Current integration checks use mocked provider responses and signatures. Run test-mode end-to-end payments and OTP delivery with your own accounts before switching to live.

## Verification

php artisan test uses the separate MySQL database pharma_one_portal_test. It exercises contact verification, role access, both payment providers, duplicate events, renewal signatures compatible with the desktop, wallet reservations, refund reversal and reminders. Test data does not use the preview database.

No public domain or live payment credentials have been configured by this implementation. The homepage displays the published five-year plan dynamically; the owner-requested local price is ₹8,500. Future prices remain editable in Admin > Plans. The Marg comparison links official sources checked on 21 November 2026 and distinguishes their entry prices from a five-year total. Review those sources when prices change. Pharmacy scenes and generic device photographs are AI-generated illustrations, not customer endorsements or certified hardware models.

The updated public pages were checked at desktop and 390px mobile widths. Product CSV was exported through the desktop UI and imported into a fresh isolated database: barcodes `0000123` and `0000456` retained their leading zeroes. Keep barcode columns formatted as Text in spreadsheets.

Portal entry forms are progressively enhanced into native dialogs with a fixed header/action footer, keyboard focus handling and validation-error reopening. Search/filter controls and immediate payment-status actions remain on the page. Password visibility controls include login, signup and integration credentials. Referral/coupon sharing supports the system share sheet or a WhatsApp/email/copy dialog. Sharing an account-specific reward never transfers its eligibility. Coupon links prefill checkout; the server still validates ownership, expiry and available uses.

Portal password recovery is linked from Sign in. Admin > Integrations > SMTP must be configured for reset emails. Laravel's password broker stores hashed, 60-minute, single-use tokens, with per-email and IP request throttles. Only enabled accounts can reset; successful resets rotate remember tokens and clear database-backed sessions. Password visibility icons switch between eye and crossed eye without moving on hover/click. Recovery tests cover delivery configuration, token hashing, expiry/reuse, disabled accounts, confirmation, session revocation and login with the new password. Actual SMTP delivery still needs a configured provider; automated email tests use fake notifications.

The landing page includes a year-ending software offer based on the published five-year plan, a hardware-package quote CTA and an illustrative amount-prefilled UPI payment flow. Package hardware pricing is confirmed separately. The illustrated QR is not a live payment QR. WhatsApp artwork comes from Bootstrap Icons; its licence is retained at public/images/bootstrap-icons-LICENSE.txt. Four-role navigation, form dialogs, Escape/focus behaviour, server validation retention and mobile layouts were checked in the local browser.
