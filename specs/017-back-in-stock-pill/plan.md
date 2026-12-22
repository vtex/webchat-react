# Implementation Plan: Back-in-stock pulsing pill and form panel

**Branch**: `017-back-in-stock-pill` | **Date**: 2026-12-01 | **Spec**: [specs/017-back-in-stock-pill/spec.md](./spec.md)
**Input**: Engineering specification from `/specs/017-back-in-stock-pill/spec.md`

## Summary

Deliver the webchat-react slice of product spec `012-back-in-stock-launcher`: the pill, with measurement of the pill only (FR-036, BD-010).

- `src/utils/backInStockMeasurement.ts`, a pure per-visit tracker, emits `back_in_stock_offer_shown` once per visit and `back_in_stock_panel_opened` once per appearance (FR-032, FR-033), with `offerFormat: 'pill'`.
- The events go through `@weni/webchat-service` `trackStorefrontEvent`, typed in `src/types/storefrontEvents.ts` from the architecture schema, behind a `typeof` guard until the service ships the method.
- `visitMode` and `offerFormat: 'pill'` are added to `subscribeBackInStock` from the pill panel. The legacy debug form sends neither field.
- Visits are bounded by product identity, so FastStore variant slugs keep the visit.

The pill replaces the bubble on unavailable PDPs:

- a new `BackInStockOfferContext` (an object-map reducer) owns the offer, the pill phase, the panel status, the draft and the SKUs subscribed during the load;
- `BackInStockPill` (an `FSButton` extension with CSS-only entry, ring and bell keyframes, static under reduced motion or after X);
- `BackInStockPanel` (rendered outside `Chat`, with a header of title and X per DV-001, `BackInStockProductPreview` and `BackInStockContactFields`, a 3 s confirmation cap, a 5 s auto-close in back-in-stock-only mode, and "similar products" handing over to the chat in SA mode);
- SKU-change re-evaluation on the cached product, without resetting the panel, the draft or the visit.

`offerFormat` is closed to `pill`. The current offer is not counted. No new runtime dependency is added.

## Technical Context

**Language/Version**: TypeScript 5.6 (`strict: true`) for every new module. Existing JavaScript/JSX (ES2020) only for targeted edits to `useConversationStarters.js`, `Widget.jsx`, `BackInStockNotify.jsx`, `standalone.jsx` and `icons.js`.
**Primary Dependencies**: React 18, `@weni/webchat-service` (peer `1.22.0`, bumped in a follow-up PR to the minor with the storefront events API 1.0.0), `react-i18next`/`i18next`, `@material-symbols/svg-400` through `vite-plugin-svgr`, `prop-types`, and Sass/SCSS with `postcss-prefix-selector`. Zero new runtime dependencies.
**Storage**: None. All state is in memory, per page load and per tab. Nothing goes to `localStorage`, `sessionStorage`, cookies or the service session.
**Testing**: Jest 29 + jsdom + `@testing-library/react` + `@testing-library/user-event`, plus `npm run typecheck` (`tsc --noEmit`). Coverage of at least 80% on statements, branches, functions and lines.
**Target Platform**: Storefront browsers where the widget runs today (VTEX IO and FastStore, desktop and mobile), through the standalone UMD bundle (`v3/webchat-latest.umd.js`) and the npm library (`dist/`).
**Project Type**: Frontend React widget library + standalone UMD bundle.
**Performance Goals**:
- The pill is in the DOM in the same commit in which the offer is evaluated as unavailable (NFR-001, 5 s P95 end to end), and enters or leaves within 2 s P95 of a variation switch (NFR-002).
- The confirmation appears within 3 s of submitting (NFR-003).
- Animations are compositor-only (`transform`, `opacity`), and no timer or animation runs after the pill is `idle` (NFR-004).

