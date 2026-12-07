# Report Filters and Results — V1 Screen Design

**Status:** Phase 3 / D6 approved  
**Role:** Administrator only

## Filter set

Use only approved admin transfer filters:

- Transfer date range
- Recipient
- Transfer method
- Category
- Currency
- Minimum and maximum amount
- Relevant text across title/description, notes, and reference number
- Explicit archived-record inclusion/view mode

Filters combine with AND behavior. Text search applies within the authorized admin transfer dataset and does not search unrelated entities.

## Interaction behavior

The initial state excludes archived records. The admin changes filters and activates Apply; the page refreshes count, per-currency totals, rows, and export scope as one query context. Applied filters appear as readable chips or summary text with individual removal and Clear all. Returning from transfer detail preserves filters, sort, archive mode, and page where practical.

Validation rejects an end date before its start, invalid amount values, unsupported precision, or a minimum greater than maximum. Date-only values use Africa/Cairo calendar boundaries; amounts remain currency-aware exact decimal input.

## Results presentation

Use the approved transfer-list fields: date, recipient, description/title, amount with currency, method, category, and useful reference context. Creator, timestamps, notes, and archive reason remain detail-level context unless explicitly needed for the existing report scope; internal recipient notes are never included.

Sort by transfer date descending with stable identifier tie-breaker by default. A simple date-order toggle is sufficient. Use bounded server-side pagination and preserve deterministic ordering. Archived rows appear only when explicit archive inclusion is active and carry a clear Archived label.

Show result count and independent totals per currency above the rows. No conversion, mixed-currency sum, payment status, settlement state, ledger, balance, or reconciliation metric is added.

## States and responsive behavior

- Loading, first-use empty, no-match, invalid-filter, and safe query-error states follow the approved transfer list patterns.
- If archived inclusion is active, make the mode visible and explain its effect on the result set.
- On mobile, filters open in a focused panel; result rows become stacked records with a detail action. Totals remain labelled by currency and remain readable before scrolling into rows.

## Navigation and authorization

Opening a result uses the authorized admin transfer-detail route. Reports do not accept a recipient scope from the client, and they do not expose records outside the admin’s authorized dataset. A foreign or unavailable identifier receives the same safe unavailable behavior as other protected transfer routes.
