# Recipient My Transfers — V1 Screen Design

**Status:** Phase 3 / D5 approved  
**Role:** Recipient only

## Purpose and hierarchy

My transfers is the recipient landing page and read-only history. Structure it as:

1. Recipient portal shell and page title.
2. Short scope statement such as “Your transfer history.”
3. Text search and approved filters.
4. Result count and, if shown, per-currency summaries restricted to this recipient.
5. Transfer list/table or mobile cards.
6. Bounded pagination and list state.

The query scope is derived from the authenticated recipient mapping. A recipient never supplies a profile ID to broaden scope.

## Fields and ordering

Display:

- Transfer date, as a date-only value
- Description/title
- Amount with currency
- Method
- Category
- Detail action

Reference and notes are supporting detail on the transfer detail screen. Do not show admin creator, internal profile notes, archive metadata, or administrative activity data.

Default ordering is transfer date descending, then stable identifier descending. Use bounded server-side pagination with deterministic ordering. Do not add bulk actions or recipient-side export.

## Search and filters

Text search may cover the approved relevant transfer text fields within the recipient’s own records. Structured filters are:

- Date range using Cairo-local date-only boundaries
- Category
- Method
- Currency

Search and filters combine predictably, show applied criteria, preserve criteria on no-match results, and provide clear filters. Do not add recipient amount filters, archive controls, payment status, settlement, or administrative filters.

## Archive and currency behavior

Recipient history shows active, non-archived transfers by default. Archived transfers are excluded from the recipient’s ordinary history and cannot be made visible through a recipient-side toggle. Amounts and any summaries remain grouped by currency with no conversion or mixed-currency total.

## States

- **Loading:** Show scoped list skeletons while retaining the page title and applied criteria; do not display stale data outside current authorization.
- **First-use empty:** Explain that no transfers are currently available for this account without offering creation actions.
- **No matches:** State that no transfers match the selected criteria and preserve the criteria.
- **Error:** Safe retry/return state with no database, RLS, or foreign-record detail.
- **Unauthorized/inactive:** Use the shared access state and leave protected data inaccessible.

## Responsive behavior

Desktop/tablet may use a compact table with aligned dates and amounts. Mobile uses stacked cards/rows retaining date, description, amount/currency, method, category, and a clear detail action. Filters may open in a focused panel while preserving the list context. Controls meet D2 touch and focus requirements.

## Navigation

Opening a row goes to the recipient transfer detail. Returning preserves search, filters, sort, and page context where practical. Direct navigation to another transfer identifier receives the same safe denied/not-found treatment as an inaccessible record.
