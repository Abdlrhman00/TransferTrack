# Admin Recipient Create and Edit Forms — V1 Screen Design

**Status:** Phase 3 / D4.2 approved  
**Role:** Administrator only

## Shared form structure

Create and edit use the same clear field order, with account provisioning kept as a separate step after profile creation. This prevents a provider operation from being confused with saving profile data.

### Field order

1. Recipient name (required)
2. Contact information (optional; approved contact fields only)
3. Internal notes (optional, admin-only)

Do not add recipient passwords, payment details, balances, status workflows beyond Active/Deactivated, or unsupported profile fields.

## Validation and privacy

- Name is required and validated on the server.
- Optional contact fields are validated for their approved format and safely displayed to admins.
- Internal notes are admin-only and must never appear in recipient projections, recipient transfer views, notifications, or generic errors.
- Duplicate names are allowed unless a separate approved constraint is introduced; name matching alone must not merge profiles.
- A possible duplicate contact/account should produce a safe review outcome and require the admin to use the existing profile/provisioning reconciliation path rather than silently creating a second mapping.

## Create workflow

Create saves the profile first with its audit event. On success, navigate to recipient detail with a clear next step to Provision access. Profile creation does not automatically create an Auth account unless the explicit provisioning action is started.

If profile saving fails, remain on the form with safe validation/error feedback. Do not call the provider when the profile transaction has not succeeded.

## Edit workflow

Edit loads the current profile values and allows changes only to name, approved contact fields, and internal notes. It does not edit account identity, Auth email/password/recovery, active/deactivated status, or transfer records. Save records the profile change and returns to detail with a concise success notification. Cancel returns without mutation.

If values changed, warn before leaving. A concurrent profile update must produce a conflict/reload path rather than silently overwriting newer data.

## States and responsive behavior

- **Loading:** Show stable field placeholders while the admin profile projection loads.
- **Validation:** Show field-level and accessible summary errors without exposing private implementation details.
- **Save error:** Preserve entered values where safe and provide retry/correction guidance.
- **Success:** Confirm profile creation/update and provide a path to detail/provisioning.
- **Mobile:** Stack fields in order, keep Save/Cancel reachable, and make the admin-only notes label explicit.
- **Desktop/tablet:** Group optional contact and notes fields without making them visually stronger than the required name.

## Architecture alignment

Profile mutations use the admin user-scoped path and database constraints. The form never handles plaintext passwords and does not accept a client-supplied Auth UUID or recipient profile ownership value. Profile changes and actor context are audited; transfer rows remain untouched.
