# TransferTrack V1 UX Strategy

**Status:** Phase 3 / D1 approved  
**Scope:** UX principles and design direction only. Individual screen layouts and application code are out of scope.

## Product experience

TransferTrack should feel like a dependable private record book: quick for an administrator to maintain, straightforward for a recipient to review, and careful about the meaning and visibility of every financial record. A transfer is a record the administrator reports as made; the interface must not imply that TransferTrack sends money or verifies settlement.

## UX principles

1. **Make routine work direct.** Keep recording a transfer, finding a prior transfer, and reviewing a recipient's history easy to reach. Ask only for information required by the approved workflow, while distinguishing optional context.
2. **Make financial values unambiguous.** Always show currency beside an amount. Group totals by currency and never combine unlike currencies. Treat transfer dates as calendar dates; show audit timestamps in Africa/Cairo time.
3. **Preserve context.** Keep recipient, date, method, category, and description easy to identify in transfer review. Retain historical method/category labels when lists change, and distinguish archived records from active results.
4. **Default to private.** Separate admin and recipient areas. Show recipient-accessible files only when per-file visibility is enabled. Never expose internal notes, admin audit history, or management controls to recipients.
5. **Make consequential changes clear.** Explain archive, restore, recipient deactivation/reactivation, and attachment visibility changes at the point of action. Confirm archiving and make its optional reason understandable.
6. **Support correction with traceability.** Make edit paths available to admins and explain validation or concurrent-edit conflicts. Activity history is an admin review surface.
7. **Use plain language and predictable behavior.** Use “transfer,” “recipient,” “archive,” and “restore.” Avoid language that implies payment execution, settlement, accounting, or conversion.
8. **Design for accessible, responsive use.** Maintain readable hierarchy, keyboard access, visible focus, understandable labels, and usable controls on desktop, tablet, and mobile browsers.

## Role goals

### Administrator

- Record a reported transfer accurately, including recipient, date, positive amount and currency, method, category, and useful optional context.
- Find and review active or archived records, make corrections, and manage private supporting attachments.
- Maintain recipient profiles and access, lookup lists, and supported currencies without losing historical meaning.
- Understand activity for a selected period, review per-currency totals, and export filtered records as CSV.
- Review an administrative history of important changes.

### Recipient

- Sign in and quickly understand their own transfer history.
- Find records with approved date, category, method, currency, and text filters.
- Review an individual transfer and view/download only attachments the administrator has made visible.
- View permitted personal profile information without editing it or seeing internal notes.

## Reduce recording and review friction

- Keep “New transfer” available from the admin transfer area and make the saved record easy to inspect.
- Use approved defaults: EGP for a new transfer and the current Africa/Cairo calendar month for the admin dashboard period.
- Present lookup choices as concise selectable values; inactive values remain visible on historical records but are not offered for new transfers.
- Preserve active search/filter criteria when showing empty results or returning from a record, where practical.
- Keep list results, counts, totals, dashboard summaries, and CSV aligned to the same criteria and archive policy.
- Surface concise validation beside the relevant input and summarize attachment constraints before upload.

## Information priority and sensitive data

Lead with the context needed to identify a record: date, recipient (admin views), description, amount with currency, method, and category. Place optional notes and reference data as supporting detail. Show creator and timestamps as traceability context. Keep internal notes in admin-only profile contexts. Avoid exposing account identifiers, secrets, private object keys, or unnecessary financial detail in errors and notifications. Recipient pages must not reveal whether an inaccessible foreign record exists.

The recipient experience is strictly read-only. It contains no admin navigation, administrative audit history, record mutation controls, lookup management, CSV export, or access management. All visible information remains subject to server/database authorization; hiding a control is not an access boundary.

## Responsive behavior

- **Desktop:** Optimize admin work for efficient review across tables, filters, and period summaries while keeping primary actions easy to locate.
- **Tablet:** Preserve the same navigation hierarchy and content priorities; adapt dense result views without hiding essential identifiers or actions.
- **Mobile:** Support the complete approved browser workflows. Prioritize compact navigation, readable transfer summaries, accessible filters, and focused forms. Where a wide table cannot remain readable, use a row/card presentation that retains the same information and actions.

