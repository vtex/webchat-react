# Engineering Specification: Back-in-stock pulsing pill and form panel

**Repository**: webchat-react — frontend

**Feature Branch**: `017-back-in-stock-pill`

**Created**: 2026-11-30

**Last amended**: 2026-12-22. Re-pinned to product spec tag `012-back-in-stock-launcher-v1` and architecture tag `012-back-in-stock-launcher/arch-v3`. The current offer is no longer counted (FR-036, BD-010). `offerFormat` is closed to `pill`. Delivery A (the 30-day bubble baseline) is withdrawn.

**Status**: Draft

## Inheritance from Product Spec

- Product Spec: Back in stock com pílula pulsante (novo formato da oferta) — https://github.com/vtex/vtex-cx-experience-specs/blob/251cb6ae883b28833af0e4dfa65c49cc235a1eb9/specs/012-back-in-stock-launcher/spec.md
- Pinned version: tag `012-back-in-stock-launcher-v1` (commit `251cb6ae883b28833af0e4dfa65c49cc235a1eb9`).
- Architecture doc: https://github.com/vtex/vtex-cx-experience-specs/blob/83c42aa1985f44409217ea7777a3a1ff0850334d/specs/012-back-in-stock-launcher/architecture.md, tag `012-back-in-stock-launcher/arch-v3` (commit `83c42aa1985f44409217ea7777a3a1ff0850334d`). Verdict `contract-only`. The contracts in its `contracts/` folder are pinned at the same tag.
- Inherited binding decisions:
  - **Product spec**:
    - BD-001: the pill is the offer in both modes, with no Shopping Assistant bubble while it is on screen.
    - BD-002: the pill pulses 3 times per entry, never after X, and not at all under reduced motion.
    - BD-003: the copy is fixed, and merchants cannot edit it.
    - BD-004: the preview follows the subscription variation.
    - BD-005: X is the only exit without submitting, and the conversation starts only from "similar products".
    - BD-006: color and position come from Store appearance, with a fixed panel background and the Back in stock header until the conversation starts.
    - BD-007: Settings, permissions and collected data do not change.
    - BD-008: released to every project at once, with no flag or A/B test, together with spec 011 or after it.
    - BD-009: the SC-001 rate is created subscriptions ÷ pill appearances. An appearance counts once per visit, a panel opening once per appearance, and only a new, registered subscription counts. The rule applies only to the pill.
    - BD-010: the pill and the counts ship in the same deploy. The current offer is not counted, and there is no comparison window before the deploy.
  - **Architecture**:
    - The widget sends `back_in_stock_offer_shown` and `back_in_stock_panel_opened` only through `@weni/webchat-service` `trackStorefrontEvent`.
    - The widget passes `visitMode` and `offerFormat: 'pill'` to `subscribeBackInStock` from the pill panel.
    - "Subscription created" is emitted server-side by `retail-setup`, never by the widget.
    - Events carry no shopper data, SKU, URL or visit identifier.
    - Measurement must never delay the pill or the page.
    - `offerFormat` is closed to `pill`. The current offer is not measured (FR-036).
- Scope of this spec: the storefront widget slice. It ships the pill, its entry and pulse animation, variation tracking, the form panel with the product preview, the confirmation in both modes, the hand-off to the conversation and coexistence with the Shopping Assistant, with instrumentation (`offer_format=pill`).
- Divergences: DV-001, the panel header without the bell, which contradicts FR-011. It is accepted by developer decision on 2026-12-01, with no amendment for now (see Divergences).

**Design reference**: Figma `Shopping-Assistant` (`hvsCX4Bx1R5OoiWFLASdjU`).

- Components and motion are in node `71:2`: `BIS/Pill` `71:11`, `BIS/Product preview` `71:69`, `BIS/Panel` `71:296` (with the states Form, Form filled, Submitting, Confirmation and Confirmation with similar products), and the motion sheet `74:4063`.
- The flows are in `71:486` (journey 1), `71:2459` (journey 2) and `71:3735` (journey 3).
- Where a Figma note contradicts the pinned product spec, the product spec wins (see Implementation Decisions).

## Scope in This Repository

**This repository implements**:

- A per-visit measurement tracker. It emits `back_in_stock_offer_shown` the first time in a visit that the pill is on screen (FR-032), and `back_in_stock_panel_opened` the first time in that appearance that the panel opens (FR-033), with `offerFormat: 'pill'`.
- The visit boundary that ignores FastStore variant navigations of the same product.
- Upgrade the `@weni/webchat-service` peer to the minor that publishes the storefront events API.
- **The pill** (architecture Delivery Sequence step 4):
  - A new `BackInStockPill` that replaces the `Launcher` and the compact back-in-stock starter on an unavailable PDP, in both modes. It sits at the launcher's position for `config.position` and is painted with `--weni-main-color`.
  - The entry animation, the 3-cycle pulse ring and the bell swing from the Figma motion sheet. They play only when the pill moves from hidden to visible because of a PDP load, a switch to an unavailable variation, or the chat closing. The pill is static under `prefers-reduced-motion` and when it returns after X.
  - A new `BackInStockPanel`, rendered outside `Chat`. It has its own header with the title and the X, without the bell, as in the final Figma (see DV-001), a `BackInStockProductPreview`, the existing contact fields and validations, the submit button, and the confirmation in both modes.
  - An offer state that lives for the page load. It holds the current subscription SKU, the pill phase, panel open or closed, the typed draft, and the SKUs subscribed during this load.
  - Variation tracking. A SKU change on the same product re-evaluates the offer without resetting the panel, the draft or the visit. VTEX IO signals it through `?skuId=` with `replaceState`; FastStore signals it by navigating to a variant slug of the same product.
  - Coexistence with the Shopping Assistant. The launcher stays hidden on that PDP until a submission. "Show me similar products" opens the chat and sends the label. An already open chat is never closed, and the pill waits until the chat closes.
  - The measurement tracker, with `offerFormat: 'pill'`.
  - New source strings in `src/i18n/locales/en.json` only.

**Out of scope here**:

- **Store appearance resolution**: reading the store theme, the `#0366DD` fallback, and saving color and position. These are owned by Settings and the orchestration that builds the `init` script (product spec 011, FR-044 to FR-053). This repo consumes the `mainColor`/`launcherColor` and `position` `init` options as they arrive.
- **Settings**, including the back-in-stock accordion preview (FR-027). That lives in the Settings repository.
- **Measurement transport and storage**, owned by other repos per the architecture document's Impact Map:
  - `webchat-service`: `event_id`, delivery, retry and the camelCase-to-snake_case conversion;
  - `agentic-cx`: the `/_v/private/storefront-events` route, session validation and the feature filter;
  - `retail-setup`: ingest, deduplication, the datalake publish and `back_in_stock_subscription_created` (FR-034);
  - the datalake and the Redshift reading.
