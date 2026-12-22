import { render, renderHook } from '@testing-library/react';
import {
  BackInStockMeasurementProvider,
  useBackInStockVisitTracker,
} from './BackInStockMeasurementContext';
import { useChatContext } from '@/contexts/ChatContext';
import {
  clearConversationStartersLog,
  getConversationStartersLog,
} from '@/utils/conversationStartersLog';

jest.mock('@/contexts/ChatContext', () => ({
  useChatContext: jest.fn(),
}));

function buildService(overrides = {}) {
  const listeners = {};
  return {
    listeners,
    trackStorefrontEvent: jest.fn(),
    getSessionId: jest.fn(() => 'session-1'),
    on: jest.fn((event, callback) => {
      listeners[event] = callback;
    }),
    off: jest.fn((event) => {
      delete listeners[event];
    }),
    ...overrides,
  };
}

function wrapper({ children }) {
  return (
    <BackInStockMeasurementProvider>{children}</BackInStockMeasurementProvider>
  );
}

const offerShownPill = {
  visitMode: 'with_shopping_assistant',
  offerFormat: 'pill',
};

describe('BackInStockMeasurementProvider', () => {
  let service;

  beforeEach(() => {
    jest.clearAllMocks();
    clearConversationStartersLog();
    service = buildService();
    useChatContext.mockReturnValue({ service });
  });

  it('keeps one tracker instance across re-renders', () => {
    const { result, rerender } = renderHook(
      () => useBackInStockVisitTracker(),
      { wrapper },
    );
    const firstTracker = result.current;

    rerender();

    expect(result.current).toBe(firstTracker);
  });

  it('isolates the trackers of two providers', () => {
    const first = renderHook(() => useBackInStockVisitTracker(), { wrapper });
    const second = renderHook(() => useBackInStockVisitTracker(), {
      wrapper,
    });

    first.result.current.startVisit('store:product-1');

    expect(first.result.current.getVisitIdentity()).toBe('store:product-1');
    expect(second.result.current.getVisitIdentity()).toBeNull();
  });

  it('forwards tracked events to the service', () => {
    const { result } = renderHook(() => useBackInStockVisitTracker(), {
      wrapper,
    });

    result.current.startVisit('store:product-1');
    result.current.markOfferShown(offerShownPill);

    expect(service.trackStorefrontEvent).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: offerShownPill,
    });
  });

  it('does nothing when the service has no storefront events API', () => {
    service = buildService({ trackStorefrontEvent: undefined });
    useChatContext.mockReturnValue({ service });
    const { result } = renderHook(() => useBackInStockVisitTracker(), {
      wrapper,
    });

    result.current.startVisit('store:product-1');

    expect(() => result.current.markOfferShown(offerShownPill)).not.toThrow();
  });

  it('mirrors storefrontEvent:error into the debug log', () => {
    render(
      <BackInStockMeasurementProvider>{null}</BackInStockMeasurementProvider>,
    );

    service.listeners['storefrontEvent:error']({
      code: 'HTTP',
      eventName: 'back_in_stock_offer_shown',
      status: 503,
      attempt: 2,
    });

    const entry = getConversationStartersLog().entries.find(
      ({ phase }) => phase === 'back_in_stock_track_error',
    );
    expect(entry.level).toBe('warn');
    expect(entry.detail).toEqual({
      code: 'HTTP',
      eventName: 'back_in_stock_offer_shown',
      status: 503,
      attempt: 2,
      sessionId: 'session-1',
    });
  });

  it('stops listening to storefrontEvent:error on unmount', () => {
    const { unmount } = render(
      <BackInStockMeasurementProvider>{null}</BackInStockMeasurementProvider>,
    );

    unmount();

    expect(service.off).toHaveBeenCalledWith(
      'storefrontEvent:error',
      expect.any(Function),
    );
  });

  it('throws a descriptive error outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useBackInStockVisitTracker())).toThrow(
      'useBackInStockVisitTracker must be used within BackInStockMeasurementProvider',
    );

    console.error.mockRestore();
  });
});
