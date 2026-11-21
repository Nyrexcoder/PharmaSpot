# Owner licence issuing tool

Give customers only `release/PharmaOne-Setup-2.5.0-x64.exe`. Do not distribute this workspace, seller-tools, or `.seller-private`.

1. Customer installs Setup as administrator. A 15-day machine trial starts at installation. They create their own owner account; existing store accounts and data are retained.
2. Ask for the Machine ID shown on login or Settings → Software licence.
3. Double-click `Issue-Licence.cmd`, enter that Machine ID, `1y`, `5y`, or `lifetime`, then the customer/store name.
4. Send only the complete `PSI1...` activation key. They paste it into login → Activate or renew licence, or Settings → Software licence. Activation does not replace their username/password.

Command line alternative:

```
node india/seller-tools/licence.js issue MACHINE_ID 1y "Customer store name"
node india/seller-tools/licence.js issue MACHINE_ID 5y "Customer store name"
node india/seller-tools/licence.js issue MACHINE_ID lifetime "Customer store name"
```

Term starts when you issue the key, not when the customer eventually pastes it. Calendar-year expiry clamps 29 February to the last day of February. Renew by issuing a fresh key on payment; a key cannot shorten existing validity. Activation is tied to that Windows machine identity. Replacing Windows/hardware may require a replacement key. A licence number alone cannot activate: the signed activation key is required.

Back up `.seller-private/signing-private.pem` securely. The matching public key `licence-public.pem` is shipped in the application. Do not regenerate the signing identity during builds: old installations trust the original key. Losing the private key prevents issuing compatible renewals; sharing it permits unauthorized licence creation. Issued key records are saved only under `.seller-private`.

Expiry immediately blocks application API operations and clears sessions; the interface checks every second while active and returns to login. Suspended computers enforce expiry on waking/next request. Store databases and backups are not deleted. Licence state is independent of business backups and data-folder changes. The installer machine trial record and protected local activation state survive uninstall and upgrade. Customer licence state uses Windows DPAPI (machine scope), separate from store records. Restoring an entire Windows/VM snapshot, replacing Windows identity or modifying application binaries as administrator can bypass a fully offline system. There is no online revocation or reliable offline protection against those actions.

The Setup EXE is unsigned. A trusted code-signing certificate is a separate commercial release step. Physical printer/scanner testing remains deferred.
