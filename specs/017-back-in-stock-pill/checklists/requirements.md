# Engineering Spec Quality Checklist: Back-in-stock pulsing pill and form panel

**Purpose**: Validate the engineering spec before planning or implementation
**Created**: 2026-11-30
**Feature**: [spec.md](../spec.md)

## Inheritance

- [x] Exactly one Product Spec is referenced
- [x] Pinned version is an immutable commit or tag, not a bare URL or ID
- [x] The inheritance section matches the format required by the constitution, field for field
- [x] Architecture doc is either `none` or pinned by commit/tag
- [x] Inherited binding decisions are listed
- [x] The spec does not redefine problem, scope rationale, user journeys or success criteria
- [ ] Divergences is `none`, or links to an amendment in the product repository. DV-001 is recorded, but the amendment link is still pending.

## Technical Completeness

- [x] Scope in this repository is bounded, and what other repos own is named
- [x] Current state references real paths in this codebase
- [x] Technical approach names the components affected and the flow between them
- [x] Every changed public interface appears in Contracts with its SemVer impact
- [x] Backward compatibility or a deprecation path is stated for each breaking change
- [x] Data model and migration reversibility are covered, or the feature persists nothing
- [x] Peak load is declared as a peak, with its window
- [x] Observability states what is logged, with which context, and which correlation identifier
- [x] Failure handling states timeouts, retriable failures, bounds and idempotency
- [x] The trust boundary and the server-side authorization check are identified

## Verifiability

- [x] Every success or acceptance criterion maps to a test in this repository
- [x] Flow coverage covers complete use cases, not only isolated methods
- [x] Failure paths are covered, not only the success path
- [x] Rollout and rollback are described, and rollback is safe

## Constitution

- [x] Every principle this feature touches has a row in Constitution Alignment
- [x] Every departure from a MUST is justified in the spec, not left to the code
- [x] No obligation of the constitution is left as an unfilled placeholder

## Notes

- Validation iteration 1 (2026-11-30): all items pass.
- Validation iteration 2 (2026-12-01, after the product spec amendment `3093ace` and the architecture document arch-v1): all items pass.
  - The product spec is re-pinned to `f777eaf`, the same commit the architecture document inherits; its content is identical to `3093ace`.
  - The architecture document is pinned to `89b84b0`.
  - BD-009 and the architecture's binding conventions are listed as inherited.
  - No divergence was found.
- Validation iteration 3 (2026-12-01, after the developer's decisions): one item is incomplete.
  - **Bell**: the panel header follows the Figma, without the bell. This contradicts FR-011, so it is recorded as DV-001. The Inheritance item about Divergences stays open until the amendment is opened in `weni-ai/vtex-cx-experience-specs` and linked in the spec.
  - **What can proceed**: under the Divergence Rule, everything that does not depend on DV-001 continues: all of Delivery A, and Delivery B except the panel header.
  - **Q2**: resolved by DV-001, so no `[NEEDS CLARIFICATION]` marker remains.
  - **`webchat-service`**: no longer blocks implementation. This repo codes against the architecture schema, the tracker is a no-op until the peer bump, and the peer bump is a follow-up PR.
- Neither pin is a tag (the product spec has none, and `arch-v1` awaits approval). On 2026-12-01 the developer decided that the tags will not be created now and must not block the speckit flow. The commit pins are authoritative; swap in a tag when one exists. This is not a blocker.
- Peak load is bounded per visit to an unavailable PDP in the seasonal sales window, because the PM defined no absolute peak (product spec, and the architecture's "Pico desconhecido" risk).
- Q1 (the SC-001 measurement sink) was resolved by the architecture document: `trackStorefrontEvent` in the service, then `agentic-cx`, then `retail-setup`, then the datalake. It was removed from the spec.
- Incomplete items require spec updates before `/speckit-plan` or `/speckit-implement`.
- Validation iteration 4 (2026-12-01): the developer released merge and release without the DV-001 amendment. The Divergences item stays unchecked, because there is still no amendment link. It is the only open item at the `/speckit-implement` checklist gate.
- Validation iteration 5 (2026-12-22): re-pinned to product spec tag `012-back-in-stock-launcher-v1` and architecture tag `012-back-in-stock-launcher/arch-v3`. Delivery A and the 30-day bubble baseline are withdrawn. `offerFormat` is closed to `pill` (FR-036, BD-010). DV-001 remains the open Divergences item.
- Validation iteration 6 (2026-12-22): the `@weni/webchat-service` peer moved from `1.22.0` to `1.23.0`, which publishes `trackStorefrontEvent`. DV-001 remains the open Divergences item.
