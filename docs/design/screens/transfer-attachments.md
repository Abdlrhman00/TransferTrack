# Transfer Attachments — V1 Screen Design

**Status:** Phase 3 / D4.3 approved  
**Roles:** Administrator and recipient, with distinct authorized actions

## Scope and privacy boundary

Attachments are private proof files linked to a transfer. This design integrates with the approved admin transfer-detail and recipient transfer-detail structures; it does not redesign those screens. Attachments are never public, never served through unrestricted direct storage access, and never represented by public or permanent signed URLs.

The browser receives attachment metadata and authorized download responses only. Supabase Storage remains private; server-side authorization checks the current session, role, recipient ownership, transfer state, attachment state, and per-attachment visibility before delivery. Service-role credentials and object keys never reach the browser.

## Attachment section in admin transfer details

Place a supporting Attachments section after the primary transfer fields and traceability context, using the approved transfer-detail hierarchy. Keep the section bounded and scannable; it should not overpower the amount, recipient, date, and description.

### Attachment row content

Each nonremoved attachment row may show:

- Filename as a safe display label
- File type/extension
- File size
- Upload timestamp displayed in Africa/Cairo
- Upload context such as `Uploaded by admin` where useful
- Recipient visibility: `Hidden from recipient` or `Visible to recipient`
- Upload/ready/error state where relevant
- Authorized actions: Download, change recipient visibility, and Remove

Do not show storage object keys, signed URLs, internal IDs, raw provider errors, or file contents in the row. Filename display must be safely escaped and remain readable on narrow screens.

### Section states

- **Empty:** `No attachments added` with an admin-only Add attachment action and a concise constraint hint: PDF, JPG, JPEG, or PNG; maximum 10 MB each; maximum five nonremoved attachments.
- **Loading:** Preserve the transfer context and show row skeletons or a compact progress state without exposing stale unauthorized metadata.
- **Upload in progress:** Show each selected file’s state and progress independently; prevent actions that conflict with its pending operation.
- **Ready:** Show metadata, visibility, and authorized actions.
- **Failed:** Show a safe failure label, reason category such as invalid file or upload failed, and Retry where the pending operation can safely be retried. Failed objects remain inaccessible and do not count as ready attachments after cleanup.
- **Removed:** Removed files are not presented as downloadable attachments. An audit/history surface may indicate removal; the attachment section should not preserve a usable file action.
- **Error:** A section-level error offers retry without disclosing storage details or whether another attachment exists.

### Responsive behavior

Desktop may use compact rows with aligned metadata and actions. Tablet can wrap secondary metadata. Mobile uses stacked attachment cards with filename/type/size, visibility, state, and a clear action menu. No action depends on hover; touch targets follow D2.

## Admin upload workflow

### Entry points

Admin upload starts from the attachment section on transfer detail. The create/edit transfer forms may show the same constrained attachment entry point, but the upload lifecycle remains an attachment operation and is not silently coupled to unrelated transfer-field edits.

### Selection and constraints

Use a file picker that permits one or multiple files where supported. Before transfer, communicate:

- Allowed formats: PDF, JPG, JPEG, PNG
- Maximum 10 MB per file, using the approved byte limit
- Maximum five nonremoved attachments per transfer, including pending and ready records as enforced by the server
- New files are hidden from the recipient by default

Client checks provide early feedback only. The server validates actual size, extension, MIME, and file signatures/content, and the database transaction enforces the attachment count. Client metadata is untrusted.

### Batch behavior

Represent each selected file as an independent item with queued, validating, uploading, finalizing, ready, or failed state. Partial success is explicit: successful files remain ready and failed files remain inaccessible with retry/remove-from-queue actions. Do not report the entire batch as successful when any selected file failed.

Do not reject a file solely because its filename matches another file; filenames are not identity. If the implementation detects the same selected file more than once in one batch, it may warn and allow the admin to remove the duplicate selection, but the server remains authoritative.

### Progress, cancel, and interruption

Show per-file progress when available and prevent duplicate submissions. Cancel is allowed before a file is committed; an in-flight cancellation or network interruption resolves to a safe failed/pending outcome rather than a visible broken attachment. Abandoned pending objects remain inaccessible and are reconciled/cleaned by the server according to the approved lifecycle.

### Upload outcomes

- **Success:** Mark the file ready, show Hidden from recipient, and provide Download/visibility actions.
- **Invalid:** Identify unsupported type, corrupt/empty content, excessive size, or attachment-count limit without exposing parser/storage details.
- **Failure:** Keep the transfer detail available, show a safe retry path, and ensure no misleading ready row is created.
- **Count reached:** Explain that the transfer already has five pending/ready nonremoved attachments and require removal of an existing attachment before another upload.

## Recipient visibility management

Visibility is an individual attachment property controlled only by the administrator. It defaults to off for every new upload.

### Control and confirmation

Show the current state directly in each admin row with text and semantic styling. Changing visibility may use an inline switch or focused dialog, provided the control has an explicit accessible label naming the attachment and recipient consequence. A confirmation is appropriate when enabling visibility because it grants the recipient access to private proof; the copy should state that the owning recipient will be able to view/download it while eligible.

Save the change as a distinct audited mutation. Disable duplicate submissions while saving and show a concise success or safe failure state.

### Archived transfers and recipient status

