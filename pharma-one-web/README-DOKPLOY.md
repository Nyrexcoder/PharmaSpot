# Pharma One — Dokploy deployment

## Update: 5 December 2026 — CRM, support and wallet checkout

Redeploy the updated source using the same environment, APP_KEY, signing identity and volumes. The one-shot `migrate` service applies `2026_12_05_000001_add_crm_and_admin_issuance` before app startup; do not run a database reset or import the UI test database.

- **Admin > Licences > Create / renew licence:** choose an existing customer/partner/distributor/admin account and published plan. Payment modes are Razorpay, Cashfree, recipient's wallet, manual receipt with a reference, and complimentary without payment. A reason is mandatory. Gateway modes remain pending until provider verification. Complimentary orders show `issued`, ₹0 revenue, no paid timestamp, commissions or referral reward. Manual receipts use the published plan price and require the administrator to confirm funds were received; no gateway verification or seller commission is implied. Admin-created orders do not generate referral rewards.
- **Wallet & payments:** customers, approved partners/distributors and admins can pay the full licence amount from their own available balance. Admin may debit the selected recipient's wallet when issuing on their behalf. Reserved payout funds are unavailable. Credits come from commissions or Admin > Wallet balances > Record an adjustment. This update does not add gateway wallet top-ups, wallet-to-wallet transfers or split wallet/gateway payments. Ledger debit and signing commit atomically; failed signing rolls the debit back. Retries use the same order rather than charging twice. Payouts remain for eligible sellers/admins.
- **Admin > People & approvals:** create a CRM & support staff account, or assign the `crm` role to an existing verified user. Staff see only their assigned leads and tickets, with no financial/admin/checkout access. Admin controls assignment and reassignment. Only the existing admin routes can grant this role; public signup cannot.
- **CRM & leads:** add a store/contact/source, assign staff, track new/contacted/demo/negotiation/won/lost stages, save conversation history and the next IST follow-up. Due filters and hourly reminders show follow-ups requiring attention. Winning a lead does not automatically issue a licence or create a portal account.
- **Customer support:** customers and sellers open tickets and read/reply to their own threads. Admin sees all tickets and assigns CRM staff. Assigned staff reply and resolve/close tickets; a customer's new reply reopens the issue. Ticket messages are customer-visible, not internal private notes. No unsolicited WhatsApp/email messages are sent by this module.
- Admin wallet balances, ledger and payout views show the linked user's name, email, mobile, role and account status instead of only IDs. Wallet accounts can be searched by name, email or mobile.

Update validation: 34 local PHP/MySQL tests passed with 268 assertions, including debit/signing rollback, reserved-fund protection, duplicate payment/commission prevention, recipient ownership, paid/free accounting, staff privilege boundaries and support privacy. Five-role browser checks verified navigation, entry dialogs, customer-visible replies and mobile layout. Templates and routes cache successfully. No Docker build was used to validate this update, per the owner's request. The source-only update ZIP does not contain a new installer; keep the existing installer-download volume and desktop version.

This package deploys the **Laravel website and customer/admin/partner/distributor portals**. It does not rebuild the Windows desktop installer. It uses PHP 8.4-FPM + Node 22, Nginx, MySQL 8.4, a queue worker and one Laravel scheduler.

## 1. Files and domain

- Connect your Git repository to a Dokploy **Docker Compose** service, not a Docker Stack.
- In the current repository the Compose path is `./pharma-one-web/docker-compose.yml`. In the standalone ZIP, use `./docker-compose.yml`.
- Use the repository/ZIP source as the build context. Do not use a raw Compose-only deployment: the Dockerfile and application source are required.
- Point the domain's DNS record to the Dokploy server.
- In Dokploy **Domains**, select service **web**, container port **8080**, path `/`, HTTPS and Let's Encrypt. Redeploy after changing the domain. Dokploy handles Traefik labels; app/database services have no published host ports.
- Dokploy normally creates `dokploy-network`. Set `DOKPLOY_NETWORK` if your installation uses a different external network.

Official reference: https://docs.dokploy.com/docs/core/docker-compose/domains

## 2. Set production Environment

