# Admin Account Settings — V1 Screen Design

**Status:** Phase 3 / D4.4 approved  
**Role:** Administrator only

## Supported scope

Account settings is a restrained, mostly informational subsection for the single configured administrator. It may show:

- Safe administrator identity presentation, such as the configured account email or display label where approved for display.
- Account role: Administrator, without role-editing controls.
- MFA/security status indicating that admin access requires the approved provider/session assurance (`aal2`).
- Provider-managed recovery/access guidance and a link or action that enters the configured provider’s secure recovery/MFA flow, if the provider integration exposes it.
- Sign out through the shared account/session control.

The application does not store or display plaintext passwords, manage password reset secrets, support self-registration, provision another administrator, edit roles, or add notification preferences. Deployment, backup, security operations, and provider configuration remain operational concerns rather than user-editable settings.

## Layout and interactions

Place identity and role context first, followed by a security/recovery guidance section. A provider-managed recovery or MFA action must clearly leave application-managed settings and use the configured secure provider flow. Do not create an in-app password form or claim that a provider operation succeeded until its outcome is known.

The page has no broad Save action unless a future approved account field is added. Sign out remains available in the account menu and page context as appropriate.

## States

- **Loading:** Show safe identity/security placeholders without exposing provider identifiers.
- **Ready:** Show only approved account context and clear provider-managed guidance.
- **Provider action pending:** Explain that the secure provider flow is in progress; prevent duplicate initiation.
- **Provider failure:** Use generic actionable feedback and preserve the current account context; do not expose provider payloads or recovery secrets.
- **MFA not assured:** The application must fail closed for admin-protected actions according to the architecture; the screen may explain that required MFA/security assurance is missing and direct the admin to the provider flow.
- **Unauthorized/session expired:** Return through the approved authentication boundary with safe messaging.

## Responsive behavior and architecture alignment

Use a single readable column on mobile and a restrained panel on wider screens. Account settings remains admin-only, uses the server-verified configured admin identity and provider assurance, and does not weaken the Auth/RLS model. No recipient, role-management, admin-provisioning, password, or notification feature is introduced.
