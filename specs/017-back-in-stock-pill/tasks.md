---
description: "Dependency-ordered task list for the back-in-stock pulsing pill, form panel and SC-001 measurement in webchat-react"
---

# Tasks: Back-in-stock pulsing pill and form panel

**Input**: Design documents from `/specs/017-back-in-stock-pill/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/back-in-stock-widget.md`, `quickstart.md`

**Tests**: Required by the Constitution (`Quality Standards > Testing`: at least 80% statements, branches, functions and lines, with colocated behavior tests) and by `spec.md > Test Strategy`. Within each story, write the test tasks first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story. The inherited product journeys are J1 to J4. Measurement is FR-032 to FR-035 and BD-009.

| Story | Delivery | Scope |
|-------|----------|-------|
| US1 | A | Measure the current offer (SC-001 baseline) |
| US2 | B | J1, the pill in back-in-stock-only mode |
| US3 | B | J2, the pill with the Shopping Assistant visible |
| US4 | B | J3, variation tracking |
| US5 | B | J4, release to existing projects |

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: User story label, used in user story phases only
- Paths are repository-relative

## Path Conventions

- A single frontend package at the repository root: `src/`, `test/` (shared mocks only), `package.json`.
- New modules MUST be strict TypeScript (`.ts`/`.tsx`) with no `any` (Principle VIII). Existing `.js`/`.jsx` files only get targeted edits.
- Only `src/i18n/locales/en.json` may be edited for UI strings. Never touch `pt.json`, `es.json` or `ro.json` (Internationalization, `.githooks/pre-commit`).
- No personal data (name, phone, DDI, draft) in any log or event (Principle III, FR-035).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirm a green baseline, and add the contract types and the service mock that every later task compiles and tests against.

- [X] T001 Run the baseline gate on branch `017-back-in-stock-pill` (`npm run lint`, `npm run typecheck`, `npm test -- --coverage`, the scripts in `package.json`) and record any pre-existing failure in `specs/017-back-in-stock-pill/tasks.md` Notes before changing code
- [X] T002 [P] Create `src/types/storefrontEvents.ts`, mirroring the architecture contract `webchat-service-storefront-events` 1.0.0 verbatim:
  - `VisitMode = 'with_shopping_assistant' | 'without_shopping_assistant'`
  - `OfferFormat = 'pill'`
  - `StorefrontEventName = 'back_in_stock_offer_shown' | 'back_in_stock_panel_opened'`
  - `TrackStorefrontEventInput = { name: StorefrontEventName; attributes: { visitMode: VisitMode; offerFormat: OfferFormat } }`, with no other key allowed (FR-035)
  - `StorefrontEventErrorPayload = { code: 'VALIDATION' | 'HTTP' | 'NETWORK' | 'TIMEOUT'; eventName: string; status?: number; attempt: number }`
  - `SubscribeBackInStockMeasurementFields = { visitMode?: VisitMode; offerFormat?: OfferFormat }`
- [X] T003 [P] Add `trackStorefrontEvent = jest.fn()` and `getSessionId = jest.fn(() => 'session-test-id')` to the `WeniWebchatService` mock in `test/__mocks__/@weni/webchat-service.js`. `storefrontEvent:error` is triggered through the existing `emit`. Keep `evaluateBackInStockOffer`, `validateBackInStockContact` and `subscribeBackInStock` unchanged.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the per-visit measurement core (FR-032, FR-033), shared by the bubble (US1) and the pill (US2 to US4).

**⚠️ CRITICAL**: no user story work can begin until this phase is complete.

- [X] T004 [P] Write `src/utils/backInStockMeasurement.test.ts` covering every operation in the `data-model.md` §1 table:
  - `startVisit` with a new identity creates a visit with both flags `false`; with the same identity it is a no-op.
  - `endVisit` sets `identity = null`.
  - `markOfferShown` emits `back_in_stock_offer_shown` only when a visit exists and `!hasCountedAppearance`.
  - `markPanelOpened` emits only when a visit exists, `hasCountedAppearance`, and `!hasCountedPanelOpen`.
  - Nothing is emitted without a visit.
  - `toVisitMode(true) === 'without_shopping_assistant'` and `toVisitMode(false) === 'with_shopping_assistant'`.
  - The emitted object is exactly `{ name, attributes: { visitMode, offerFormat } }`.
- [X] T005 Implement `createBackInStockVisitTracker({ track })` and `toVisitMode(isBackInStockOnlyMode)` in `src/utils/backInStockMeasurement.ts`. Requirements:
  - pure, with no React and no timers;
  - visit identity `${account}:${productId}`, falling back to `${account}:${pathname}` when there is no product ID;
  - returns `{ emitted: boolean }` from each mark, for the debug log `counted` field (depends on T002 and T004).