**Constraints**:
- Measurement never delays the paint: it runs in `useEffect` after the commit, and the service sends it with `keepalive`.
- Events carry only `name`, `visitMode` and `offerFormat` (FR-035).
- No personal data goes in logs or events.
- The localization lock applies: only `src/i18n/locales/en.json` is edited.
- `prefers-reduced-motion` is respected in CSS and JS.
- No feature flag (BD-008).

**Scale/Scope**: Every project with back in stock on, released at once. Per visit to an unavailable PDP, at most 2 tracking calls (at most 4 requests with the service retry), 0 extra product requests on VTEX IO, and at most 1 on a FastStore variant navigation. In total, 8 new TypeScript modules (plus 4 component SCSS files) and targeted edits to 7 existing files.

## Constitution Check

*GATE: Checked before Phase 0 and re-checked after Phase 1. Result: **PASS**, with the justified departures listed in Complexity Tracking.*

1. **Clean Code & Readability (Principles VII, IX, X)**: PASS.
   - English identifiers, and no "BIS" abbreviation in code.
   - Every new module stays under 350 lines. The offer state moves out of the 892-line `useConversationStarters.js`; the variation re-evaluation still grows it to 983 lines (see Complexity Tracking).
   - JSX decisions use named booleans (`shouldShowPill`, `shouldHideLauncher`).
   - The reducer and the motion phase dispatch through object maps, not `switch`.
2. **Dependencies & Versioned Contracts (Principles II, IV, VIII)**: PASS.
   - No new dependency. The peer bump is a separate PR, treated as a contract change.
   - New BEM blocks and a same-signature behavior change to `simulateUnavailableProduct` are minor bumps.
   - Strict TypeScript with no `any`. Host data enters as `unknown` and is narrowed in `backInStockPreview.ts`.
3. **Naming Conventions (Principles XI, XII)**: PASS.
   - PascalCase components in `src/components/BackInStock/`, and camelCase hooks and utilities.
   - `FSButton`, `Button` and `Icon` are reused, with no raw `<button>`. Event props start with `on`, and handlers with `handle`.
4. **Testing & 80% Coverage (Quality Standards > Testing)**: PASS.
   - Colocated `*.test.ts(x)` for every new module, and the existing colocated tests for the modified files.
   - `test/__mocks__/@weni/webchat-service.js` gains `trackStorefrontEvent` and supports `storefrontEvent:error`.
   - Happy, failure, capped, reduced-motion and measurement paths are covered.
5. **Semantic HTML, BEM, Unnnic tokens & Accessibility (Principles XII, XIII)**: PASS.
   - The panel is a `section` with a `header` and an `h2`. The pill is a `button`, the fields have labels, and errors use `role="alert"`.
   - Focus moves into the panel on open and back to the pill on close.
   - `weni-back-in-stock-*` blocks are scoped under `.weni-widget`, with `$fs-*`/`$spacing-*` tokens and no inline styles.
6. **Pre-Commit & Traceability (Principles I, III, V, VI, XIV, XV)**: PASS.
   - Conventional commits, and the gate `npx prettier --write` → `npm run lint` → `npm run typecheck` → `npm test -- --coverage`. The `.githooks/pre-commit` localization lock is respected.
   - One owner per piece of state. `panelStatus` is a single enum, and double submits are guarded.
   - Commit pins (no tags, by developer decision) and DV-001 are recorded in the spec (see Divergence Gate).

**Post-design re-check (after Phase 1)**: PASS. The data model adds no persisted state, and the contracts are additive.

## Project Structure

### Documentation (this feature)

