# Research: Back-in-stock pulsing pill and form panel

**Feature**: `017-back-in-stock-pill` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

The Technical Context has no open `NEEDS CLARIFICATION`. This document records the decisions taken to turn the spec into an executable design. Each one is based on the current code (paths named), the pinned product spec (`251cb6a`, tag `012-back-in-stock-launcher-v1`) or the architecture document (`83c42aa`, tag `012-back-in-stock-launcher/arch-v3`).

## R1. Visit identity and boundary (FR-032)

- **Decision**: a visit is keyed by `account + normalized.productId`.
  - `normalizeForContext` already exposes `productId`. For FastStore (`next-data`) it is `isVariantOf.productGroupID`, which is shared by every variant. For intelligent-search and catalog it is the product ID. For ld+json it is `productID`, falling back to `sku` (`src/utils/vtex.js`, lines 401 and 472).
  - A visit starts when `detectAndFetchPdp` resolves an identity different from the current visit's.
  - It ends in `applyNavigationChange` when the new pathname is not a PDP, or resolves to a different identity.
  - With no identity (an empty `productId`), the pathname is the key, which is the conservative fallback.
- **Rationale**:
  - FR-032 forbids counting a variation switch as a new appearance. On FastStore a variant switch is a pathname change, so the pathname alone would over-count.
  - "Navegação até ela" makes leaving and coming back a new visit, which ending on navigation captures.
- **Alternatives considered**:
  - Keying by pathname: it over-counts FastStore variants.
  - Keying by a `sessionStorage` visit ID: it persists state for no benefit and contradicts "nothing persisted".
  - Keying by SKU: it counts every variation.

## R2. Where the visit tracker lives

- **Decision**: `src/contexts/BackInStockMeasurementContext.tsx` creates one tracker per widget instance, with `useRef` and `createBackInStockVisitTracker`. `src/hooks/useBackInStockMeasurement.ts` reads it and adds `visitMode`, the exclusions and the error logging. The provider sits between `ChatProvider` (it needs `service`, `isBackInStockOnlyMode` and `config.embedded`) and the starters and offer providers.
- **Rationale**: `useConversationStarters.js` (Delivery A), `Widget.jsx` (bubble appearance), `BackInStockNotify.jsx` (bubble opening) and, in Delivery B, `BackInStockOfferContext` all mark the same visit. Principle XIV requires one owner, which a context gives without prop drilling.
- **Alternatives considered**:
  - A module-level singleton: it breaks multiple widget instances and tests.
  - State inside `useConversationStarters.js`: it grows an oversized file, and the offer context could not reach it in B.

## R3. When the bubble counts as on screen (Delivery A)

- **Decision**: the appearance is marked in `Widget.jsx` from a `useEffect` keyed on `isBackInStockChipOnScreen = isBackInStockNotify && shouldShowCompactStarters && !isChatOpen && !isHiding`.
  - The opening is marked when `currentPage.view === 'back-in-stock-notify'` becomes the current page because of the live offer, through `openBackInStockPage` from `handleBackInStockClick` or the open effect.
  - The simulate handler does not mark it, because it sets `source = 'manual'` and the hook skips manual sources.
- **Rationale**:
  - FR-032 says the offer "esteve na tela pelo menos uma vez". The chip is the offer, and the launcher alone is always on screen in SA mode, so it cannot be the signal.
  - The mobile 5 s auto-hide still counts once, because the chip was on screen.
- **Alternatives considered**:
  - An `IntersectionObserver` on the chip: it adds complexity, the chip is fixed-position and always in the viewport when rendered, and jsdom needs a mock.
  - Marking at `showBackInStockNotify`: it counts when the chat is open and the chip is not visible.

## R4. Variation detection

- **Decision**:
  - **VTEX IO**: `applyNavigationChange` keeps its pathname early-return for starters, but first compares `getSelectedSkuId()` with the last evaluated SKU when the pathname is unchanged. The existing monitor already fires on `replaceState` (`?skuId=`), debounced 300 ms with a 200 ms settle.
  - **FastStore**: a pathname change still resolves the product. If the resolved identity equals the current visit's, it is handled as a variation (no reset of offer, panel, draft or visit). `extractFromNextData(slug)` returns `null` after a client navigation (stale `__NEXT_DATA__` for another slug), so `resolveProductData` falls back to intelligent-search, which returns every SKU with availability. Later switches are then evaluated on that cached product.
