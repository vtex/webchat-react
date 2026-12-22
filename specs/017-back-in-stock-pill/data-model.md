# Data Model: Back-in-stock pulsing pill and form panel

**Feature**: `017-back-in-stock-pill` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

All state is in memory, per widget instance and per page load. Nothing is persisted. The types below are TypeScript (`strict`). Field names are camelCase inside the widget (Principle XVI). The wire format is owned by `@weni/webchat-service`.

## 1. Measurement

### `VisitMode`, `OfferFormat`, `StorefrontEventName` (`src/types/storefrontEvents.ts`)

These are closed literal unions, copied from the architecture contract `webchat-service-storefront-events` 1.0.0.

| Type | Values | Source in the widget |
|------|--------|----------------------|
| `VisitMode` | `'with_shopping_assistant'`, `'without_shopping_assistant'` | `isBackInStockOnlyMode ? 'without_shopping_assistant' : 'with_shopping_assistant'` (product spec 011 FR-011) |
| `OfferFormat` | `'pill'` | `'pill'` for the pill and the panel. The current offer is not counted (FR-036). |
| `StorefrontEventName` | `'back_in_stock_offer_shown'`, `'back_in_stock_panel_opened'` | The tracker |

`TrackStorefrontEventInput = { name: StorefrontEventName; attributes: { visitMode: VisitMode; offerFormat: OfferFormat } }`. No other key is allowed (FR-035).

`StorefrontEventErrorPayload = { code: 'VALIDATION' | 'HTTP' | 'NETWORK' | 'TIMEOUT'; eventName: string; status?: number; attempt: number }`.

`SubscribeBackInStockMeasurementFields = { visitMode?: VisitMode; offerFormat?: OfferFormat }`, added to today's subscribe input.

### `BackInStockVisit` (internal to `createBackInStockVisitTracker`)

| Field | Type | Rule |
|-------|------|------|
| `identity` | `string \| null` | `${account}:${normalized.productId}`, or `${account}:${pathname}` when there is no product ID. `null` means no visit. |
| `hasCountedAppearance` | `boolean` | Set by the first `markOfferShown` in the visit. |
| `hasCountedPanelOpen` | `boolean` | Set by the first `markPanelOpened` after an appearance. |

**Operations and transitions**:

| Operation | Precondition | Effect | Emits |
|-----------|--------------|--------|-------|
| `startVisit(identity)` | `identity !== current.identity` | A new visit, with both flags `false` | — |
| `startVisit(identity)` | `identity === current.identity` | No-op (variation switch, FastStore variant slug) | — |
| `endVisit(reason)` | any | `identity = null`, both flags `false` | — |
| `markOfferShown(attrs)` | a visit exists and `!hasCountedAppearance` | `hasCountedAppearance = true` | `back_in_stock_offer_shown` |
| `markOfferShown(attrs)` | otherwise | none | — (debug log `counted: false`) |
| `markPanelOpened(attrs)` | a visit exists, `hasCountedAppearance`, and `!hasCountedPanelOpen` | `hasCountedPanelOpen = true` | `back_in_stock_panel_opened` |
| `markPanelOpened(attrs)` | otherwise | none | — (debug log `counted: false`) |

**Validation rules**:

- The hook drops every mark when `config.embedded` is set or the offer source is `'manual'` (simulations).
- `track` is called only if `typeof service.trackStorefrontEvent === 'function'`.

## 2. Offer state (Delivery B, `BackInStockOfferContext`)

### `BackInStockPreview` (`buildBackInStockPreview(rawProduct, source, skuId)`)

| Field | Type | Rule |
|-------|------|------|
| `productName` | `string` | The normalized product name, rendered as text and clamped to 2 lines by CSS. |
| `variationLabel` | `string \| null` | The SKU's `variations[].values` joined with ` · `. Otherwise the SKU `name`, when it differs from `productName`. Otherwise `null`. |
| `imageUrl` | `string \| null` | The first SKU image, then the product image. Only `http:`/`https:` are kept; anything else is `null`. |

### `BackInStockOffer`

| Field | Type | Rule |
|-------|------|------|
| `skuId` | `string` | The subscription variation: the last unavailable SKU selected (product spec 011 FR-014). |
| `seller` | `string` | From `evaluateBackInStockOffer`. |
| `productName` | `string` | — |
| `preview` | `BackInStockPreview` | Rebuilt when `skuId` changes. |
| `source` | `'pdp' \| 'manual'` | `'manual'` for simulations, which are excluded from measurement. |

### `BackInStockDraft`

| Field | Type | Rule |
|-------|------|------|
| `name` | `string` | Personal data, held in memory only. Kept across X and variation switches, and cleared on navigation or reload (FR-019). |
| `ddi` | `string` | Initialized from `readInitialPhoneCountry()`, then the store country (`loadStoreCountryAlpha3`) unless edited. |
| `nationalNumber` | `string` | Formatted as typed (`formatNationalNumber`). |

