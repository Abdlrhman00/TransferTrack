# Transfer Archive and Restore — V1 Screen Design

**Status:** Phase 3 / D4.1 approved  
**Role:** Administrator only

## Archive action

Archive is a record-level action available from an active transfer detail page or row action. It requires a confirmation dialog before mutation.

The dialog identifies the transfer using date, recipient, description, amount/currency, and stable display identifier as appropriate. It explains that:

- The transfer will leave ordinary active lists, reports, and dashboard totals.
- The record and its history remain available to the administrator.
- The action does not permanently delete the transfer.

An optional archive reason may be entered. The reason is concise administrative context and is audited with the archive action. Confirm and Cancel are explicit; Confirm is disabled while submitting to prevent duplicates.

## Archived presentation

After success, show a confirmation, mark the detail as Archived, and return to the detail or originating list according to context. The active list removes the record from its results and recalculates count/totals under the same filters. An explicit archived view/filter can show the record with its archive state and reason where permitted.

Archived records retain their transfer fields, method/category snapshots, attachments/audit references, and history. They are excluded from default lists, reports, and dashboard totals. The UI must not call archive deletion or imply settlement reversal.

## Restore action

Restore is available only for an archived record. Use a confirmation step that identifies the record and explains that it will become eligible for active lists, reports, and dashboard totals according to its transfer date and current filters. Restore does not rewrite transfer details or create a new transfer.

On confirmation, restore the record and append the approved activity event. Return to the detail or originating archived list with context preserved where practical. The active list can then include it; dashboard/report totals update only when their period and filters include the record.

## States and errors

- **Confirmation idle:** Target, consequence, optional reason (archive only), Confirm, and Cancel.
- **Submitting:** Disable duplicate confirmation and show progress without losing context.
- **Success:** Show a concise notification naming Archive or Restore and the affected record.
- **Authorization/not found:** Use a safe generic message that does not disclose inaccessible record existence.
- **Conflict/already changed:** Explain that the record changed or is already archived/restored; offer Reload rather than silently applying an outdated action.
- **Server failure:** Keep the record state unchanged in the UI until the server result is known; offer retry and return paths.

## Navigation and preservation

Keep the originating list’s search, filters, sort, archive mode, and page context when returning where practical. Do not offer permanent delete, bulk archive/restore, or any payment/settlement action. Archive and restore remain auditable record mutations.

## Responsive behavior

Use a focused shadcn/ui-style confirmation dialog on desktop and mobile with readable target context, full-width or comfortably sized actions, keyboard focus management, and a clear cancel path. Long archive reasons wrap safely. The consequence text remains visible without relying on hover or color.

## Architecture alignment

Archive/restore are server-authorized mutations with database integrity and append-only audit behavior. Archive metadata is consistent with the approved active/archived state model. No permanent transfer deletion exists in V1.
