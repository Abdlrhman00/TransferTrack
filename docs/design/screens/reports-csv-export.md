# Reports CSV Export — V1 Screen Design

**Status:** Phase 3 / D6 approved  
**Role:** Administrator only

## Export action and scope

Place **Export CSV** with the report results controls. It exports exactly the currently applied, server-authorized report scope: the same text/structured filters, date boundaries, currency separation, and archive inclusion policy used by visible rows, totals, and count.

Do not export unfiltered data outside the report context, recipient data outside admin authorization, attachments, internal identity mappings, secrets, or administrative implementation fields.

## Export behavior

1. Admin applies or confirms filters.
2. Report results and totals settle into a consistent query context.
3. Admin selects Export CSV.
4. The server generates the CSV from the authorized filtered query.
5. The browser receives a download response with safe private/no-store behavior.

Export should be disabled or unavailable when there are no matching rows. It does not create a saved report, schedule a future export, email a file, or introduce a bulk workflow.

## Filename and content guidance

Use a predictable filename such as `transfer-report-YYYY-MM-DD.csv`, based on the export date or approved context. The exact naming convention is an implementation detail; filenames must not contain secrets or untrusted filter text.

Columns should use stable, human-readable transfer fields appropriate to the approved report result: identifier, date, recipient, description/title, amount, currency, method, category, reference, and permitted archive context where the selected archive policy requires it. Do not include private storage keys, file contents, internal profile notes, authentication data, or unnecessary sensitive fields.

The server must escape delimiters, quotes, and newlines and neutralize spreadsheet-formula-leading text. This is a data-safety constraint, not a new user-facing feature.

## Feedback and states

- **Preparing:** Keep report filters/results visible, show progress, and prevent duplicate export requests.
- **Success:** Browser download begins and concise feedback confirms the filtered report was exported.
- **No results:** Explain that there is nothing to export and keep the criteria visible.
- **Failure:** Show a safe retry message without exposing query/provider details; report rows remain available if they are still valid.
- **Authorization/session failure:** Route through the shared safe access behavior; never return a broader file.

## Responsive behavior and architecture alignment

The action remains accessible from desktop, tablet, and mobile report controls. The export response is generated server-side from the same RLS-authorized query definition as the visible report. CSV is the only V1 export format.