### `BackInStockOfferState`

| Field | Type | Initial |
|-------|------|---------|
| `offer` | `BackInStockOffer \| null` | `null` |
| `pillPhase` | `'hidden' \| 'entering' \| 'idle'` | `'hidden'` |
| `isPanelOpen` | `boolean` | `false` |
| `panelStatus` | `'form' \| 'submitting' \| 'confirmation'` | `'form'` |
| `draft` | `BackInStockDraft` | empty, with the initial DDI |
| `fieldErrors` | `{ name: boolean; phone: boolean }` | both `false` |
| `subscribedSkuIds` | `ReadonlySet<string>` | empty |

**Derived values** (selectors, not state):

- `isOfferActive = offer !== null && !subscribedSkuIds.has(offer.skuId)`
- `shouldShowPill = isOfferActive && !isPanelOpen && !isChatOpen`
- `shouldHideLauncher = isOfferActive || isPanelOpen`

### Reducer actions (an object map of handlers)

| Action | Payload | Transition |
|--------|---------|------------|
| `offerPresented` | `{ offer, isChatOpen }` | Sets `offer`. If `pillPhase === 'hidden'`, the chat and the panel are closed, and `offer.skuId` is not in `subscribedSkuIds`, `pillPhase = 'entering'`. A subscribed SKU stays `hidden` (FR-024). If the pill is already visible, only `offer` and `preview` update. If the panel is open, only `offer.skuId` and `preview` update (FR-013). |
| `offerWithdrawn` | `{ reason }` | If the panel is closed: `offer = null`, `pillPhase = 'hidden'`. If the panel is open: no change (FR-013). |
| `chatClosed` | — | If `isOfferActive` and `pillPhase === 'hidden'`, `pillPhase = 'entering'` (FR-025). |
| `pillSettled` | — | `entering → idle` |
| `panelOpened` | — | `isPanelOpen = true`, `panelStatus = 'form'` unless it is already `confirmation` |
| `panelClosed` | `{ by: 'close' \| 'auto' \| 'similar_products' }` | `isPanelOpen = false`. If `isOfferActive`: `pillPhase = 'idle'` (no animation, FR-006). Otherwise `pillPhase = 'hidden'`. After a confirmation, `panelStatus` resets to `'form'`. |
| `draftChanged` | `Partial<BackInStockDraft>` | Merges into `draft`, and clears the matching `fieldErrors`. |
| `validationFailed` | `{ name, phone }` | Sets `fieldErrors`. `panelStatus` stays `'form'`. |
| `submitStarted` | — | `form → submitting` (ignored if it is not `form`, which guards double submits) |
| `submitSettled` | `{ capped }` | `submitting → confirmation`, and `subscribedSkuIds.add(offer.skuId)`. Ignored unless it is `submitting`. |
| `navigationReset` | — | Back to the initial state. The draft and the subscribed set are discarded (FR-019, FR-024). |

### State diagram: pill

```text
hidden ──offerPresented (chat closed, panel closed)──▶ entering ──pillSettled──▶ idle
  ▲  ▲                                                     │                    │
  │  └──────────────chatClosed (offer active)──────────────┘                    │
  │                                                                             │
  │                          panelOpened (pill unmounts, phase kept)            │
  │                          panelClosed + active offer ───────────────────────▶ idle (no animation)
  └──offerWithdrawn / panelClosed + inactive offer / navigationReset ◀──────────┘
```

Reduced motion: `entering` is never rendered. The component dispatches `pillSettled` right after mount, so the visible state is always `idle`.

### State diagram: panel

```text
closed ──panelOpened──▶ form ──submitStarted──▶ submitting ──submitSettled──▶ confirmation
                         ▲  └──validationFailed──┘                                │
                         │                                                        │
                         └──────────────panelClosed (any) ◀───────────────────────┘
                                   (back-in-stock-only: auto after 5 s, or X;
                                    SA mode: X, or "similar products")
```

## 3. Relationships

- `BackInStockOfferContext` calls `useBackInStockMeasurement()`. When the pill first mounts in a visit, it calls `markOfferShown({ offerFormat: 'pill' })`, and on `panelOpened` it calls `markPanelOpened({ offerFormat: 'pill' })`.
- `useConversationStarters.js` calls `startVisit` and `endVisit`, and `offerPresented`, `offerWithdrawn` and `navigationReset`. The pill appearance and panel opening are marked by `BackInStockOfferContext`.
- `useBackInStockContactForm` reads `draft`, `fieldErrors`, `panelStatus` and `offer`, and calls `service.validateBackInStockContact` and `service.subscribeBackInStock({ ...today, visitMode, offerFormat: 'pill' })`.
