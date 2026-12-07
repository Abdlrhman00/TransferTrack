# Category Management — V1 Screen Design

**Status:** Phase 3 / D4.4 approved  
**Role:** Administrator only

## List and hierarchy

The Categories subsection presents one flat list with name, Active/Deactivated status, and row actions. Default ordering is name ascending with a stable identifier tie-breaker. Do not introduce hierarchy, usage analytics, bulk actions, or permanent deletion.

Starter categories are Support, Gift, Reimbursement, Personal, and Other. The list may contain admin-added values.

## Actions

- **Add category:** Opens a focused form/dialog with one required name field.
- **Rename:** Edits the category label after validation.
- **Deactivate:** Requires confirmation and explains that the value will be unavailable for new transfers while existing historical associations remain.
- **Reactivate:** Requires confirmation or an explicit action and makes the value available for new transfers again.

Deactivated categories remain visible in this admin list and remain readable on historical transfers. A rename updates the lookup’s current label for future selection but does not rewrite the category snapshot displayed on existing transfers. Deactivation never removes or replaces historical labels.

## Validation and feedback

Names are required, trimmed, safely displayed, and validated on the server. Prevent duplicate active labels according to the approved data rules; if a conflict exists, show a safe correction message. Do not silently merge categories. Save success identifies the action; errors preserve the current value and offer retry. Changes are audited.

## States and responsive behavior

- **Loading:** List skeleton and disabled duplicate actions.
- **Empty:** Explain that no categories are configured and offer Add category; starter seed expectations remain visible to implementation review.
- **No matches:** If search is later provided, preserve criteria and offer clear filters; no search is required for the small starter list.
- **Error:** Safe retry state.
- **Unsaved edit:** Cancel returns without mutation; leaving a changed inline/editor state prompts before discard.
- **Responsive:** Use a compact table on desktop and stacked rows/cards on mobile with name, status, and action menu visible.

## Architecture alignment

Category mutations are admin-authorized, audited, and free of delete paths. Transfer records retain their historical category snapshot and are not rewritten by lookup management.
