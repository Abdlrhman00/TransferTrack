# TransferTrack V1 Design System

**Status:** Phase 3 / D2 approved  
**Scope:** Shared visual language, tokens, component behavior, accessibility, and content conventions. Individual screen layouts are deferred to D3.

## Design direction

TransferTrack uses the **Quiet financial workspace** direction: calm, precise, restrained, and familiar. The system supports careful financial record review without making the product feel like a banking or payment-processing interface.

The visual language uses warm neutral surfaces, deep ink text, a muted teal accent, restrained status colors, clear row separators, modest information density, and simple summary surfaces.

## Design principles

- Prioritize exact values, context, and legibility over decoration.
- Keep actions predictable and separate primary actions from destructive or secondary actions.
- Use color as reinforcement; never make color the only carrier of status or meaning.
- Preserve distinctions between active and archived records, visible and hidden attachments, and admin and recipient capabilities.
- Keep the same role-appropriate data and actions across desktop, tablet, and mobile.

## Foundations

### Color roles

| Token | Intended role | Starting value |
|---|---|---|
| `surface-page` | Main application background | Warm off-white `#F7F7F5` |
| `surface-panel` | Cards, forms, dialogs, table areas | White `#FFFFFF` |
| `surface-subtle` | Muted regions and secondary controls | Warm gray `#F0F1EF` |
| `border-default` | Dividers and control boundaries | Soft gray `#D9DDD9` |
| `text-primary` | Main readable content | Deep ink `#17201D` |
| `text-secondary` | Supporting labels and metadata | Slate green-gray `#53605B` |
| `text-muted` | Low-priority hints only | `#6B7671` |
| `accent-primary` | Links, focus emphasis, primary actions | Muted teal `#176B68` |
| `accent-primary-hover` | Hover/active accent state | `#125652` |
| `accent-subtle` | Accent background and selected state | `#E2F0EE` |
| `status-success` | Completed/safe state | Deep green `#28734D` |
| `status-warning` | Attention, pending, archived context | Ochre `#9A6818` |
| `status-danger` | Destructive action or validation error | Deep red `#B33A3A` |
| `status-info` | Informational state | Muted blue `#35658A` |

These roles must meet WCAG AA contrast for normal text and controls. The listed starting values are intended to be checked with the final font weights and component surfaces during implementation; any failing combination must use a darker text or border role rather than weakening contrast. Status colors require a text/icon label or pattern in addition to color. Do not use red or green to encode financial gain/loss because V1 does not model that concept.

### Typography

- Use one highly legible sans-serif family with a reliable system fallback.
- Use tabular numerals for amounts, counts, and dates in tables and summaries.
- Suggested scale: `xs` 12px, `sm` 14px, `base` 16px, `lg` 18px, `xl` 22px, `2xl` 28px, `3xl` 36px.
- Body text defaults to 16px with line height around 1.5. Metadata may use 14px but must remain readable.
- Use sentence case for labels, buttons, navigation, and headings.
- Amounts always display the currency code or clear currency label adjacent to the value.

### Spacing and shape

Use a 4px base unit with common spacing tokens of 4, 8, 12, 16, 20, 24, 32, and 40px. Use 8px corner radius for controls and panels, and 12px for larger grouped surfaces or dialogs. Keep shadows subtle; borders carry most visual separation.

Interactive controls should provide a target of at least 44px on touch interfaces. Focus rings must remain visible against both `surface-page` and `surface-panel`; use the accent role plus a contrasting offset where needed.

### Responsive breakpoints

- **Mobile:** below 640px; compact navigation, stacked forms, readable row/card results.
- **Tablet:** 640–1023px; adaptable navigation and multi-column content only where readable.
- **Desktop:** 1024px and above; persistent admin navigation, efficient tables, and wider summary surfaces.

Breakpoints do not remove approved capabilities or change authorization scope.

## Component language

### Navigation

Admin navigation uses a persistent compact sidebar on larger screens and a collapsible menu on smaller screens. Settings is one parent section with Categories, Transfer methods, Currencies, and Account settings subsections. Recipient navigation contains only My transfers, My profile, and account/session actions. Active navigation must be indicated by more than color.

### Page headers and breadcrumbs

Every page has one clear title and, where useful, a short purpose statement. A page has at most one visually primary action. Use breadcrumbs on nested admin detail/edit contexts when they provide a route back; avoid them on role home and simple recipient pages.

### Buttons and links