- An admin may manage the visibility flag on an archived transfer, but the recipient cannot access attachments while the transfer is archived because recipient access requires an eligible active, nonarchived transfer. If the transfer is restored and visibility is enabled, the attachment becomes eligible subject to all current authorization checks.
- Deactivating a recipient blocks protected access, including attachment access, regardless of the visibility flag. The flag is retained; reactivation can restore eligibility subject to transfer state and current authorization.
- Changing visibility never changes transfer archive state, recipient profile state, or attachment bytes.

## Authorized download and preview

### Admin download

An authenticated admin may download a ready, nonremoved attachment belonging to an admin-visible transfer through the authorized server route. The route rechecks session and database authorization before fetching the exact private object. Provide a clear Download action and success/failure feedback; no storage URL is displayed.

### Recipient download

A recipient sees only ready, nonremoved attachments where:

1. The authenticated account maps to the transfer’s recipient profile.
2. The recipient profile is active.
3. The transfer is nonarchived and belongs to that profile.
4. The attachment’s recipient visibility is enabled.

The recipient has no visibility toggle, upload, remove, or admin metadata action. The recipient-facing row shows safe filename/type/size and a Download action only when all checks pass.

### Preview behavior

Download is the required V1 behavior. An inline preview is optional only if it uses the same authorized server route, current authorization checks, safe content headers, and no public URL. It must not be treated as a separate access path. The initial design should prefer Download for predictable privacy and browser behavior.

### Download errors

Use a generic unavailable message for unauthorized, missing, removed, or inaccessible objects so the interface does not reveal foreign-record existence. Distinguish a user-correctable retry from a server/storage failure without exposing object keys or provider payloads. A corrupt file must remain unavailable and should offer a safe admin remediation path, not an unsafe browser preview.

## Attachment removal

Only the administrator can remove an attachment. The Remove action opens a confirmation naming the file and explaining that application access will be revoked immediately for new requests and that the action cannot be undone through the V1 UI. It does not delete the transfer.

On confirmation, the metadata tombstone and audit event commit first. Subsequent application requests are denied before object retrieval; asynchronous object cleanup may follow. The removed row disappears from downloadable attachment lists and no longer counts toward the five-file limit once the authoritative removed state is recorded.

Show success only after the authoritative removal result is known. If object cleanup fails after the access tombstone succeeds, keep the attachment inaccessible, show a safe cleanup-pending outcome to the admin if needed, and allow server-side retry/reconciliation. If the metadata mutation fails, keep the attachment available and offer retry; do not imply removal.

## Security and operational states

| State | UX behavior |
|---|---|
| Unauthorized or foreign attachment | Generic unavailable/not-found response; no existence disclosure |
| Unsupported type or corrupt/empty file | Reject before ready state; identify the safe validation category and allow a new selection |
| File exceeds 10 MB | Reject with the per-file limit; do not create a usable attachment row |
| Fifth/sixth attachment race | Server result wins; show the count-limit error and refresh current attachment state |
| Upload failure | Keep failed item separate from ready files; offer retry or discard queued item |
| Interrupted upload | Do not show a ready row until finalization succeeds; pending object remains inaccessible and is reconciled |
| Visibility update failure | Keep the last confirmed visibility label; offer retry |
| Concurrent attachment operation | Refresh attachment state and explain that another operation changed the record; avoid duplicate removal or count assumptions |
| Storage/missing object error | Generic unavailable/download failure; no storage path or provider error |
| Removal cleanup failure | Access remains revoked; cleanup is retried/reconciled server-side |

All user-facing errors remain safe and concise. Audit events record attachment creation, visibility changes, and removal without file contents, secrets, or unnecessary raw metadata.

## Recipient transfer-detail experience

The recipient’s attachment section is a read-only subset of the approved transfer detail:

- Show only eligible visible, ready, nonremoved attachments for the recipient’s own active, nonarchived transfer.
- Show safe filename/type/size and Download; do not show admin uploader context, internal notes, visibility controls, removal actions, upload controls, storage identifiers, or archive-management controls.
- **Empty:** `No attachments available for this transfer` when none are visible; do not explain whether hidden files exist.
- **Loading:** Show a scoped placeholder while the authorized metadata query resolves.
- **Error:** Use a generic unavailable state with retry where safe; do not reveal another recipient’s files or attachment existence.
- **Mobile:** Use stacked cards with readable metadata and a touch-sized Download action.

Recipient access is rechecked on every metadata and download request. Possession of a transfer or attachment identifier is never sufficient.

## Hosting and implementation risks

The approved architecture uses private Supabase Storage behind authenticated Next.js server routes. The product limit is 10 MB per file, while default Vercel Function request limits are lower; the documented Node/4 GB large-request beta and streamed response behavior must be verified in preview with representative files before attachment implementation. If the selected runtime cannot safely stream the required request/response, the architecture requires a verified streaming host decision; this design does not weaken privacy or introduce direct Storage access.

Corrupt-file/content validation and any malware-scanning approach remain implementation/operations decisions before M6. The UX should surface safe validation outcomes without choosing a new dependency or scanner here.

## D4.3 review boundary

This document defines attachment presentation, upload, visibility, authorized access, and removal behavior. It does not change approved transfer, recipient, architecture, or design-system documents, and it does not define application code, storage migrations, validator selection, or hosting changes. D4.4 remains deferred pending separate instruction.
