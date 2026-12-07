# Admin Transfer Create and Edit Forms — V1 Screen Design

**Status:** Phase 3 / D4.1 approved  
**Role:** Administrator only

## Shared form structure

Create and edit use the same field order and validation language. The form is a focused page with a clear title, short context statement, grouped required fields, optional context fields, an attachment integration placeholder, and explicit Save/Cancel actions. Edit mode identifies the existing transfer and its last-modified context without exposing implementation identifiers unnecessarily.

### Field order

1. Recipient (required)
2. Description/title (required)
3. Amount (required)
4. Currency (required; EGP default for create)
5. Transfer date (required date-only)
6. Method (required)
7. Category (required)
8. Reference number (optional)
9. Notes (optional)
10. Attachment integration placeholder (optional; detailed D4.3 design)

Keep related amount/currency context together. Required fields precede optional notes and reference context. Do not add payment status, settlement state, exchange rate, account/balance, or other fields outside approved requirements.

## Field rules and validation

- **Recipient:** Select one existing recipient profile. The choice is required and must be validated against the current authorized active lookup/profile state.
- **Description/title:** Required concise text; validate length and safe text input on the server.
- **Amount:** Required, greater than zero, entered as a decimal string. Display the selected currency nearby. Reject unsupported scale, invalid numeric input, non-finite values, and values outside approved database bounds. Never silently round.
- **Currency:** Required per transfer. Default to EGP on create. EGP/USD are initially supported; disabled currencies remain readable on historical records but are unavailable for new selection. Changing currency during edit must validate precision against the new currency and must not convert the amount.
- **Transfer date:** Required date-only input. Do not convert through browser timezone. Validation uses the approved date semantics.
- **Method/category:** Required active lookup values for new selection. Historical inactive associations remain displayed on edit/detail and are not silently replaced.
- **Reference:** Optional text; preserve exactly according to server validation and safe display rules.
- **Notes:** Optional admin-only context. Do not imply recipient visibility.

Show field-level errors near the relevant input and a safe summary for assistive technology. Preserve valid user-entered values after validation or server errors where practical.

## Create behavior

Create opens from the dashboard or transfer list. On submission, validate all fields and the attachment placeholder together, prevent duplicate submissions, and save the transfer with creator and timestamps supplied by the server/database. The new record receives its stable identifier and audit event.

On success, show a concise confirmation and navigate to the new transfer detail or return to the originating list with its context preserved. On failure, remain on the form, retain input where safe, and explain whether correction or retry is needed without exposing database/provider details.

## Edit behavior

Edit starts from admin transfer detail or a list row. Only the transfer fields in this form are edited; attachment operations remain separate and are not silently changed by Save. Save updates the modification context and records an audit event describing changed fields.

Cancel returns to the prior detail/list context. If values changed, warn before leaving and provide Stay/Discard choices. A concurrent-edit conflict blocks an overwrite and offers Reload; it does not silently replace a newer record.

## Attachment integration placeholder

The form reserves a clearly labelled optional proof area and communicates that files are private and subject to approved limits. Detailed upload validation, progress, visibility, removal, and download interactions are reserved for D4.3. No public link, file contents, storage key, or recipient-visibility workflow is designed here.

## States and responsive behavior

- **Loading:** Load recipient, method, category, and currency choices with stable field placeholders; prevent premature submission.
- **Validation:** Show required, amount precision/range, date, and active-lookup errors inline and in an accessible summary.
- **Save error:** Keep the form and entered values where safe; provide retry or correction guidance.
- **Success:** Confirm the saved transfer and provide a path to detail/list.
- **Mobile:** Stack fields in the defined order, keep currency adjacent to amount, use touch-sized controls, and keep Save/Cancel reachable without obscuring validation.
- **Desktop/tablet:** Use grouped field sections without changing order or making optional context visually dominant.

## Architecture alignment

Server-side Zod validation supplements database constraints. Monetary input remains decimal text until validated/stored exactly. Ordinary database mutations use the user-scoped admin context; service-role access is not implied by this form. All changes are audited according to the approved architecture.