```text
specs/017-back-in-stock-pill/
├── spec.md                         # Engineering spec (product spec tag 012-back-in-stock-launcher-v1, architecture tag arch-v3)
├── plan.md                         # This file
├── research.md                     # Phase 0 decisions
├── data-model.md                   # Phase 1 entities, reducer and state transitions
├── quickstart.md                   # Phase 1 validation guide (automated gate, dev harness, staging QA)
├── contracts/
│   └── back-in-stock-widget.md     # Phase 1 consumed service API, context and component APIs, BEM, i18n, debug log, window.WebChat
├── checklists/
│   └── requirements.md             # Spec quality checklist
└── tasks.md                        # Phase 2 output (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── types/
│   └── storefrontEvents.ts                    # NEW (A): types mirroring webchat-service-storefront-events 1.0.0
├── utils/
│   ├── backInStockMeasurement.ts              # NEW (A): createBackInStockVisitTracker (FR-032, FR-033)
│   ├── backInStockMeasurement.test.ts         # NEW (A)
│   ├── backInStockPreview.ts                  # NEW (B): buildBackInStockPreview
│   ├── backInStockPreview.test.ts             # NEW (B)
│   └── icons.js                               # MODIFIED (B): `notifications` (rounded, default and filled)
├── contexts/
│   ├── BackInStockMeasurementContext.tsx      # NEW (A): one tracker per widget instance
│   ├── BackInStockMeasurementContext.test.tsx # NEW (A)
│   ├── BackInStockOfferContext.tsx            # NEW (B): offer reducer + provider
│   └── BackInStockOfferContext.test.tsx       # NEW (B)
├── hooks/
│   ├── useBackInStockMeasurement.ts           # NEW (A): visitMode, exclusions, storefrontEvent:error logging
│   ├── useBackInStockMeasurement.test.ts      # NEW (A)
│   ├── useBackInStockContactForm.ts           # NEW (B): fields, validation, submit with the 3 s cap
│   ├── useBackInStockContactForm.test.ts      # NEW (B)
│   ├── useConversationStarters.js             # MODIFIED (A: visit boundary and the panel-opened mark for the live offer; B: offer hand-off and SKU re-evaluation)
│   └── useConversationStarters.test.js        # MODIFIED (A, B)
├── components/
│   ├── BackInStock/                           # NEW (B)
│   │   ├── BackInStockPill.tsx / .scss / .test.tsx
│   │   ├── BackInStockPanel.tsx / .scss / .test.tsx
│   │   ├── BackInStockProductPreview.tsx / .scss / .test.tsx
│   │   └── BackInStockContactFields.tsx / .test.tsx
│   └── Widget/
│       ├── Widget.jsx                         # MODIFIED: providers and corner switch
│       └── Widget.test.jsx                    # MODIFIED (A, B)
├── views/
│   ├── BackInStockNotify.jsx                  # unchanged for measurement: the debug form sends no visitMode/offerFormat
│   └── BackInStockNotify.test.jsx             # MODIFIED (A)
├── i18n/locales/en.json                       # MODIFIED (B): new back_in_stock keys (source locale only)
└── standalone.jsx                             # MODIFIED (B): simulateUnavailableProduct shows the pill, with no measurement

test/__mocks__/@weni/webchat-service.js        # MODIFIED (A): trackStorefrontEvent mock
README.md                                      # MODIFIED (A, B)
package.json                                   # MODIFIED (A follow-up): peer @weni/webchat-service minor
```

**Structure Decision**: a single frontend package, following the existing layout. Components live in a PascalCase folder (`src/components/BackInStock/`). Contexts go in `src/contexts`, hooks in `src/hooks`, pure logic in `src/utils`, and shared types in `src/types` (which already holds `ambient.d.ts`). Tests are colocated, and no new test goes in the legacy `test/` tree except the shared service mock.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `useConversationStarters.js`, `Widget.jsx` and `BackInStockNotify.jsx` are modified without migrating to TypeScript (Principle VIII, SHOULD) | The edits are targeted: tracker calls, a visit boundary, two subscribe fields and a render switch. B removes the chip code but adds the variation re-evaluation, so the hook grows from 892 to 983 lines. | Migrating the 892-line hook in the same PRs would multiply the review surface of releases that reach every store at once, with no behavior gain. |
| `useConversationStarters.js` stays over 350 lines (Principle IX, pre-existing) | It still owns product resolution, starters and navigation. | Splitting product resolution out is a separate refactor. Delivery B grows the file from 892 to 983 lines; splitting product resolution and offer evaluation out of it is follow-up refactoring. |
| Product spec and architecture pinned by commit, without tags (Principle V) | The developer decided on 2026-12-01 that tags will not be created now and must not block the speckit flow. | Waiting for tags would stall every repository implementing 012. A commit SHA is equally immutable. |
| DV-001: panel header without the bell, against FR-011 (Principle V) | Developer decision on 2026-12-01 to follow the final Figma. | Silently following Figma is forbidden. The divergence is recorded, and only the header task is gated (see Divergence Gate). |

