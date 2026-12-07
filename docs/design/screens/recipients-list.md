# Admin Recipient List — V1 Screen Design

**Status:** Phase 3 / D4.2 approved  
**Role:** Administrator only

## Purpose and hierarchy

The recipient list is the admin workspace for finding profiles, checking access state, and opening recipient management. Its structural order is:

1. Admin shell and grouped Settings navigation.
2. Page title, short context, and **Add recipient** primary action.
3. Search and status filters.
4. Result count and recipient list.
5. Bounded pagination and list state.

## Columns

- Recipient name
- Permitted contact summary, when present
- Account/access state: Provisioned, Not provisioned, or Provisioning outcome as appropriate
- Profile state: Active or Deactivated
- Relevant created/provisioned context where useful, without exposing provider identifiers
- Row actions

Internal notes are never shown in the list. Do not expose Auth UUIDs, invitation links, tokens, or other provider implementation data.

## Search, filters, sorting, and pagination

Search supports practical lookup across approved profile fields: recipient name and available contact information. It does not search internal notes or unrelated transfer content. Use a single search field with clear scope.

Provide an Active/Deactivated status filter. Account provisioning state may be shown and filtered only if it can be represented safely; it must not expose provider secrets or imply a second product status. Profile status remains the single active/deactivated state governing recipient access.

Default sort is recipient name ascending, with a stable identifier as a tie-breaker. A simple name sort toggle is sufficient; avoid a broad multi-column sorting system. Use bounded server-side pagination with visible result context and preserve search/filter/sort state across pages and return navigation.

## Row actions

Opening a row goes to recipient detail. A compact row action menu may offer Edit, Provision access when unprovisioned, and Deactivate or Reactivate according to current state. Consequential state changes use their confirmation flows. There are no delete, bulk deactivation, bulk provisioning, messaging, or recipient-initiated actions.

## States

- **Loading:** Keep title and current criteria visible; use list skeletons and prevent duplicate searches.
- **First-use empty:** Explain that no recipient profiles exist and offer **Add recipient**.
- **No matches:** Preserve criteria and offer clear filters.
- **Error:** Safe retry state without exposing provider/database details.
- **Deactivated:** Use a text status label and accessible semantic styling; historical records remain retained.
- **Provisioning issue:** Show a safe outcome such as Provisioning needs attention, with a path to detail/retry; never show invitation tokens or provider IDs.

## Responsive behavior

Desktop uses a compact table with aligned state labels and row actions. Tablet may wrap secondary fields. Mobile uses stacked profile rows/cards retaining name, state, access state, and detail/action affordance. Search and status filters may open in a focused panel while preserving context.

## Architecture alignment

All reads are admin-authorized and server/database scoped. Account state is derived from the protected mapping and provider outcome, not client metadata. There is no permanent recipient deletion workflow.