- **Rationale**:
  - The existing monitor and resolver already cover both platforms. Only the decision layer changes.
  - On VTEX IO the cached product (intelligent-search or catalog `items[]`) already has every SKU's `AvailableQuantity`, so no request is needed (Peak Load).
- **Alternatives considered**:
  - Listening to VTEX pixel events (`vtex:productView`): they are not reliably emitted on SKU change across stores.
  - A `MutationObserver` on the SKU selector: it is fragile across themes.

## R5. Availability that cannot be verified for a cached SKU

- **Decision**: before calling `evaluateBackInStockOffer` for a new SKU, check that the cached `normalized.items` contains that `itemId` with a non-empty `sellers` array. If not (the next-data case: only the current variant carries an offer), resolve the product again once. If it still cannot be verified, withdraw the pill (FR-009) and leave an open panel unchanged (FR-013).
- **Rationale**: FR-009 forbids showing the pill without verified availability. The single re-resolution keeps the worst case at 500 ms debounce plus one request, within NFR-002.
- **Alternatives considered**: always re-resolving, which costs a request per switch on VTEX IO for nothing.

## R6. Pill motion implementation

- **Decision**: CSS keyframes only, in `BackInStockPill.scss`.
  - `weni-back-in-stock-pill-enter`: 420 ms, `cubic-bezier(.2, .8, .2, 1)`, opacity 0 → 1, translateY 12 px → 0, scale .96 → 1.
  - `weni-back-in-stock-pill-ring`, on a `::after` ring: 1600 ms `ease-out`, 500 ms delay, 3 iterations, scale 1 → 1.18 and opacity .55 → 0 over 0–70% of the cycle.
  - `weni-back-in-stock-pill-bell`, on the icon: 900 ms `ease-in-out`, 600 ms delay, 3 iterations, rotate 0 → −14° → 12° → −8° → 4° → 0° with origin 50% 15%.
  - The modifiers `--entering` and `--idle` select the keyframes. `onAnimationEnd`, filtered on `animationName` of the ring and its last iteration, dispatches `pillSettled`.
  - Under reduced motion, `usePrefersReducedMotion()` mounts `--idle` directly, and a `@media (prefers-reduced-motion: reduce)` block also removes the animations as a second guard.
- **Rationale**:
  - The Figma motion sheet `74:4063` gives the exact values.
  - Compositor-only properties satisfy NFR-004, and there is no new dependency (Performance).
  - Settling on `animationend` instead of a timer means no timer lives past `idle`.
- **Alternatives considered**: Web Animations API or a JS library (more code and timers), or `requestAnimationFrame` (main-thread work). The bell's 2 vs 3 iterations is settled at 3 (spec Implementation Decisions), and Design is asked to confirm.

## R7. Hover with a dynamic primary color

- **Decision**: a `::before` overlay with `background: rgba(0, 0, 0, .12)` at `opacity: 0`, turning to `1` on `:hover`. The shadow goes from `0 8px 24px` to `0 10px 28px` and translateY from 0 to −1 px, over 150 ms `ease-out`. The background stays `var(--weni-main-color)`. `:focus-visible` gets a 2 px outline offset in the main color.
- **Rationale**: Figma's `#0155B7` is the hover token for the default blue and cannot follow a store color. `color-mix()` is unused in the codebase and narrows browser support (NFR-005).
- **Alternatives considered**: `filter: brightness(.9)`, which also dims the label and icon, or a precomputed hover color in JS, which would need an inline style (Principle XIII).

## R8. Submit with a 3 s confirmation cap (FR-020)

- **Decision**: `useBackInStockContactForm.submit()` dispatches `submitStarted`, then `Promise.race([subscribe.catch(noop), delay(3000)])`, then `submitSettled({ capped })`.
  - The subscribe promise keeps running after the cap. Its later resolution or rejection is ignored by the reducer, because the status is already `confirmation`.
  - The timer is cleared when the request settles first, and on unmount.
