# Supported Currency Management — V1 Screen Design

**Status:** Phase 3 / D4.4 approved  
**Role:** Administrator only

## Purpose and list

The Currencies subsection manages supported currency options used by new transfers. The list presents currency code, display name, enabled/deactivated state, default indicator, configured minor-unit precision, and safe row actions. Sort by code ascending with a stable tie-breaker.

EGP is the default currency; EGP and USD are initially supported. The list is extensible within the approved configuration model. Currency values remain separate everywhere in the product.

## Actions and immutability

- **Add supported currency:** Allowed where the approved configuration permits extensibility. Require a valid immutable currency code, display name, enabled state, and approved precision configuration.
- **Rename display name:** May change the label without changing the code or historical transfer values.
- **Deactivate/reactivate:** Confirmation explains that a deactivated currency cannot be selected for new transfers, while existing transfers retain their original currency and remain readable.
- **Set default:** Only one active default is allowed; EGP remains the approved default. Any future default change requires explicit validation and confirmation within the approved settings behavior.

There is no currency deletion, code repurposing, exchange-rate entry, conversion, reconciliation, settlement, or mixed-currency total. A referenced currency code is immutable; disabling it preserves historical records.

## Validation and precision

Validate code format/uniqueness, display name, active/default rules, and minor-unit configuration on the server. Amounts remain exact decimal values and must respect the configured 0–4 minor-unit limit and approved whole-number bound. Currency management never edits existing transfer amounts or currency codes. If a proposed currency behavior is not supported by the approved schema/configuration, show it as unavailable rather than inventing a workflow.

## States and feedback

- **Loading:** Show list and configuration placeholders.
- **Initial state:** Clearly show EGP and USD, EGP as default, and their enabled state.
- **Empty/error:** Explain safe recovery; an empty enabled list must not be presented as a valid state for creating transfers.
- **In-use deactivation:** Explain historical retention and new-transfer impact before confirmation.
- **Conflict:** Preserve current values and require reload when another admin operation changes the list; V1 remains single-admin but the UI should not silently overwrite a newer configuration.
- **Success:** Identify the currency configuration action and whether it affects new transfers only.

## Responsive behavior and architecture alignment

Desktop uses an aligned list with code and precision readable at a glance. Mobile stacks code, name, state, default, and actions. Currency lookup mutations are admin-authorized, audited, and constrained by the database rules. Reports, dashboards, and transfer forms consume the resulting configuration but are not redesigned here.
