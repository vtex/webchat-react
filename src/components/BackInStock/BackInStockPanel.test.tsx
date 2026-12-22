import { act, fireEvent, render, screen } from '@testing-library/react';
import { BackInStockPanel, PANEL_AUTO_CLOSE_MS } from './BackInStockPanel';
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
  ...jest.requireActual('@/utils/phoneCountry'),
  readInitialPhoneCountry: () => ({ alpha2: 'BR', ddi: '+55' }),
}));

jest.mock('@/utils/availabilityNotify', () => ({
  getSalesChannel: () => null,
  getStoreLocaleCandidates: () => [],
}));

const offer = {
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

let offerApi;
let service;

function OfferProbe({ onSimilarProducts }: { onSimilarProducts: () => void }) {
  offerApi = useBackInStockOffer();
  return offerApi.state.isPanelOpen ? (
    <BackInStockPanel onSimilarProducts={onSimilarProducts} />
  ) : null;
}

function renderPanel({
  isBackInStockOnlyMode = false,
  position = 'bottom-right',
} = {}) {
  useChatContext.mockReturnValue({
    service,
    config: { position },
    isBackInStockOnlyMode,
    isChatOpen: false,
  });
  const onSimilarProducts = jest.fn();
  render(
    <BackInStockMeasurementProvider>
      <BackInStockOfferProvider>
        <OfferProbe onSimilarProducts={onSimilarProducts} />
      </BackInStockOfferProvider>
    </BackInStockMeasurementProvider>,
  );
  act(() => {
    offerApi.presentOffer(offer);
    offerApi.openPanel();
  });
  return onSimilarProducts;
}

async function submitValidForm() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText('WhatsApp number'), {
    target: { value: '11999999999' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Notify me' }));
  });
}

describe('BackInStockPanel', () => {
  beforeEach(() => {
    service = {
      on: jest.fn(),
      off: jest.fn(),
      validateBackInStockContact: jest.fn(() => ({
        isValid: true,
        errors: {},
      })),
      subscribeBackInStock: jest.fn(() => Promise.resolve({ accepted: true })),
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the title and close button, with no bell or way back', () => {
    renderPanel();

    const panel = screen.getByRole('region', {
      name: "Get notified when it's back",
    });
    const header = panel.querySelector('header');
    expect(header.querySelector('h2')).toHaveTextContent(
      "Get notified when it's back",
    );
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(header.querySelectorAll('svg-mock')).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: 'Not now' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /message/i })).toBeNull();
  });

  it('shows the product preview and the contact fields', () => {
    renderPanel();

    expect(screen.getByText('Cool Shoe')).toBeInTheDocument();
    expect(screen.getByText('Blue · XS')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('DDI')).toHaveValue('+55');
  });

  it('moves focus to the title when it opens', () => {
    renderPanel();

    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
  });

  it('closes through the X', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(offerApi.state.isPanelOpen).toBe(false);
  });

  it('follows the widget side', () => {
    renderPanel({ position: 'bottom-left' });

    expect(screen.getByRole('region')).toHaveClass(
      'weni-back-in-stock-panel--bottom-left',
    );
  });

  it('confirms without similar products and closes after 5 s in back-in-stock-only mode', async () => {
    jest.useFakeTimers();
    renderPanel({ isBackInStockOnlyMode: true });

    await submitValidForm();

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      "You're all set!",
    );
    expect(
      screen.queryByRole('button', { name: 'Show me similar products' }),
    ).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(PANEL_AUTO_CLOSE_MS);
    });
    expect(offerApi.state.isPanelOpen).toBe(false);
  });

  it('confirms with similar products and stays open with the assistant visible', async () => {
    jest.useFakeTimers();
    const onSimilarProducts = renderPanel();

    await submitValidForm();

    expect(
      screen.getByText('While you wait, want to see similar products?'),
    ).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(PANEL_AUTO_CLOSE_MS);
    });
    expect(offerApi.state.isPanelOpen).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: 'Show me similar products' }),
    );
    expect(onSimilarProducts).toHaveBeenCalledTimes(1);
  });

  it('shows the inline errors for an invalid form', async () => {
    service.validateBackInStockContact.mockReturnValue({
      isValid: false,
      errors: { name: 'required', phone: 'invalid' },
    });
    renderPanel();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Notify me' }));
    });

    expect(screen.getByText('Complete this field')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid phone number')).toBeInTheDocument();
    expect(service.subscribeBackInStock).not.toHaveBeenCalled();
  });

  it('disables the submit button while the request runs', async () => {
    service.subscribeBackInStock.mockImplementation(
      () => new Promise(() => {}),
    );
    renderPanel();

    await submitValidForm();

    expect(screen.getByRole('button', { name: 'Notify me' })).toBeDisabled();
  });
});
