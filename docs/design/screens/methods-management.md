# Transfer Method Management — V1 Screen Design

**Status:** Phase 3 / D4.4 approved  
**Role:** Administrator only

## List and hierarchy

The Transfer methods subsection presents one flat list with method name, Active/Deactivated status, and row actions. Default ordering is name ascending with a stable identifier tie-breaker. Do not introduce hierarchy, provider integrations, payment execution, bulk actions, or permanent deletion.

Starter methods are Cash, Vodafone Cash, InstaPay, Bank transfer, and Other. The list may contain admin-added values.

## Actions

- **Add method:** Focused form/dialog with one required name field.
- **Rename:** Edits the method label after validation.
- **Deactivate:** Confirmation explains that the value is unavailable for new transfers while existing historical associations remain.
- **Reactivate:** Makes the method selectable for new transfers again after confirmation or explicit action.

Deactivated methods remain visible to admins and readable on historical transfers. Renaming changes the lookup label for future selection but does not rewrite the method snapshot stored/displayed on existing transfers.

## Validation and feedback

Names are required, trimmed, safely displayed, and validated on the server. Prevent duplicate active labels according to approved data rules and show a safe correction message for conflicts. Do not silently merge values. Save, error, confirmation, and audit feedback follows the shared Settings pattern.

## States and responsive behavior

Provide loading skeletons, empty starter/list state, safe errors, clear no-match behavior if search is later needed, and unsaved-edit confirmation. Desktop uses a compact list/table; mobile uses stacked rows with name, status, and action menu.

## Architecture alignment

Method mutations are admin-only, audited, and have no delete path. Historical transfer method snapshots remain unchanged, including when a method is renamed or deactivated.