- **The subscription itself**: persistence, deduplication of the same phone and SKU (FR-024), the WhatsApp template and the notification send. These belong to the `availability-notify` route behind `subscribeBackInStock`.
- **The AI agent's behavior** after "similar products" (Nexus).
- **pt, es and ro translations**. These come from the Localization team through Crowdin.
- **The legacy in-chat form** `src/views/BackInStockNotify.jsx`. After the pill ships it stays reachable only through `WebChat.simulateBackInStockPage`. It does not send measurement events or the subscribe measurement fields (FR-036).

**Depends on**:

- **`@weni/webchat-service`, the minor release with the storefront events API** (architecture contract `contracts/messages/webchat-service-storefront-events.schema.json` 1.0.0). It provides:
  - `trackStorefrontEvent({ name, attributes: { visitMode, offerFormat } })`, which returns nothing and never throws;
  - the `storefrontEvent:error` event;
  - the optional `visitMode` and `offerFormat` fields on `subscribeBackInStock`.

  This is **not a blocker for implementation here**. The `webchat-service` side will be built from what this repository implements. This repo codes against the architecture schema, through the service mock in `test/__mocks__/@weni/webchat-service.js` and TypeScript types that mirror the schema. That mock and those types become the reference for the service work. Until a service release with `trackStorefrontEvent` is pinned, the tracker is a no-op (see Failure Handling). The extra subscribe fields are ignored by `1.22.0`, which builds the request body from its own known fields. The calls this repo keeps using from `1.22.0` are `evaluateBackInStockOffer`, `validateBackInStockContact`, `subscribeBackInStock` (10 s timeout, 2 retries, deduplication by `sku_id:phone` while a request is in flight), `sendMessage` and the event bus.