- [X] T006 [P] Write `src/contexts/BackInStockMeasurementContext.test.tsx`:
  - one tracker instance per provider, kept across re-renders;
  - two providers are isolated;
  - the hook outside the provider throws a descriptive error.
- [X] T007 Implement `BackInStockMeasurementProvider` and the context in `src/contexts/BackInStockMeasurementContext.tsx`. It creates the tracker with `useRef` and binds `track` to `service.trackStorefrontEvent` from `useChatContext()` (depends on T005 and T006).
- [X] T008 [P] Write `src/hooks/useBackInStockMeasurement.test.ts`:
  - `visitMode` is derived from `isBackInStockOnlyMode`;
  - marks are dropped when `config.embedded` is true or `source === 'manual'`;
  - a no-op without throwing when `typeof service.trackStorefrontEvent !== 'function'`;
  - debug log entries `back_in_stock_visit_started { productIdentity }`, `back_in_stock_visit_ended { reason }`, `back_in_stock_offer_shown { skuId, visitMode, offerFormat, elapsedMs, counted }` and `back_in_stock_panel_opened { skuId, offerFormat, counted }`;
  - `storefrontEvent:error` is mirrored as `back_in_stock_track_error { code, eventName, status, attempt }`;
  - every entry includes `sessionId` from `service.getSessionId?.()` when it returns a non-empty string, and omits the key otherwise. `sessionId` never goes into `trackStorefrontEvent` (FR-035);
  - no entry contains a name, phone, DDI or draft.
- [X] T009 Implement `useBackInStockMeasurement()` in `src/hooks/useBackInStockMeasurement.ts`, exposing `startVisit(identity)`, `endVisit(reason: 'navigation' | 'not_pdp' | 'other_product')`, `markOfferShown({ offerFormat, source, skuId })` and `markPanelOpened({ offerFormat, source, skuId })` as specified in `contracts/back-in-stock-widget.md` §2. It subscribes to `storefrontEvent:error` with `service.on`/`service.off` and writes through `recordConversationStarterEvent` (depends on T007 and T008).
- [X] T010 Mount `BackInStockMeasurementProvider` between `ChatProvider` and `ConversationStartersProvider` in `src/components/Widget/Widget.jsx`, and extend `src/components/Widget/Widget.test.jsx` to render without regressions (depends on T007).

**Checkpoint**: the measurement core is tested in isolation, and the widget renders unchanged.

---

## Phase 3: User Story 1 - Measure the current offer, the SC-001 baseline (Priority: P1) 🎯 MVP, Delivery A

**Goal**: today's bubble offer emits `back_in_stock_offer_shown` once per visit and `back_in_stock_panel_opened` once per appearance, with `offerFormat: 'bubble'`, and its subscriptions carry `visitMode` and `offerFormat`, so the 30-day baseline can start (BD-009, architecture Delivery Sequence step 4).

**Independent Test**: quickstart §3.1. On an unavailable PDP, the chip counts one appearance across variation switches. Opening the form twice counts one opening. Navigating away and back counts a new visit. Subscribe receives `offerFormat: 'bubble'`. Simulations and `embedded` count nothing.

### Tests for User Story 1

- [X] T011 [P] [US1] Extend `src/hooks/useConversationStarters.test.js`:
  - resolving a PDP calls `startVisit` with `${account}:${normalized.productId}`;
  - a FastStore pathname change that resolves to the same `productId` (`isVariantOf.productGroupID`) does not start a new visit;
  - navigating to a non-PDP or another product calls `endVisit`;
  - an empty `productId` falls back to the pathname identity;
  - opening `back-in-stock-notify` from the live offer (`handleBackInStockClick` and the open effect) marks `panel_opened` with `offerFormat: 'bubble'`, while `starters:simulate-back-in-stock-page` does not.
- [X] T012 [P] [US1] Extend `src/components/Widget/Widget.test.jsx`:
  - the back-in-stock chip rendered with the chat closed calls `trackStorefrontEvent` once with `{ name: 'back_in_stock_offer_shown', attributes: { visitMode, offerFormat: 'bubble' } }`;
  - no call while the chat is open;
  - no second call after the chip hides (mobile 5 s auto-hide) and shows again in the same visit;
  - no call for `simulateUnavailableProduct` (`source: 'manual'`) or `embedded`;
  - `visitMode` is `without_shopping_assistant` with `shoppingAssistantDisabled: true`.
- [X] T013 [P] [US1] Extend `src/views/BackInStockNotify.test.jsx`: `subscribeBackInStock` receives the existing payload plus `visitMode` and `offerFormat: 'bubble'`, in both modes. The confirmation still appears on rejection.

### Implementation for User Story 1

