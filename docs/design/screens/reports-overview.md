# Admin Reports — V1 Screen Design

**Status:** Phase 3 / D6 approved  
**Role:** Administrator only

## Purpose and hierarchy

Reports provides a practical, filtered view of transfer records and a CSV export of that same result set. It is not a separate analytics, accounting, reconciliation, or settlement product.

Structural order:

1. Admin shell and Reports page title/context.
2. Filter panel or filter trigger.
3. Applied-filter summary and result count.
4. Per-currency totals.
5. Results table/list.
6. Export current results action and bounded pagination.

The page uses the same filter semantics, data scope, archive defaults, table conventions, and transfer-detail navigation as the approved transfer list.

## Page actions

- **Apply filters:** Refreshes count, totals, rows, and export scope together.
- **Clear filters:** Returns to the default report state.
- **Export CSV:** Exports the current authorized result set using the applied filters.
- **Open transfer:** Navigates to authorized admin transfer details while preserving report context where practical.

No scheduled reports, email delivery, PDF export, report builder, bulk mutation, accounting balance, or currency conversion is introduced.

## Default state and results

The default report state uses the approved active/non-archived policy and no unnecessary restrictions beyond the page’s normal result scope. Archived inclusion is explicit. Results are ordered deterministically by transfer date descending and stable identifier descending unless the admin chooses the supported date-order toggle.

Show matching record count and separate totals for each currency. Never display a mixed-currency grand total. The exact result set drives rows, totals, count, and CSV.

## States and responsive behavior

- **Loading:** Keep the selected filters visible and show coordinated result skeletons; prevent duplicate apply/export actions.
- **Empty initial state:** Explain that no transfer records are available and offer a path to Transfers/New transfer where appropriate.
- **No match:** Preserve applied criteria and explain that no transfers match; disable or make Export unavailable because there are no rows.
- **Error:** Safe page-level retry state without exposing SQL, RLS, or foreign-record details.
- **Export processing:** Keep filters and report context visible while the server prepares the download.
- **Responsive:** Desktop uses a filter region and table; tablet wraps filters and results; mobile uses a filter panel and stacked result rows retaining date, recipient, description, amount/currency, method, and category.

## Architecture alignment

Reports use the same canonical validated filter object and RLS-authorized admin query as on-screen results. Authorization is applied before rows, totals, counts, and export. Cairo-local date boundaries and archive policy remain consistent throughout.
