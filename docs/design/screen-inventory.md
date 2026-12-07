# TransferTrack V1 Screen Inventory

**Status:** Phase 3 / D1 approved  
**Scope:** Screen purposes, content, actions, and states. This is not a visual design specification.

## Conventions

- **Responsive** means the capability works on desktop, tablet, and mobile browsers.
- Admin-only access and recipient ownership are enforced server-side/database-side; navigation visibility is not authorization.
- Totals always remain grouped by currency, with no conversion or combined grand total.
- Loading, error, validation, success, and empty/no-results states apply where relevant; specific differences are noted below.

## Authentication and account

| Screen / interaction | Role | Purpose | Key information | Primary actions | Secondary actions | Important states | Layout priority |
|---|---|---|---|---|---|---|---|
| Sign in | Admin, recipient | Authenticate through the configured provider | Sign-in fields and concise help | Submit sign-in | Provider-managed recovery/access | Idle, submitting, generic failure, success/role redirect | Responsive |
| Provider recovery/access | Admin, recipient | Continue provider-managed invitation or recovery | Safe instructions and provider flow feedback | Continue provider flow | Return to sign in | Pending, success instruction, generic failure | Responsive |
| Access denied / unavailable | Admin, recipient | Explain a protected page cannot be opened without revealing foreign-record existence | Safe generic explanation | Return to role home or sign in | Retry where appropriate | Unauthorized, inactive recipient, unavailable/error | Responsive |
| Account menu / sign out | Admin, recipient | End the current authenticated session | Role-appropriate account context | Sign out | None required | Normal, signing out, sign-out failure | Responsive |

## Admin screens

| Screen / interaction | Role | Purpose | Key information | Primary actions | Secondary actions | Important states | Layout priority |
|---|---|---|---|---|---|---|---|
| Admin dashboard | Admin | Summarize transfers for a selected period | Period; count; recent transfers; totals per currency; method/category breakdowns; activity over time (counts and amounts per currency); distinct recipient count | Change period; open transfer/list | Navigate to reports | Default current Cairo month; loading; no transfers; query error; populated | Desktop-first, responsive |
| Transfer list | Admin | Find and open transfers | Date, recipient, description, amount/currency, method, category, archive indication as relevant | New transfer; open detail | Search/filter; include/view archived; clear filters; paginate if needed | Loading; no records; no matches with filters retained; error; populated | Desktop-first, responsive |
| Transfer search and filters | Admin | Narrow transfer results | Date range, recipient, method, category, currency, amount range, relevant text, archive inclusion | Apply filters/search | Clear filters | Empty; invalid date/amount range; loading; error | Responsive |
| New transfer | Admin | Record a reported historical transfer | Recipient, title/description, positive amount, currency (EGP default), date, method, category, optional notes/reference, attachments | Save transfer | Cancel/return | Lookup loading; validation; upload rejection/failure; save error; success | Responsive, mobile-friendly |
| Transfer detail | Admin | Inspect a transfer and its traceability context | Stable identifier; all transfer fields; creator and Cairo-local timestamps; archive state; attachment list and visibility | Edit; archive or restore | View/download attachment; change visibility; remove attachment | Loading; unavailable/denied; error; archived; no attachments; populated | Responsive |
| Edit transfer | Admin | Correct a transfer with audit history | Editable transfer fields and current values | Save changes | Cancel | Loading; validation; save error; concurrent-edit conflict/reload; success | Responsive |
| Archive confirmation dialog | Admin | Confirm archive and optionally capture reason | Transfer identification and effect on ordinary results/totals | Confirm archive | Cancel | Submitting; failure; success; optional reason omitted/provided | Responsive dialog |
| Restore interaction | Admin | Return an archived transfer to active results | Transfer identification and restoration effect | Restore | Cancel if confirmation is used | Submitting; failure; success | Responsive dialog or inline action |
| Attachment upload interaction | Admin | Add private proof to a transfer | PDF/JPG/JPEG/PNG; 10 MB per file; maximum five per transfer | Select/upload | Cancel/retry | Validating; uploading; unsupported/oversize/over-limit/corrupt rejection; failure; success; no broken entry | Responsive |
| Attachment visibility interaction | Admin | Control recipient access to one attachment | Attachment name/type and visibility; new uploads default hidden | Enable/disable recipient visibility | Cancel | Saving; failure; success | Responsive dialog or inline action |
| Attachment removal confirmation | Admin | Remove a file and revoke application access | Attachment identification and removal consequence | Confirm removal | Cancel | Submitting; failure; removed/success | Responsive dialog |
| Recipients list | Admin | Find and manage profiles | Name, permitted contact summary, active/deactivated status, access state | Add recipient; open profile | Search; status filter where available (P1) | Loading; no recipients; no matches; error; populated | Desktop-first, responsive |
| Add recipient | Admin | Create a recipient profile | Required name; optional contact details and internal notes | Save recipient | Cancel | Validation; save error; success | Responsive |
| Recipient detail | Admin | Review a profile and access state | Name, contact details, internal notes, active/deactivated status, access association/provisioning state | Edit; provision/associate access; deactivate/reactivate | Open related transfers | Loading; missing access; error; active/deactivated; provider operation pending/failure | Responsive |
| Edit recipient | Admin | Update recipient profile data | Name, optional contact details, internal notes | Save changes | Cancel | Validation; save error; conflict if supported; success | Responsive |
| Provision recipient access interaction | Admin | Link/provision provider-managed access to the correct profile | Recipient identity, access state, safe provider outcome | Start provisioning/association | Retry/reconcile where available | Pending; success; provider failure; unmatched account; safe error | Responsive dialog or focused page |
| Deactivate/reactivate confirmation | Admin | Change the single recipient state governing protected access | Recipient identity; access consequence; retained transfer history | Confirm state change | Cancel | Pending; failure/reconciliation outcome; success; current state | Responsive dialog |
| Reports | Admin | Review/export a filtered transfer report | Approved filters; matching rows/count; per-currency totals; archive policy | Export filtered CSV | Adjust/clear filters; open transfer | Loading; no records/no matches; query or export error; populated; export success | Desktop-first, responsive |
| Activity history | Admin | Review chronological administrative changes | Actor, time, action, target, concise change summary | Open target where available | Filter by date, actor, action, target (P1) | Loading; no events; error; populated; no filter matches | Desktop-first, responsive |
| Categories management | Admin | Maintain flat categories while preserving historical display | Category name and active/deactivated state | Add; rename; deactivate/reactivate | Cancel edit | Initial/empty list; validation; error; success; historical inactive values retained | Responsive |
| Transfer methods management | Admin | Maintain flat methods while preserving historical display | Method name and active/deactivated state | Add; rename; deactivate/reactivate | Cancel edit | Initial/empty list; validation; error; success; historical inactive values retained | Responsive |
| Currencies management | Admin | Maintain supported currencies and default behavior | Currency code/label, enabled state, EGP default, historical-use context | Add/configure or deactivate currency; set default as permitted | Cancel edit | Initial EGP/USD; validation; in-use currency retained historically; error/success | Responsive |