## Inherited Context

- Product Spec: Back in stock com pílula pulsante (novo formato da oferta) — https://github.com/vtex/vtex-cx-experience-specs/blob/251cb6ae883b28833af0e4dfa65c49cc235a1eb9/specs/012-back-in-stock-launcher/spec.md
- Pinned version: tag `012-back-in-stock-launcher-v1` (commit `251cb6ae883b28833af0e4dfa65c49cc235a1eb9`)
- Architecture doc: https://github.com/vtex/vtex-cx-experience-specs/blob/83c42aa1985f44409217ea7777a3a1ff0850334d/specs/012-back-in-stock-launcher/architecture.md, tag `012-back-in-stock-launcher/arch-v3` (commit `83c42aa1985f44409217ea7777a3a1ff0850334d`)
- Engineering Spec: `specs/017-back-in-stock-pill/spec.md`

## Delivery Sequence

**The pill (one release, after `retail-setup`, `agentic-cx` and `webchat-service` are live)**

1. `src/types/storefrontEvents.ts` and the `trackStorefrontEvent` mock. Every later step types against them.
2. `src/utils/backInStockMeasurement.ts` and its tests. It is the pure FR-032/FR-033 rule.
3. `BackInStockMeasurementContext` and `useBackInStockMeasurement`, mounted in `Widget.jsx` between `ChatProvider` and `ConversationStartersProvider`. The hook and the components need one tracker per widget.
4. The visit boundary in `useConversationStarters.js`, by product identity, ending on navigation.
6. `BackInStockOfferContext.tsx`, the reducer and provider. The components and the hook read it.
7. `useBackInStockContactForm.ts`, which depends on the context draft and status.
8. `BackInStockProductPreview`, `BackInStockContactFields`, `BackInStockPill` and `BackInStockPanel`, with SCSS. The panel header has only the title and X, with no bell (DV-001, accepted without an amendment; see the Divergence Gate).
9. `useConversationStarters.js`: hand the offer to the context, add SKU-change re-evaluation on the cached product, and remove the chip, auto-hide and chat-landing branches for the live offer.
10. The corner switch and provider order in `Widget.jsx` (`ChatProvider > BackInStockMeasurementProvider > BackInStockOfferProvider > ConversationStartersProvider`).
11. `standalone.jsx` simulate behavior, the `en.json` keys and README.
12. The staging tag, the quickstart QA (SC-002 and the events-route check on VTEX IO and FastStore), and the release.

**Cross-repository coordination**:

- `webchat-service` is built from this repository's types and mock (`src/types/storefrontEvents.ts`, `test/__mocks__/@weni/webchat-service.js`). It does not block implementation or merge here.
- `agentic-cx` and `retail-setup` (architecture steps 1 and 2) and the `webchat-service` minor (step 3) must be in production before the pill ships (FR-036, BD-010), but not before merge.
- The product 011 implementation (Settings + orchestration) must deliver `mainColor` and `position` before or with the pill release.

## Peak Load Plan

