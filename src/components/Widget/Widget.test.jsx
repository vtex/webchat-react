import { render, screen, act, fireEvent } from '@testing-library/react';
import Widget from './Widget';
import WeniWebchatService from '@weni/webchat-service';
import { PANEL_AUTO_CLOSE_MS } from '@/components/BackInStock/BackInStockPanel';

function latestService() {
  return globalThis.__webchatServiceLatest;
}

const mockStarters = {
  questions: [],
  isCompactVisible: false,
  isHiding: false,
  isLoading: false,
  hasShownCompactStarters: false,
  handleCompactStarterClick: jest.fn(),
  clearStarters: jest.fn(),
  isOptInBalloonVisible: false,
  couponPercent: null,
  handleWhatsappOffersClick: jest.fn(),
  dismissWhatsappOffersBalloon: jest.fn(),
};

const mockBackInStock = { visitIdentity: null, offer: null };

// Stands in for useConversationStarters, which starts the visit and presents
// the offer once the product page resolves.
jest.mock('@/contexts/ConversationStartersContext', () => {
  const { useEffect } = jest.requireActual('react');
  const { useBackInStockMeasurement } = jest.requireActual(
    '@/hooks/useBackInStockMeasurement',
  );
  const { useBackInStockOffer } = jest.requireActual(
    '@/contexts/BackInStockOfferContext',
  );
  return {
    ConversationStartersProvider: ({ children }) => {
      const measurement = useBackInStockMeasurement();
      const { presentOffer } = useBackInStockOffer();
      useEffect(() => {
        if (mockBackInStock.visitIdentity) {
          measurement.startVisit(mockBackInStock.visitIdentity);
        }
        if (mockBackInStock.offer) presentOffer(mockBackInStock.offer);
      }, []);
      return children;
    },
    useConversationStarters: () => mockStarters,
  };
});

jest.mock('@/utils/phoneCountry', () => ({
  ...jest.requireActual('@/utils/phoneCountry'),
  readInitialPhoneCountry: () => ({ alpha2: 'BR', ddi: '+55' }),
  loadStoreCountryAlpha3: () => Promise.resolve('BRA'),
}));

const baseConfig = {
  socketUrl: 'wss://example.test',
  channelUuid: '00000000-0000-0000-0000-000000000000',
  host: 'https://example.test',
};

const backInStockOnlyConfig = {
  host: 'https://example.test',
  shoppingAssistantDisabled: true,
  unavailableProductNotify: true,
};

const liveOffer = {
  skuId: '27',
  seller: '1',
  productName: 'Cool Shoe',
  preview: {
    productName: 'Cool Shoe',
    variationLabel: 'Blue · XS',
    imageUrl: null,
  },
  source: 'pdp',
};

function presentLiveOffer(overrides = {}) {
  mockBackInStock.visitIdentity = 'mystore:PRODUCT-1';
  mockBackInStock.offer = { ...liveOffer, ...overrides };
}

function queryPill() {
  return screen.queryByRole('button', { name: "Notify me when it's back" });
}

function trackedEvents() {
  return latestService().trackStorefrontEvent.mock.calls.map(
    ([input]) => input.name,
  );
}

async function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('WhatsApp number'), {
    target: { value: '11999999999' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Notify me' }));
  });
}

const VTEX_HEADER_STYLE_ID = 'vtex-cx-webchat-vtex-header-style';

const EXPECTED_VTEX_HEADER_RULE =
  [
    '.vtex-store-header-2-x-headerStickyRow--main-header',
    '[class*="vtex-sticky-layout-0-x-container--sticky-header"]',
    '.vtex-sticky-layout-0-x-container--header-mobile',
    '.vtex-sticky-layout-0-x-container--SiteHeader',
    '.vtex-sticky-layout-0-x-wrapper--SiteHeader',
    '.vtex-sticky-layout-0-x-container--desktop__sticky--header',
    '.vtex-sticky-layout-0-x-container--header__principal',
    '.vtex-sticky-layout-0-x-container--mobile__header--sticky',
    '.vtex-sticky-layout-0-x-container--desktop__header--sticky',
    '.vtex-sticky-layout-0-x-container',
  ].join(', ') + ' { z-index: 997; }';

