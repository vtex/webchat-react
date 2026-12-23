# Quickstart: validating the back-in-stock pill and its measurement

**Feature**: `017-back-in-stock-pill` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

This is a guide for checking that each delivery works end to end. The behaviors are defined in [spec.md](./spec.md), the state in [data-model.md](./data-model.md), and the interfaces in [contracts/back-in-stock-widget.md](./contracts/back-in-stock-widget.md).

## Prerequisites

- Node 20 and `npm install` (this also installs the `.githooks` localization lock).
- For staging QA:
  - one VTEX IO store and one FastStore store with back in stock on;
  - each with one product that has both available and unavailable SKUs;
  - for SA mode, one store with the Shopping Assistant visible, and one with `shoppingAssistantDisabled: true` or a sampled-out session.

## 1. Automated gate (both deliveries)

```bash
npx prettier --write <changed files>
npm run lint
npm run typecheck
npm test -- --coverage
```

**Expected**: zero lint and type errors, and every test green, with all four coverage metrics at or above 80%. The suites that must exist and pass:

- Measurement:
  - `src/utils/backInStockMeasurement.test.ts`: one appearance per visit, none on variation, X return or chat reopen, one opening per appearance, and a new visit after navigating away and back.
  - `src/contexts/BackInStockMeasurementContext.test.tsx` and `src/hooks/useBackInStockMeasurement.test.ts`: `visitMode` mapping, `embedded` and `manual` exclusions, the no-op when `trackStorefrontEvent` is missing, and the `storefrontEvent:error` debug entry.
  - Updated `useConversationStarters.test.js`, `Widget.test.jsx` and `BackInStockNotify.test.jsx`: the FastStore variant slug keeps the visit, the pill counts once, the panel opening counts once, the panel subscribe receives `offerFormat: 'pill'`, and the legacy debug form sends no measurement fields.
- Pill:
  - `backInStockPreview.test.ts` and `BackInStockOfferContext.test.tsx` (every reducer transition in data-model.md).
  - `useBackInStockContactForm.test.ts`: validation, payload with `offerFormat: 'pill'`, the 3 s cap, double-submit guard.
  - `BackInStockPill.test.tsx`, `BackInStockPanel.test.tsx`, `BackInStockProductPreview.test.tsx` and `BackInStockContactFields.test.tsx`.
  - Updated `Widget.test.jsx` and `useConversationStarters.test.js` with the journey 1, 2 and 3 flows.

## 2. Local dev harness (UI only; it never sends measurement)

```bash
npm run dev
```

1. Open the dev page and click **Simulate unavailable product**. The pill enters, pulses 3 times and stops, and no launcher is visible.
2. Click the pill. The panel opens with the title, the X (no bell, DV-001), the preview, the fields and **Notify me**.
3. Type a name, close with X, and reopen. The pill returns static, with no pulse, and the name is still there.
4. Turn on **Emulate CSS prefers-reduced-motion: reduce** in DevTools Rendering and repeat step 1. The pill appears static, with no entry, ring or bell motion.
5. In the console, run `WebChat.getConversationStartersLog()`. The entries show `source` as manual, and no `back_in_stock_offer_shown` entry has `counted: true` (simulations are excluded).

## 3. Staging QA (release candidates `X.Y.Z-staging`)

Load the staging bundle on each store. Run every step on desktop and at a 375 px viewport, in both modes.

### 3.1 Pill measurement

| Step | Expected |
|------|----------|
| Open an unavailable PDP | The pill shows. The debug log has `back_in_stock_offer_shown` with `counted: true`, `offerFormat: 'pill'`, and the correct `visitMode`. |
| Switch variations a few times (and, on FastStore, through variant slugs) | No new `counted: true` appearance. No `back_in_stock_visit_started` for the same product. |
| Open the panel, close with X, and open again | One `back_in_stock_panel_opened` with `counted: true`, and the second has `counted: false`. |
| Navigate to the home page and back to the PDP | A new visit, with one new appearance counted. |
| Open an available PDP, a category, the search and the cart | No appearance entry. |
| After the peer bump: DevTools Network | Exactly one `POST /_v/private/storefront-events` per counted appearance and opening, each answered `202`. The body has only the event name and the two attributes, with no SKU, URL or personal data. `offer_format` is `pill`. |
| Submit the panel | The subscribe request body contains `visit_mode` and `offer_format: "pill"` (after the peer bump). The confirmation appears. |
| Open `WebChat.simulateBackInStockPage()` and submit | No measurement event. The subscribe body has neither `visit_mode` nor `offer_format`. |

### 3.2 The pill (SC-002 script)

| Step | Expected |
|------|----------|
| Load an unavailable PDP (cold load, cache disabled) | The pill appears within 5 s of the load finishing. Record `elapsedMs` from the debug log. It pulses 3 times and stops. No launcher. |
| Visit the home, a category, the search, the cart and an available PDP | No pill, ever (in back-in-stock-only mode, no widget at all). |
| Switch to an available SKU, then back to an unavailable one | The pill leaves within 2 s, then enters within 2 s with 3 pulses. One appearance in total for the visit. |
| Open the panel, type, and switch to another unavailable SKU | The preview shows the new variation. The panel stays open and the text stays. |
| Open the panel and switch to an available SKU | Nothing in the panel changes. |
| Close with X | The pill returns static, the draft is kept, and the launcher is still hidden (SA mode). |
| Submit (back-in-stock-only) | The button shows loading and is disabled. The confirmation appears within 3 s, without "similar products", and closes itself after 5 s. The pill does not return for that SKU. |
| Submit (SA mode) | The confirmation shows "similar products" and stays open. X closes it and the launcher appears. "Similar products" opens the chat with the Identity header, and the sent message is only the label. |
| Open the SA chat first, then navigate to an unavailable PDP | The chat stays open with no pill. Closing the chat makes the pill enter, which counts one appearance. |
| Same PDP in two tabs (SA mode) | Each tab shows the pill and the panel, with no "already in use" screen before "similar products". |
| Throttle to Offline and submit | The confirmation still appears within 3 s. |
| Set `position: 'bottom-left'` in the store's init | The pill and the panel sit in the bottom-left corner, with the same behavior. |
| DevTools Network during the steps above | At most 2 `storefront-events` requests per visit. No extra product request on a VTEX IO variation switch, and at most 1 per FastStore variant navigation. |

Record the measured times and the list of pages checked. That record is the SC-002 evidence.

## 4. Release check

- `npm version minor`, then push the tag. CI uploads `v3/webchat-latest.umd.js`.
- After the release, check one store's debug log and Network tab for the first counted appearance with the expected `offerFormat`.
- **Rollback drill**: revert the merge commit, `npm version patch`, and push the tag. Then confirm that the previous behavior is back on the next page load.
