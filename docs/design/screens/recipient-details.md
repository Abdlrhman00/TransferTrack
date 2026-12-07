# Admin Recipient Details — V1 Screen Design

**Status:** Phase 3 / D4.2 approved  
**Role:** Administrator only

## Purpose and hierarchy

Recipient detail combines profile administration, access context, and a scoped view of the recipient’s transfer history. Structure it as:

1. Breadcrumb to the originating recipient list, preserving criteria where practical.
2. Recipient name and Active/Deactivated status.
3. Profile information: permitted contact details and admin-only internal notes.
4. Account/access context: provisioned state and safe provider-operation outcome.
5. Transfer history section with approved recipient-scoped filters.
6. Record-level actions: Edit, Provision access, Deactivate, or Reactivate as applicable.

## Profile and administrative context

Admins may view and edit the required name, optional contact details, and optional internal notes. Internal notes are explicitly marked admin-only and never enter recipient responses. Do not expose Auth UUIDs, invitation URLs, tokens, provider logs, or other recipients’ information.

The single Active/Deactivated profile status controls login and protected application access. Explain that deactivation preserves the profile and transfer history while blocking protected recipient access.

Account creation/provisioning context may show whether access is not provisioned, invitation/provisioning is pending, provisioned, or needs reconciliation. These are operational display states around the one product access status, not new user-facing account statuses.

## Transfer history integration

Show only transfers associated with this recipient profile. The default history excludes archived transfers, consistent with recipient-facing list behavior and the approved archive rules. Recipients do not receive an archive toggle. Admins can navigate to the full admin transfer detail/list for authorized review, including archived records, through the existing transfer-management workflow.

### History filters

Use the approved recipient-compatible filters: date range, category, method, currency, and relevant text search. Date boundaries use Cairo-local calendar semantics. Do not add amount range, payment status, or unsupported reporting controls to this embedded history.

### History fields and navigation

Use a concise list with transfer date, description, amount/currency, method, category, and a detail action. Selecting a record opens the approved admin transfer detail. Preserve recipient context and filters where practical. Counts and amounts remain within this recipient scope and separate by currency if totals are shown.

### History states

Loading, no transfer history, no filter matches, and safe query errors follow the approved transfer list patterns. A deactivated recipient’s history remains available to the admin; recipient access is blocked separately.

## Actions and responsive behavior

Edit opens the recipient form; Provision access opens the provider-managed access flow; Deactivate/Reactivate opens the access-management confirmation. There is no permanent delete action. On mobile, stack profile and access sections before history, keep the status and primary action visible, and use readable transfer rows.

## Architecture alignment

The detail page is admin-only. Profile internal notes come only from the narrow admin-authorized projection/RPC. Transfer history is filtered by the selected profile server-side and remains subject to RLS/admin authorization. Profile edits do not mutate transfers.
