# Admin Settings Overview — V1 Screen Design

**Status:** Phase 3 / D4.4 approved  
**Role:** Administrator only

## Purpose and navigation

Settings is one grouped subsection in the approved admin navigation. It provides access to:

- Categories
- Transfer methods
- Currencies
- Account settings

The overview is an orientation page, not a second dashboard. It uses the approved admin shell, a page title, a short explanation of administrative configuration, and clearly labelled links/cards to the four subsections. No new top-level navigation item is introduced.

## Layout and behavior

Use a calm list or compact panel group with each subsection’s purpose and current high-level state. Do not expose sensitive values or provider identifiers in the overview. Settings changes remain admin-only and are independently audited by their respective workflows.

Navigation into a subsection preserves the Settings context. Returning preserves the subsection and any safe list/filter state where practical. Settings has no shared Save action; each subsection owns its own validation and mutation.

## States and responsive behavior

- **Loading:** Show section placeholders without implying configuration is unavailable.
- **Empty:** Explain when a lookup list has no configurable entries and provide its subsection action where allowed.
- **Error:** Offer retry and safe return navigation without database/provider details.
- **Responsive:** Use stacked subsection panels on mobile, a readable two-column grouping only where space permits, and touch-sized links.

## Scope boundary

This overview does not design reports, dashboard behavior, transfer workflows, recipient workflows, attachment workflows, deployment settings, security operations, or role management. Authentication-provider operations remain in Account settings and the provider’s own secure flow.
