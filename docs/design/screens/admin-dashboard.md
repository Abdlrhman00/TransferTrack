# Admin Dashboard — V1 Screen Design

**Status:** Phase 3 / D3 approved  
**Role:** Administrator only  
**Scope:** Structural screen design for the dashboard and the reusable authenticated admin shell. This document does not define application code or other individual screens.

## Purpose

The dashboard gives the administrator a quick, trustworthy view of recorded transfer activity for a selected period. It answers:

- How many active transfer records are in the period?
- What are the recorded totals, with each currency kept separate?
- How many distinct recipients have activity in the period?
- Which methods and categories are represented?
- What has happened recently, and how has activity changed over time?

The default period is the current calendar month in `Africa/Cairo`. Dashboard data excludes archived transfers. The dashboard describes records entered by the administrator; it does not represent payment execution, settlement, balances, forecasting, or accounting totals.

## Application shell

The dashboard establishes the reusable admin shell:

1. **Sidebar navigation:** Persistent compact sidebar at desktop widths, collapsible navigation at smaller widths. The active Dashboard item is identified by accent surface/text treatment and a non-color cue. Settings is one grouped parent with Categories, Transfer methods, Currencies, and Account settings subsections.
2. **Header:** Application identity, current authenticated admin context, and account/session menu. The header does not expose technical identifiers or secrets.
3. **Main content region:** Constrained readable content area on the page surface, with consistent spacing from the approved design system.
4. **Page header:** “Dashboard” title, a short period/context statement, period selector, and the primary “New transfer” action. Reports and the full transfer list remain available through navigation or secondary actions.
5. **Content sections:** Summary metrics, activity trend, method/category breakdowns, and recent transfers in that order.

The shell provides orientation and navigation only. It does not change server-side authorization or expose recipient functionality.

## Information hierarchy and structural order

```text
Admin shell
├── Sidebar and header
└── Dashboard content
    ├── Page title, selected period, and actions
    ├── Summary metrics
    │   ├── Transfer count
    │   ├── Total amount by currency
    │   └── Distinct recipient count
    ├── Activity over time
    │   ├── Transfer counts by date
    │   └── Amounts by date and currency
    ├── Method and category breakdowns
    └── Recent transfers
```

The first viewport should establish the selected period and the most important exact values. Charts support interpretation after the exact summaries; recent records provide a direct path to detail review.

## Page header and actions

### Context

Show the selected period in plain language, including the Cairo calendar interpretation where useful. The initial state is the current Cairo calendar month. A period control may select a month or another supported date range, but it must preserve date-only semantics and use Cairo local calendar boundaries.

### Actions

- **New transfer:** Primary action; opens the approved admin transfer-recording workflow.
- **View transfers:** Secondary navigation to the admin transfer list, retaining the selected period where practical.
- **Reports:** Secondary navigation to the approved filtered report/CSV workflow.
- **Refresh:** Optional utility action that reloads the current dashboard period; it does not alter filters or scope.

No dashboard action sends money, changes a transfer, manages recipients, edits lookup lists, or introduces a new report type.

## Summary cards

Summary cards are a coordinated group of exact metrics. They use tabular numerals, clear period scope, and accessible text labels. A card never combines amounts from different currencies.

| Card | Metric and calculation | Currency/date scope | Empty state | Potentially misleading interpretation and guard |
|---|---|---|---|---|
| Transfer count | Count of non-archived transfer records whose `transfer_date` falls within the selected inclusive Cairo-local date period | One count across records; selected period; no currency aggregation is needed | `0 transfers` with the selected period retained | This is a count of recorded transfers, not proof of successful settlement or payment events. Use “Recorded transfers” as supporting wording where space permits. |
| Total amount by currency | Sum of positive amounts from non-archived transfers in the selected period, displayed as one value per currency code | Separate EGP, USD, and any enabled currencies; never a mixed-currency total; selected period | Show the supported currency row(s) with `0.00`-style precision appropriate to each currency, or a clear `No recorded amounts` message when no currency rows exist | Similar-looking values across currencies must not be visually presented as one total. Each value carries its currency code and uses the currency’s configured precision. |
| Distinct recipients | Count of distinct recipient profiles associated with at least one non-archived transfer in the selected period | One count; selected period; admin scope | `0 recipients` with the selected period retained | This counts recipients represented in records, not active accounts, people paid, or unique payment destinations. Use “Recipients with transfers” as the supporting label. |

The total amount card may contain multiple currency rows inside one summary surface, but each row remains an independent metric. It must not display a subtotal across rows, exchange conversion, or grand total.

## Activity-over-time visualizations

The activity section contains two coordinated visualizations rather than a dual-axis chart. This keeps counts and monetary amounts legible while preserving currency separation.

### Transfer count over time

- **Purpose:** Show when recorded transfer activity occurred during the selected period.
- **Data:** Daily count of non-archived transfers grouped by Cairo-local `transfer_date`.
- **X-axis:** Date-only day labels in chronological order, using the selected period’s Cairo calendar boundaries.
- **Y-axis:** Number of recorded transfers, starting at zero.
- **Grouping:** One count series; no currency grouping is required for counts.
- **Chart type:** Recharts line or bar chart. Use a bar chart for short periods and a line chart only when the selected range is sufficiently dense for a trend.
- **Empty state:** A concise message such as `No recorded transfers in this period`, with the selected period preserved.
- **Accessibility:** Provide a table or text summary of each date and count; expose the selected period and series name in an accessible heading; do not rely on hover-only tooltips.

### Amount activity over time

