# Browser review — no new EXE build

Preview: http://127.0.0.1:3213/ (isolated synthetic store).

- Full-screen billing hides navigation and restores it through Exit or Escape. Products and bill lines scroll independently; totals and checkout actions stay visible. Drafts, filters and bill quantities survive the transition and refresh.
- Each account can save keyboard shortcuts in Settings → Keyboard shortcuts. Defaults: F2 product search, F6 hold, F7 held bills, F8 checkout, F9 full-screen, Ctrl+Shift+B point of sale. Reserved browser/Windows keys and duplicate mappings are rejected.
- Consistent SVG action/section icons and descriptions on hover or keyboard focus. The language selector is available in the normal header and the full-screen billing toolbar. A header selection is personal to the signed-in account.
- Hindi covers forms, menus, tables, dialogs, instructions, warnings, payment labels, reports and invoice amount-in-words. Input values, product/customer identities, database codes, invoice numbers and import/export column formats remain business data; language switching does not rewrite them.
- Owners can delete unused product/customer/vendor records after confirming a reason. Referenced records can be archived/restored; party accounts with a balance must be settled first.
- Owners can cancel a sale/purchase with a reason and stock confirmation. Cancellation creates a complete credit/debit note, restores sale stock or removes received purchase stock, and preserves the original invoice, payments and audit trail. Existing payments become party credit; actual refunds are settled from the ledger. Legacy unnamed walk-in invoices require explicit refund confirmation. Partial-return invoices and purchases without sufficient batch stock cannot be cancelled. Repeated requests cannot create duplicate reversals.

The previously delivered Setup EXE has not changed. These changes are source/browser-only until a new build is requested. Existing installed software is not replaced by the preview.

## Search, dialogs and account controls

- Product/batch and long master selectors offer text suggestions with Arrow keys, Enter and Escape. Write-off searches both product name and batch number while preserving the actual batch ID.
- Dialog headings/instructions and action buttons remain visible; long forms scroll between them. Tables have sticky column headings. Register pagination returns to the table start, and register serial numbers continue across pages.
- Owners can select/highlight products, customers or vendors and delete up to 100 unused records together with a reason. Any referenced record blocks the entire operation; financial registers have no bulk-delete control.
- Staff Delete removes access and hides the staff account from the active management list. Historical invoices, cashier identity and audit records remain. Self-deletion is blocked.
- Keyboard shortcut settings now include all main pages and common workflows such as receiving purchases, adding customers/vendors, creating returns, write-off and counter closing. Settings remain personal and role checks still apply.
- Checkout customer name/mobile fields show matching customers directly; choosing one fills both fields. Both remain editable and required. There is no separate customer-search field.
- Settings → Your account → Keep me signed in on this device is optional and lasts 90 days. Default login uses a session cookie and an eight-hour server session. Remembered token digests survive application restart; signing out, changing the password, deleting/disabling staff, or licence expiry prevents access. Turning the preference off revokes remembered sessions for that account.

Validation: 112 automated checks passed. Browser checks covered searching/selecting a batch by number, customer keyboard selection from mobile, global Reports shortcut, remembered-login preference after refresh, page numbering/scroll reset, select-all highlighting, and a 1,494 px purchase form scrolling inside a 391 px body with visible header/footer.

## Password recovery (2.6.1)

Login → Forgot password asks for an existing active account username, the complete licence key currently activated on this machine, a new 12–128 character password and confirmation. The old password is not needed. Trial access, the displayed licence number, expired/wrong-machine keys and different signed keys cannot authorize recovery. Activate/renew first if the installed licence is not active. Licence-key verification does not silently activate or replace a licence.

Successful recovery preserves business records, audits the recovery with the licence identifier (no key/password), disables remembered-login preference, revokes the target account's sessions and returns to sign-in. Disabled/deleted accounts stay inaccessible. Cross-origin requests are rejected and recovery is limited to five attempts per 15 minutes from the requesting address. Keep the full activation key private: it is also an account recovery credential.
