# TransferTrack — Requirements

**Status:** Approved for V1 (Phase 1 complete). Priority definitions: **P0** required for a safe, useful V1; **P1** valuable V1 capability after P0; **P2** optional or future capability.

## Functional requirements

### Authentication and authorization

- **FR-001 (P0):** The system shall require authentication for all application pages and private file access.
- **FR-002 (P0):** The system shall distinguish administrator and recipient permissions. V1 supports one administrator identity; recipients have read-only permissions.
- **FR-003 (P0):** The system shall associate a recipient login with exactly one recipient profile. A recipient shall retrieve only transfers whose recipient association matches that profile, on every list, detail, search, summary, export, and attachment request.
- **FR-004 (P0):** Recipient status shall be a single active/deactivated state. Deactivation shall block login and protected application access while preserving the profile and transfer history; reactivation restores access subject to authentication and authorization.
- **FR-005 (P0):** The administrator shall provision recipient accounts using the chosen authentication provider’s secure email-based capabilities. Account recovery shall use that provider’s secure capabilities. The application shall not manage plaintext passwords.

### Recipient management

- **FR-010 (P0):** The administrator shall create, view, and edit recipient profiles with a required name and optional contact details and internal notes.
- **FR-011 (P0):** The administrator shall deactivate and reactivate a recipient profile. This single status controls recipient login and protected application access. Deactivation/reactivation shall be logged and shall preserve existing records.
- **FR-012 (P0):** The administrator shall be able to associate or provision a login for a recipient profile and see whether access is enabled.
- **FR-013 (P1):** The administrator should be able to search recipients by name and contact information and filter active/deactivated profiles.
- **FR-014 (P0):** A recipient shall be able to view their own profile information. Internal administrator notes and account-management controls shall not be exposed to the recipient.

### Transfer records

- **FR-020 (P0):** The administrator shall create a transfer with a unique identifier, one recipient, title/description, positive amount, explicit currency, date-only transfer date, method, and category. Notes and reference number are optional. EGP is the default; EGP and USD are initially supported; the admin selects currency for each transfer.
- **FR-021 (P0):** The system shall record creator, creation time, and last-modified time for each transfer.
- **FR-022 (P0):** The administrator shall view transfer details and edit transfer fields. Edits shall be reflected in administrative activity history.
- **FR-023 (P0):** The administrator shall archive a transfer after confirming the action. An archive reason is optional. Archived records shall be excluded from default lists, dashboard totals, and reports; the administrator can view them.
- **FR-024 (P0):** V1 shall not require a payment status. A transfer record represents a transfer reported as made; the system shall not imply that payment or settlement was verified.
- **FR-025 (P0):** Recipients shall not create, edit, archive, or delete transfer records.
- **FR-026 (P0):** The administrator shall be able to restore an archived transfer. Restoration shall return it to active views/totals according to its date and filters and shall be recorded in the activity log. Permanent transfer deletion is not available in V1.

### Methods and categories

- **FR-030 (P0):** The system shall provide starter methods: Cash, Vodafone Cash, InstaPay, Bank transfer, and Other. The administrator shall be able to add, rename, deactivate, and reactivate methods.
- **FR-032 (P0):** The system shall support a flat category/purpose value for each transfer and starter categories Support, Gift, Reimbursement, Personal, and Other. The administrator shall be able to add, rename, deactivate, and reactivate categories.
- **FR-033 (P0):** Deactivated methods/categories shall be unavailable for new transfers but remain associated with and displayed on historical records. Renaming shall not rewrite historical display.
- **FR-034 (P0):** The administrator shall be able to configure the supported currency list, initially EGP and USD, with EGP as the default. Each transfer explicitly stores the currency selected by the administrator.

### Attachments

- **FR-040 (P0):** The administrator shall attach, view, and remove PDF, JPG, JPEG, or PNG files, up to 10 MB per file and 5 attachments per transfer. Only the administrator can remove attachments.
- **FR-041 (P0):** Recipient visibility shall be configurable per attachment and default to disabled on upload. A recipient may access an attachment only when visibility is enabled and the attachment belongs to their own transfer.
- **FR-042 (P0):** Attachments shall be stored privately and served only through authenticated, authorized access; public file URLs are prohibited. Removal shall immediately revoke application access and be recorded.

### Search, dashboard, and reporting

