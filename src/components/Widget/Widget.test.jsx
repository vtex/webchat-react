import { render, screen, act } from '@testing-library/react';
import Widget from './Widget';
import WeniWebchatService from '@weni/webchat-service';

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
  isBackInStockNotify: false,
};

jest.mock('@/contexts/ConversationStartersContext', () => ({
  ConversationStartersProvider: ({ children }) => children,
  useConversationStarters: () => mockStarters,
}));

const baseConfig = {
  socketUrl: 'wss://example.test',
  channelUuid: '00000000-0000-0000-0000-000000000000',
  host: 'https://example.test',
};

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
    mockStarters.isBackInStockNotify = false;
    mockStarters.isOptInBalloonVisible = false;
    mockStarters.questions = [];
    mockStarters.isCompactVisible = false;
    WeniWebchatService.connectCalls = 0;
    WeniWebchatService.sendCalls = 0;
    WeniWebchatService.simulatedCalls = 0;
    globalThis.__webchatServiceLatest = undefined;
  });

  afterEach(() => {
    jest.restoreAllMocks();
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
    jest.useRealTimers();
  });

  it('shows the back-in-stock bubble when sampled out of render and notify is on', async () => {
    jest
      .spyOn(WeniWebchatService.prototype, 'init')
      .mockResolvedValue({ shouldRender: false });

    mockStarters.isBackInStockNotify = true;
    mockStarters.questions = ['Notify me when back in stock'];
    mockStarters.isCompactVisible = true;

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

    expect(
      screen.getByText('Notify me when back in stock'),
    ).toBeInTheDocument();
    expect(document.querySelector('.weni-launcher')).toBeInTheDocument();
  });

  it('stays hidden when sampled out and notify is off even with an offer flag', async () => {
    jest
      .spyOn(WeniWebchatService.prototype, 'init')
      .mockResolvedValue({ shouldRender: false });

    mockStarters.isBackInStockNotify = true;
    mockStarters.questions = ['Notify me when back in stock'];
    mockStarters.isCompactVisible = true;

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

    mockStarters.isBackInStockNotify = false;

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

  it('shows the back-in-stock bubble without the opt-in balloon', () => {
    mockStarters.isBackInStockNotify = true;
    mockStarters.isOptInBalloonVisible = true;
    mockStarters.questions = ['Notify me when back in stock'];
    mockStarters.isCompactVisible = true;

    render(
      <Widget
        config={{
          ...baseConfig,
          shoppingAssistantDisabled: true,
        }}
      />,
    );

    expect(
      screen.getByText('Notify me when back in stock'),
    ).toBeInTheDocument();
    expect(document.querySelector('.weni-launcher')).toBeInTheDocument();
    expect(
      document.querySelector('.weni-opt-in-balloon'),
    ).not.toBeInTheDocument();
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