- [X] T014 [US1] In `src/hooks/useConversationStarters.js`, call `startVisit` after `normalizeForContext` in `detectAndFetchPdp`, with identity `${account}:${normalized.productId}` (pathname fallback). In `applyNavigationChange`, keep the visit when the new resolution has the same identity, and call `endVisit` otherwise, including non-PDP pages (depends on T009 and T011).
- [X] T015 [US1] In `src/hooks/useConversationStarters.js`, call `markPanelOpened({ offerFormat: 'bubble', source, skuId })` when the live offer pushes `back-in-stock-notify` (from `handleBackInStockClick` and the closed-to-open effect). Not from `handleSimulateBackInStockPage` (depends on T014).
- [X] T016 [US1] In `src/components/Widget/Widget.jsx`, add `const isBackInStockChipOnScreen = isBackInStockNotify && shouldShowCompactStarters && !isChatOpen && !isHiding`, and a `useEffect` that calls `markOfferShown({ offerFormat: 'bubble', source, skuId })` when it turns true (after the commit, so it never delays the paint) (depends on T010 and T012).
- [X] T017 [US1] In `src/views/BackInStockNotify.jsx`, add `visitMode: toVisitMode(isBackInStockOnlyMode)` and `offerFormat: 'bubble'` to the `service.subscribeBackInStock` call. This is a targeted edit, and nothing else in the view changes (depends on T005 and T013).
- [X] T018 [US1] Document in `README.md` that the widget sends `back_in_stock_offer_shown` and `back_in_stock_panel_opened` through `@weni/webchat-service`, with no personal data, once per visit and once per appearance. Note that it is a no-op until the service minor with `trackStorefrontEvent` is pinned.
- [ ] T019 [US1] Tag `X.Y.Z-staging`, run quickstart §1 and §3.1 on one VTEX IO and one FastStore store, then release Delivery A with `npm version minor` (2.24.0 at planning time) from `package.json`.
- [ ] T020 [US1] **Follow-up**: once `@weni/webchat-service` publishes the minor with the storefront events API, bump the peer in `package.json` (and `package-lock.json`) as a contract change. Release it, and record the day that release reaches every store as the SC-001 baseline start in `specs/017-back-in-stock-pill/spec.md` Rollout and Rollback.

**Checkpoint**: Delivery A is shippable on its own. The bubble is measured by the BD-009 rule.

---

## Phase 4: User Story 2 - The pill in back-in-stock-only mode (Priority: P1), J1, Delivery B

**Goal**: on an unavailable PDP with the Shopping Assistant not visible, the pill replaces the bubble. It enters, pulses 3 times and stops. It opens the panel (preview, fields, submit). It confirms within 3 s, auto-closes after 5 s, never returns for the subscribed SKU, and is measured with `offerFormat: 'pill'`.

**Independent Test**: quickstart §2 and the back-in-stock-only rows of §3.2. With `shoppingAssistantDisabled: true`:
- the pill appears on an unavailable PDP with no launcher;
- X returns a static pill with the draft kept;
- submit shows loading, then the confirmation without "similar products", then closes after 5 s;
- reduced motion shows a static pill;
- no widget appears on other pages.

### Tests for User Story 2

- [X] T021 [P] [US2] Write `src/utils/backInStockPreview.test.ts` (data-model §2 `BackInStockPreview`):
  - `variationLabel` is the SKU's `variations[].values` joined with ` · ` for intelligent-search and catalog;
  - otherwise the SKU `name` when it differs from `productName`, otherwise `null` (ld+json and next-data);
  - `imageUrl` is the first SKU image, then the product image, and only `http:`/`https:` are kept;
  - a `javascript:` URL gives `null`, and a missing image gives `null`.
- [X] T022 [P] [US2] Write `src/contexts/BackInStockOfferContext.test.tsx` covering every action in the data-model §2 reducer table, including:
  - `offerPresented` moves `hidden → entering` only when the chat and panel are closed and the SKU is not in `subscribedSkuIds`;
  - `offerWithdrawn` changes nothing while the panel is open;
  - `submitStarted` is ignored unless `panelStatus === 'form'`;
  - `submitSettled` is ignored unless it is `submitting`, and adds `offer.skuId` to `subscribedSkuIds`;
  - `panelClosed` with an active offer sets `pillPhase = 'idle'`;
  - `navigationReset` discards the draft and the subscribed set;
  - the selectors `isOfferActive`, `shouldShowPill` and `shouldHideLauncher`;
  - `markOfferShown({ offerFormat: 'pill' })` fires on the first pill mount per visit, and `markPanelOpened` on the first `panelOpened`.
