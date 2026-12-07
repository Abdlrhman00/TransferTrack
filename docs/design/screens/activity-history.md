# Administrative Activity History — V1 Screen Design

**Status:** Phase 3 / D6 approved  
**Role:** Administrator only

## Purpose and hierarchy

Activity History is a chronological, read-only view of important administrative changes. It provides traceability for records and access changes; it is not an editable log, messaging feed, notification center, or general system telemetry view.

Structural order:

1. Admin shell, Activity page title, and short privacy/context statement.
2. Optional practical activity filters.
3. Applied-filter summary and event count.
4. Chronological activity list/table.
5. Bounded pagination.

## Event presentation

Each row presents the approved safe event fields:

- Actor, shown as the approved safe admin identity/context
- Timestamp rendered in Africa/Cairo
- Human-readable action label
- Target type and safe target context, such as transfer, recipient, attachment, category, method, or currency
- Concise change summary using safe changed field names and permitted status context

Do not expose passwords, tokens, invitation/reset links, private attachment storage identifiers, file contents, full internal notes, unnecessary amounts, or raw provider/database payloads. Activity entries are immutable and have no edit/delete controls.

## Ordering, filters, and pagination

Order newest first with a stable event identifier tie-breaker. Use bounded server-side pagination and preserve filters when changing pages or opening an authorized target.

The approved P1 filters may be provided where practical:

- Date range
- Actor
- Action type
- Target type or target context

Filters combine predictably, show applied criteria, support Clear all, and use Cairo-local date boundaries. Free-text search is not required by the approved scope and should not be added unless implementation evidence supports it.

## Related-record navigation

Where a target is still available and the current admin is authorized, an explicit target action may open the corresponding transfer, recipient, attachment-related admin context, or Settings record. If a target is archived, removed, unavailable, or no longer resolvable, retain the safe event row and show a non-actionable target label. Never reveal a foreign record’s existence through navigation failure differences.

## States

- **Loading:** Show chronological list skeletons and retain filters.
- **Empty:** Explain that no administrative activity is available for the current account/scope.
- **No match:** Preserve filters and explain that no events match.
- **Error:** Safe retry state without raw log/provider details.
- **Unavailable target:** Keep event metadata safe and omit the navigation action.
- **Long summary:** Wrap or progressively disclose concise safe change text without exposing prohibited raw values.

## Responsive behavior and accessibility

Desktop uses a compact table with aligned timestamp/action/target columns. Tablet may wrap target summaries. Mobile uses stacked event cards retaining timestamp, action, actor, target, summary, and any authorized navigation action. Use semantic table/list structures, accessible filter labels, keyboard navigation, visible focus, and text labels rather than color-only event distinctions.

## Architecture alignment

The screen reads the append-only admin activity log through the approved admin authorization boundary. It does not claim to display every provider event beyond the approved application event model, and it cannot mutate audit data. Audit summaries remain concise and safe as defined by the architecture.