Copy `.env.dokploy.example` into Dokploy's **Environment** editor and fill the values. The Compose file explicitly passes the application variables into the containers.

Generate a **new APP_KEY once for a fresh production database**:

```sh
docker run --rm php:8.4-cli php -r "echo 'base64:'.base64_encode(random_bytes(32)).PHP_EOL;"
```

Set `APP_URL=https://your-domain.com`, a strong `DB_PASSWORD`, and a different `MYSQL_ROOT_PASSWORD`. Keep APP_KEY and database passwords unchanged on redeploy. When restoring an existing portal database, use its original APP_KEY; it encrypts provider secrets and bank details. Do not copy local preview accounts into production.

### Existing licence signing identity

Desktop installations already trust a particular Ed25519 public key. The matching **existing** private key is required. The public key is included at `docker/licence-public.pem`; private keys are deliberately excluded from Docker images and this release ZIP.

On the owner's Windows computer, put the private key's base64 in a local file (do not post it in chat or commit it):

```powershell
$signingFile = 'C:\path\to\pharmaspot\india\.seller-private\signing-private.pem'
[IO.File]::WriteAllText('.\signing-key-base64.private.txt', [Convert]::ToBase64String([IO.File]::ReadAllBytes($signingFile)))
```

Paste that value into `PHARMA_SIGNING_KEY_B64` in Dokploy Environment. Restrict access to the project/environment editor. At startup it is saved with mode 0600 in a private named volume. Startup rejects a mismatched identity. An alternative is to mount/provision the existing PEM at `/var/lib/pharma/private/signing-private.pem` with uid/gid 33 and mode 0600, leaving the base64 variable empty.

Never regenerate the private key to fix a deployment error. Back up the original signing identity securely.

## 3. Deploy and create the owner

Click **Deploy**. Startup waits for MySQL, runs migrations in a single one-shot service and starts app/web/worker/scheduler. On an empty plan catalogue it creates the owner-requested **5-year ₹8,500 software plan**. Default partner/distributor margins are 15%/25%; review them in Admin > Plans before approving sellers. Existing plans and edited prices are retained on redeploy.

For automatic first-owner creation, set `PHARMA_OWNER_EMAIL`, `PHARMA_OWNER_NAME`, `PHARMA_OWNER_PHONE` and `PHARMA_OWNER_PASSWORD` before deploying. Those variables go only to the migration service. Existing admins and their passwords are never changed on redeploy. The separately supplied private environment file contains the owner's requested credentials; it is not part of this public source ZIP. Remove `PHARMA_OWNER_PASSWORD` from Dokploy Environment after the first successful deployment.

If automatic creation is not configured, open the deployed **app** service's terminal in Dokploy and run:

```sh
php artisan pharma:owner owner@your-domain.com --name="Your Name" --phone=9006580097
```

Enter a password of at least 12 characters at the hidden prompt. There are **no hardcoded production passwords** in the source/image. The local preview account command refuses to run in production.

## 4. Provision the Windows download

The installer stays in a persistent volume rather than Git or an image layer. The ZIP's `deploy-assets` directory includes the current installer and checksum; Docker excludes that directory from build context.

Upload that EXE to the server and set `PHARMA_INSTALLER_SHA256` to the value from its `.sha256` file in Dokploy Environment. Keep `PHARMA_DESKTOP_VERSION=2.7.1` for this installer and redeploy after editing environment values. On the server find your **app** container name with `docker ps`, then substitute it below:

```sh
docker exec -i YOUR_APP_CONTAINER /var/www/html/docker/entrypoint.sh install-installer < /path/to/PharmaOne-Setup-2.7.1-x64.exe
```

This verifies the Windows EXE header and SHA-256 before installing it atomically. Do not enable public download promotion until `/download` returns the installer. In the desktop app set **Online licence website** to the public HTTPS origin; the existing installer starts with its development URL until that setting is changed.

For an upgrade, upload the new installer, update version + checksum, run the installer command, then redeploy. The filename and advertised download version must match. Keep earlier installers for rollback.

## 5. Configure integrations and verify launch

