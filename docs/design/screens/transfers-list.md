# Admin Transfer List — V1 Screen Design

**Status:** Phase 3 / D4.1 approved  
**Role:** Administrator only

## Purpose and hierarchy

The transfer list is the admin’s primary workspace for finding, comparing, and opening recorded transfers. The structural order is:

1. Admin shell and Settings-grouped navigation.
2. Page title, result context, and **New transfer** primary action.
3. Search and filter controls.
4. Result count and separate per-currency totals.
5. Transfer table or responsive record list.
6. Pagination and list status.

The default view contains active, non-archived transfers. Archived transfers are excluded until the admin explicitly chooses an archive view/filter. No bulk mutation action is introduced; archive, restore, and edit remain record-level actions with their required confirmations.

## Table columns

Use a restrained table with stable, readable columns:

- Transfer date
- Recipient
- Description/title
- Amount with currency
- Method
- Category
- Reference, when useful for finding the record
- Status/action affordance only where needed; active rows do not need a redundant “Active” badge

Creation/modification timestamps and creator are detail-page context rather than default list columns. Keep internal notes out of the table. Archived rows appear only in explicit archived mode and carry a clear Archived label.

## Search and filters

### Text search

One text search field searches the approved relevant transfer fields: title/description, notes, and reference number. Label the scope clearly in help text or placeholder copy. Search combines with structured filters using AND behavior. It must not search unrelated admin data or reveal records outside the admin scope.

### Structured filters

- Date range, using date-only values and inclusive Cairo-local calendar boundaries.
- Recipient.
- Category.
- Method.
- Currency.
- Minimum and maximum amount, validated as positive currency-aware decimal input.
- Archive view: active by default, with an explicit option to include/view archived records.

Show applied filters as readable values, provide a clear-all action, and preserve criteria when no results are found or when returning from detail where practical. Do not offer recipient-only or unsupported filters such as payment status, settlement, exchange rate, or accounting balance.

## Sorting and pagination

Default ordering is transfer date descending, then stable transfer identifier descending for deterministic ties. A simple date/order control may allow ascending or descending date order; avoid a broad multi-column sorting system unless implementation evidence requires it. Amount and text sorting are not needed for the initial small-scale V1 list.

Use bounded server-side pagination with a visible result context. Preserve the current filter and sort state when changing pages and when returning from detail. The exact page size is an implementation choice; it must remain bounded and deterministic. On mobile, pagination controls remain keyboard and touch accessible.

## Row actions and navigation

Selecting a row or an explicit View action opens the admin transfer detail. A compact row action menu may expose Edit and Archive for active records, or Restore for archived records. These actions remain subject to server authorization.

Do not add bulk archive, bulk restore, bulk delete, or bulk export controls. Filtered CSV export belongs to the approved Reports workflow; a link to Reports may preserve the current filter state.

## Totals and result context

Show the matching record count and totals grouped by currency above or adjacent to the results. Never show a mixed-currency total. The count and totals use exactly the same filters, archive policy, and Cairo date boundaries as the rows and CSV report.

## States

- **Loading:** Preserve page title and applied filter context; use table-row or list skeletons and prevent duplicate filter submissions.
- **First-use empty:** Explain that no transfers have been recorded and offer **New transfer**.
- **No matches:** Explain that the current criteria returned no transfers; preserve criteria and offer clear filters.
- **Error:** Show a safe page/list error with retry. Do not expose database details or whether an inaccessible record exists.
- **Invalid filters:** Show field-level validation for reversed dates, invalid amounts, unsupported precision, or minimum greater than maximum.
- **Archived mode:** Clearly label the mode and explain that archived records are excluded from ordinary results and totals.

## Responsive behavior

- **Desktop:** Use the admin sidebar, a compact filter region, readable aligned numeric columns, and predictable row actions.
- **Tablet:** Allow filters to wrap or collapse while keeping applied values visible. Preserve key columns and move secondary fields into a readable row treatment if needed.
- **Mobile:** Use stacked record rows/cards rather than an unreadable wide table. Keep date, recipient, description, amount/currency, method, category, and the detail action visible. Filters may open in a focused panel or drawer that preserves context.

## Architecture alignment

The list uses the authenticated admin scope, SQL-applied filters before pagination, deterministic ordering, and the canonical filter definition shared by rows, counts, totals, and CSV. Archived rows are excluded by default. No client-only authorization or client-only filtering is implied.
