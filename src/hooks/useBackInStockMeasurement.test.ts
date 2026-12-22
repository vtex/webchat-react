import { createElement } from 'react';
import { renderHook } from '@testing-library/react';
import { useBackInStockMeasurement } from './useBackInStockMeasurement';
import { BackInStockMeasurementProvider } from '@/contexts/BackInStockMeasurementContext';
import { useChatContext } from '@/contexts/ChatContext';
import {
  clearConversationStartersLog,
  getConversationStartersLog,
} from '@/utils/conversationStartersLog';

jest.mock('@/contexts/ChatContext', () => ({
  useChatContext: jest.fn(),
}));

function wrapper({ children }) {
  return createElement(BackInStockMeasurementProvider, null, children);
}

function logEntries(phase) {
  return getConversationStartersLog().entries.filter(
    (entry) => entry.phase === phase,
  );
}

function renderMeasurement(contextOverrides = {}) {
  useChatContext.mockReturnValue({
    service,
    config: {},
    isBackInStockOnlyMode: false,
    ...contextOverrides,
  });
  return renderHook(() => useBackInStockMeasurement(), { wrapper }).result
    .current;
}

let service;

describe('useBackInStockMeasurement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearConversationStartersLog();
    service = {
      trackStorefrontEvent: jest.fn(),
      getSessionId: jest.fn(() => 'session-1'),
      on: jest.fn(),
      off: jest.fn(),
    };
  });

  it('sends the visit with the assistant outside back-in-stock-only mode', () => {
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({ offerFormat: 'pill', source: 'pdp' });

    expect(service.trackStorefrontEvent).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'with_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });

  it('sends the visit without the assistant in back-in-stock-only mode', () => {
    const measurement = renderMeasurement({ isBackInStockOnlyMode: true });

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({ offerFormat: 'pill', source: 'pdp' });

    expect(service.trackStorefrontEvent).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'without_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });

  it('drops marks for simulated offers', () => {
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({ offerFormat: 'pill', source: 'manual' });
    measurement.markPanelOpened({ offerFormat: 'pill', source: 'manual' });

    expect(service.trackStorefrontEvent).not.toHaveBeenCalled();
    expect(logEntries('back_in_stock_offer_shown')).toHaveLength(0);
  });

  it('drops marks in embedded mode', () => {
    const measurement = renderMeasurement({ config: { embedded: true } });

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({ offerFormat: 'pill', source: 'pdp' });

    expect(service.trackStorefrontEvent).not.toHaveBeenCalled();
  });

  it('does not throw when the service has no storefront events API', () => {
    service.trackStorefrontEvent = undefined;
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');

    expect(() =>
      measurement.markOfferShown({ offerFormat: 'pill', source: 'pdp' }),
    ).not.toThrow();
  });

  it('logs visit start and end, including the implicit end on another product', () => {
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');
    measurement.startVisit('store:product-1');
    measurement.startVisit('store:product-2');
    measurement.endVisit('not_pdp');
    measurement.endVisit('not_pdp');

    expect(
      logEntries('back_in_stock_visit_started').map(
        (entry) => entry.detail.productIdentity,
      ),
    ).toEqual(['store:product-1', 'store:product-2']);
    expect(
      logEntries('back_in_stock_visit_ended').map(
        (entry) => entry.detail.reason,
      ),
    ).toEqual(['other_product', 'not_pdp']);
  });

  it('logs whether each showing and opening was counted', () => {
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({
      offerFormat: 'pill',
      source: 'pdp',
      skuId: 'sku-1',
    });
    measurement.markOfferShown({
      offerFormat: 'pill',
      source: 'pdp',
      skuId: 'sku-1',
    });
    measurement.markPanelOpened({
      offerFormat: 'pill',
      source: 'pdp',
      skuId: 'sku-1',
    });
    measurement.markPanelOpened({
      offerFormat: 'pill',
      source: 'pdp',
      skuId: 'sku-1',
    });

    const shown = logEntries('back_in_stock_offer_shown');
    expect(shown.map((entry) => entry.detail.counted)).toEqual([true, false]);
    expect(shown[0].detail).toEqual({
      skuId: 'sku-1',
      visitMode: 'with_shopping_assistant',
      offerFormat: 'pill',
      elapsedMs: expect.any(Number),
      counted: true,
      sessionId: 'session-1',
    });

    const opened = logEntries('back_in_stock_panel_opened');
    expect(opened.map((entry) => entry.detail.counted)).toEqual([true, false]);
    expect(opened[0].detail).toEqual({
      skuId: 'sku-1',
      offerFormat: 'pill',
      counted: true,
      sessionId: 'session-1',
    });
  });

  it('omits the session id when the service has none', () => {
    service.getSessionId = jest.fn(() => undefined);
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');

    expect(logEntries('back_in_stock_visit_started')[0].detail).toEqual({
      productIdentity: 'store:product-1',
    });
  });

  it('never sends the session id or the sku to the service', () => {
    const measurement = renderMeasurement();

    measurement.startVisit('store:product-1');
    measurement.markOfferShown({
      offerFormat: 'pill',
      source: 'pdp',
      skuId: 'sku-1',
    });

    const [[input]] = service.trackStorefrontEvent.mock.calls;
    expect(JSON.stringify(input)).not.toMatch(/session-1|sku-1/);
  });
});
