# Recipient Portal Overview — V1 Screen Design

**Status:** Phase 3 / D5 approved  
**Role:** Recipient only

## Purpose and shell

The recipient portal is a focused read-only workspace for reviewing the authenticated recipient’s own transfer history. **My transfers** is the recipient landing page; V1 does not add a separate recipient dashboard.

The shell contains:

1. A compact responsive header with TransferTrack identity, current permitted account context, and account/session menu.
2. Recipient navigation with **My transfers** and **My profile** only.
3. A main content region using the approved page hierarchy, spacing, typography, and state patterns.

The shell never shows admin navigation, reports, Settings, Activity, recipient-management actions, lookup management, CSV export, or mutation controls. Server-side authorization and RLS enforce this separation regardless of visible navigation.

## Navigation and account context

My transfers is the default authenticated destination. My profile is read-only. Sign out is available through the account menu. Provider-managed recovery remains available through the shared authentication flow rather than a recipient-specific password feature.

The account context may show the permitted profile name, but must not expose internal notes, account-management controls, provider identifiers, or another recipient’s information.

## Responsive behavior

- **Desktop/tablet:** Use a compact top or side navigation with clear active-state treatment and a readable content column.
- **Mobile:** Use a collapsible menu or compact navigation control, keep My transfers one step away, and preserve visible account/session access.

All sizes retain the same read-only capabilities, ownership scope, date/currency rules, and safe denial behavior.

## Shared states

Unauthenticated users enter the approved sign-in flow. Expired, invalid, inactive, or unauthorized sessions use the shared safe access states. Loading, empty, no-match, and error states are defined in the recipient list/detail documents and must not reveal unauthorized record existence.
