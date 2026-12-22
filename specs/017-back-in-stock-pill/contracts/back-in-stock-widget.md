# Contracts: Back-in-stock pulsing pill and form panel

**Feature**: `017-back-in-stock-pill` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

This file lists the interfaces this repository consumes or exposes. Cross-repository wire formats are owned by the architecture document (`83c42aa`, arch-v3) and are not redefined here; this repository consumes only the library API.

## 1. Consumed: `@weni/webchat-service` storefront events API (architecture contract 1.0.0)

Source: `specs/012-back-in-stock-launcher/contracts/messages/webchat-service-storefront-events.schema.json` at `83c42aa`. This repository mirrors it in `src/types/storefrontEvents.ts` and in `test/__mocks__/@weni/webchat-service.js`.

```ts
type VisitMode = 'with_shopping_assistant' | 'without_shopping_assistant';
type OfferFormat = 'pill';
type StorefrontEventName = 'back_in_stock_offer_shown' | 'back_in_stock_panel_opened';

interface TrackStorefrontEventInput {
  name: StorefrontEventName;
  attributes: { visitMode: VisitMode; offerFormat: OfferFormat };
}

interface StorefrontEventErrorPayload {
  code: 'VALIDATION' | 'HTTP' | 'NETWORK' | 'TIMEOUT';
  eventName: string;
  status?: number;
  attempt: number;
}

interface SubscribeBackInStockMeasurementFields {
  visitMode?: VisitMode;
  offerFormat?: OfferFormat;
}

// On the service instance
trackStorefrontEvent(input: TrackStorefrontEventInput): void; // never throws
on('storefrontEvent:error', (payload: StorefrontEventErrorPayload) => void): void;
subscribeBackInStock(input: ExistingSubscribeInput & SubscribeBackInStockMeasurementFields): Promise<unknown>;
```

**Usage rules in this repository**:

- `trackStorefrontEvent` is called only from `useBackInStockMeasurement`, and only when `typeof service.trackStorefrontEvent === 'function'`.
- It is called at most once per visit for `back_in_stock_offer_shown`, and at most once per appearance for `back_in_stock_panel_opened` (FR-032, FR-033).
- It is never called for `embedded` or simulated (`source: 'manual'`) offers.
- `attributes` never contains anything other than `visitMode` and `offerFormat`.
- `subscribeBackInStock` receives `visitMode` and `offerFormat: 'pill'` from `useBackInStockContactForm`. The legacy debug form `BackInStockNotify` sends neither field. The existing fields are unchanged: `name`, `phone`, `skuId`, `seller`, `salesChannel`, `storeLocales`, `language`.

**Mock (`test/__mocks__/@weni/webchat-service.js`)**: `trackStorefrontEvent = jest.fn()`. `storefrontEvent:error` is triggered through the mock's existing `emit`.

## 2. Exposed inside the package: contexts and hooks

### `BackInStockMeasurementContext` / `useBackInStockMeasurement()`

```ts
interface BackInStockMeasurement {
  startVisit(identity: string): void;
  endVisit(reason: 'navigation' | 'not_pdp' | 'other_product'): void;
  markOfferShown(input: { offerFormat: OfferFormat; source: 'pdp' | 'manual'; skuId: string }): void;
  markPanelOpened(input: { offerFormat: OfferFormat; source: 'pdp' | 'manual'; skuId: string }): void;
}
```

`visitMode` is derived inside the hook from `isBackInStockOnlyMode`. `skuId` is used only in the local debug log.

### `BackInStockOfferContext` / `useBackInStockOffer()` (Delivery B)

```ts
interface BackInStockOfferApi {
  state: BackInStockOfferState;        // see data-model.md
  isOfferActive: boolean;
  shouldShowPill: boolean;
  shouldHideLauncher: boolean;
  presentOffer(offer: BackInStockOffer): void;
  withdrawOffer(reason: 'available' | 'unverifiable' | 'subscribed'): void;
  resetForNavigation(): void;
  openPanel(): void;
  closePanel(by: 'close' | 'auto' | 'similar_products'): void;
  settlePill(): void;
  updateDraft(changes: Partial<BackInStockDraft>): void;
  pillRef: React.RefObject<HTMLButtonElement>;
}
```