In Admin > Integrations, configure SMTP, Renflair and Razorpay and/or Cashfree. SMTP handles email verification and password resets. Both contact verifications are required for customer/seller accounts. Use each gateway's test mode first and switch to live only after an end-to-end test.

Configure provider callbacks:

```text
https://your-domain.com/webhooks/razorpay
https://your-domain.com/webhooks/cashfree
```

Run:

```sh
docker exec YOUR_APP_CONTAINER php artisan pharma:production-check
docker compose ps
curl -fsS https://your-domain.com/ready
```

The launch check exits nonzero until required owner, integrations and installer are present. It checks configuration; it does not send OTPs or charge a card. Verify real email/phone OTP delivery, password reset delivery, one test payment/webhook, compatible licence activation/renewal and the installer download. The app's `/up` is the framework health route; `/ready` also checks the migrated database.

Review support details, plans, margins and the year-ending offer before launch. General updates/free support/paid customization policies are displayed on the site. Hardware bundle pricing is quoted separately. No live credentials or public domain are included in this package.

## 6. Persistent data, backups and updates

Named volumes retain MySQL, Laravel storage, the signing key and installers. Do not run `docker compose down -v` or remove these volumes during updates.

For server-side Compose commands and the backup helper, use Dokploy's deployed source directory, generated `.env` and **the exact existing Compose project name** (check `docker inspect YOUR_APP_CONTAINER --format '{{ index .Config.Labels "com.docker.compose.project" }}'`, then `export COMPOSE_PROJECT_NAME=THAT_VALUE`). This prevents creating or addressing a different stack. Run the included Linux backup helper there:

```sh
sh docker/backup.sh
```

It writes a compressed, consistent SQL snapshot into `./backups`. Schedule it daily on the server/Dokploy scheduler and copy the result off-server. Also configure Dokploy Volume Backups for `app-storage`, `licence-secrets` and `installer-downloads`, and keep APP_KEY separately in a secure backup. Keep backups private; they include account and financial data. A SQL dump alone does not restore signing keys or APP_KEY.

For a restore, stop web/app/worker/scheduler, restore into a fresh compatible MySQL instance, provision the original APP_KEY/signing identity and volumes, then redeploy. Example database restore, using the same Compose project/environment:

```sh
gzip -dc backups/pharma-one-TIMESTAMP.sql.gz | docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql --user="$MYSQL_USER" "$MYSQL_DATABASE"'
```

Routine update: take a backup, deploy the new source, inspect migrate/app/worker/scheduler logs, and check `/ready`. Migrations run once per deployment. Avoid overlapping deployments. Keep one scheduler instance; database cache locks prevent overlapping reminder runs. Worker restarts are automatic. For incompatible database changes restore the matching backup with the previous source; changing only the image cannot undo a migration.

Traefik terminates TLS. Forwarded headers are trusted because PHP has no host port and is reachable through the web container's private network. Keep the database and PHP services unpublished. Nginx exposes only `public/`, blocks dotfiles/arbitrary PHP execution and uses a non-root, read-only runtime. Runtime images exclude development dependencies, `.env`, private keys, local previews and backups. Logs go to container stderr/stdout with size limits.

## Release validation — 21 November 2026

- 24 Laravel tests passed with 171 assertions in an isolated MySQL-compatible test database.
- Actual Linux PHP/Node and non-root Nginx images built successfully; Composer's production dependency audit reported no published security advisories.
- A separate Docker Compose stack on MySQL 8.4 passed fresh migrations, readiness, host rejection, HTTPS proxy login/CSRF, signing with the existing desktop identity, checksum-matched installer transfer/download, volume persistence after recreation and SQL backup/restore.
- First-owner creation with the requested private environment credentials was verified separately. Existing owner password and edited plans are preserved on reinitialization.
- The ZIP was integrity-checked; private env values, signing private key, local preview data and development dependencies are excluded. The current Windows installer is included as a separate deploy asset.

Live domain/HTTPS provisioning and actual SMTP, Renflair and payment-provider delivery still require your Dokploy/provider configuration and launch checks. No remote production deployment was performed by these local tests.
