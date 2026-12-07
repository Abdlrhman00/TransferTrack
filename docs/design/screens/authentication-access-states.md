# Authentication and Access States — V1 Screen Design

**Status:** Phase 3 / D5 approved  
**Roles:** Admin and recipient where shared; recipient-focused behavior is detailed here

## Sign in

The sign-in screen is a simple responsive provider-managed entry point with:

- Application identity and concise privacy/access context
- Provider-supported sign-in fields and labels
- Submit action
- Provider-managed recovery/access link
- Generic error region

The application does not store or display plaintext passwords, implement self-registration, infer roles from email or client metadata, or expose provider secrets. The provider/session result is followed by server-side role and active-status resolution.

### Sign-in states

- **Idle:** Fields available with clear labels and safe help.
- **Submitting:** Disable duplicate submission and show progress.
- **Invalid input:** Show provider/form validation without account enumeration.
- **Authentication failure:** Generic failure; do not reveal whether an account exists.
- **Success:** Route the verified admin to Dashboard or the recipient to My transfers after server-side role/profile/active checks.
- **Unmapped or inactive recipient:** Use the safe access outcome below rather than opening a portal.

## Recovery and invitation handoff

Recovery and invitation completion remain provider-managed. The application presents an entry link or handoff and safe instruction/outcome states only; it does not invent provider capabilities or implement password reset forms.

- **Handoff:** Explain that the secure provider flow is opening/continuing.
- **Success instruction:** Tell the user to follow the provider’s next step without exposing tokens or links in application UI.
- **Failure:** Generic retry/contact guidance without account enumeration.
- **Expired/invalid provider flow:** Safe return-to-sign-in path; no secret details.

## Access denied and unavailable records

Use one privacy-safe unavailable pattern for:

- Unauthenticated protected navigation
- Recipient attempting another recipient’s transfer/profile/attachment
- Invalid or inaccessible identifiers
- Hidden, removed, or otherwise unauthorized attachments
- Recipient attempting an admin route

Do not state whether the target exists. Offer Return to My transfers, Return to sign in, or Retry only where safe. The response and visual treatment should not vary in a way that leaks record existence.

## Deactivated account

When a recipient is deactivated, sign-in or a subsequent protected request ends in a clear but generic access-blocked state. Explain that access is currently unavailable and direct the user to the provider/admin support path only if that path is configured; do not offer self-reactivation. Profile and transfer history remain retained for admin use but are not accessible to the deactivated recipient.

## Session and sign-out states

- **Expired session:** Preserve no protected data in the error response; send the user through sign-in and return to the intended role home only after successful authorization.
- **Session invalidation/deactivation:** Clear the protected view and show the safe access state on the next request.
- **Protected navigation:** Server checks remain authoritative even when a navigation item is hidden.
- **Sign out:** Show brief completion feedback or return to sign-in; do not expose session/token details.

## Responsive and accessibility behavior

Use a focused single-column form on mobile and a restrained panel on larger screens. Labels, focus order, error summaries, loading announcements, and touch targets follow D2. Generic errors remain understandable without revealing sensitive account or record details.