- **Purpose:** Show the movement of recorded amounts without implying a combined financial trend.
- **Data:** Daily sums of non-archived transfer amounts grouped by Cairo-local `transfer_date` and currency code.
- **X-axis:** Date-only day labels in chronological order.
- **Y-axis:** Amount scale, with the currency code visible for each series or displayed as separate currency panels/series.
- **Grouping:** One independent series per currency. Do not stack different currencies or use a combined axis that suggests comparability.
- **Chart type:** Recharts line or bar chart with separate, clearly labelled currency series. If scales make comparison misleading, render separate small panels within the same section rather than a shared scale.
- **Empty state:** `No recorded amounts in this period`, with no empty axes presented as if they were data.
- **Accessibility:** Provide an exact date/currency/amount table or equivalent text summary. Labels, legends, and patterns must distinguish series without color alone; tooltips supplement, never replace, the accessible values.

### Recipient-count presentation

The distinct recipient count is defined as the summary card above. V1 does not approve a recipient-growth or recipient-over-time chart. Do not infer or add one in the dashboard.

## Method and category breakdowns

The dashboard includes compact breakdown summaries because approved V1 requires method and category breakdowns for the selected period.

- **Method breakdown:** Count of non-archived transfers by method, selected period. Display method labels, counts, and a total that matches Transfer count. Historical method snapshots remain as recorded.
- **Category breakdown:** Count of non-archived transfers by category, selected period. Display category labels, counts, and a total that matches Transfer count. Historical category snapshots remain as recorded.
- **Presentation:** Prefer compact horizontal bars or labelled lists with exact counts. A donut/pie chart is optional only if labels and exact values remain clear; it must not imply financial amount proportions unless the data is explicitly defined that way.
- **Empty state:** `No method/category activity in this period` while retaining the period context.
- **Accessibility:** Provide an ordered or tabular equivalent with labels and counts; do not use color alone to distinguish values.

These breakdowns summarize transfer records, not amounts, payment success, or provider performance.

## Recent transfers

The recent-transfer section is a concise review list below the summaries and charts.

### Fields

- Transfer date (date-only)
- Concise title/description
- Recipient name
- Amount with currency
- Method
- Category
- Archive state is not expected in the default set because archived transfers are excluded; if an explicit archived context is ever introduced elsewhere, state must be labelled clearly.

### Ordering and limit

Order by `transfer_date` descending, then a stable identifier descending for deterministic ties. Show a small bounded set suitable for a dashboard, such as the latest five records; the exact bound is an implementation choice and must remain bounded. Do not add dashboard pagination. Provide “View all transfers” to reach the full filtered list.

### Navigation

Selecting a row or its explicit action opens the admin transfer detail for that record. The navigation must preserve admin authorization and must not expose a recipient-facing detail route.

### Empty state

If the selected period has no non-archived transfers, show `No recent transfers in this period` and a primary or nearby `New transfer` action. This is distinct from an error or loading state.

## Interaction and state behavior

### Period changes

Changing the period refreshes all dashboard metrics, charts, breakdowns, and recent transfers as one consistent query context. The selected period remains visible during loading and after errors. All queries use Cairo-local date boundaries and exclude archived transfers by default.

### Refresh

Refresh re-runs the current period query and keeps the selected period, navigation context, and layout position. It does not silently change the period or include archived records.

### Loading

Use stable skeletons or progress indicators for the page header context, cards, charts, breakdowns, and recent list. Avoid presenting partial metrics that could be mistaken for a complete period. Prevent duplicate period changes or refresh requests while a request is pending where practical.

### Empty

When the period has no records, retain the period context and show coordinated empty states: zero transfer count, no amount rows, no recipient activity, empty breakdowns, and no recent transfers. Offer `New transfer` as the relevant admin next step. Do not manufacture chart data.

### Error

Use a page-level safe error state if the dashboard query cannot be trusted, with a retry action. Do not show mismatched cards and charts from different query results. Do not expose database, RLS, provider, or other implementation details.

### Partial visualization failure

If a chart fails while exact summary data remains valid, preserve the exact cards and show a localized chart error with retry. If the shared period query cannot establish consistent scope, show the page-level error instead of mixing stale and current periods.

## Responsive behavior

- **Desktop:** Use the persistent admin sidebar, a clear page header, a compact summary-card row, and a two-column or similarly balanced chart/breakdown region where readability permits. Recent transfers span the available content width.
- **Tablet:** Collapse or adapt navigation as defined by D2. Allow summary cards to wrap; keep charts and breakdowns in readable panels rather than forcing dense side-by-side content.
- **Mobile:** Use compact navigation, stack summary cards, and place charts/breakdowns in a single readable flow. Preserve exact values before visualizations. Recent transfers use stacked rows/cards with the same fields and a clear detail action.

No responsive mode removes the selected-period context, currency labels, exact values, recent-transfer navigation, or approved admin actions.

## Architecture and implementation alignment

- Dashboard aggregates use the authenticated admin scope and the shared validated filter/query definition described by the architecture.
- Every amount query groups by currency; no query performs a cross-currency sum.
- Archived records are excluded by the default predicate.
- Counts, sums, charts, breakdowns, and recent rows use one selected period and consistent filters.
- Recharts is the approved visualization library; charts must remain server-authorized data presentations with accessible textual equivalents.
- The structure can be composed from the approved Tailwind CSS and shadcn/ui primitives, with Recharts for visualizations and no new dependency.

## D3 review boundary

This document defines the admin dashboard structure, content, data rules, and interaction states. It does not define final pixel-level styling, code, database queries, or the designs of transfers, recipients, reports, settings, activity, or recipient screens. D4 remains blocked pending owner approval of this D3 dashboard design.