- **Rationale**: the service uses a 10 s timeout and 2 retries (`BACK_IN_STOCK_TIMEOUT_MS: 1e4`, `MAX_RETRIES: 2`), so waiting can exceed 30 s. The service's in-flight deduplication by `sku_id:phone` makes a later resubmission safe.
- **Alternatives considered**: aborting the request at 3 s, which loses subscriptions that would succeed; or passing `backInStock.timeoutMs: 3000` to the service, which is global, kills the retries, and changes behavior for the legacy form.

## R9. Measurement types before the service exists

- **Decision**: `src/types/storefrontEvents.ts` declares, exactly as the architecture schema 1.0.0:
  - `VisitMode = 'with_shopping_assistant' | 'without_shopping_assistant'`;
  - `OfferFormat = 'pill'`;
  - `StorefrontEventName = 'back_in_stock_offer_shown' | 'back_in_stock_panel_opened'`;
  - `TrackStorefrontEventInput`, `StorefrontEventErrorPayload` and `SubscribeBackInStockMeasurementFields`.

  The hook calls `service.trackStorefrontEvent` only when `typeof service.trackStorefrontEvent === 'function'`. The mock exposes `trackStorefrontEvent = jest.fn()`.
- **Rationale**: the developer decided that the `webchat-service` work follows this repository. Closed literal types make any extra field a compile error, which enforces FR-035 at build time.
- **Alternatives considered**: importing types from the service package (they do not exist yet), or vendoring the JSON schema and validating at runtime (bundle weight for no runtime gain).

## R10. Rendering the panel outside `Chat`

- **Decision**: `Widget.jsx` renders `BackInStockPanel` as a sibling of `Chat`, in the launcher corner, while `isPanelOpen`. `isChatOpen` stays `false`.
  - "Similar products" dispatches `panelClosed({ by: 'similar_products' })`, then calls `clearPageHistory()`, `setIsChatOpen(true)` and `sendMessage(label)`.
  - Because the SKU is already subscribed and the offer inactive, the chat open effect does not push `back-in-stock-notify`: `pendingBackInStockRef` and `isBackInStockNotifyRef` are gone for the live offer in B.
- **Rationale**: `ChatContent` returns `AlreadyInUse` before any page (FR-026), the header shows the Identity (FR-011), and an open chat would be persisted in the service session.
- **Alternatives considered**: a new page view inside `Chat`, rejected in the spec.

## R11. Focus and accessibility

- **Decision**:
  - When the panel opens, focus moves to the `h2` title (`tabIndex={-1}`, focused in a layout effect).
  - When it closes by X or auto-close, focus returns to the pill if it re-renders, otherwise to `document.body`. The pill's ref is held in the context.
  - The X is `Button` with `icon="close"` and `aria-label={t('back_in_stock.close_panel')}`.
  - The panel `section` has `aria-labelledby` pointing at the title.
  - The fields reuse today's label and `role="alert"` pattern.
- **Rationale**: Accessibility article (keyboard, visible focus, labels), and the product spec: "a pílula, como a bolinha; o painel, como o formulário de hoje".
- **Alternatives considered**: a modal `dialog` with a focus trap. The panel is non-modal, like today's form, and trapping focus on a storefront would block the page.

## R12. Provisional mobile layout

- **Decision**:
  - At `max-width: 540px` (the existing `Widget.scss` breakpoint), the panel width is `calc(100vw - 2 * #{$fs-spacing-3})`, anchored bottom with the same side margin as the launcher.
  - The pill keeps the icon and label, with `max-width: calc(100vw - 2 * #{$fs-spacing-3})` and `text-overflow: ellipsis` as the last resort for the longest locale.
  - No auto-hide (FR-008).
- **Rationale**: there are no Design mobile frames yet (a spec dependency). This keeps FR-008 and fits 320 px screens.
- **Alternatives considered**: the full-screen sheet used by the chat on mobile, which over-delivers relative to the 400 px desktop panel and hides the PDP.