- Primary: filled accent action for the main safe task.
- Secondary: outlined or neutral action for adjacent tasks.
- Tertiary: text action for low-emphasis utility behavior.
- Destructive: status-danger treatment for removal or access-impacting confirmation steps.
- Links remain distinguishable without relying on hover.
- Disabled controls use reduced emphasis and a programmatic disabled state, but important unavailable reasons are communicated in adjacent text or help content; disabled styling never replaces authorization.

### Forms and fields

Labels remain visible and explicit. Required fields are marked consistently; optional fields may be labelled “Optional.” Keep required transfer fields before optional notes/reference fields. Validation is specific, near the field, and safe to repeat on the server. Amount fields preserve decimal input as text and show currency context; they must not imply conversion or rounding.

### Tables and lists

Use stable column labels, aligned numeric values, readable dates, and predictable row actions. Keep currency adjacent to every amount. Archive state, attachment visibility, and active/deactivated lookup state use text labels or badges in addition to color. On mobile, use readable stacked records retaining the same key fields and authorized actions.

### Badges, dialogs, and drawers

Badges are compact labels for approved states such as Archived, Active, Deactivated, Visible to recipient, Hidden from recipient, and Pending. Pair semantic color with text. Use dialogs for short confirmations and focused changes; archive, recipient status changes, attachment removal, and visibility changes require clear confirm/cancel patterns. Use drawers only for small related tasks that preserve context.

### Notifications and feedback

Use inline feedback for validation and page-level errors. Use concise success notifications after completed mutations or exports. Notifications never expose secrets, internal notes, file contents, or unnecessary financial detail. Errors provide retry or recovery guidance and use generic wording for authorization failures.

### Empty, loading, and error states

- Empty collection: explain that no records exist and offer an appropriate admin creation action where allowed.
- No results: state that current criteria returned no matches and preserve criteria.
- Loading: use stable placeholders or progress indication; prevent duplicate mutations.
- Error: explain what failed safely, provide retry/back navigation, and never disclose another recipient's record existence.

## Data presentation conventions

- Transfer dates are date-only values and must not shift with browser timezone conversion.
- Created/modified and activity timestamps display in Africa/Cairo local time.
- Currency totals are separate. Never display a mixed-currency grand total or exchange conversion.
- Archived records are visibly marked and excluded from default lists, reports, and dashboard totals.
- Historical method/category labels remain readable when lookup values are inactive.
- Recipient-facing views omit internal notes, admin activity history, and management metadata.
- Charts and summaries provide exact tabular or textual values; charts are supporting views, not the only way to read a total.

## Accessibility requirements

- Support keyboard navigation, visible focus, logical tab order, and landmarks.
- Use semantic headings, labels, table structures, button names, and form descriptions.
- Ensure comfortable mobile touch targets and controls that do not depend on hover.
- Respect reduced-motion preferences and avoid animation that communicates essential state.
- Announce asynchronous validation, save results, errors, and loading completion where applicable.
- Keep contrast and status communication accessible in light and any future theme variant.
- Return focus after dialogs close and avoid trapping focus outside an open modal.
- Keep focus indicators at least 2px equivalent in thickness and visible in all supported states; do not remove the browser focus outline without a replacement.

## Content and terminology

Use approved terms consistently: transfer, recipient, amount, currency, method, category, archive, restore, attachment, visible to recipient, hidden from recipient, activity history, and settings. Say “recorded transfer” where it helps clarify that the product records what the administrator reports. Do not use “send,” “settled,” “paid,” “ledger,” “balance,” or “converted” as product-state labels.

Error and confirmation copy names the action and consequence plainly. Avoid exposing implementation terms such as RLS, object keys, provider UUIDs, or internal audit mechanics in user-facing text.

## Approved stack implementation guidance

Map these semantic roles to Tailwind CSS theme variables or CSS custom properties and expose them through the existing shadcn/ui component patterns. Prefer composing the approved primitives (buttons, inputs, selects, tables, dialogs, badges, alerts, navigation, and skeletons) with these tokens over introducing a parallel component library. Recharts visualizations should consume the same semantic color variables and provide an exact text or tabular representation. No new dependency or custom design-system runtime is required.

## D2 boundary and next checkpoint

This document defines shared visual and interaction rules only. It does not define the composition of the dashboard, transfer form, tables, detail pages, or any other individual screen. D3 may apply these tokens and patterns to screen-level designs after owner approval of D2.