- [X] T023 [P] [US2] Write `src/hooks/useBackInStockContactForm.test.ts`:
  - the DDI is initialized from `readInitialPhoneCountry()`, then the store country unless edited;
  - as-you-type formatting;
  - `validateBackInStockContact` errors set `fieldErrors`;
  - the payload is today's fields plus `visitMode` and `offerFormat: 'pill'`;
  - fake timers: a hanging subscribe reaches `confirmation` at 3000 ms and logs `back_in_stock_submit_capped { skuId }`, and a fast resolve clears the timer;
  - a rejection still reaches `confirmation`;
  - a second submit while `submitting` is ignored.
- [X] T024 [P] [US2] Write `src/components/BackInStock/BackInStockProductPreview.test.tsx`:
  - it renders the name, the variation and the "Sold out" tag from `back_in_stock.sold_out`;
  - the image has `alt=""`;
  - `--no-image` applies when `imageUrl === null`;
  - no variation row when `variationLabel === null`.
- [X] T025 [P] [US2] Write `src/components/BackInStock/BackInStockContactFields.test.tsx`: the labels (`name_label`, `ddi_label`, `whatsapp_label`), `aria-invalid`/`aria-describedby` and `role="alert"` errors (`name_required`, `invalid_phone`), the controlled values from `draft`, and disabled inputs while submitting.
- [X] T026 [P] [US2] Write `src/components/BackInStock/BackInStockPill.test.tsx`:
  - `--entering` on mount, then `--idle` after the ring's last `animationend`;
  - mounts directly as `--idle` when `matchMedia('(prefers-reduced-motion: reduce)')` matches;
  - `--idle`, with no entry class, after `panelClosed`;
  - the accessible name is `back_in_stock.pill_label`;
  - a click calls `onOpen`;
  - with `config.position: 'bottom-left'`, the pill renders inside `.weni-widget--bottom-left` (FR-018).
- [X] T027 [P] [US2] Write `src/components/BackInStock/BackInStockPanel.test.tsx`:
  - the header has only the `h2` title (`panel_title`) and a close `Button` with `aria-label` `close_panel`, with **no bell** (DV-001);
  - no "Not now", back button or message input;
  - focus moves to the title on open;
  - in back-in-stock-only mode, the confirmation (`success_title`) has no "similar products" and closes after 5000 ms or on X;
  - with `config.position: 'bottom-left'`, the panel has `weni-back-in-stock-panel--bottom-left` (FR-018).
- [X] T028 [US2] Extend `src/components/Widget/Widget.test.jsx` with the J1 flow:
  - unavailable PDP, pill with no launcher, open, type, X, a static pill with no new `back_in_stock_offer_shown`, reopen with the draft kept and no new `back_in_stock_panel_opened`;
  - submit, loading and disabled, the confirmation, auto-close after 5 s, and the pill hidden for that SKU;
  - an available SKU, a non-PDP and an unverifiable SKU render nothing;
  - with `matchMedia('(max-width: 768px)')` matching, the pill is still in the DOM after advancing 5000 ms and later; no auto-hide (FR-008).

### Implementation for User Story 2

- [X] T029 [P] [US2] Add `notifications` (default `@material-symbols/svg-400/rounded/notifications.svg?react` and filled `notifications-fill.svg?react`) to `src/utils/icons.js`, following the existing import and map pattern.
- [X] T030 [P] [US2] Add these keys under `back_in_stock` in `src/i18n/locales/en.json` only (placeholder English until the Design copy, FR-004):
  - `pill_label: "Notify me when it's back"`
  - `panel_title: "Get notified when it's back"`
  - `panel_description: "We'll message you on WhatsApp when it's back in stock."`
  - `sold_out: "Sold out"`
  - `close_panel: "Close"`
- [X] T031 [P] [US2] Implement `buildBackInStockPreview(rawProduct: unknown, source, skuId): BackInStockPreview` in `src/utils/backInStockPreview.ts`, narrowing `unknown` with type guards and accepting only `http:`/`https:` image URLs (depends on T021).
- [X] T032 [US2] Implement the reducer (an object map of handlers, no `switch`), the selectors, `BackInStockOfferProvider` and `useBackInStockOffer()` in `src/contexts/BackInStockOfferContext.tsx`, following data-model §2 and the contracts §2 `BackInStockOfferApi`:
  - initial state `pillPhase: 'hidden'`, `panelStatus: 'form'`, `isPanelOpen: false`, empty `subscribedSkuIds`;
  - the provider holds `pillRef` and calls `useBackInStockMeasurement()` for the pill marks (depends on T009, T022 and T031).
