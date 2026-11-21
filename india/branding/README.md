# Pharma One · application identity

The application name is Pharma One. The logo is used on login and Help & support. The seven-size Windows ICO (16–256 px) is embedded in the desktop EXE and used for window, installer, shortcut and uninstall icons. Public assets are under `public/branding/`.

Settings → Help & support is available to every signed-in role. Email: nyrexdeveloper@gmail.com. Call/WhatsApp: +91 9006580097. Credit lines: “Developed by nyrexDeveloper” and “Powered by Eway tech international pvt. ltd”. Contact links open only when the user clicks; no message or customer/store data is sent automatically.

Brand/support metadata is defined in `public/brand.js`. Change that file and rebuild to update distributed contact details. Existing store logos and invoice identity are preserved.

Compatibility: the existing installer AppId, package name, licence signing/public key, signed product ID, machine trial registry record and store/licence data locations remain unchanged. Retaining those internal names protects upgrades and previously issued keys. The installer removes the superseded application executable/shortcuts, then installs PharmaOne.exe; business databases are never part of that removal.

Build: `$env:PHARMASPOT_SETUP_ONLY='1'; node india/scripts/build-desktop.js`, then `node india/scripts/build-setup.js`. The result is `release/PharmaOne-Setup-2.5.0-x64.exe`. Existing 2.4.0 artifacts are preserved separately. Administrator installation/UAC and printer/scanner hardware checks remain untested in this session. The executable is unsigned.