## 3. Exposed inside the package: components (Delivery B)

| Component | Props | Notes |
|-----------|-------|-------|
| `BackInStockPill` | `onOpen: () => void` | Reads the phase from the context. Renders `FSButton` with `className="weni-back-in-stock-pill weni-back-in-stock-pill--{phase}"`, the `notifications` icon and `t('back_in_stock.pill_label')`. |
| `BackInStockPanel` | `onSimilarProducts: () => void` | Reads the state from the context. The header has the `h2` title and the close `Button` only (DV-001). Includes the preview, description, fields and submit, or the confirmation. |
| `BackInStockProductPreview` | `productName: string`, `variationLabel: string \| null`, `imageUrl: string \| null` | Purely presentational. The image has `alt=""` (decorative; the name is text next to it). |
| `BackInStockContactFields` | `draft`, `fieldErrors`, `onDraftChange`, `isDisabled: boolean` | Markup equivalent to today's form fields and errors (`role="alert"`, `aria-invalid`, `aria-describedby`). |

## 4. Exposed publicly: CSS classes (BEM, scoped under `.weni-widget`; additive, minor)

| Block | Elements | Modifiers |
|-------|----------|-----------|
| `weni-back-in-stock-pill` | `__icon`, `__label` | `--entering`, `--idle` |
| `weni-back-in-stock-panel` | `__header`, `__title`, `__close`, `__content`, `__description`, `__actions` | `--confirmation`, `--bottom-left`, `--bottom-right` |
| `weni-back-in-stock-preview` | `__thumbnail`, `__info`, `__name`, `__variation-row`, `__variation`, `__tag` | `--no-image` |

No existing class is removed or renamed. On an unavailable PDP in Delivery B, `weni-launcher` and the back-in-stock `weni-starters-compact` chip are not rendered.

## 5. Exposed publicly: `window.WebChat` (Delivery B)

| Method | Before | After | SemVer |
|--------|--------|-------|--------|
| `simulateUnavailableProduct(productName?)` | Shows the compact chip | Shows the pill. No measurement. | minor (behavior, same signature) |
| `simulateBackInStockPage(product?)` | Opens the in-chat form | Unchanged. No measurement. | none |

## 6. i18n keys (source `src/i18n/locales/en.json` only; Crowdin owns the other locales)

| Key | English source (placeholder until the Design copy, FR-004) | Delivery |
|-----|-------------------------------------------------------------|----------|
| `back_in_stock.pill_label` | `Notify me when it's back` | B |
| `back_in_stock.panel_title` | `Get notified when it's back` | B |
| `back_in_stock.panel_description` | `We'll message you on WhatsApp when it's back in stock.` | B |
| `back_in_stock.sold_out` | `Sold out` | B |
| `back_in_stock.close_panel` | `Close` | B |

Reused keys: `name_label`, `ddi_label`, `whatsapp_label`, `name_required`, `invalid_phone`, `notify_me`, `success_title`, `wait_prompt`, `show_similar_products`.

## 7. Debug log entries (`recordConversationStarterEvent`, local to the browser)

| Event | Payload | Delivery |
|-------|---------|----------|
| `back_in_stock_visit_started` | `{ productIdentity }` | A |
| `back_in_stock_visit_ended` | `{ reason }` | A |
| `back_in_stock_offer_shown` | `{ skuId, visitMode, offerFormat, elapsedMs, counted }` | A |
| `back_in_stock_panel_opened` | `{ skuId, offerFormat, counted }` | A |
| `back_in_stock_track_error` | `{ code, eventName, status, attempt }` | A |
| `back_in_stock_offer_withdrawn` | `{ skuId, reason }` | B |
| `back_in_stock_variation_changed` | `{ fromSkuId, toSkuId, panelOpen }` | B |
| `back_in_stock_panel_closed` | `{ skuId, panelStatus, by }` | B |
| `back_in_stock_submit_capped` | `{ skuId }` | B |

All entries also carry `sessionId` when `service.getSessionId?.()` returns one. It never goes into tracked events (FR-035).

No entry contains the name, phone, DDI or draft (Principle III).