## Recipient screens

| Screen / interaction | Role | Purpose | Key information | Primary actions | Secondary actions | Important states | Layout priority |
|---|---|---|---|---|---|---|---|
| My transfers | Recipient | Review personal transfer history | Date, description, amount/currency, method, category | Open own transfer | Search/filter by date, category, method, currency, relevant text; clear filters | Loading; no history; no matches with filters retained; error; populated | Mobile-first, responsive |
| Recipient search and filters | Recipient | Narrow only the authenticated user's records | Date range, category, method, currency, relevant text | Apply filters/search | Clear filters | Empty; invalid range; loading; error; scope remains own records | Mobile-first, responsive |
| My transfer detail | Recipient | Review an authorized personal transfer | Date, description, amount/currency, method, category, permitted notes/reference, visible attachments | View/download eligible attachment | Return to own history | Loading; denied/not found without foreign disclosure; error; no visible attachments; populated | Mobile-first, responsive |
| My profile | Recipient | View permitted information on the linked profile | Permitted profile fields (at minimum name); no internal notes or account controls | None (read-only) | Return to transfers | Loading; error; populated | Responsive |

## Shared and cross-cutting states

| State / interaction | Role | Purpose | Key information | Primary actions | Secondary actions | Important states | Layout priority |
|---|---|---|---|---|---|---|---|
| Loading state | Admin, recipient | Indicate a protected page or operation is in progress | Context-appropriate progress without stale unauthorized data | Wait or retry if offered | Navigate back where appropriate | Initial load; refresh; mutation pending | Responsive |
| Empty collection state | Admin, recipient | Explain that no records exist yet | Context-specific explanation; offer relevant admin create action | Admin: create relevant record/list value | Navigate elsewhere | Distinguish first-use empty from filtered no-match | Responsive |
| Error state | Admin, recipient | Explain a failed read/write safely | Concise actionable message; no secrets or foreign-record existence | Retry or return to safe role home | None unless defined later | Read/write failure; authorization denial; provider failure | Responsive |
| Form validation state | Admin | Explain rejected or missing input | Field-level guidance; amount/date/file constraints as relevant | Correct and resubmit | Cancel | Required field; non-positive amount; unsupported precision; invalid range; server validation | Responsive |
| Success feedback | Admin, recipient | Confirm completed operation | Concise result and saved record context where appropriate | Continue to saved record/list | Dismiss | Save, archive/restore, status/visibility change, CSV export, attachment action | Responsive |
| Confirmation dialog pattern | Admin | Prevent accidental consequential state changes | Target and clear consequence | Confirm | Cancel | Idle; pending; error; completed | Responsive |

## V1 coverage review

- Transfer lifecycle: create, view, edit, archive confirmation, archived review, restore, search/list, and report/export.
- Recipient lifecycle: profile create/view/edit, provider access provisioning/association, active/deactivated state, read-only recipient profile, and scoped history.
- Settings: categories, methods, currencies, and default currency, with historical preservation.
- Dashboard/reporting: period, Cairo date semantics, archive policy, and separate currency totals.
- Attachments: upload constraints, default-hidden recipient visibility, visibility change, authorized view/download, removal confirmation, failure, and revocation.
- Activity history: required chronological admin review and optional P1 filters.
- Cross-cutting states: authentication, generic denial, loading, empty, validation, error, success, and confirmation.
