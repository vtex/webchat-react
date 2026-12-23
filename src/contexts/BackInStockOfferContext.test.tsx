import { act, renderHook } from '@testing-library/react';
import {
  BackInStockOfferProvider,
  useBackInStockOffer,
} from './BackInStockOfferContext';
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

jest.mock('@/utils/phoneCountry', () => ({
  readInitialPhoneCountry: () => ({ alpha2: 'BR', ddi: '+55' }),
}));

function offerFor(skuId, overrides = {}) {
  return {
    skuId,
    seller: '1',
    productName: 'Cool Shoe',
    preview: { productName: 'Cool Shoe', variationLabel: null, imageUrl: null },
    source: 'pdp',
    ...overrides,
  };
}

function wrapper({ children }) {
  return (
    <BackInStockMeasurementProvider>
      <BackInStockOfferProvider>{children}</BackInStockOfferProvider>
    </BackInStockMeasurementProvider>
  );
}

function logPhases(phase) {
  return getConversationStartersLog().entries.filter(
    (entry) => entry.phase === phase,
  );
}

let service;
let chatContext;

function renderOffer() {
  return renderHook(
    () => ({
      offer: useBackInStockOffer(),
      tracker: useBackInStockVisitTracker(),
    }),
    { wrapper },
  );
}

describe('BackInStockOfferProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearConversationStartersLog();
    service = {
      trackStorefrontEvent: jest.fn(),
      on: jest.fn(),
      off: jest.fn(),
    };
    chatContext = {
      service,
      config: {},
      isBackInStockOnlyMode: false,
      isChatOpen: false,
    };
    useChatContext.mockImplementation(() => chatContext);
  });

  it('exposes the derived flags of an active offer', () => {
    const { result } = renderOffer();

    act(() => result.current.offer.presentOffer(offerFor('27')));

    expect(result.current.offer.isOfferActive).toBe(true);
    expect(result.current.offer.shouldShowPill).toBe(true);
    expect(result.current.offer.shouldHideLauncher).toBe(true);
    expect(result.current.offer.state.pillPhase).toBe('entering');
  });

  it('counts the pill appearance once per visit, with the pill format', () => {
    const { result } = renderOffer();
    act(() => result.current.tracker.startVisit('mystore:PRODUCT-1'));

    act(() => result.current.offer.presentOffer(offerFor('27')));
    act(() => result.current.offer.withdrawOffer('available'));
    act(() => result.current.offer.presentOffer(offerFor('28')));

    expect(service.trackStorefrontEvent.mock.calls).toEqual([
      [
        {
          name: 'back_in_stock_offer_shown',
          attributes: {
            visitMode: 'with_shopping_assistant',
            offerFormat: 'pill',
          },
        },
      ],
    ]);
  });

  it('counts the panel opening once per appearance', () => {
    const { result } = renderOffer();
    act(() => result.current.tracker.startVisit('mystore:PRODUCT-1'));
    act(() => result.current.offer.presentOffer(offerFor('27')));

    act(() => result.current.offer.openPanel());
    act(() => result.current.offer.closePanel('close'));
    act(() => result.current.offer.openPanel());

    const openings = service.trackStorefrontEvent.mock.calls.filter(
      ([input]) => input.name === 'back_in_stock_panel_opened',
    );
    expect(openings).toHaveLength(1);
  });

  it('sends nothing for a simulated offer', () => {
    const { result } = renderOffer();
    act(() => result.current.tracker.startVisit('mystore:PRODUCT-1'));

    act(() =>
      result.current.offer.presentOffer(offerFor('27', { source: 'manual' })),
    );
    act(() => result.current.offer.openPanel());

    expect(service.trackStorefrontEvent).not.toHaveBeenCalled();
  });

  it('waits for the chat to close before showing the pill', () => {
    chatContext = { ...chatContext, isChatOpen: true };
    const { result, rerender } = renderOffer();
    act(() => result.current.tracker.startVisit('mystore:PRODUCT-1'));

    act(() => result.current.offer.presentOffer(offerFor('27')));
    expect(result.current.offer.shouldShowPill).toBe(false);
    expect(service.trackStorefrontEvent).not.toHaveBeenCalled();

    chatContext = { ...chatContext, isChatOpen: false };
    rerender();

    expect(result.current.offer.state.pillPhase).toBe('entering');
    expect(result.current.offer.shouldShowPill).toBe(true);
    expect(service.trackStorefrontEvent).toHaveBeenCalledTimes(1);
  });

  it('logs withdrawals and navigation resets with the SKU', () => {
    const { result } = renderOffer();

    act(() => result.current.offer.withdrawOffer('available'));
    expect(logPhases('back_in_stock_offer_withdrawn')).toHaveLength(0);

    act(() => result.current.offer.presentOffer(offerFor('27')));
    act(() => result.current.offer.withdrawOffer('unverifiable'));
    act(() => result.current.offer.presentOffer(offerFor('28')));
    act(() => result.current.offer.resetForNavigation());

    expect(
      logPhases('back_in_stock_offer_withdrawn').map((entry) => entry.detail),
    ).toEqual([
      { skuId: '27', reason: 'unverifiable' },
      { skuId: '28', reason: 'navigation' },
    ]);
    expect(result.current.offer.state.offer).toBeNull();
  });

  it('asks to restore the pill focus except when handing over to the chat', () => {
    const { result } = renderOffer();
    act(() => result.current.offer.presentOffer(offerFor('27')));

    act(() => result.current.offer.openPanel());
    act(() => result.current.offer.closePanel('close'));
    expect(result.current.offer.shouldRestorePillFocusRef.current).toBe(true);

    act(() => result.current.offer.openPanel());
    act(() => result.current.offer.closePanel('similar_products'));
    expect(result.current.offer.shouldRestorePillFocusRef.current).toBe(false);

    expect(
      logPhases('back_in_stock_panel_closed').map((entry) => entry.detail),
    ).toEqual([
      { skuId: '27', panelStatus: 'form', by: 'close' },
      { skuId: '27', panelStatus: 'form', by: 'similar_products' },
    ]);
  });

  it('runs the submit and draft actions through the reducer', () => {
    const { result } = renderOffer();
    act(() => result.current.offer.presentOffer(offerFor('27')));
    act(() => result.current.offer.openPanel());

    act(() => result.current.offer.updateDraft({ name: 'Ana' }));
    act(() => result.current.offer.changeDdi('+54', ''));
    act(() =>
      result.current.offer.loadPhoneCountry({ alpha2: 'BR', ddi: '+55' }),
    );
    act(() =>
      result.current.offer.failValidation({ name: false, phone: true }),
    );
    expect(result.current.offer.state.draft).toEqual({
      name: 'Ana',
      ddi: '+54',
      nationalNumber: '',
    });
    expect(result.current.offer.state.fieldErrors.phone).toBe(true);

    act(() => result.current.offer.startSubmit());
    act(() => result.current.offer.settleSubmit());
    expect(result.current.offer.state.panelStatus).toBe('confirmation');
    expect(result.current.offer.isOfferActive).toBe(false);

    act(() => result.current.offer.settlePill());
  });

  it('throws a descriptive error outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useBackInStockOffer())).toThrow(
      'useBackInStockOffer must be used within BackInStockOfferProvider',
    );

    console.error.mockRestore();
  });
});