- **Declared peak**: bounded per visit to an unavailable PDP in the Black Friday to Cyber Monday window. At most 2 `trackStorefrontEvent` calls per visit (at most 4 `keepalive` requests with the service's single retry), 0 extra product requests on a VTEX IO variation switch, at most 1 product resolution on a FastStore variant navigation, and at most 1 subscribe per submission. There is no absolute number: the PM defined none, and the architecture risk "Pico desconhecido" is owned by Paulo Bernardo.
- **How this plan sustains it**:
  - The client is stateless, and the tracker's two booleans per visit make extra calls impossible.
  - Re-evaluating on the cached normalized product avoids refetching on VTEX IO.
  - Nothing runs after the pill is `idle`.
- **How it is verified**:
  - Unit tests assert the exact call counts for `trackStorefrontEvent`, `resolveProductData` and `subscribeBackInStock` across multi-switch journeys.
  - Staging QA counts the requests to `/_v/private/storefront-events` and to the product APIs in DevTools on one VTEX IO and one FastStore store (quickstart).

## Observability Plan

- **Structured logs added**: `recordConversationStarterEvent` debug entries, local to the browser, readable through `WebChat.getConversationStartersLog()`:
  - `back_in_stock_visit_started { productIdentity }` and `back_in_stock_visit_ended { reason }`;
  - `back_in_stock_offer_shown { skuId, visitMode, offerFormat, elapsedMs, counted }` and `back_in_stock_panel_opened { skuId, offerFormat, counted }`;
  - `back_in_stock_offer_withdrawn { skuId, reason }` and `back_in_stock_variation_changed { fromSkuId, toSkuId, panelOpen }`;
  - `back_in_stock_panel_closed { skuId, panelStatus, by }` and `back_in_stock_submit_capped { skuId }`;
  - `back_in_stock_track_error { code, eventName, status, attempt }`.

  The exact shapes are in [contracts/back-in-stock-widget.md](./contracts/back-in-stock-widget.md).
- **Correlation identifier**: debug entries carry `skuId` and `service.getSessionId()` when available. Across services, `X-Request-ID` is created by `agentic-cx`. The widget sends no identifier in events (FR-035).
- **Error reports**: `storefrontEvent:error` is mirrored as `back_in_stock_track_error` (code, event name, status and attempt only). Subscribe failures keep the service's `[WebChatService:BackInStock]` warning. There is no `console.log`.
- **Signals watched after rollout**:
  - `back_in_stock_offer_shown` and `back_in_stock_panel_opened` per day and `offer_format` in the datalake, through the PM's Redshift query.
  - The ratio of `back_in_stock_subscription_created` to `back_in_stock_offer_shown`.
  - A sudden drop to zero for a store family (for example FastStore) signals a route problem.
  - Subscribe error warnings in the staging console during QA.

## Rollout and Rollback Plan

- **Rollout**: a direct deploy by tag, with no flag (BD-008), after the counts path is live. The release goes `X.Y.Z-staging`, then QA, then `X.Y.Z`. CI uploads `v3/webchat-latest.umd.js`, and stores pick it up on their next page load. Counting starts on the first pill visit after that deploy.
- **Backward compatibility window**:
  - A widget already open keeps its bundle until reload (FR-031).
  - Before the peer bump, the tracker is a no-op, and `1.22.0` ignores the extra subscribe fields.
  - After B, `simulateBackInStockPage` still opens the legacy form.
- **Rollback**: `git revert` the merge commit on `main`, then `npm version patch` and push the tag. CI overwrites `v3/webchat-latest.umd.js`.
  - Rolling back the pill brings the current offer back and stops the events. Subscriptions are untouched.
  - It is safe because nothing is persisted on the client and the `init` contract is unchanged.
- **Migration reversibility**: there is no schema in this repository.

## Divergence Gate

- **Divergences found while planning**: none new. The spec carries **DV-001** (panel header without the bell, against FR-011). It is accepted by developer decision on 2026-12-01, with no amendment for now.
- **Tasks blocked by an open amendment**: none. The developer released the merge and the release of the panel header without the amendment. Should an amendment be approved later, T055 re-pins the spec.