- [X] T033 [US2] Implement `useBackInStockContactForm()` in `src/hooks/useBackInStockContactForm.ts`. It reuses `src/utils/phoneCountry.js` and the existing `getSalesChannel()`, `getStoreLocaleCandidates()` and `i18n.language` reads, and runs `Promise.race([subscribe.catch(noop), delay(3000)])` with the timer cleared on settle and on unmount (depends on T023 and T032).
- [X] T034 [P] [US2] Implement `src/components/BackInStock/BackInStockProductPreview.tsx` and `.scss`. The block is `weni-back-in-stock-preview` with `__thumbnail` (56 px, `$fs-border-radius-medium`), `__info`, `__name` (clamped to 2 lines), `__variation-row`, `__variation`, `__tag` and `--no-image`, using `$fs-*` tokens (depends on T024 and T030).
- [X] T035 [P] [US2] Implement `src/components/BackInStock/BackInStockContactFields.tsx`, controlled by `draft`, `fieldErrors`, `onDraftChange` and `isDisabled`. Its markup and `weni-view-back-in-stock__*` field classes are equivalent to today's form, so the existing field styles apply (depends on T025).
- [X] T036 [US2] Implement `src/components/BackInStock/BackInStockPill.tsx` and `.scss`:
  - `FSButton` with `className="weni-back-in-stock-pill weni-back-in-stock-pill--{phase}"`, `Icon name="notifications"` (`__icon`) and `__label`, at the launcher offset per `.weni-widget--bottom-*`, background `var(--weni-main-color)`;
  - keyframes from research R6: enter 420 ms `cubic-bezier(.2, .8, .2, 1)`; ring `::after` 1600 ms `ease-out`, 500 ms delay, 3 iterations; bell 900 ms `ease-in-out`, 600 ms delay, 3 iterations;
  - hover from R7 (a `::before` overlay `rgba(0, 0, 0, .12)`, 150 ms `ease-out`) and `:focus-visible`;
  - an `@media (prefers-reduced-motion: reduce)` guard;
  - mobile at 540 px and below: the icon and label stay, with `max-width: calc(100vw - 2 * #{$fs-spacing-3})`;
  - `onAnimationEnd` dispatches `settlePill` (depends on T026, T029, T030 and T032).
- [X] T037 [US2] Implement `src/components/BackInStock/BackInStockPanel.tsx` and `.scss`:
  - `section` with `aria-labelledby` and a `header`;
  - the preview, `panel_description`, the fields, and the submit `FSButton` with `isLoading`/`disabled` while `submitting`;
  - the confirmation `--confirmation`, and a 5 s auto-close in back-in-stock-only mode;
  - a white fixed background (FR-017), 400 px wide, and `calc(100vw - 2 * #{$fs-spacing-3})` at 540 px and below;
  - the header renders only the `h2` title and the close `Button`, with no bell (DV-001, accepted without an amendment, so it does not gate merge) (depends on T027, T033, T034 and T035).
- [X] T038 [US2] In `src/hooks/useConversationStarters.js`:
  - replace `showBackInStockNotify` for the live offer with `presentOffer({ skuId, seller, productName, preview: buildBackInStockPreview(...), source: 'pdp' })`, and use `withdrawOffer('unverifiable')` on an evaluation error;
  - call `resetForNavigation()` in `applyNavigationChange` for a different product;
  - cache `{ rawProduct, source, normalized, identity }`;
  - remove the live offer's compact chip, `startMobileAutoHide`, `pendingBackInStockRef` and chat-landing branches;
  - route `starters:simulate-unavailable` to `presentOffer` with `source: 'manual'` (depends on T032).
- [X] T039 [US2] In `src/components/Widget/Widget.jsx`:
  - provider order `ChatProvider > BackInStockMeasurementProvider > BackInStockOfferProvider > ConversationStartersProvider`;
  - render `BackInStockPill` when `shouldShowPill`, and `BackInStockPanel` when `isPanelOpen`, in the launcher corner, as siblings of `Chat`;
  - hide `Launcher`, `ConversationStartersCompact` and `OptInBalloon` while the offer is active;
  - in back-in-stock-only mode, render the widget only when the offer is active or the panel is open;
  - remove the US1 bubble mark for the live path, which the pill now owns (depends on T028, T036, T037 and T038).
- [X] T040 [US2] Update the JSDoc of `simulateUnavailableProduct` in `src/standalone.jsx`: it shows the pill and sends no measurement. `simulateBackInStockPage` is unchanged.

**Checkpoint**: J1 works end to end in back-in-stock-only mode, measured as `pill`.

---

## Phase 5: User Story 3 - The pill with the Shopping Assistant visible (Priority: P1), J2, Delivery B

**Goal**: in SA mode the pill replaces the bubble and the starter, and the launcher stays hidden on that PDP until a submission. The confirmation stays open with "Show me similar products", which hands over to the chat (Identity header, label only). Closing the confirmation shows the launcher. An already open chat is never closed, and the pill enters when it closes. Two tabs work independently until "similar products".