- **FR-050 (P0):** The administrator shall search and filter transfers by date range, recipient, method, category, currency, and amount range. Date filters use Africa/Cairo local calendar boundaries.
- **FR-051 (P0):** The administrator shall be able to search relevant textual transfer fields, including title/description, notes, and reference number, in addition to structured filters.
- **FR-052 (P0):** Transfer results shall show the number of matching records and total amounts grouped by currency.
- **FR-053 (P0):** The administrator dashboard shall show period total(s) grouped by currency, transfer count, recent transfers, and method/category breakdowns for the selected period. The default period is the current Africa/Cairo calendar month. Dashboard summaries exclude archived records. No exchange-rate conversion or mixed-currency grand total is permitted.
- **FR-054 (P0):** The dashboard shall show transfer activity over time, including counts and amounts grouped by currency, and the distinct recipient count for the selected period. These summaries shall use the same period, exclude archived records, and never combine currencies.
- **FR-055 (P0):** The administrator shall export the filtered transfer results as CSV, respecting active/archive filters and the same filters as the on-screen results.
- **FR-056 (P0):** A recipient shall be able to view, search, and filter only their own transfers. Recipient filters shall include date range, category, method, and currency, and may include relevant text search. All results and any summaries shall be restricted to that recipient’s records and group amounts by currency.

### Activity history and settings

- **FR-060 (P0):** The system shall record actor, timestamp, action, target, and concise change summary for transfer creation, edits, archive and restoration; recipient profile changes and deactivation/reactivation; attachment changes; and method/category/currency changes.
- **FR-061 (P1):** The administrator should be able to filter activity history by date, actor, action type, and target where practical.
- **FR-062 (P0):** The administrator shall manage methods, categories, and supported currencies as defined in FR-030 through FR-034.
- **FR-063 (P2):** Recipient-facing activity summaries beyond the transfer list/detail are excluded from V1 and may be considered later; the administrative audit log remains unavailable to recipients.

## Nonfunctional requirements

- **NFR-001 (P0):** The interface shall be responsive and usable on current desktop and mobile browser sizes.
- **NFR-002 (P0):** Common list, detail, and dashboard views shall provide clear loading, empty, and error states.
- **NFR-003 (P0):** Application timezone is Africa/Cairo. Transfer dates are date-only values and shall not shift through timezone conversion. Creation and modification timestamps shall be stored in UTC and displayed in Cairo local time. Date filtering/reporting shall use Cairo local calendar boundaries.
- **NFR-004 (P0):** The system shall support configurable currencies, initially EGP and USD with EGP as default, without silently converting or combining amounts from different currencies.
- **NFR-005 (P1):** Common administrative searches and pages should remain usable at the expected small-scale volume; deployment-specific performance targets should be set before implementation.
- **NFR-006 (P1):** The product should be deployable using low-cost hosting and managed services appropriate for a single developer.

## Security requirements

- **SEC-001 (P0):** Enforce authorization on the server for every protected operation; hiding interface controls alone is insufficient.
- **SEC-002 (P0):** Apply recipient ownership filtering at the data-access boundary for details, lists, searches, aggregates, exports, and files.
- **SEC-003 (P0):** Deny access to another recipient’s record without disclosing whether that record exists.
- **SEC-004 (P0):** Protect sessions and credentials using the selected authentication provider’s secure practices; never store or log plaintext passwords.
- **SEC-005 (P0):** Store and serve attachments privately, validate file type and size, and prevent executable content from being served as active application content.
- **SEC-006 (P0):** Use encrypted transport in deployment and restrict administrative access to authenticated administrator identity.
- **SEC-007 (P0):** Do not include secrets, sensitive attachment data, or unnecessary financial details in logs or error messages.
- **SEC-008 (P1):** Apply reasonable login abuse protections and document backup and recovery procedures before launch.

## Data integrity requirements

- **DIR-001 (P0):** Each transfer shall have one stable unique identifier and one associated recipient.
- **DIR-002 (P0):** Amount must be greater than zero and stored/displayed with currency precision appropriate to that currency; no implicit conversion is allowed.
- **DIR-003 (P0):** Transfer date, creator, creation time, and modification time shall be present and valid.
- **DIR-004 (P0):** Transfer date is a date-only value; created/modified timestamps are UTC instants displayed in Africa/Cairo.
- **DIR-005 (P0):** A method/category deactivation or rename shall not remove the historical association or alter its historical display.
- **DIR-006 (P0):** Archiving/restoring shall preserve transfer details and attachment/audit references. Permanent transfer deletion is not available in V1.
- **DIR-007 (P0):** A failed attachment upload shall not leave a misleading attachment entry on a transfer; removed attachments shall immediately lose application accessibility.
- **DIR-008 (P1):** Concurrent edits should not silently overwrite newer changes; the user should receive a conflict message and be able to reload.

## User stories and acceptance criteria

### Authentication and access

- **US-01 (P0):** As an administrator, I want to sign in so that only I can manage the full transfer history. **Acceptance:** unauthenticated requests are redirected or denied; a recipient session cannot access administrator actions.
- **US-02 (P0):** As a recipient, I want to sign in and see my own records. **Acceptance:** a recipient sees only records linked to their profile; attempting a different recipient’s identifier returns an access-denied/not-found response and reveals no details.
- **US-03 (P0):** As an administrator, I want to deactivate a recipient without losing history. **Acceptance:** one status change blocks sign-in and protected access, including an existing session on its next protected request; records remain visible to the administrator; the change is logged. Reactivation restores recipient access under normal authorization.

### Recipient management

