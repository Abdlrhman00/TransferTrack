# TransferTrack — Product Requirements Document

**Status:** Approved for V1 (Phase 1 complete)
**Version:** V1 scope  
**Audience:** Product, design, and implementation

## Product overview

TransferTrack is a small-scale web application for keeping a reliable, searchable record of money transfers made by an administrator to known recipients. It centralizes transfer details and private supporting proof, then provides useful summaries and reports. Recipients may sign in to view only the transfers explicitly associated with their own account.

TransferTrack records transfers; it does not send money, verify settlement with a financial institution, or provide accounting or banking services.

## Problem statement

Transfer information is often spread across messages, spreadsheets, and files. This makes it difficult for the administrator to find a past transfer, confirm its details, review spending over a period, or share relevant proof with the intended recipient. Recipients also lack a safe, consistent place to review their own transfer history.

## Product vision

Provide one straightforward, private place to record transfers and answer “what was sent, to whom, when, by which method, and for what purpose?” without introducing payment-processing or accounting complexity.

## Objectives

1. Let the administrator create and maintain accurate transfer and recipient records.
2. Make prior transfers easy to find and review.
3. Give recipients secure, read-only access to their own transfer history and authorized proof.
4. Provide useful totals, breakdowns, and exportable filtered reports.
5. Preserve a useful administrative history of changes to important records.

## Target users and roles

### Administrator

The primary user. A trusted administrator manages recipient profiles and access, records and corrects transfers, manages lists used for categorization, reviews all records and activity, and prepares reports. V1 assumes one administrator account; multiple administrators and granular staff permissions are outside the initial scope.

### Recipient

A person with an administrator-provisioned account. A recipient can view and search their own profile and transfer history, including attachments made available on those transfers. Recipients cannot create, modify, delete, or manage any records or settings.

## Core product principles

- **Accurate records:** Capture enough context to identify and explain each transfer.
- **Privacy by default:** A recipient sees only records linked to that recipient account; attachments inherit the same restriction.
- **Admin-first simplicity:** Keep routine recording and review fast, with no accounting workflow.
- **Traceable corrections:** Preserve administrative history when records or access change.
- **Practical portability:** Reports should be usable outside the application through a simple export.
- **Low operating burden:** Favor a small, responsive application suitable for low-cost hosting.

## Product functionality

### Authentication and access

The administrator signs in to a protected administrative area and provisions recipient accounts through the chosen authentication provider’s secure email-based capabilities. No application-managed plaintext passwords are used. Each authenticated recipient is linked to exactly one recipient profile. A recipient has one active/deactivated state: deactivation blocks login and protected application access while retaining historical transfers; reactivation restores access subject to authentication and authorization.

### Recipient management

The administrator can create, view, edit, deactivate, and reactivate recipient profiles. A profile contains a name, optional contact details, optional internal notes, and one active/deactivated state that governs access. Contact details and internal notes are admin-managed; recipients can view permitted profile information but cannot edit it, and internal notes are never exposed to them. Deactivation and reactivation are recorded; historical transfers are retained.

### Transfer management

The administrator can create, view, edit, archive, and restore transfer records. A record captures a unique application identifier, recipient, concise title/description, positive amount, explicit currency, date-only transfer date, method, category/purpose, optional notes and reference number, attachments, creator, and timestamps. A transfer is treated as a historical record of money the administrator says was sent; V1 does not model payment execution or settlement states. Archiving requires confirmation; an archive reason is optional. Archived records are excluded from default lists, reports, and dashboard totals, remain available to the administrator, and can be restored. Archive and restoration are recorded in the activity history. V1 provides no permanent transfer deletion.

### Methods and categories

V1 provides starter methods Cash, Vodafone Cash, InstaPay, Bank transfer, and Other, and categories Support, Gift, Reimbursement, Personal, and Other. The administrator can add, rename, deactivate, and reactivate both lists. Lists are not hierarchical. Deactivated values are unavailable for new transfers but remain associated with and displayed on historical records; changing a list label must not rewrite historical display.

### Dashboard

The administrator dashboard summarizes the selected period (default: current calendar month in Africa/Cairo): total amount grouped by currency, transfer count, recent transfers, and breakdowns by method and category. It also shows transfer activity over time (counts and amounts grouped by currency) and the distinct recipient count for the period. All dashboard summaries exclude archived transfers. EGP is the default currency; EGP and USD are initially supported, and the currency list is configurable and extensible. The admin selects a currency for each transfer. No exchange-rate conversion or mixed-currency grand total is provided. V1 does not provide forecasting or complex comparisons.

### Search, filters, and reports

The administrator can search and filter transfers by date range, recipient, method, category, currency, amount range, and text in relevant transfer fields (title/description, notes, and reference number). Results show totals grouped by currency and can be exported as CSV. Archived records are excluded by default, with a way for the admin to view/include them. Recipients can search and filter only their own records by date range, category, method, currency, and relevant text. Date filtering and reporting use Africa/Cairo local calendar boundaries.

### Attachments

Attachments are private files linked to a transfer. Supported formats are PDF, JPG, JPEG, and PNG; the maximum is 10 MB per file and 5 attachments per transfer. The administrator can add, view, and remove attachments. Recipients can view/download an attachment only when its per-attachment recipient visibility is enabled and it belongs to their own transfer. Visibility defaults to disabled for new uploads. Only the admin can remove files; removal immediately revokes application access and is recorded. Files are served through authenticated, authorized application access, never public URLs.

### Activity history

The administrator can review a chronological activity log for transfer creation, edits, archive/restore, recipient changes and deactivation/reactivation, attachment changes, and changes to methods, categories, currencies, or relevant settings. Entries identify actor, time, action, target record, and a concise change summary. Do not log passwords, authentication secrets, or file contents. Recipients do not see the administrative activity log in V1.

### Settings

V1 settings include the EGP default, configurable currency options (initially EGP and USD), methods, and categories. Attachment limits are fixed by this specification. Authentication, security, and deployment configuration are operational concerns, not user-editable product settings.

## Constraints

- Initially personal/small-scale, with one administrator and a modest recipient population.
- Responsive browser-based experience; no native mobile app required.
- Designed for private financial information and low-cost hosting.
- No payment processing, bank/provider integration, reconciliation, ledger, tax, or multi-tenant functionality.
- No detailed database design is specified in this product document.

## Success criteria

V1 is successful when:

- The administrator can record, find, inspect, correct, and report on transfers without relying on scattered records.
- An administrator can identify the total recorded amount and transfer count for a chosen period, with currencies separated.
- A recipient can sign in and view their own profile, records, and authorized attachments, while attempts to access another recipient’s records are denied.
- Administrative changes to important records and access can be reviewed later.
- The core workflows are usable on common desktop and mobile browser sizes.
- Transfer dates remain date-only values; creation and modification timestamps are stored in UTC and displayed in Africa/Cairo local time.

## Remaining product decisions

None are required to define the approved V1 product behavior. Authentication provider selection, private file storage/retention implementation, and backup operations are architecture/operations decisions to resolve before launch; they must preserve the requirements above.
