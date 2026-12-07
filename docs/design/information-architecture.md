# TransferTrack V1 Information Architecture

**Status:** Phase 3 / D1 approved  
**Scope:** Navigation hierarchy and role separation; no detailed screen layouts.

## Structure principles

- Admin and recipient experiences have distinct protected areas and navigation trees.
- Authentication is shared, but successful sign-in resolves the role and opens the correct role home.
- Every destination maps to approved V1 behavior. No recipient-facing admin function or out-of-scope workflow is introduced.
- Deeper pages may use breadcrumbs to preserve orientation; the dashboard or recipient transfer list is the role-specific home.
- Access control is enforced server-side and by database policy, regardless of navigation visibility.

## Shared entry points

- **Sign in:** Provider-managed authentication for admin and provisioned recipients.
- **Recovery/access:** Provider-managed recovery and invitation/access flow. The application does not manage plaintext passwords.
- **Sign out:** Available within each authenticated role shell.
- Authentication errors use generic, safe feedback and do not disclose whether an account exists.

## Admin navigation

| Main section | Subsections / destinations | Purpose and scope |
|---|---|---|
| Dashboard | Overview | Period-based totals by currency, count, recent transfers, method/category breakdowns, activity over time (counts and amounts per currency), and distinct recipient count. Defaults to current Cairo month; excludes archived transfers. |
| Transfers | All transfers; Archived transfers; Transfer detail; New transfer; Edit transfer | Search, filter, inspect, create, correct, archive, and restore records. Ordinary results exclude archived records; archive inclusion is explicit. |
| Recipients | Recipient list; Recipient detail; Add recipient; Edit recipient; Access provisioning | Maintain profiles and provision/associate access. One active/deactivated state controls login and protected access; history is retained. |
| Reports | Transfer report | Apply approved admin filters, review results and per-currency totals, export matching rows as CSV. No report builder or PDF export. |
| Settings | Categories; Transfer methods; Currencies; Account settings | Manage approved lookup values and account/session settings. Categories and methods preserve historical labels; currencies retain approved no-conversion behavior. |
| Activity | Activity history | Review chronological administrative events. Activity filters are P1 and may be included if capacity permits. |
| Account | Sign out | End the current session. Recovery remains provider-managed. |

Settings is the approved grouped navigation parent for Categories, Transfer methods, Currencies, and Account settings. Authentication, security, and deployment configuration remain operational concerns, not user-editable product settings.

## Recipient navigation

| Main section | Subsections / destinations | Purpose and scope |
|---|---|---|
| Transfers | My transfers; Transfer detail | Search/filter only the authenticated recipient's records; review a record and authorized attachments. No create, edit, archive, or export actions. |
| Profile | My profile | Read-only permitted profile information. Internal notes and account-management controls are never displayed. |
| Account | Sign out | End the current session. Recovery is provider-managed. |

Recipient filters are limited to date range, category, method, currency, and relevant text search. A recipient cannot choose another profile, see admin summaries/audit data, or access management functions. Direct navigation to a foreign record is denied without confirming its existence.

## Route and hierarchy model

Exact route strings are implementation details; the conceptual hierarchy is:

```text
Unauthenticated
└── Sign in / provider-managed recovery

Admin
├── Dashboard
├── Transfers
│   ├── Transfer list and filters
│   ├── New transfer
│   ├── Transfer detail / edit
│   └── Archived transfers / restore
├── Recipients
│   ├── Recipient list
│   ├── Add / edit recipient
│   ├── Recipient detail / access
│   └── Provision access
├── Reports
│   └── Filtered transfer report / CSV export
├── Settings
│   ├── Categories
│   ├── Transfer methods
│   ├── Currencies
│   └── Account settings
├── Activity
└── Account / sign out

Recipient
├── My transfers
│   ├── Filters and search
│   └── Own transfer detail / authorized attachments
├── My profile (read-only)
└── Account / sign out
```

## Cross-cutting context

- Use a page title that names the destination and a clear primary action where one exists.
- Use breadcrumbs for nested admin destinations such as transfer or recipient detail when they help return to the originating list. Avoid redundant breadcrumbs at role home or shallow recipient pages.
- Preserve role context and selected filters when moving between list and detail where practical.
- Show date-only transfer dates without timezone shifting; show event timestamps in Africa/Cairo.
- Label archive state and recipient attachment visibility explicitly.
- Never show a mixed-currency total.