Responsive adaptation must not change role-appropriate capabilities or data scope.

## Navigation and interaction patterns

- **Navigation:** Keep the role home and frequently used sections consistently reachable. Use visibly distinct admin and recipient shells and do not show admin destinations to recipients.
- **Page headers:** State the destination in plain language and expose one clear primary action where that screen has one. Keep secondary actions grouped and predictable.
- **Breadcrumbs:** Use on nested admin detail/edit pages when they provide a useful path back. Keep top-level pages and simple recipient pages uncluttered.
- **Tables and lists:** Use stable labels, consistent row actions, readable dates, and currency beside every amount. Provide a compact mobile representation that preserves essential information and actions.
- **Search and filters:** Keep filters relevant to the role and current list. Make applied criteria visible, support clearing them, and retain criteria on no-match results. Admin and recipient filter sets remain distinct.
- **Forms:** Group required fields before optional context, label fields explicitly, validate on the server, and show actionable field-level feedback. Avoid implying a transfer is executed or verified when it is saved.
- **Confirmation dialogs:** Reserve confirmation for consequential actions such as archive, recipient status changes, and attachment removal. Name the target and consequence; provide a clear cancel path.
- **Notifications:** Use concise success feedback after a completed action and safe, actionable error feedback on failure. Never put secrets, internal notes, or unnecessary financial details in transient messages.
- **Empty states:** Distinguish a genuinely empty collection from a search with no matches. Explain the state and offer an appropriate next step; only admin states may offer creation actions.
- **Error states:** Preserve user-entered filters/forms when practical. Offer retry or return paths and avoid exposing sensitive details or the existence of inaccessible records.
- **Loading states:** Indicate page and action progress without implying that a pending transfer has been sent. Prevent duplicate submissions during mutations and avoid showing stale data outside the current authorization scope.

## Proposed visual directions

These alternatives are for later selection, not approved visual specifications.

### A. Quiet financial workspace

- **Personality:** Calm, precise, restrained, familiar.
- **Color:** Warm neutral surfaces, deep ink text, one muted blue or teal accent, and sparse semantic status colors.
- **Typography:** Legible sans serif with tabular numerals for amounts and counts.
- **Navigation:** Persistent compact desktop sidebar; collapsible navigation on smaller screens.
- **Tables/dashboard:** Clear row separators, modest density, restrained cards, and simple period summaries.
- **Advantages:** Professional and durable; supports frequent review without visual noise.
- **Disadvantages:** Can feel conservative if spacing and typography lack character.

### B. Editorial record book

- **Personality:** Human, approachable, organized around readable records.
- **Color:** Light paper-like neutrals, dark charcoal text, and restrained forest/blue accent.
- **Typography:** Neutral sans serif for controls with a warmer treatment limited to page titles; tabular numerals for money.
- **Navigation:** Simple top-level navigation with breadcrumbs on deeper pages.
- **Tables/dashboard:** Spacious list rows and summary blocks; charts remain secondary to exact values.
- **Advantages:** Approachable and easy to scan.
- **Disadvantages:** Spacious lists may reduce visible rows and add scrolling on small screens.

### C. Compact operations console

- **Personality:** Efficient, utilitarian, data-forward.
- **Color:** Cool gray/off-white canvas, strong text contrast, one focused blue accent, limited status colors.
- **Typography:** Compact sans serif, aligned numerals, clear labels and values.
- **Navigation:** Dense desktop side navigation with a compact responsive menu.
- **Tables/dashboard:** Higher information density, aligned numeric columns, concise aggregate panels.
- **Advantages:** Efficient for frequent searches and maintenance.
- **Disadvantages:** Higher density can feel less welcoming and needs careful accessibility/mobile adaptation.

## D1 decisions resolved

- The approved visual direction is Quiet financial workspace.
- Shared visual tokens and component behavior are defined in `docs/design/design-system.md`.
- Individual screen designs and responsive layouts remain deferred to D3.