- **`agentic-cx` and `retail-setup`** (Delivery Sequence steps 1 and 2): they do not block implementing or merging here. The pill does not go to production until they, and the `webchat-service` minor, are live (FR-036, BD-010). Until then any event is dropped with `storefrontEvent:error`. The widget UI is unaffected either way.
- **Product spec 011 implementation (Settings + orchestration)**: the `init` script must carry the resolved Store appearance color as `mainColor` and the side as `position` (`bottom-right` or `bottom-left`). The widget does not read the store theme. If the script omits `mainColor`, the widget falls back to its own default (`--weni-main-color: #00A49F`), not `#0366DD`. Preventing that gap is the orchestration's job.
- **Design**: the final mobile frames for the pill and the panel. The Figma file only has desktop frames. Until mobile frames arrive, this spec records a provisional mobile layout in Implementation Decisions.
- **Settings repository**: confirmation that the accordion preview does not render through the live offer path of this bundle. If it uses `WebChat.simulateBackInStockPage`, it keeps the 011 format by construction, and it emits no measurement.
- **FastStore check** (an architecture risk owned by this repo's tech lead): on one FastStore store, confirm that `/_v/private/storefront-events` is reachable from the storefront origin, as `/_v/private/availability-notify/subscribe` is. If it is not, those stores stay out of the measurement, and nothing else changes.

## Current State

- `src/components/Widget/Widget.jsx` (185 lines). `WidgetContent` renders `Chat`, plus `OptInBalloon`, `ConversationStartersCompact` and `Launcher` while the chat is closed. In back-in-stock-only mode, `shouldRenderWidgetContent` shows the widget only while `isBackInStockNotify` is set or the chat is open on `back-in-stock-notify`.
  - **Change**: while an offer is active, render the pill or the panel in place of `Launcher` and the compact starters. The pill mount marks the appearance.
- `src/hooks/useConversationStarters.js` (892 lines). Today's offer flow:
  - `detectAndFetchPdp` resolves the product (`resolveProductData`), normalizes it (`normalizeForContext`), and asks `service.evaluateBackInStockOffer({ product, selectedSkuId })`.
  - When the result is unavailable, `showBackInStockNotify` turns the offer into a compact starter chip (`back_in_stock.notify_me_cta`) with the mobile 5 s auto-hide (`MOBILE_AUTO_HIDE_MS`).
  - A click goes through `handleBackInStockClick`, and the open effect (`pendingBackInStockRef`, `openedNow && isBackInStockNotifyRef`, specs 009 and 011) pushes the `back-in-stock-notify` page.
  - `applyNavigationChange` returns early when `pathname` is unchanged, so a `?skuId=` change never re-evaluates the offer.
  - On a pathname change it calls `resetStartersState()`, including on a FastStore variant of the same product, and in back-in-stock-only mode it closes the chat.
  - There is no notion of a visit and no product analytics.

  **Change**: start and end visits by product identity, hand the offer to the new offer state, drop the chip, auto-hide and chat-landing branches for the live offer, and add SKU-change re-evaluation that keeps the panel.
- `src/views/BackInStockNotify.jsx` (312 lines). It is the in-chat form:
  - the phone country (`readInitialPhoneCountry`, `loadStoreCountryAlpha3`) and as-you-type formatting;
  - validation through `service.validateBackInStockContact` and submission through `service.subscribeBackInStock`;
  - a success screen that shows "Show me similar products" outside back-in-stock-only mode.

  It awaits the subscribe promise, which can take 30 s or more when retries happen. Field state is component-local, so the draft is lost when the view unmounts. **Change**: none for measurement. The live offer no longer reaches this view. Its field and submit logic is reproduced in a new hook for the panel (see Rejected Alternatives). The debug path does not send `visitMode` or `offerFormat`.
- `src/components/Chat/Chat.jsx` renders `AlreadyInUse` before any page whenever `isConnectionClosed`, and shows `ConnectionStatusBanner` outside back-in-stock-only mode. The panel must not show either one before "similar products" (FR-026). Rendering the panel outside `Chat` satisfies that.
- `src/contexts/ChatContext.jsx` exposes `isBackInStockOnlyMode`, which is true with `shoppingAssistantDisabled` or in a sampled-out session with `unavailableProductNotify`. That is the visit mode of product spec 011 FR-011: `isBackInStockOnlyMode` maps to `without_shopping_assistant`, and anything else to `with_shopping_assistant`. It builds the service with `new WeniWebchatService(mergedConfig)`, so the storefront events defaults of the service apply without a new `init` option.
- `src/components/Launcher/Launcher.scss` places the launcher with `margin-bottom: 20px` and `margin-right` or `margin-left: 20px` per `.weni-widget--bottom-*`, paints it with `var(--weni-main-color)`, and uses `$fs-*` tokens from `src/styles/variables.scss`.
- `src/utils/themeHelpers.js` maps `mainColor` to `--weni-main-color` and `launcherColor` to `--weni-launcher-color`. `src/standalone.jsx` `extractThemeFromParams` takes `mainColor || launcherColor`, and `mapConfig` takes `position`, defaulting to `bottom-right`.
- `src/hooks/usePrefersReducedMotion.ts` already exposes the reduced-motion preference, with change listening. It is reused as is.
- `src/utils/vtex.js`:
  - `getSelectedSkuId()` reads, in order, `?skuId=`, ld+json, `__NEXT_DATA__`, `__STATE__` and the `meta[product:sku]` tag.
  - The normalizers produce `items[]` with `itemId`, `name`, `sellers[].commertialOffer.AvailableQuantity` and `variations` (empty for ld+json and next-data).
  - On FastStore (`next-data`), only the current variant carries an offer.
- `src/utils/navigationMonitor.js` patches `pushState` and `replaceState` and listens to `popstate` and `vtex:pageView`. Every one of these already calls `scheduleNavigationHandling` (300 ms debounce plus a 200 ms settle retry).
- `src/utils/conversationStartersLog.js` (`recordConversationStarterEvent`, read through `WebChat.getConversationStartersLog()`) is the existing structured debug log for offer decisions. It stays in the browser.
- `src/utils/icons.js` has `close` but no bell icon.
- `src/standalone.jsx` exposes `simulateUnavailableProduct` (emits `starters:simulate-unavailable`) and `simulateBackInStockPage` (emits `starters:simulate-back-in-stock-page`) on `window.WebChat`.
- `src/components/common/FSButton.jsx` (with `isLoading`, `icon`, `variant` and `className`) and `src/components/common/Button.jsx` (an icon-only `close` button, as in `Header.jsx`) are the shared buttons to extend.
- `package.json` pins the peer `@weni/webchat-service` to `1.22.0`, which has no `trackStorefrontEvent`.

## Technical Approach

### Components Affected

| Component | Change | Delivery | Why |
|-----------|--------|----------|-----|
| `package.json` | modified (follow-up) | — | The `@weni/webchat-service` peer moves to the minor with the storefront events API once it is published (a contract change, Principle IV). It is a separate small PR. The pill does not go to production until that peer is pinned and the counts work (FR-036). |
| `src/utils/backInStockMeasurement.ts` | new | — | A pure `createBackInStockVisitTracker({ track })` with `startVisit(productIdentity)`, `endVisit()`, `markOfferShown({ visitMode, offerFormat })` and `markPanelOpened(...)`. It emits each event at most once per visit, which applies FR-032 and FR-033 in one place. `track` is `service.trackStorefrontEvent`. There is no visit ID, timestamp or SKU in what it emits. |
| `src/types/storefrontEvents.ts` | new | — | Closed literal types mirroring the architecture schema `webchat-service-storefront-events` 1.0.0 (`VisitMode`, `OfferFormat` as `'pill'`, `StorefrontEventName`, `TrackStorefrontEventInput`, `StorefrontEventErrorPayload`, the subscribe measurement fields). |
| `src/contexts/BackInStockMeasurementContext.tsx` | new | — | Holds the single tracker instance per widget (`useRef`), mounted between `ChatProvider` and the starters and offer providers, so `useConversationStarters.js` and `BackInStockOfferContext` mark the same visit. |
| `test/__mocks__/@weni/webchat-service.js` | modified | — | Adds `trackStorefrontEvent = jest.fn()`. `storefrontEvent:error` is triggered through the existing `emit`. |
| `src/hooks/useBackInStockMeasurement.ts` | new | — | Reads the tracker from `BackInStockMeasurementContext`. It derives `visitMode` from `isBackInStockOnlyMode`, skips simulated offers (`source === 'manual'`) and `embedded`, and records `storefrontEvent:error` in the debug log. It is consumed by `useConversationStarters.js` and by the offer context. |
| `src/hooks/useConversationStarters.js` | modified | — | Start a visit when a PDP resolves to a new product identity, and end it on navigation to any other page or product. A FastStore variant slug of the same product keeps the visit. `detectAndFetchPdp` calls `presentOffer` and `withdrawOffer` instead of `showBackInStockNotify`, and caches the last resolved product (`rawProduct`, `source`, `normalized`, identity). `applyNavigationChange` re-evaluates on a SKU-only change. The compact chip, mobile auto-hide and chat-landing branches for the live offer are removed. The variation re-evaluation added more than that removal saved: the file went from 892 to 983 lines. |
| `src/components/Widget/Widget.jsx` | modified | — | Chooses what renders in the corner (see Flow). The launcher is hidden while an offer is active and nothing has been submitted for it (FR-002). The back-in-stock-only gate becomes "offer active, or panel open". The provider order becomes `ChatProvider > BackInStockMeasurementProvider > BackInStockOfferProvider > ConversationStartersProvider`. |
| `src/views/BackInStockNotify.jsx` | unchanged for measurement | — | The legacy debug form does not send `visitMode` or `offerFormat` (FR-036). |
| `src/contexts/BackInStockOfferContext.tsx` | new | B | The single owner of the pill's offer state for the page load: `offer` (`skuId`, `seller`, `productName`, `preview`), `pillPhase` (`hidden`, `entering`, `idle`), `isPanelOpen`, `panelStatus` (`form`, `submitting`, `confirmation`), `draft` (`name`, `ddi`, `nationalNumber`), and the SKUs subscribed during this load. It is a reducer whose handlers live in an object map (Principle X). It marks the appearance when the pill first mounts in a visit and the opening on the first `openPanel()` (pill format). |
| `src/hooks/useBackInStockContactForm.ts` | new | B | Phone country, DDI and national formatting, `validateBackInStockContact`, and the submit flow with the 3 s confirmation cap (FR-020). It passes `visitMode` and `offerFormat: 'pill'`. It reads and writes `draft` in the context, so closing with X keeps the text (FR-019). |
| `src/utils/backInStockPreview.ts` | new | B | A pure `buildBackInStockPreview(rawProduct, source, skuId)` that returns `{ productName, variationLabel, imageUrl }` from the data already resolved on the PDP (FR-012). `variationLabel` joins the SKU variation values with ` · `, and falls back to the SKU name when it differs from the product name, otherwise `null`. `imageUrl` accepts only `http:`/`https:` URLs, otherwise `null`. |
| `src/components/BackInStock/BackInStockPill.tsx` + `.scss` | new | B | An `FSButton` extended through `className="weni-back-in-stock-pill"`, with the bell icon and the fixed label. It holds the motion classes, the pulse ring pseudo-element, and the static variant for reduced motion or a return after X. |
| `src/components/BackInStock/BackInStockPanel.tsx` + `.scss` | new | B | A `section` with a `header` (the `h2` title and the close `Button`, with no bell, per DV-001), the preview, the description, `BackInStockContactFields` and the submit `FSButton`. The confirmation shows "similar products" only outside back-in-stock-only mode, and closes itself after 5 s in that mode (FR-021). |
| `src/components/BackInStock/BackInStockProductPreview.tsx` + `.scss` | new | B | A thumbnail of 56 px with radius 8, a name clamped to 2 lines, the variation, and a "Sold out" tag, following the `InlineProduct` look of the conversation. |
| `src/components/BackInStock/BackInStockContactFields.tsx` | new | B | The name, DDI and WhatsApp fields with their labels and inline errors. The markup and classes are equivalent to today's form, controlled by `draft`. |
| `src/utils/icons.js` | modified | B | Adds `notifications` (bell) from `@material-symbols/svg-400`, both default and filled, imported through `vite-plugin-svgr`. |
| `src/i18n/locales/en.json` | modified | B | New `back_in_stock` keys: `pill_label` ("Notify me when it's back"), `panel_title` ("Get notified when it's back"), `panel_description` ("We'll message you on WhatsApp when it's back in stock."), `sold_out` ("Sold out") and `close_panel` (the X `aria-label`). Existing keys are reused: `name_label`, `ddi_label`, `whatsapp_label`, `name_required`, `invalid_phone`, `notify_me`, `success_title`, `wait_prompt` and `show_similar_products`. The final copy comes from Design (FR-004). |
| `src/standalone.jsx` | modified | B | `simulateUnavailableProduct` now shows the pill, because it rides `starters:simulate-unavailable` into `presentOffer`, and it emits no measurement. JSDoc is updated. `simulateBackInStockPage` is unchanged. |
| `README.md` | modified | — | Documents that the widget sends pill measurement events through the service, describes the pill offer, and states what each simulate method opens. |
| `tsconfig.json`, Jest and ESLint | unchanged | — | The TypeScript toolchain already exists (added by spec 015). |

### Flow

**Visits and measurement** (FR-032 to FR-036):

1. **A visit starts** when `detectAndFetchPdp` resolves a PDP whose product identity differs from the current visit's. The identity is the account plus the product ID or product group ID. On VTEX IO a SKU change never resolves again. On FastStore, a variant slug of the same product resolves to the same identity and keeps the visit.
2. **A visit ends** on any navigation to a page that is not that product: another product, the home, a category, a search or the cart. Coming back to the product later starts a new visit ("navegação até ela").
3. **The first time in a visit that the pill is on screen**, the tracker calls `trackStorefrontEvent({ name: 'back_in_stock_offer_shown', attributes: { visitMode, offerFormat: 'pill' } })`. "On screen" means the pill mounted. The call runs in a `useEffect` after the commit, so it never delays the paint (NFR-001, NFR-004). These do not emit again:
   - a variation switch, or the offer leaving and returning;
   - the pill coming back after X, or the chat closing and reopening.

   A visit in which the offer never reached the screen emits nothing, for example when the SA chat stayed open the whole visit.
4. **The first opening of the panel in that appearance** emits `back_in_stock_panel_opened` with the same attributes, from `openPanel()`. Reopening after X does not emit.
5. **Every pill submission** passes `visitMode` and `offerFormat: 'pill'` to `subscribeBackInStock`. The widget emits no "submitted" event: `retail-setup` emits `back_in_stock_subscription_created` only when a subscription really enters `pending` (FR-034). The legacy debug form sends neither field.
6. **Exclusions**: simulated offers (`simulateUnavailableProduct`, `simulateBackInStockPage`), the current offer, and `embedded` mode never call the tracker (FR-036).

**Corner rendering in B** (`WidgetContent`) is decided by named booleans:

- `isOfferActive`: an offer is set for the selected SKU, and that SKU is not in the subscribed set.
- `shouldShowPill`: `isOfferActive && !isPanelOpen && !isChatOpen`.
- `shouldShowPanel`: `isPanelOpen`. This stays true through the confirmation, even after the SKU is added to the subscribed set.
- `shouldHideLauncher`: `isOfferActive || isPanelOpen`. This hides the launcher until the submission (FR-002) and while the panel is open.
- The compact starters and `OptInBalloon` stay hidden while `isOfferActive`, as they are today with the chip.

**Load in B** (journeys 1 and 2):

1. `detectAndFetchPdp` resolves the product as it does today, and starts the visit.
2. `evaluateBackInStockOffer` returns `isUnavailable` for the selected SKU. When the SKU's availability cannot be verified, the call throws or returns no offer, and the pill stays hidden (FR-009).
3. `presentOffer({ skuId, seller, productName, preview }, { trigger: 'load' })` stores the offer. If the chat is closed, `pillPhase` becomes `entering`. If the chat is open (SA mode, FR-025), the offer is stored, and the pill enters with the full animation when `isChatOpen` turns false.
4. `BackInStockPill` mounts with `.weni-back-in-stock-pill--entering`, unless reduced motion is on, in which case it mounts directly with `--idle`.
   - The entry takes 420 ms with `cubic-bezier(.2, .8, .2, 1)`: opacity 0 to 1, translateY 12 px to 0, and scale 0.96 to 1.
   - The ring takes 1600 ms per cycle with `ease-out`, after a 500 ms delay and 3 iterations.
   - The bell takes 900 ms with `ease-in-out`, after a 600 ms delay.
   - The `animationend` event of the ring's last iteration sets `pillPhase` to `idle`.
   - Only `transform` and `opacity` are animated (NFR-004).
5. After the mount, the tracker marks the appearance: once per visit, with `offerFormat: 'pill'`.

**Open, close and submit in B**:

1. Tapping the pill calls `openPanel()` and marks the opening (once per appearance). The pill unmounts and the panel mounts in the same corner, with focus moving to the panel title.
2. X calls `closePanel()`. The panel unmounts, `pillPhase` becomes `idle` (no animation, FR-006), the draft stays, and focus returns to the pill.
3. The submit validates through `validateBackInStockContact` and shows the same inline errors as today. On a valid form it:
   - sets `panelStatus = submitting`, which disables the button and shows its loading state;
   - calls `subscribeBackInStock` with today's payload (name, international phone, `offer.skuId`, seller, sales channel, store locales, language) plus `visitMode` and `offerFormat: 'pill'`;
   - races the promise against a 3 s timer, and whichever settles first moves the panel to `confirmation`.

   A rejection is swallowed, because the service already emits `backInStock:error`. The offer SKU joins the subscribed set.
4. In back-in-stock-only mode, the confirmation starts a 5 s timer, and either the timer or X calls `closePanel()`. Because the SKU is subscribed, the pill does not come back.
5. In SA mode, the confirmation stays open. X closes it and the launcher returns, because `isOfferActive` is now false (FR-023).
6. In SA mode, "Show me similar products" calls `closePanel()`, `clearPageHistory()`, `setIsChatOpen(true)` and `sendMessage(t('back_in_stock.show_similar_products'))`. The chat opens in the same corner with the Identity header and the existing single-active-tab rule (FR-022, FR-026). The message carries only the label (FR-028).

**Variation change in B** (journey 3):

1. VTEX IO calls `replaceState` with `?skuId=`. The monitor fires, `applyNavigationChange` sees the same `pathname`, and it compares `getSelectedSkuId()` with the last evaluated SKU. On FastStore, the same-identity rule from "Visits and measurement" applies. Neither case starts a new visit.
2. The offer is re-evaluated against the cached normalized product. When the cached data cannot verify the new SKU (the FastStore next-data case), the product is resolved again first.
3. With the panel closed: an unavailable, unsubscribed SKU makes the pill enter if it was hidden, with the pulse and no new appearance event. If it was already visible, only the SKU and preview update, with no new pulse. An available or unverifiable SKU withdraws the pill.
4. With the panel open: an unavailable SKU updates `offer.skuId` and the preview. An available or unverifiable SKU changes nothing. The draft is never cleared (FR-013).
5. In the worst case, the client path adds 500 ms of debounce plus one product resolution, which keeps it within NFR-002 (2 s P95).

**Navigation to another product**, or any other page: `resetForNavigation()` clears the offer, closes the panel, discards the draft and the subscribed set (FR-019, FR-024), and ends the visit. Detection then runs as it does today.

### Rejected Alternatives

- **Rendering the panel as a `back-in-stock-notify` page inside `Chat`**, reusing `BackInStockNotify` and `Header`. Rejected for three reasons:
  - `ChatContent` renders `AlreadyInUse` before any page, which breaks FR-026 in a second tab.
  - The chat header shows the Identity, which breaks FR-011.
  - `isChatOpen` would be set and persisted in the service session, so a reload could reopen the chat, and the open-landing effects from specs 009 and 011 would fire.
- **Refactoring `BackInStockNotify.jsx` so the legacy view and the panel share one hook.** Rejected because it would substantially modify a `.jsx` file that is reachable only through a debug API after Delivery B. The shared business rules (validation in the service, phone utilities in `phoneCountry.js`) are already centralized. Only the UI wiring is reproduced, which the Maintainability article allows.
- **Keeping the offer state inside `useConversationStarters.js`.** Rejected because the file is already 892 lines, against the 350-line guideline in Principle IX. The offer state needs a single owner that `Widget`, the pill and the panel can read.
- **Emitting the appearance on every entry of the pill**, or a "submitted" event from the widget. Rejected because FR-032 counts one appearance per visit. FR-034 counts only created subscriptions, which the shopper's confirmation cannot tell apart from failed or repeated ones, so the architecture assigns that count to `retail-setup`.
- **Calling `fetch` to the events route from the widget.** Rejected because the architecture fixes `trackStorefrontEvent` as the only path, and Principle XVI keeps HTTP out of components.
- **A JavaScript animation library or `requestAnimationFrame` for the pulse.** Rejected because CSS keyframes on `transform` and `opacity` run on the compositor and add no bundle weight (Performance).
- **Deriving the hover color with `color-mix()`.** Rejected because `color-mix()` is not used anywhere in the codebase and narrows browser support (NFR-005). The hover darkens the dynamic `--weni-main-color` with an `rgba(0, 0, 0, 0.12)` overlay pseudo-element instead.
- **Re-pulsing when the pill is already visible and the shopper switches between two unavailable variations.** Rejected because FR-006 ties the pulse to the pill entering the screen, and here it never leaves.

## Contracts

| Interface | Change | Version impact | Backward compatible |
|-----------|--------|----------------|---------------------|
| `@weni/webchat-service` peer pin (`1.22.0` today) | modified in a follow-up PR of A: moves to the minor that publishes the architecture's storefront events API 1.0.0, once it exists. Until then it stays at `1.22.0`, and the tracker is a no-op. | minor (follow-up of A) | yes for storefronts, because the UMD bundle ships the service. npm consumers must install the new peer minor, which is purely additive. The release notes announce it. |
| Consumed `trackStorefrontEvent`, `storefrontEvent:error`, and `subscribeBackInStock` `visitMode`/`offerFormat` | added in A: consumes the architecture contract `contracts/messages/webchat-service-storefront-events.schema.json` 1.0.0 | — (consumer) | yes. Only the closed `name` and `attributes` values of the schema are sent. |
| Storefront rendering on an unavailable PDP | modified in B: the `weni-launcher` and the `weni-starters-compact` back-in-stock chip no longer render there. The new `weni-back-in-stock-pill` and `weni-back-in-stock-panel` blocks render instead. | minor (B) | yes. No option, export or class name is removed. Host overrides of `.weni-launcher` keep working on every other page. This visual change is mandated by BD-001. |
| `weni-back-in-stock-pill`, `weni-back-in-stock-panel`, `weni-back-in-stock-preview` (with BEM elements and modifiers) | added in B | minor (B) | yes |
| `window.WebChat.simulateUnavailableProduct(productName)` | modified in B: shows the pill instead of the compact chip, and never sends measurement | minor (B) | yes. Same signature, same meaning ("simulate the offer"). |
| `window.WebChat.simulateBackInStockPage(product)` | unchanged: still opens the legacy in-chat form, and never sends measurement | none | yes. It is documented as a debug path for the 011 format. |
| `init` options | unchanged: no new flag (BD-008), and the service's `storefrontEvents` defaults are used. `mainColor`, `launcherColor` and `position` are now also read by the pill and panel. | none | yes |
| `@weni/webchat-template-react` exports | unchanged | none | yes |

**Consumers affected**:

- Storefronts that load `v3/webchat-latest.umd.js` (every project with back in stock on).
- npm consumers of the package, who need the new service peer.
- The measurement chain (`agentic-cx`, `retail-setup`, the datalake). It receives only the two event names and the two attributes fixed by the architecture.

The release notes and the README describe each delivery. No storefront action is required.

## Data Model and Migrations

- **Visit tracker** (in memory, one per widget instance): the current visit's product identity, `hasCountedAppearance` and `hasCountedPanelOpen`. Nothing leaves the browser except the two events, and those carry neither the identity nor any visit identifier.
- **Offer state in B** (in memory, React reducer, one per page load):
  - `offer { skuId, seller, productName, preview { productName, variationLabel, imageUrl } }`;
  - `pillPhase`, `isPanelOpen`, `panelStatus`, `draft { name, ddi, nationalNumber }`, and the subscribed SKU set.

  Nothing is written to `localStorage`, `sessionStorage`, cookies or the service session. The draft holds personal data only in memory and disappears on reload or navigation (FR-019). Each tab has its own state (FR-026).

**Migrations**: none.

- There is no persisted schema in this repo.
- Earlier subscriptions live in the backend and are not touched.
- A widget loaded from a previous bundle keeps running its own format and instrumentation until the next page load (FR-031).

## Non-Functional Requirements

### Peak Load

The window is the seasonal sales peak (Black Friday to Cyber Monday week). The PM has not defined an absolute traffic peak (product spec, "Volume and scale"; architecture risk "Pico desconhecido", owned by Paulo Bernardo). The load from this repo is therefore bounded per visit to an unavailable PDP, and scales linearly with that traffic:

- **Measurement**: at most 2 `trackStorefrontEvent` calls per visit (shown and opened). With the service's single retry, that is at most 4 `keepalive` requests per visit. A visit where the offer never appears sends 0.
- **Product data**: no extra product requests compared with today. On VTEX IO, 0 requests per variation switch, because the offer is re-evaluated on the cached product. On FastStore, at most 1 product resolution per variant navigation (the same as today) and 1 when the cached product cannot verify a SKU.
- **Subscribe**: at most 1 `POST` per submission (unchanged; the service deduplicates in-flight requests per `sku_id:phone`).
- **Main thread**: no timers or animation frames run after the pill reaches `idle`. The only timers are the 3 s confirmation cap and the 5 s auto-close.

### Observability

- **Debug log** (`recordConversationStarterEvent`, read through `WebChat.getConversationStartersLog()`), which stays in the browser. New entries:
  - `back_in_stock_visit_started { productIdentity }` and `back_in_stock_visit_ended { reason }`;
  - `back_in_stock_offer_shown { skuId, visitMode, offerFormat, elapsedMs, counted }`, where `elapsedMs` is `performance.now()` so QA can check NFR-001, and `counted` says whether this showing emitted the event;
  - `back_in_stock_panel_opened { skuId, offerFormat, counted }`;
  - `back_in_stock_offer_withdrawn { skuId, reason }`, where `reason` is `available`, `unverifiable`, `subscribed` or `navigation`;
  - `back_in_stock_variation_changed { fromSkuId, toSkuId, panelOpen }`;
  - `back_in_stock_panel_closed { skuId, panelStatus, by }`, where `by` is `close`, `auto` or `similar_products`;
  - `back_in_stock_submit_capped { skuId }`, when the 3 s cap shows the confirmation before the request settles;
  - `back_in_stock_track_error { code, eventName, status, attempt }`, copied from `storefrontEvent:error`.
- **Correlation**: debug entries carry `skuId` and the session ID from `service.getSessionId()` when it exists. Across services, the architecture's `X-Request-ID` is created by `agentic-cx`, not by the widget.
- **What the tracked events carry**: only `name`, `visitMode` and `offerFormat`. No SKU, URL, session ID, visit ID or shopper data (architecture "Privacy", FR-035). The local debug log carries no name, phone, DDI or draft (Principle III).
- **Console**: `console.warn` for a failed subscribe stays in the service (`[WebChatService:BackInStock]`). The widget adds no `console.log`.

### Failure Handling

- **Product resolution or offer evaluation fails or cannot verify the SKU**: the pill stays hidden, `back_in_stock_offer_withdrawn` is logged with `reason: 'unverifiable'`, and an open panel is left as is (FR-009, FR-013). No appearance is counted.
- **Measurement delivery fails**: `trackStorefrontEvent` never throws and returns nothing. The service retries at most once (on network errors, timeouts, `429` or `5xx`, with a 5 s timeout and the same `event_id`), then drops the event with `storefrontEvent:error`. The widget only logs it. The offer, the panel and the page never wait on it. Losing the event is the accepted trade-off (architecture, "Delivery and retry").
- **The service lacks `trackStorefrontEvent`**: this repo before the peer bump, or an npm consumer on an old peer. The tracker checks `typeof service.trackStorefrontEvent === 'function'` and does nothing otherwise.
- **Subscribe is slow or fails**: the service applies its own 10 s timeout and 2 retries with a 500 ms base backoff, and deduplicates in-flight requests by `sku_id:phone`, so a repeat submit cannot double-post. The panel caps the shopper's wait at 3 s, after which it shows the confirmation while the request continues in the background. On rejection it shows the confirmation anyway, as today (FR-020). The submit button is disabled while `panelStatus === 'submitting'` (Principle XV). The measurement fields never cause a subscription to be refused (architecture, "Error model").
- **Back in stock turned off while the panel is open**: the backend rejects, and the confirmation still shows (product spec edge case).
- **Validation errors**: the same inline errors as today. The panel stays in `form`.
- **Shopping Assistant unavailable after "similar products"**: the existing chat connection and error behavior applies.

### Security and Authorization

- **Inputs crossing the trust boundary**: host-page product data (name, SKU, variation names, image URL) and the shopper's name and phone.
  - Product text renders as React text nodes only, with no `dangerouslySetInnerHTML`, so `sanitizeHtml` is not needed.
  - `imageUrl` is restricted to `http:`/`https:` in `buildBackInStockPreview`. Anything else falls back to the no-image preview.
  - Name and phone are validated by `validateBackInStockContact` and sent only through `subscribeBackInStock`. They are never passed to `sendMessage`, `setContext`, custom fields, the tracker or the logs (FR-028, FR-035).
- **Outbound measurement**: only the closed `name` and `attributes` values of the contract. TypeScript types derived from that schema make any other field a compile error.
- **Server-side authorization** is enforced outside this repo:
  - The subscribe route is unchanged.
  - For the events route, `agentic-cx` requires a live `vtex_session` of the store's own account (`validateStorefrontSession`) and filters by the active back-in-stock agent. `retail-setup` accepts only the module JWT.
  - The widget sends no credential of its own. The service uses `credentials: 'same-origin'`, so the store cookie rides along.
- **Secrets**: none.

## Test Strategy

| Success / acceptance criterion | How this repository proves it |
|--------------------------------|-------------------------------|
| SC-001 (created subscriptions ÷ pill appearances, by the FR-032 to FR-036 rule; the numeric target is set by amendment after the first 30 days of counting) | The rate is computed in production from the datalake. This repo proves its two inputs and the subscribe attributes, for the pill in both modes. **`src/utils/backInStockMeasurement.test.ts`** covers the per-visit rules: one `back_in_stock_offer_shown` per visit; none after a variation switch, the offer leaving and returning, a return after X, or the chat closing and reopening; none for a visit where the offer never showed; a new visit after navigating away and back; one `back_in_stock_panel_opened` per appearance even after reopening. **Flow tests** in `src/hooks/useConversationStarters.test.js` and `src/components/Widget/Widget.test.jsx` cover: a FastStore variant slug of the same product keeps the visit, and a different product starts one; the pill emits exactly `{ name, attributes: { visitMode, offerFormat: 'pill' } }` with nothing else; `visitMode` is `without_shopping_assistant` in back-in-stock-only mode and `with_shopping_assistant` otherwise; `subscribeBackInStock` from the panel receives `visitMode` and `offerFormat: 'pill'`; the legacy debug form sends neither field; the widget emits no submission event; simulated offers and `embedded` emit nothing. |
| SC-002 (QA: the pill appears within 5 s on 100% of unavailable PDPs and on no other page, in both modes, on desktop and mobile) | **Gating**: `useConversationStarters.test.js` and `Widget.test.jsx` cover these cases in both modes: not a PDP, an available SKU, an unverifiable SKU, and a pathname change to a different product (no pill, nothing rendered in back-in-stock-only mode). **Timing**: with fake timers, the pill is in the DOM in the same tick that `evaluateBackInStockOffer` returns unavailable, with no added delay, and the tracker call happens after the commit. The `back_in_stock_offer_shown.elapsedMs` debug field feeds the QA script. **Manual**: the QA script in `quickstart.md`, written at plan time, runs on a staging tag on one VTEX IO store and one FastStore store, at desktop and 375 px widths. The same run checks that `/_v/private/storefront-events` returns `202` on both stores. |

**Flow coverage**:

- **Journey 1, back-in-stock-only**:
  - An unavailable PDP shows the pill with 3 ring iterations. Opening the panel shows no launcher, no "Not now" and no back button, and the panel header has only the title and the X (DV-001).
  - Type, then close with X: the pill returns as `--idle` with no entry class and no new appearance. Reopen: the draft is preserved, and no new opening is counted.
  - Submit: the button shows loading and is disabled. The confirmation has no "similar products", it auto-closes after 5 s, and the pill stays hidden for that SKU.
- **Journey 2, SA mode**:
  - The launcher is hidden on an unavailable PDP and stays hidden after X.
  - Submit: the confirmation shows "similar products". That button sends only the label and opens the chat. Closing the confirmation with X shows the launcher.
  - With the chat already open on arrival, nothing closes it. Closing it makes the pill enter, which counts the visit's single appearance.
- **Journey 3**:
  - A VTEX IO `?skuId=` change shows or withdraws the pill, with a single appearance across the switches.
  - With the panel open, switching to another unavailable SKU updates the preview and the subscribe payload, and switching to an available one changes nothing.
  - A FastStore variant slug of the same product preserves the panel and the visit. A different product resets both.
  - After a submission, another unavailable SKU brings the pill back, and the subscribed one does not.
- **Reduced motion**: with `matchMedia` mocked to `reduce`, the pill mounts as `--idle`, with no entry, ring or bell classes.
- **Preview** (`src/utils/backInStockPreview.test.ts`): the variation label for intelligent-search, catalog, ld+json and next-data sources, a SKU without variations, a missing image, and a `javascript:` image URL.
- **Contact form** (`src/hooks/useBackInStockContactForm.test.ts`): the DDI from the store country, formatting, validation errors, and the payload with the measurement fields.

**Failure paths covered**:

- `trackStorefrontEvent` is missing, which is a no-op.
- `storefrontEvent:error` fires: it is logged, and the UI is unchanged.
- Subscribe rejects: the confirmation is shown.
- Subscribe hangs: the confirmation appears at 3 s, `back_in_stock_submit_capped` is logged, and a second submit is impossible.
- `evaluateBackInStockOffer` throws: no pill and no appearance.
- Product resolution returns `null` on a FastStore variant change: no pill, and the panel is unchanged.
- `isConnectionClosed` is true in SA mode while the panel is open: the panel renders, with no `AlreadyInUse`.

**Stubbed at the boundary**:

- `@weni/webchat-service` through `test/__mocks__/@weni/webchat-service.js`: `evaluateBackInStockOffer`, `validateBackInStockContact`, `subscribeBackInStock`, `trackStorefrontEvent`, `sendMessage`, `emit` and `on`, plus `storefrontEvent:error`.
- `resolveProductData` and `getSelectedSkuId` from `src/utils/vtex.js`.
- `window.matchMedia`, `history.replaceState` and `pushState` through the real `navigationMonitor`, and Jest fake timers.
- `react-i18next`, through the central mock that resolves `en.json`.

## Rollout and Rollback

- **Order** (the architecture's Delivery Sequence):
  1. `retail-setup` and `agentic-cx` ship steps 1 and 2. `webchat-service` ships step 3. None of these blocks implementing or merging here.
  2. **This repository** (step 4): the pill and its instrumentation (`offer_format=pill`), released as a minor together with or after the product 011 implementation (Settings + orchestration delivering `mainColor` and `position`) (BD-008). The pill does not go to production until steps 1 to 3 are live and the three counts work (FR-036, BD-010). Counting starts on the first pill visit after that deploy. There is no 30-day baseline of the current offer.
- **Staging**: the release is first tagged `X.Y.Z-staging` (the `staging` environment of `create-build-and-release.yaml`), then runs the SC-002 QA script and the events-route check.
- **Release**: tag `X.Y.Z` through `npm version minor`. CI uploads `dist-standalone/webchat.umd.js` to `v3/webchat-latest.umd.js`, so every store gets it on the next page load, with no flag and no partial rollout (FR-030, BD-008). A widget already open keeps the old bundle until reload (FR-031).
- **Rollback**: revert the merge commit on `main` and tag a new patch, and CI overwrites `v3/webchat-latest.umd.js`.
  - **Rolling back the pill** brings the current offer back. Events stop, the SC-001 window loses the days without measurement, and no data is corrupted.
  - Rollback is safe: nothing is persisted on the client, the `init` contract is unchanged, and subscriptions sit in the same backend in the same format.

## Constitution Alignment

| Principle | How this spec complies | Exception + justification |
|-----------|------------------------|---------------------------|
| I. Version Control and Review | Each delivery is its own PR to `main`, with code-owner review and green `Linting on Push` and `Run tests and upload coverage`. | none |
| II. Security and Secrets | No secrets. No new dependency beyond the service peer minor (the bell comes from `@material-symbols/svg-400`, which is already installed). No HTML rendering. Image URLs are restricted to `http(s)`. | none |
| III. Observability | Structured debug events with `skuId` and the session ID. The tracked events carry only the closed attributes. No name, phone or draft in any log or event. No `console.log`. | none |
| IV. Versioned Contracts | The peer bump is treated as a contract change and released as a minor (A). Additive class names, plus a same-signature behavior update to `simulateUnavailableProduct` (B). No removed API. | none |
| V. Specification Traceability | Exactly one product spec, pinned to tag `012-back-in-stock-launcher-v1`, with no redefinition of the what. The architecture document is linked and pinned by tag `012-back-in-stock-launcher/arch-v3`. The inheritance section follows the mandated format. The one contradiction with an inherited requirement (DV-001) is recorded in Divergences, not absorbed silently. | **Departure (DV-001)**: the panel header follows the final Figma, without the bell, at the developer's direction on 2026-12-01. The principle requires the amendment to be raised in the product repository and linked in Divergences. The developer also decided that the amendment will not be opened now, and that DV-001 does not gate merge or release. The divergence is recorded, not silent, but it stays an open departure from Principle V until an amendment exists. |
| VI. Commit Messages | Conventional commits, for example `feat: track back-in-stock offer visits` and `feat: add back-in-stock pill offer`. | none |
| VII. Code as Documentation | English identifiers, with no "BIS" abbreviation in code (`BackInStockPill`, not `BisPill`). Comments only where a constraint is not visible, for example why a returning pill emits no appearance. | none |
| VIII. Type Safety | Every new file is TypeScript (`.ts`/`.tsx`, strict, no `any`). Host-page product data is typed as `unknown` and narrowed in `backInStockPreview.ts`. The event input types mirror the closed contract schema. | **Departure (SHOULD)**: `useConversationStarters.js`, `Widget.jsx` and `BackInStockNotify.jsx` are modified without migrating to TypeScript. Justification: A adds calls to the tracker and two subscribe fields. B takes the offer state out of `useConversationStarters.js` and adds a render switch to `Widget.jsx`, but the variation re-evaluation makes the hook grow (892 to 983 lines). Migrating an 892-line hook in the same PRs would multiply the review surface of releases that go to every store at once. |
| IX. Single Responsibility | Each new file stays under 350 lines. The visit rules live in one pure module. JSX decisions use named booleans (`shouldShowPill`, `shouldHideLauncher`). The offer state moves out of the oversized hook. | `useConversationStarters.js` stays over 350 lines (pre-existing), and Delivery B grows it from 892 to 983 lines with the variation re-evaluation. Splitting product resolution and the offer evaluation out of it is follow-up refactoring. |
| X. Code Style & Formatting | Prettier and ESLint. The offer reducer dispatches through an object map of handlers, not a `switch`. | none |
| XI. Naming Conventions | Components and their folder in PascalCase (`src/components/BackInStock/`). Hooks and utilities in camelCase files. | none |
| XII. Component Architecture | The pill extends `FSButton` through `className`. The X and the submit reuse `Button` and `FSButton`. The bell and close icons go through `Icon`. There are no raw `<button>` elements. | none |
| XIII. Styling, BEM & Design Tokens | The BEM blocks are `weni-back-in-stock-pill`, `weni-back-in-stock-panel` and `weni-back-in-stock-preview`, using tokens from `variables.scss`: `$fs-border-radius-pill` for the pill shape, and spacing and text tokens elsewhere. There are no inline styles; the color comes from `var(--weni-main-color)` in SCSS. Styles stay scoped under `.weni-widget`. The only raw values are decorative ones from the Figma motion sheet (the 12 px entry offset, the 3 px ring width, and the ring scales). | none |
| XIV. State Management | One context (`BackInStockOfferContext`) owns the offer in B. One tracker instance owns the visit counters. Nothing is mirrored in `ConversationStartersContext` or in component state. Chat state stays in `useWeniChat`. | none |
| XV. Async State Correctness | `panelStatus` is a single enum (`form`, `submitting`, `confirmation`), so contradictory states cannot exist. The submit button is disabled while submitting. A failure is surfaced as the mandated confirmation and logged by the service. Measurement is fire-and-forget by contract, and its failures are logged, never silent. | none |
| XVI. API Integration & Data Boundaries | No `fetch` in components. Subscribe and measurement go only through the service. Product data is normalized in `backInStockPreview.ts` before reaching components. | none |
| Testing | Tests are colocated, behavior-first, with Testing Library and user-event. Happy, error, loading, capped and measurement paths are covered. Coverage stays at or above 80% on all four metrics. | none |
| Accessibility | The pill is a `button` with a visible focus ring and its label as its accessible name. The panel is a labelled `section` with an `h2` title. The X has an `aria-label`. Focus moves into the panel on open and back to the pill on close. Fields keep their labels and `role="alert"` errors. Reduced motion turns the animation off. | none |
| Performance | CSS-only animation on `transform` and `opacity`. Measurement runs after the commit, and the service sends it with `keepalive`. No new UI dependency. | none |
| Internationalization | New keys go only to `en.json`. `pt`, `es` and `ro` are left to Crowdin. All text, `aria-label`s and placeholders go through `t()`. | none |
| Changelog Maintenance | The changelog for this repository is produced automatically on GitHub. Each `X.Y.Z` tag triggers `create-build-and-release.yaml`, which creates the GitHub Release with `generate_release_notes: true`. The pill release and its peer-bump follow-up each get their notes from their merged PRs, so the PR titles and descriptions MUST state the user-facing change. | **Departure**: the constitution asks for a `CHANGELOG.md` in Keep a Changelog format (`TODO(CHANGELOG)`). The developer confirmed on 2026-12-01 that this repository's changelog is the automatic, tag-based GitHub release notes, so no `CHANGELOG.md` is created here. |

## Implementation Decisions

- **Coding ahead of the service**: the tracker and the subscribe call are written against the architecture schema `webchat-service-storefront-events` 1.0.0. The test mock and the TypeScript types replicate that schema exactly, and they are handed to the `webchat-service` work as its reference. The runtime `typeof` guard keeps every build safe before the peer bump.
- **One release, pill only**: the architecture's Impact Map expects this repo to measure only the pill. The current offer is not counted (FR-036, BD-010).
- **When the pill counts as on screen**: the pill is mounted. The launcher alone, while the chat is open, does not count.
- **The visit is identified by product**, not by pathname: the account plus the product ID or product group ID. When the identity cannot be read, a pathname change starts a new visit, which is the conservative reading of FR-032.
- **No measurement for simulations or `embedded`**: the debug methods and the merchant preview must not inflate the store's counts.
- **The panel lives outside `Chat`**: it is rendered by `Widget` in the launcher corner, and `isChatOpen` stays `false` while it is open. This keeps `AlreadyInUse`, `ConnectionStatusBanner` and the Identity header away until "similar products", and prevents the service session from persisting an open chat.
- **Pulse trigger**: the pulse plays only when `pillPhase` moves from `hidden` to `entering`, because of a load, a switch to an unavailable variation, or the chat closing after arrival (FR-025). It does not play when the pill was already visible, or when it returns after X.
- **Bell swing count**: the Figma motion table says 2 iterations, while the decision note on the same sheet says "the bell swings 3 times". This spec uses 3, aligned with the ring, and asks Design to confirm. The product spec leaves the rhythm to Design (FR-006), so either value is compliant.
- **Figma notes that predate the 2026-11-12 amendment**: node `71:503` says the pill pulses continuously, and node `71:580` says it comes back pulsing after X. Both are superseded by FR-006 and BD-002 in the pinned spec and are not implemented.
- **Hover**: an `rgba(0, 0, 0, 0.12)` overlay over the dynamic primary color, the shadow going from `0 8px 24px` to `0 10px 28px`, and translateY from 0 to −1 px, over 150 ms with `ease-out`. The fixed `#0155B7` in Figma is the library token for the default blue. It does not apply to a store color.
- **Provisional mobile layout** (pending the Design frames): the pill keeps both the icon and the label at the launcher offset (FR-008), with no auto-hide. At 540 px and below (the existing breakpoint in `Widget.scss`), the panel width is `calc(100vw - 2 * $fs-spacing-3)`, anchored to the bottom corner.
- **No pill in `embedded` mode**: the merchant preview and the onboarding test keep today's behavior (product spec, out of scope).
- **The legacy form stays as a debug path**: `simulateBackInStockPage` keeps opening `BackInStockNotify`, so tools that render the 011 format through it keep working, and the live offer no longer reaches it. That path sends no measurement (FR-036). Removal can be planned for the next major version.
- **Browser matrix for QA**: latest stable Chrome (desktop and Android), Safari (macOS and iOS), Firefox and Edge. The repository declares no `browserslist`, so this matrix is the QA reference for NFR-005 until one exists.
- **Preview of a product without variations**: `variationLabel` is `null`, and the tag sits on the name row. The no-image case shows a neutral placeholder tile. The final treatment comes from Design (FR-014), and the panel always stays submittable.

## Divergences

- **DV-001, panel header without the bell**:
  - **What it contradicts**: FR-011 of the pinned product spec says the header "MUST mostrar o ícone de sino na cor primária, o título fixo e o X". The term "Painel do formulário" and journey 1, scenario 4 say the same.
  - **What this spec does**: it follows the final Figma `BIS/Panel` states (`71:77`, `71:132`, `71:177`, `71:241`, `71:268`), whose header has only the title and the X. The developer decided this on 2026-12-01.
  - **What stays as inherited**: the pill keeps its bell (FR-001 and the Figma `BIS/Pill`). FR-018 keeps painting the pill, the pulse ring and the submit button with the primary color; only the header bell from FR-018's list is gone.
  - **Amendment**: none for now. On 2026-12-01 the developer decided that the amendment will not be opened now, and that DV-001 does not block merge or release. If an amendment is opened later, it removes the bell from FR-011, FR-018, the "Painel do formulário" term and journey 1, scenario 4.
  - **Status**: accepted by developer decision, without an amendment. This departs from Principle V (see Constitution Alignment).
  - **If an amendment is approved later**: re-pin `Pinned version` to the amended commit, and remove this entry.

## Open Questions

None.
