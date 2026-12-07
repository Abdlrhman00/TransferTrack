# Recipient Profile — V1 Screen Design

**Status:** Phase 3 / D5 approved  
**Role:** Recipient only

## Purpose and presentation

My profile is a read-only view of the one recipient profile mapped to the authenticated account. Structure it as:

1. Recipient portal shell and page title.
2. Permitted profile identity, at minimum the recipient name.
3. Optional permitted contact information only where the approved safe projection makes it available.
4. Read-only account context and navigation back to My transfers.

Do not expose internal administrator notes, account-management controls, provider/Auth identifiers, access state controls, other recipients’ profiles, or edit buttons.

## States

- **Loading:** Show safe profile placeholders.
- **Ready:** Display only the server-projected permitted fields.
- **No profile/access mapping:** Use a generic unavailable/access state; do not reveal identity-map details.
- **Error:** Safe retry or return to My transfers.
- **Deactivated:** The protected portal is inaccessible; the profile screen is not a way around deactivation.

## Responsive behavior

Use a single readable panel on desktop/tablet and a stacked information flow on mobile. Labels remain explicit, values wrap safely, and no field becomes editable at smaller widths.

## Architecture alignment

The screen uses the recipient’s server-derived profile scope and safe projection. Internal notes and account-control columns remain unavailable to the recipient even if a caller changes route parameters or identifiers.