- **US-10 (P0):** As an administrator, I want to maintain recipient profiles. **Acceptance:** required name is validated; optional details/internal notes can be saved; recipients cannot edit their profile or see internal notes; deactivation preserves the profile and transfers and blocks recipient access.
- **US-11 (P0):** As an administrator, I want to provision access for the correct recipient. **Acceptance:** provider-based email provisioning/recovery is used without application-managed plaintext passwords; the account is linked to one profile and recipient access resolves to that profile’s records only.
- **US-12 (P0):** As a recipient, I want to review my profile information. **Acceptance:** I can view only the profile linked to my account; internal notes and administrative access controls are not shown.

### Transfers and attachments

- **US-20 (P0):** As an administrator, I want to record a transfer. **Acceptance:** required values are validated; amount is positive; recipient, method, category, date, and currency are saved; creator and timestamps are populated; the new transfer appears in the list and history.
- **US-21 (P0):** As an administrator, I want to correct a transfer. **Acceptance:** edited values are persisted, modification time changes, and activity history records the actor, time, target, and changed fields.
- **US-22 (P0):** As an administrator, I want to archive and restore a record. **Acceptance:** archiving requires confirmation, accepts an optional reason, excludes the record from default lists/reports/dashboard totals, and logs the action; admin can view and restore it; restoration is logged and makes it eligible for active results again. Permanent deletion is unavailable.
- **US-23 (P0):** As an administrator, I want to attach proof. **Acceptance:** PDF/JPG/JPEG/PNG files up to 10 MB each and no more than five per transfer upload; unsupported/oversize/excess files are rejected; files are private; only admin can remove them.
- **US-24 (P0):** As a recipient, I want to view proof for my transfers. **Acceptance:** an attachment is inaccessible to recipients by default; when admin enables its visibility, only the recipient owning the transfer can access it. Direct URL/identifier changes cannot bypass checks.

### Search, dashboard, and reports

- **US-30 (P0):** As an administrator, I want to search and filter historical transfers. **Acceptance:** text search covers title/description, notes, and reference number; selected text and structured filters combine predictably; empty results are clear; totals match the filtered records and remain separated by currency.
- **US-31 (P0):** As an administrator, I want an overview for a period. **Acceptance:** dashboard period is visible; totals, count, method/category breakdowns, and recent transfers reflect the selected period and exclude archived records; amounts are grouped by currency.
- **US-34 (P0):** As an administrator, I want to review transfer activity over time and recipient counts. **Acceptance:** the selected period’s timeline shows transfer counts and amounts grouped by currency, and the dashboard shows the distinct recipients represented; archived transfers are excluded and no mixed-currency total is calculated.
- **US-32 (P0):** As an administrator, I want to export a filtered report. **Acceptance:** CSV rows match the selected filters and archive policy; exported totals/records do not include data outside the administrator’s chosen results.
- **US-33 (P0):** As a recipient, I want to find and filter my prior transfers. **Acceptance:** date-range, category, method, and currency filters (and available text search) operate only within that recipient’s record set; direct access to another recipient’s record remains denied.

### Activity and settings

- **US-40 (P0):** As an administrator, I want to review important changes. **Acceptance:** supported changes produce an activity entry with actor, time, action, and target; secrets and file contents are absent.
- **US-41 (P0):** As an administrator, I want to manage categories, methods, and currencies. **Acceptance:** starter category and method lists match the specification; admin can add, rename, deactivate, and reactivate categories/methods; deactivated values cannot be selected for new transfers and historical display/association is preserved; currency list begins with EGP and USD, defaults to EGP, and currency is selected per transfer.

## Edge cases

- A recipient is deactivated while signed in: subsequent protected requests are denied; profile and transfer history remain available to the administrator. Reactivation restores access.
- A transfer references a deactivated method/category: show the historical value and do not silently replace it.
- A report includes multiple currencies: show separate totals and no combined grand total.
- A date range has an end before its start: reject it with a clear validation message.
- An amount filter is invalid or has a minimum greater than its maximum: reject it clearly.
- An attachment has an unsupported extension/type, exceeds 10 MB, would exceed five attachments on a transfer, is empty/corrupt, or upload fails: reject it without creating a broken attachment reference.
- A newly uploaded attachment is recipient-hidden until the admin explicitly enables visibility; removing it immediately revokes application access and creates an activity entry.
- A transfer is archived only after confirmation; optional reason is recorded. It is excluded by default from lists/reports/dashboard, remains admin-viewable, and can be restored with an activity entry.
- A currency is disabled after being used: historical records continue to display the currency; it is unavailable for new transfers.
- Search results contain no matches: present an empty state and preserve the selected filters.
- Two administrators are not in scope; if administration expands, concurrent editing behavior must be revisited.

## Remaining requirements decisions

No product behavior remains unresolved in this requirements set. Provider selection, private file storage/retention and malware scanning, and backup/recovery procedures are implementation/operations decisions and must be resolved before launch without weakening these requirements.