**Independent Test**: the SA rows of quickstart §3.2 (submission, chat-first arrival, two tabs).

### Tests for User Story 3

- [X] T041 [P] [US3] Extend `src/components/BackInStock/BackInStockPanel.test.tsx` for SA mode: the confirmation shows `wait_prompt` and the `show_similar_products` button, and stays open after 5 s. The button calls `onSimilarProducts`.
- [X] T042 [US3] Extend `src/components/Widget/Widget.test.jsx` with the J2 flow:
  - the launcher is hidden on an unavailable PDP and stays hidden after X;
  - submit, the confirmation, then X shows `Launcher`;
  - "similar products" calls `clearPageHistory`, opens the chat and calls `sendMessage` with only `t('back_in_stock.show_similar_products')`, never the name or phone (FR-028);
  - with the chat open on arrival, the chat is not closed and no pill renders; after the chat closes, the pill enters as `--entering` with one appearance;
  - with `isConnectionClosed: true`, the panel still renders without `AlreadyInUse` (FR-026).

### Implementation for User Story 3

- [X] T043 [US3] In `src/components/Widget/Widget.jsx`:
  - dispatch `chatClosed` when `isChatOpen` turns `true → false`;
  - pass an `onSimilarProducts` handler to `BackInStockPanel` that runs `closePanel('similar_products')`, `clearPageHistory()`, `setIsChatOpen(true)` and `sendMessage(t('back_in_stock.show_similar_products'))`;
  - hide `Launcher` with `shouldHideLauncher` (depends on T039, T041 and T042).
- [X] T044 [US3] In `src/hooks/useConversationStarters.js`, keep the chat open in SA mode when the offer is evaluated while `isChatOpen` (no `setIsChatOpen(false)` outside back-in-stock-only mode). The closed-to-open effect no longer pushes `back-in-stock-notify` for the live offer (depends on T038).

**Checkpoint**: J1 and J2 both pass independently.

---

## Phase 6: User Story 4 - Variation tracking (Priority: P2), J3, Delivery B

**Goal**: the pill follows the selected variation within 2 s P95, with no reset of the panel, the draft or the visit. The preview always shows the subscription variation. A subscribed SKU never brings the pill back in the same load, while another unavailable SKU does. One appearance counts across all switches.

**Independent Test**: the variation rows of quickstart §3.2, on VTEX IO (`?skuId=`) and on FastStore (variant slugs).

### Tests for User Story 4

- [X] T045 [US4] Extend `src/hooks/useConversationStarters.test.js`:
  - a `history.replaceState` with a new `?skuId=` re-evaluates on the cached product without calling `resolveProductData`;
  - an unavailable SKU dispatches `offerPresented` (the pill enters if it was hidden), and an available SKU dispatches `offerWithdrawn('available')`;
  - a cached SKU without `sellers` triggers one `resolveProductData`, then `withdrawOffer('unverifiable')` if still unverifiable (R5);
  - a FastStore variant slug with the same `productId` keeps the panel, the draft and the visit;
  - a different product calls `resetForNavigation` and `endVisit`;
  - `back_in_stock_variation_changed { fromSkuId, toSkuId, panelOpen }` is logged;
  - `trackStorefrontEvent` is called once for the whole multi-switch journey.
- [X] T046 [P] [US4] Extend `src/contexts/BackInStockOfferContext.test.tsx`:
  - with the panel open, `offerPresented` with another unavailable SKU updates `offer.skuId` and `preview` only;
  - `offerWithdrawn` while the panel is open keeps everything;
  - after `submitSettled`, the same SKU stays `hidden`, and another unavailable SKU enters.

### Implementation for User Story 4

- [X] T047 [US4] In `applyNavigationChange` in `src/hooks/useConversationStarters.js`, when `pathname` is unchanged, compare `getSelectedSkuId()` with the last evaluated SKU before the starters early-return. On a change:
  - if the cached `normalized.items` has that `itemId` with non-empty `sellers`, call `evaluateBackInStockOffer({ product: normalized, selectedSkuId })`;
  - otherwise resolve again once;
  - then dispatch `presentOffer` or `withdrawOffer`, and log `back_in_stock_variation_changed` (depends on T038 and T045).
- [X] T048 [US4] In `src/hooks/useConversationStarters.js`, on a pathname change that resolves to the same identity (the FastStore variant), take the variation path from T047 instead of `resetStartersState()` and `resetForNavigation()`, and do not close the chat in back-in-stock-only mode (depends on T014 and T047).

**Checkpoint**: J1 to J3 pass. Variation switches add no extra request on VTEX IO, and no extra appearance.

---

## Phase 7: User Story 5 - Release to existing projects (Priority: P2), J4, Delivery B

