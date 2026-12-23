import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useChatContext } from '@/contexts/ChatContext';
import { useBackInStockOffer } from '@/contexts/BackInStockOfferContext';
import {
  callingCodeDigits,
  callingCodeForAlpha2,
  formatNationalNumber,
  internationalDigits,
  loadStoreCountryAlpha3,
  nationalDigits,
  phoneCountryFromAlpha3,
} from '@/utils/phoneCountry';
import {
  getSalesChannel,
  getStoreLocaleCandidates,
} from '@/utils/availabilityNotify';
import { recordConversationStarterEvent } from '@/utils/conversationStartersLog';
import { toVisitMode } from '@/utils/backInStockMeasurement';
import type {
  BackInStockDraft,
  BackInStockFieldErrors,
  PanelStatus,
} from '@/contexts/BackInStockOfferContext';

// FR-020: the shopper sees the confirmation within 3 s even when the request
// is still retrying in the service; the request keeps running after the cap.
export const CONFIRMATION_CAP_MS = 3000;

type SubmitOutcome = 'settled' | 'capped';

const MISSING_VALIDATOR_VERDICT = {
  isValid: false,
  errors: { name: 'required', phone: 'invalid' },
};

export interface BackInStockContactForm {
  draft: BackInStockDraft;
  fieldErrors: BackInStockFieldErrors;
  panelStatus: PanelStatus;
  isSubmitting: boolean;
  handleNameChange(value: string): void;
  handleDdiChange(value: string): void;
  handleNationalChange(value: string): void;
  submit(): Promise<void>;
}

export function useBackInStockContactForm(): BackInStockContactForm {
  const offerApi = useBackInStockOffer();
  const { state } = offerApi;
  const { service, isBackInStockOnlyMode } = useChatContext();
  const { i18n } = useTranslation();
  const countryAlpha2 = state.phoneCountry.alpha2;

  useEffect(() => {
    if (countryAlpha2) return undefined;
    let isCancelled = false;

    loadStoreCountryAlpha3().then((alpha3) => {
      if (isCancelled || !alpha3) return;
      const phoneCountry = phoneCountryFromAlpha3(alpha3);
      if (phoneCountry.ddi) offerApi.loadPhoneCountry(phoneCountry);
    });

    return () => {
      isCancelled = true;
    };
  }, [countryAlpha2]);

  function formatterCountry(ddi: string): string | null {
    if (!countryAlpha2) return null;
    const callingCode = callingCodeForAlpha2(countryAlpha2);
    if (!callingCode || callingCodeDigits(ddi) !== callingCode) return null;
    return countryAlpha2;
  }

  function formatForDdi(value: string, ddi: string): string {
    const digits = nationalDigits(value, ddi);
    const country = formatterCountry(ddi);
    return country ? formatNationalNumber(digits, country) : digits;
  }

  function handleNameChange(value: string) {
    offerApi.updateDraft({ name: value });
  }

  function handleDdiChange(value: string) {
    const digits = callingCodeDigits(value);
    const ddi = digits ? `+${digits}` : '';
    offerApi.changeDdi(ddi, formatForDdi(state.draft.nationalNumber, ddi));
  }

  function handleNationalChange(value: string) {
    offerApi.updateDraft({
      nationalNumber: formatForDdi(value, state.draft.ddi),
    });
  }

  function requestSubscription(skuId: string, seller: string, phone: string) {
    if (typeof service?.subscribeBackInStock !== 'function') {
      return Promise.resolve();
    }
    return service.subscribeBackInStock({
      name: state.draft.name,
      phone,
      skuId,
      seller,
      salesChannel: getSalesChannel(),
      storeLocales: getStoreLocaleCandidates(),
      language: i18n.language,
      visitMode: toVisitMode(isBackInStockOnlyMode === true),
      offerFormat: 'pill',
    });
  }

  async function submit() {
    const { offer, panelStatus, draft } = state;
    if (panelStatus !== 'form' || !offer) return;

    const phone = internationalDigits(draft.ddi, draft.nationalNumber);
    const verdict =
      service?.validateBackInStockContact?.({ name: draft.name, phone }) ??
      MISSING_VALIDATOR_VERDICT;
    const fieldErrors = {
      name: verdict.errors?.name === 'required',
      phone: verdict.errors?.phone === 'invalid',
    };
    if (fieldErrors.name || fieldErrors.phone) {
      offerApi.failValidation(fieldErrors);
      return;
    }

    offerApi.startSubmit();

    let capTimer: ReturnType<typeof setTimeout> | undefined;
    const cap = new Promise<SubmitOutcome>((resolve) => {
      capTimer = setTimeout(() => resolve('capped'), CONFIRMATION_CAP_MS);
    });
    // The service already emits backInStock:error, and the confirmation is
    // shown on failure too (FR-020), so the rejection is not rethrown.
    const request = Promise.resolve()
      .then(() => requestSubscription(offer.skuId, offer.seller, phone))
      .then(
        (): SubmitOutcome => 'settled',
        (): SubmitOutcome => 'settled',
      );

    const outcome = await Promise.race([request, cap]);
    clearTimeout(capTimer);
    if (outcome === 'capped') {
      recordConversationStarterEvent('back_in_stock_submit_capped', 'info', {
        skuId: offer.skuId,
      });
    }
    offerApi.settleSubmit();
  }

  return {
    draft: state.draft,
    fieldErrors: state.fieldErrors,
    panelStatus: state.panelStatus,
    isSubmitting: state.panelStatus === 'submitting',
    handleNameChange,
    handleDdiChange,
    handleNationalChange,
    submit,
  };
}

export default useBackInStockContactForm;
