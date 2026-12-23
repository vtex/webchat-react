import { act, fireEvent, render, screen } from '@testing-library/react';
import { BackInStockPill, PILL_RING_ANIMATION } from './BackInStockPill';
import {
  BackInStockOfferProvider,
  useBackInStockOffer,
} from '@/contexts/BackInStockOfferContext';
import { BackInStockMeasurementProvider } from '@/contexts/BackInStockMeasurementContext';
import { useChatContext } from '@/contexts/ChatContext';

jest.mock('@/contexts/ChatContext', () => ({
  useChatContext: jest.fn(),
}));

jest.mock('@/utils/phoneCountry', () => ({
  readInitialPhoneCountry: () => ({ alpha2: 'BR', ddi: '+55' }),
}));

const offer = {
  skuId: '27',
  seller: '1',
  productName: 'Cool Shoe',
  preview: { productName: 'Cool Shoe', variationLabel: null, imageUrl: null },
  source: 'pdp',
};

let offerApi;

function OfferProbe({ onOpen }: { onOpen: () => void }) {
  offerApi = useBackInStockOffer();
  return offerApi.shouldShowPill ? <BackInStockPill onOpen={onOpen} /> : null;
}

function renderPill(onOpen = jest.fn()) {
  render(
    <BackInStockMeasurementProvider>
      <BackInStockOfferProvider>
        <OfferProbe onOpen={onOpen} />
      </BackInStockOfferProvider>
    </BackInStockMeasurementProvider>,
  );
  act(() => offerApi.presentOffer(offer));
  return onOpen;
}

function pillButton() {
  return screen.getByRole('button', { name: "Notify me when it's back" });
}

// jsdom drops `animationName` from the AnimationEvent init dictionary.
function endAnimation(element, animationName) {
  const event = new Event('animationend', { bubbles: true });
  Object.defineProperty(event, 'animationName', { value: animationName });
  fireEvent(element, event);
}

function mockReducedMotion(matches) {
  window.matchMedia = jest.fn().mockReturnValue({
    matches,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
}

describe('BackInStockPill', () => {
  beforeEach(() => {
    mockReducedMotion(false);
    useChatContext.mockReturnValue({
      service: { on: jest.fn(), off: jest.fn() },
      config: {},
      isBackInStockOnlyMode: false,
      isChatOpen: false,
    });
  });

  it('enters with the motion classes, then settles after the last pulse', () => {
    renderPill();

    expect(pillButton()).toHaveClass('weni-back-in-stock-pill--entering');

    endAnimation(pillButton(), 'weni-back-in-stock-pill-enter');
    expect(pillButton()).toHaveClass('weni-back-in-stock-pill--entering');

    endAnimation(pillButton(), PILL_RING_ANIMATION);
    expect(pillButton()).toHaveClass('weni-back-in-stock-pill--idle');
    expect(offerApi.state.pillPhase).toBe('idle');
  });

  it('shows a static pill under reduced motion', () => {
    mockReducedMotion(true);
    renderPill();

    expect(pillButton()).toHaveClass('weni-back-in-stock-pill--idle');
    expect(pillButton()).not.toHaveClass('weni-back-in-stock-pill--entering');
    expect(offerApi.state.pillPhase).toBe('idle');
  });

  it('returns static and focused after the panel is closed', () => {
    renderPill();

    act(() => offerApi.openPanel());
    expect(
      screen.queryByRole('button', { name: "Notify me when it's back" }),
    ).not.toBeInTheDocument();

    act(() => offerApi.closePanel('close'));

    expect(pillButton()).toHaveClass('weni-back-in-stock-pill--idle');
    expect(pillButton()).toHaveFocus();
  });

  it('calls onOpen when tapped', () => {
    const onOpen = renderPill();

    fireEvent.click(pillButton());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