describe('Widget', () => {
  beforeEach(() => {
    mockStarters.isOptInBalloonVisible = false;
    mockStarters.questions = [];
    mockStarters.isCompactVisible = false;
    mockStarters.isHiding = false;
    mockBackInStock.visitIdentity = null;
    mockBackInStock.offer = null;
    WeniWebchatService.connectCalls = 0;
    WeniWebchatService.sendCalls = 0;
    WeniWebchatService.simulatedCalls = 0;
    globalThis.__webchatServiceLatest = undefined;
    window.matchMedia = jest.fn().mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    document.getElementById(VTEX_HEADER_STYLE_ID)?.remove();
  });

  it('renders the widget container', () => {
    render(<Widget config={baseConfig} />);
    const widget = screen.getByRole('complementary', { hidden: true });
    expect(widget).toHaveClass('weni-widget');
  });

  it('applies weni-widget--bottom-right class by default', () => {
    render(<Widget config={baseConfig} />);
    const widget = screen.getByRole('complementary', { hidden: true });
    expect(widget).toHaveClass('weni-widget--bottom-right');
  });

  it('applies weni-widget--bottom-right class when position is bottom-right', () => {
    render(<Widget config={{ ...baseConfig, position: 'bottom-right' }} />);
    const widget = screen.getByRole('complementary', { hidden: true });
    expect(widget).toHaveClass('weni-widget--bottom-right');
    expect(widget).not.toHaveClass('weni-widget--bottom-left');
  });

  it('applies weni-widget--bottom-left class when position is bottom-left', () => {
    render(<Widget config={{ ...baseConfig, position: 'bottom-left' }} />);
    const widget = screen.getByRole('complementary', { hidden: true });
    expect(widget).toHaveClass('weni-widget--bottom-left');
    expect(widget).not.toHaveClass('weni-widget--bottom-right');
  });

  it('stays hidden and does not connect when the assistant is disabled', () => {
    jest.useFakeTimers();
    render(
      <Widget
        config={{
          host: 'https://example.test',
          shoppingAssistantDisabled: true,
          initPayload: 'hello',
          tooltipMessage: 'Need help?',
          startFullScreen: true,
        }}
      />,
    );

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    const service = latestService();
    expect(service.config.socketUrl).toBe(
      'wss://shopping-assistant-disabled.invalid',
    );
    expect(service.config.channelUuid).toBe('shopping-assistant-disabled');
    expect(service.config.connectOn).toBe('manual');

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(service.constructor.connectCalls || 0).toBe(0);
    expect(service.constructor.sendCalls || 0).toBe(0);
    expect(service.constructor.simulatedCalls || 0).toBe(0);
  });

  it('shows the pill when sampled out of render and notify is on', async () => {
    jest
      .spyOn(WeniWebchatService.prototype, 'init')
      .mockResolvedValue({ shouldRender: false });
    presentLiveOffer();

    render(
      <Widget
        config={{
          ...baseConfig,
          unavailableProductNotify: true,
          renderPercentage: 0,
        }}
      />,
    );
    await act(async () => {});

    expect(queryPill()).toBeInTheDocument();
    expect(document.querySelector('.weni-launcher')).not.toBeInTheDocument();
  });

  it('stays hidden when sampled out and notify is off even with an offer', async () => {
    jest
      .spyOn(WeniWebchatService.prototype, 'init')
      .mockResolvedValue({ shouldRender: false });
    presentLiveOffer();

    render(
      <Widget
        config={{
          ...baseConfig,
          unavailableProductNotify: false,
          renderPercentage: 0,
        }}
      />,
    );
    await act(async () => {});

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('stays hidden when sampled out with notify on but no offer', async () => {
    jest
      .spyOn(WeniWebchatService.prototype, 'init')
      .mockResolvedValue({ shouldRender: false });

    render(
      <Widget
        config={{
          ...baseConfig,
          unavailableProductNotify: true,
          renderPercentage: 0,
        }}
      />,
    );
    await act(async () => {});

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('shows the launcher and no pill without an offer', () => {
    render(<Widget config={baseConfig} />);

    expect(document.querySelector('.weni-launcher')).toBeInTheDocument();
    expect(queryPill()).not.toBeInTheDocument();
  });

  it('replaces the launcher, the starters and the opt-in balloon with the pill', () => {
    presentLiveOffer();
    mockStarters.isOptInBalloonVisible = true;
    mockStarters.questions = ['Is it waterproof?'];
    mockStarters.isCompactVisible = true;

    render(<Widget config={baseConfig} />);

    expect(queryPill()).toBeInTheDocument();
    expect(document.querySelector('.weni-launcher')).not.toBeInTheDocument();
    expect(screen.queryByText('Is it waterproof?')).not.toBeInTheDocument();
    expect(
      document.querySelector('.weni-opt-in-balloon'),
    ).not.toBeInTheDocument();
  });

  it('counts the pill appearance once, with the pill format', () => {
    presentLiveOffer();

    render(<Widget config={baseConfig} />);

    expect(latestService().trackStorefrontEvent).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'with_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });

  it('keeps the pill on screen on mobile, with no auto-hide', () => {
    jest.useFakeTimers();
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
    presentLiveOffer();

    render(<Widget config={backInStockOnlyConfig} />);
    act(() => {
      jest.advanceTimersByTime(10000);
    });

    expect(queryPill()).toBeInTheDocument();
  });

  describe('back-in-stock-only journey', () => {
    it('opens the panel, keeps the draft across X, confirms and closes itself', async () => {
      jest.useFakeTimers();
      presentLiveOffer();
      render(<Widget config={backInStockOnlyConfig} />);

      fireEvent.click(queryPill());
      expect(queryPill()).not.toBeInTheDocument();
      expect(document.querySelector('.weni-launcher')).not.toBeInTheDocument();
      expect(screen.getByText('Blue · XS')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Not now' }),
      ).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('Name'), {
        target: { value: 'Ana' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(queryPill()).toHaveClass('weni-back-in-stock-pill--idle');

      fireEvent.click(queryPill());
      expect(screen.getByLabelText('Name')).toHaveValue('Ana');

      await fillAndSubmit();
      expect(screen.getByText("You're all set!")).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Show me similar products' }),
      ).not.toBeInTheDocument();
      expect(latestService().subscribeBackInStock).toHaveBeenCalledWith(
        expect.objectContaining({
          skuId: '27',
          visitMode: 'without_shopping_assistant',
          offerFormat: 'pill',
        }),
      );

      act(() => {
        jest.advanceTimersByTime(PANEL_AUTO_CLOSE_MS);
      });
      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      expect(trackedEvents()).toEqual([
        'back_in_stock_offer_shown',
        'back_in_stock_panel_opened',
      ]);
    });

    it('never opens the panel on its own', () => {
      jest.useFakeTimers();
      presentLiveOffer();
      render(<Widget config={backInStockOnlyConfig} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      expect(screen.queryByRole('region')).not.toBeInTheDocument();
    });
  });

  describe('journey with the shopping assistant visible', () => {
    it('keeps the launcher hidden until the submission, then hands over to the chat', async () => {
      const originalScrollIntoView = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = jest.fn();
      presentLiveOffer();
      render(<Widget config={baseConfig} />);

      fireEvent.click(queryPill());
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(document.querySelector('.weni-launcher')).not.toBeInTheDocument();

      fireEvent.click(queryPill());
      await fillAndSubmit();
      expect(
        screen.getByText('While you wait, want to see similar products?'),
      ).toBeInTheDocument();

      act(() => {
        fireEvent.click(
          screen.getByRole('button', { name: 'Show me similar products' }),
        );
      });

      expect(latestService().state.messages.at(-1).text).toBe(
        'Show me similar products',
      );
      expect(JSON.stringify(latestService().state.messages)).not.toMatch(
        /Ana|99999/,
      );
      expect(screen.getByRole('complementary')).toHaveClass(
        'weni-widget--open',
      );
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      Element.prototype.scrollIntoView = originalScrollIntoView;
    });

    it('shows the launcher after the confirmation is closed', async () => {
      presentLiveOffer();
      render(<Widget config={baseConfig} />);

      fireEvent.click(queryPill());
      await fillAndSubmit();
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      expect(document.querySelector('.weni-launcher')).toBeInTheDocument();
      expect(queryPill()).not.toBeInTheDocument();
    });

    it('waits for the chat to close before showing the pill', () => {
      const originalScrollIntoView = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = jest.fn();
      presentLiveOffer();

      render(<Widget config={{ ...baseConfig, startFullScreen: true }} />);

      expect(queryPill()).not.toBeInTheDocument();
      expect(trackedEvents()).toEqual([]);
      Element.prototype.scrollIntoView = originalScrollIntoView;
    });
  });

  it('lowers the VTEX sticky container under the widget', () => {
    const { unmount } = render(<Widget config={baseConfig} />);
    const styles = document.querySelectorAll(`#${VTEX_HEADER_STYLE_ID}`);

    expect(styles).toHaveLength(1);
    expect(styles[0].textContent).toBe(EXPECTED_VTEX_HEADER_RULE);

    unmount();

    expect(document.getElementById(VTEX_HEADER_STYLE_ID)).toBeNull();
  });

  it('keeps an existing VTEX header style element', () => {
    const existing = document.createElement('style');
    existing.id = VTEX_HEADER_STYLE_ID;
    existing.textContent = 'keep-me';
    document.head.appendChild(existing);

    render(<Widget config={baseConfig} />);

    const styles = document.querySelectorAll(`#${VTEX_HEADER_STYLE_ID}`);
    expect(styles).toHaveLength(1);
    expect(styles[0].textContent).toBe('keep-me');
  });
});
