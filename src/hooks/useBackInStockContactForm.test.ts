import { createElement } from 'react';
import { act, renderHook } from '@testing-library/react';
import {
  CONFIRMATION_CAP_MS,
  useBackInStockContactForm,
} from './useBackInStockContactForm';
import {
  BackInStockOfferProvider,
  useBackInStockOffer,
} from '@/contexts/BackInStockOfferContext';
import { BackInStockMeasurementProvider } from '@/contexts/BackInStockMeasurementContext';
import { useChatContext } from '@/contexts/ChatContext';
import { loadStoreCountryAlpha3 } from '@/utils/phoneCountry';
import {
  clearConversationStartersLog,
  getConversationStartersLog,
} from '@/utils/conversationStartersLog';

jest.mock('@/contexts/ChatContext', () => ({
  useChatContext: jest.fn(),
}));

jest.mock('@/utils/phoneCountry', () => ({
  ...jest.requireActual('@/utils/phoneCountry'),
  readInitialPhoneCountry: jest.fn(() => ({ alpha2: null, ddi: '' })),
  loadStoreCountryAlpha3: jest.fn(() => Promise.resolve('BRA')),
}));

jest.mock('@/utils/availabilityNotify', () => ({
  getSalesChannel: () => '2',
  getStoreLocaleCandidates: () => ['pt-BR'],
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'pt' } }),
}));

const offer = {
  skuId: '27',
  seller: '1',
  productName: 'Cool Shoe',
  preview: { productName: 'Cool Shoe', variationLabel: null, imageUrl: null },
  source: 'pdp',
};

function contactVerdict({ name, phone }) {
  const errors = {};
  if (String(name ?? '').trim() === '') errors.name = 'required';
  if (String(phone ?? '').length < 12) errors.phone = 'invalid';
  return { isValid: Object.keys(errors).length === 0, errors };
}

function wrapper({ children }) {
  return createElement(
    BackInStockMeasurementProvider,
    null,
    createElement(BackInStockOfferProvider, null, children),
  );
}

let service;
let isBackInStockOnlyMode;

async function renderForm() {
  const view = renderHook(
    () => ({ form: useBackInStockContactForm(), offer: useBackInStockOffer() }),
    { wrapper },
  );
  await act(async () => {
    view.result.current.offer.presentOffer(offer);
    view.result.current.offer.openPanel();
  });
  return view;
}

function fillValidContact(result) {
  act(() => result.current.form.handleNameChange('Ana'));
  act(() => result.current.form.handleNationalChange('11999999999'));
}

describe('useBackInStockContactForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearConversationStartersLog();
    isBackInStockOnlyMode = false;
    service = {
      on: jest.fn(),
      off: jest.fn(),
      trackStorefrontEvent: jest.fn(),
      validateBackInStockContact: jest.fn(contactVerdict),
      subscribeBackInStock: jest.fn(() => Promise.resolve({ accepted: true })),
    };
    useChatContext.mockImplementation(() => ({
      service,
      config: {},
      isBackInStockOnlyMode,
      isChatOpen: false,
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('fills the calling code from the store country', async () => {
    const { result } = await renderForm();

    expect(loadStoreCountryAlpha3).toHaveBeenCalled();
    expect(result.current.form.draft.ddi).toBe('+55');
  });

  it('formats the national number as the shopper types', async () => {
    const { result } = await renderForm();

    act(() => result.current.form.handleNationalChange('11999999999'));

    expect(result.current.form.draft.nationalNumber).toBe('(11) 99999-9999');
  });

  it('keeps an edited calling code and stops formatting for it', async () => {
    const { result } = await renderForm();

    act(() => result.current.form.handleDdiChange('+1 abc'));
    act(() => result.current.form.handleNationalChange('2025550100'));

    expect(result.current.form.draft.ddi).toBe('+1');
    expect(result.current.form.draft.nationalNumber).toBe('2025550100');

    act(() => result.current.form.handleDdiChange(''));
    expect(result.current.form.draft.ddi).toBe('');
  });

  it('shows the validation errors and does not subscribe', async () => {
    const { result } = await renderForm();

    await act(async () => {
      await result.current.form.submit();
    });

    expect(result.current.form.fieldErrors).toEqual({
      name: true,
      phone: true,
    });
    expect(result.current.form.panelStatus).toBe('form');
    expect(service.subscribeBackInStock).not.toHaveBeenCalled();
  });

  it('treats a missing validator as an invalid form', async () => {
    service.validateBackInStockContact = undefined;
    const { result } = await renderForm();
    fillValidContact(result);

    await act(async () => {
      await result.current.form.submit();
    });

    expect(result.current.form.fieldErrors).toEqual({
      name: true,
      phone: true,
    });
  });

  it('subscribes with the pill format and reaches the confirmation', async () => {
    const { result } = await renderForm();
    fillValidContact(result);

    await act(async () => {
      await result.current.form.submit();
    });

    expect(service.subscribeBackInStock).toHaveBeenCalledWith({
      name: 'Ana',
      phone: '5511999999999',
      skuId: '27',
      seller: '1',
      salesChannel: '2',
      storeLocales: ['pt-BR'],
      language: 'pt',
      visitMode: 'with_shopping_assistant',
      offerFormat: 'pill',
    });
    expect(result.current.form.panelStatus).toBe('confirmation');
    expect(result.current.offer.isOfferActive).toBe(false);
  });

  it('sends the visit without the assistant in back-in-stock-only mode', async () => {
    isBackInStockOnlyMode = true;
    const { result } = await renderForm();
    fillValidContact(result);

    await act(async () => {
      await result.current.form.submit();
    });

    expect(service.subscribeBackInStock).toHaveBeenCalledWith(
      expect.objectContaining({ visitMode: 'without_shopping_assistant' }),
    );
  });

  it('still confirms when the subscription fails', async () => {
    service.subscribeBackInStock.mockRejectedValue(new Error('network'));
    const { result } = await renderForm();
    fillValidContact(result);

    await act(async () => {
      await result.current.form.submit();
    });

    expect(result.current.form.panelStatus).toBe('confirmation');
  });

  it('confirms after 3 s while the request is still running', async () => {
    jest.useFakeTimers();
    service.subscribeBackInStock.mockImplementation(
      () => new Promise(() => {}),
    );
    const { result } = await renderForm();
    fillValidContact(result);

    let pending;
    act(() => {
      pending = result.current.form.submit();
    });
    expect(result.current.form.isSubmitting).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(CONFIRMATION_CAP_MS);
      await pending;
    });

    expect(result.current.form.panelStatus).toBe('confirmation');
    const capped = getConversationStartersLog().entries.find(
      (entry) => entry.phase === 'back_in_stock_submit_capped',
    );
    expect(capped.detail).toEqual({ skuId: '27' });
  });

  it('ignores a second submit while the first one runs', async () => {
    let finish;
    service.subscribeBackInStock.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = await renderForm();
    fillValidContact(result);

    let first;
    act(() => {
      first = result.current.form.submit();
    });
    await act(async () => {
      await result.current.form.submit();
    });

    expect(service.subscribeBackInStock).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish({ accepted: true });
      await first;
    });
    expect(result.current.form.panelStatus).toBe('confirmation');
  });

  it('confirms without a subscribe method on the service', async () => {
    service.subscribeBackInStock = undefined;
    const { result } = await renderForm();
    fillValidContact(result);

    await act(async () => {
      await result.current.form.submit();
    });

    expect(result.current.form.panelStatus).toBe('confirmation');
  });
});
