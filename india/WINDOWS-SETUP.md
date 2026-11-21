# Windows Setup · 2.5.0

Customer installer: `release/PharmaOne-Setup-2.5.0-x64.exe`.

Run Setup with administrator permission. The machine receives a 15-day trial from first installation. On first launch, create the store owner account. There is no shared default production password. Existing accounts, business data and backups are retained on upgrade.

After payment, the customer sends the Machine ID from login or Settings → Software licence. Use `seller-tools/Issue-Licence.cmd` to issue a one-year (`1y`), five-year (`5y`) or lifetime key. Send the complete activation key. They activate it from login or Settings and then sign in with their own account. See `seller-tools/README.md`.

At expiry all protected API access is blocked and the interface returns to activation/login. It checks once a second while running and checks again on requests after sleep. User data is retained. A licence number alone cannot replace a signed key or account password.

Store records normally remain in `%LOCALAPPDATA%\PharmaSpotIndia`, or the previously selected local data folder. Installer licensing state is separate under `%PROGRAMDATA%\PharmaSpotIndia\Licensing`; the machine's first-install anchor remains in the Windows registry. Uninstall/upgrade do not reset that trial anchor or erase business data. DPAPI and signed device-bound licences deter casual tampering; administrator modification, Windows reinstallation or full VM snapshots cannot be completely prevented offline.

The EXE is unsigned and may show Windows publisher warnings. The packaged application's real Windows startup/DPAPI/SQLite check and 97 automated tests passed. Full machine-wide installation requiring UAC has not been run in this non-elevated session. Printer/scanner hardware checks remain deferred as requested.

Build: install the official Inno Setup compiler in `india/.build-cache/inno`, then run `PHARMASPOT_SETUP_ONLY=1` with `node india/scripts/build-desktop.js`, followed by `node india/scripts/build-setup.js`. PowerShell uses `$env:PHARMASPOT_SETUP_ONLY='1'`. The desktop builder compiles the small DPAPI helper using Windows .NET Framework's C# compiler. `INNO_COMPILER` may select another trusted compiler path. Never recreate the existing signing identity or distribute `.seller-private` or seller-tools. Only the public verifier key is copied into customer packages.