**Goal**: every project with back in stock on gets the pill on the next page load, with no merchant action, no flag and no Settings change. It ships at least 30 days after the baseline release, together with or after the product 011 implementation.

**Independent Test**: on a project that had back in stock on before the release, an unavailable PDP shows the pill after it, and nothing changed in Settings.

- [X] T049 [US5] Update `README.md`: the pill offer replaces the bubble on unavailable PDPs in both modes, color and position come from `mainColor`/`launcherColor` and `position`, `simulateUnavailableProduct` shows the pill, and `simulateBackInStockPage` still opens the legacy form for debugging.
- [ ] T050 [US5] Tag `X.Y.Z-staging`, run all of quickstart §3.2 at desktop and 375 px on one VTEX IO and one FastStore store in both modes, on the latest stable Chrome (desktop and Android), Safari (macOS and iOS), Firefox and Edge (NFR-005), including the `/_v/private/storefront-events` `202` check. Record the measured `elapsedMs`, the variation timings and the list of pages checked as SC-002 evidence in `specs/017-back-in-stock-pill/qa/sc-002-evidence.md`.
- [ ] T051 [US5] Before tagging the release, confirm in `specs/017-back-in-stock-pill/spec.md` that:
  - at least 30 days have passed since the baseline release (T020) reached every store;
  - the product 011 implementation is live;
  - the Settings repository has confirmed that its accordion preview does not use the live offer path.

  Then release Delivery B with `npm version minor` (2.25.0 at planning time) from `package.json`.

**Checkpoint**: Delivery B is in production, and SC-001 can be read 60 days later.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T052 [P] Check that every new file is under 350 lines and has no `any`, and that no `switch` maps inputs to outputs (Principles VIII, IX, X) across `src/components/BackInStock/`, `src/contexts/BackInStock*.tsx`, `src/hooks/useBackInStock*.ts`, `src/utils/backInStock*.ts` and `src/types/storefrontEvents.ts`.
- [X] T053 [P] Check for leaks: `rg` across `src/` for `recordConversationStarterEvent` and `trackStorefrontEvent` call sites passing `name`, `phone`, `ddi`, `nationalNumber` or `draft` must find none. Also confirm that no `console.log` was added in `src/` (Principle III, FR-035).
- [X] T054 Run the full gate (`npx prettier --write` on changed files, `npm run lint`, `npm run typecheck`, `npm test -- --coverage`) with all four coverage metrics at or above 80%, as configured in `jest.config.js` and the CI `COVERAGE_THRESHOLD`.
- [ ] T055 When the DV-001 amendment is approved in `weni-ai/vtex-cx-experience-specs`: update `Pinned version` and Divergences in `specs/017-back-in-stock-pill/spec.md` and `plan.md` Inherited Context, then update `specs/017-back-in-stock-pill/checklists/requirements.md`. When a tag exists for the product spec or `arch-v1`, swap it in the same way (non-blocking).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on T002 and T003, and blocks every story.
- **US1 (Phase 3)**: depends on Phase 2. It is Delivery A and ships alone.
- **US2 (Phase 4)**: depends on Phase 2. It can be developed in parallel with US1. T038 and T039 build on the US1 edits to `useConversationStarters.js` and `Widget.jsx`, so merge US1 first.
- **US3 (Phase 5)**: depends on US2 (T039 and the panel).
- **US4 (Phase 6)**: depends on US2 (T038) and on US1 T014 (visit identity).
- **US5 (Phase 7)**: depends on US2 to US4, on T020 plus 30 days, and on the product 011 implementation.
- **Polish (Phase 8)**: T052 to T054 run before each release. T055 runs when the amendment or tags land.

### User Story Dependencies

- **US1 (P1)**: independent after Phase 2.
- **US2 (P1)**: independent after Phase 2. It only shares files with US1.
- **US3 (P1)**: needs US2's corner switch and panel.
- **US4 (P2)**: needs US2's offer hand-off. It is testable independently with the panel closed or open.
- **US5 (P2)**: the release of US2 to US4.

### Within Each User Story

- Tests first, failing.
- Types and utilities, then the context and reducer, then hooks, then components, then the `Widget`/hook integration.
- Tasks on the same file (`useConversationStarters.js`, `Widget.jsx`) run sequentially, in ID order.

### Parallel Opportunities

- **Phase 1**: T002 and T003.
- **Phase 2**: T004, T006 and T008 (tests), then T005 before T007 before T009.
- **US1**: T011, T012 and T013 in parallel. T017 is parallel with T014 to T016 (a different file).
- **US2**: tests T021 to T027 in parallel; T029, T030 and T031 in parallel; T034 and T035 in parallel after T032.
- **US3 and US4**: T041 and T046 can run alongside the other story once US2 is done.

---

## Parallel Example: User Story 2

