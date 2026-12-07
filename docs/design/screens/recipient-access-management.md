# Recipient Access Management — V1 Screen Design

**Status:** Phase 3 / D4.2 approved  
**Role:** Administrator only

## Provisioning access

Provisioning is an explicit admin action from recipient detail after the profile exists. Recipients do not self-register and the application never stores or displays plaintext passwords.

### Provider-managed sequence

The UI should communicate a short progress sequence without exposing provider internals:

1. Confirm the selected recipient profile.
2. Create or record the invitation intent and audit context.
3. Ask the configured authentication provider to send its secure email invitation.
4. Link the exact provider Auth UUID returned by the provider to this one recipient profile through the approved admin-controlled path.
5. Show the safe outcome and current access state.

Provider-managed recovery remains the recipient’s recovery path. The app may explain that recovery uses the provider’s secure flow, but it does not collect passwords or reset secrets itself.

### Duplicate and partial outcomes

- If the profile already has a linked account, do not create another mapping; show that access is already provisioned and offer the appropriate reconciliation/retry path.
- A same-contact or existing provider identity must be resolved by exact provider identity/admin reconciliation, never by trusting a client-supplied UUID or email match alone.
- If invitation succeeds but linking/outcome recording fails, the provider-created account remains unmapped and cannot access application data. Show a safe pending/reconciliation outcome and provide an admin retry path.
- Never display invitation links, tokens, Auth UUIDs, provider error payloads, or secrets.
- Repeated retry is idempotent and must not create duplicate profiles or mappings.

## Deactivation

Deactivation is a consequential record-level access action and requires confirmation. The dialog names the recipient and explains that:

- Login and protected recipient access will be blocked.
- Existing profile and transfer history are retained for admin review.
- The change is audited.
- This is not permanent deletion.

The approved scope does not define a deactivation-reason field; do not add one. The admin confirms or cancels the status change.

The UI may show a pending/reconciliation outcome because the database status and provider ban are separate operations. The product status remains one Active/Deactivated state.

## Reactivation

Reactivation also requires confirmation. Explain that access can be restored subject to normal authentication and authorization. The UI should show the safe provider/database operation outcome without exposing implementation details.

If provider unban succeeds before the database status becomes active, the recipient remains denied by the inactive profile check. If deactivation’s provider ban fails, the database status remains access-denying and the admin sees a retry/reconciliation outcome. These states must not be presented as successful access changes until the authoritative application state is known.

## States, notifications, and navigation

- **Idle:** Current profile/access state, clear action, and consequence text.
- **Pending:** Disable duplicate actions, retain recipient context, and show that reconciliation may be needed.
- **Success:** Notify the admin of Provisioned, Deactivated, or Reactivated outcome without claiming more than the verified state.
- **Failure:** Generic actionable message with retry/reconciliation path; no provider secrets or account enumeration.
- **Conflict/already changed:** Reload current profile state before retrying.
- **Navigation:** Return to recipient detail with the prior list search/filter state preserved where practical.

On mobile, use focused dialogs or a narrow action panel with touch-sized Confirm/Cancel controls and visible focus. Account-management actions remain admin-only.

## Architecture alignment

Provisioning follows the approved Supabase Auth Admin, private identity mapping, invitation intent, exact UUID linking, and fail-safe unmapped-account architecture. Deactivation commits database access denial and audit before relying on provider ban; reactivation keeps the database inactive until provider unban succeeds. All operations are server-authorized and audited.