```bash
# Tests first (different files):
Task: "Write src/utils/backInStockPreview.test.ts"
Task: "Write src/contexts/BackInStockOfferContext.test.tsx"
Task: "Write src/hooks/useBackInStockContactForm.test.ts"
Task: "Write src/components/BackInStock/BackInStockPill.test.tsx"
Task: "Write src/components/BackInStock/BackInStockPanel.test.tsx"

# Leaf implementations (different files):
Task: "Add notifications icon to src/utils/icons.js"
Task: "Add back_in_stock keys to src/i18n/locales/en.json"
Task: "Implement src/utils/backInStockPreview.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1, Delivery A)

1. Phase 1, then Phase 2.
2. US1, T011 to T018. **Stop and validate** with quickstart §3.1.
3. Release 2.24.0 (T019). The T020 peer bump follows when the service minor exists, and that release starts the 30-day baseline.

### Incremental Delivery

1. Delivery A (US1) goes to production, and the baseline accumulates.
2. During the 30 days, build US2, then US3, then US4, with each checkpoint validated by tests and quickstart §2.
3. US5 releases Delivery B once the gates in T051 are met.

### Parallel Team Strategy

- **Developer A**: Phase 2, then US1 (the critical path for the baseline).
- **Developer B**: US2 leaf modules (T021 to T037) in parallel. Integration (T038 and T039) waits for US1 to merge.
- After US2: one developer takes US3, another US4.

---

## Notes

- **T001 baseline (2026-12-01)**: lint and typecheck clean, 76 suites and 1670 tests passing, coverage 91.44% statements, 85.91% branches, 89.82% functions, 92.34% lines. There were no pre-existing failures.
- **Formatting**: the repository has no Prettier config, so a bare `npx prettier --write` falls back to Prettier's defaults (double quotes) and rewrites whole files. Format with `npx eslint --fix <files>` instead: `@weni/eslint-config` carries the Prettier options through `eslint-plugin-prettier`.
- **Jest in the agent sandbox**: run with `--runInBand`. Jest workers fail with `kill EACCES` there.
- **T009 deviation**: the `storefrontEvent:error` subscription lives in `BackInStockMeasurementProvider`, so it registers once per widget. It does not live in `useBackInStockMeasurement`, which has several callers and would log every error once per caller.
- **Delivery B (2026-12-01)**: T021 to T049 and T052 to T054 are implemented. The gate is green: lint and typecheck clean, 87 suites and 1795 tests passing, coverage 92.21% statements, 86.87% branches, 91.15% functions, 93.15% lines. `npm run build:standalone` compiles. Deviations from the plan:
  - The reducer, state types and selectors live in `src/utils/backInStockOfferState.ts`, which keeps `BackInStockOfferContext.tsx` under 350 lines (224 and 200 lines).
  - `useConversationStarters.js` grew from 892 to 983 lines instead of shrinking. The variation re-evaluation and the product cache outweigh the removed chip code. The spec and the plan are corrected.
  - `BackInStockContactFields.tsx` imports `../../views/BackInStockNotify.scss` with a relative path. Jest resolves the `@/` alias before its SCSS stub, so an aliased stylesheet import breaks the test run.
  - The pill keeps focus through a wrapper `span`, because `FSButton` does not forward refs.
  - `src/types/ambient.d.ts` gained the React APIs, events, elements and JS module declarations the new TSX needs (there is no `@types/react` in the project).
  - Known limit (FR-003): after an SPA navigation away from the PDP, the pill can stay up to the existing 300 ms navigation debounce before it resets. That is the same window the bubble had.
- **Setup script**: `.specify/scripts/bash/setup-tasks.sh` failed with `resolve_template: command not found` (the scripts and `common.sh` are on different versions). This file was generated from `.specify/templates/tasks-template.md` directly.
- Commit after each task or logical group, with conventional commits (Principle VI). Examples: `feat: track back-in-stock offer visits`, `feat: add back-in-stock pill offer`.
- DV-001 (panel header without the bell) is accepted without an amendment by developer decision on 2026-12-01, and gates nothing.
- **2026-12-22, arch-v3**: Delivery A (bubble baseline) is withdrawn. FR-036 and BD-010 count only the pill. `OfferFormat` is `'pill'`. The legacy debug form sends no measurement fields. T019 and T020 are superseded: the pill release waits until `retail-setup`, `agentic-cx` and the `webchat-service` minor are live. Historical US1 tasks stay checked because they were implemented under arch-v1; the live path no longer emits `bubble`.
- **2026-12-22, peer `1.23.0`**: `@weni/webchat-service` published `1.23.0` with the storefront events API. The peer in `package.json` and `package-lock.json` moved from `1.22.0` to `1.23.0`. The pill still waits for `retail-setup` and `agentic-cx` before production.
