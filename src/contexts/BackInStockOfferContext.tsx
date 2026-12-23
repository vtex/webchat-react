import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import { useChatContext } from '@/contexts/ChatContext';
import { useBackInStockMeasurement } from '@/hooks/useBackInStockMeasurement';
import { readInitialPhoneCountry } from '@/utils/phoneCountry';
import type { PhoneCountry } from '@/utils/phoneCountry';
import { recordConversationStarterEvent } from '@/utils/conversationStartersLog';
import {
  BackInStockDraft,
  BackInStockFieldErrors,
  BackInStockOffer,
  BackInStockOfferState,
  OfferWithdrawReason,
  PanelCloseReason,
  backInStockOfferReducer,
  createInitialOfferState,
  isOfferActive,
} from '@/utils/backInStockOfferState';

export type {
  BackInStockDraft,
  BackInStockFieldErrors,
  BackInStockOffer,
  BackInStockOfferState,
  PanelStatus,
  PillPhase,
} from '@/utils/backInStockOfferState';

export interface BackInStockOfferApi {
  state: BackInStockOfferState;
  isOfferActive: boolean;
  shouldShowPill: boolean;
  shouldHideLauncher: boolean;
  presentOffer(offer: BackInStockOffer): void;
  withdrawOffer(reason: OfferWithdrawReason): void;
  resetForNavigation(): void;
  openPanel(): void;
  closePanel(by: PanelCloseReason): void;
  settlePill(): void;
  updateDraft(changes: Partial<BackInStockDraft>): void;
  changeDdi(ddi: string, nationalNumber: string): void;
  loadPhoneCountry(phoneCountry: PhoneCountry): void;
  failValidation(fieldErrors: BackInStockFieldErrors): void;
  startSubmit(): void;
  settleSubmit(): void;
  shouldRestorePillFocusRef: MutableRefObject<boolean>;
}

const BackInStockOfferContext = createContext<BackInStockOfferApi | null>(null);

export interface BackInStockOfferProviderProps {
  children?: ReactNode;
}

export function BackInStockOfferProvider({
  children,
}: BackInStockOfferProviderProps) {
  const { isChatOpen } = useChatContext();
  const measurement = useBackInStockMeasurement();

  const initialStateRef = useRef<BackInStockOfferState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = createInitialOfferState(
      readInitialPhoneCountry(),
    );
  }
  const [state, dispatch] = useReducer(
    backInStockOfferReducer,
    initialStateRef.current,
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const isChatOpenRef = useRef(isChatOpen === true);
  isChatOpenRef.current = isChatOpen === true;
  const measurementRef = useRef(measurement);
  measurementRef.current = measurement;
  const shouldRestorePillFocusRef = useRef(false);
  const wasChatOpenRef = useRef(isChatOpen === true);

  const isActive = isOfferActive(state);
  const shouldShowPill =
    isActive &&
    !state.isPanelOpen &&
    isChatOpen !== true &&
    state.pillPhase !== 'hidden';
  const shouldHideLauncher = isActive || state.isPanelOpen;

  useEffect(() => {
    const wasChatOpen = wasChatOpenRef.current;
    wasChatOpenRef.current = isChatOpen === true;
    if (wasChatOpen && isChatOpen !== true) dispatch({ type: 'chatClosed' });
  }, [isChatOpen]);

  useEffect(() => {
    const { offer } = stateRef.current;
    if (!shouldShowPill || !offer) return;
    measurementRef.current.markOfferShown({
      offerFormat: 'pill',
      source: offer.source,
      skuId: offer.skuId,
    });
  }, [shouldShowPill]);

  const actions = useMemo(() => {
    const log = (phase: string, detail: Record<string, unknown>) =>
      recordConversationStarterEvent(phase, 'info', detail);

    return {
      presentOffer(offer: BackInStockOffer) {
        dispatch({
          type: 'offerPresented',
          offer,
          isChatOpen: isChatOpenRef.current,
        });
      },

      withdrawOffer(reason: OfferWithdrawReason) {
        const { offer } = stateRef.current;
        if (!offer) return;
        log('back_in_stock_offer_withdrawn', { skuId: offer.skuId, reason });
        dispatch({ type: 'offerWithdrawn' });
      },

      resetForNavigation() {
        const { offer, isPanelOpen } = stateRef.current;
        if (offer) {
          log('back_in_stock_offer_withdrawn', {
            skuId: offer.skuId,
            reason: 'navigation',
          });
        }
        if (offer || isPanelOpen) dispatch({ type: 'navigationReset' });
      },

      openPanel() {
        const { offer } = stateRef.current;
        dispatch({ type: 'panelOpened' });
        if (!offer) return;
        measurementRef.current.markPanelOpened({
          offerFormat: 'pill',
          source: offer.source,
          skuId: offer.skuId,
        });
      },

      closePanel(by: PanelCloseReason) {
        const { offer, panelStatus } = stateRef.current;
        shouldRestorePillFocusRef.current = by !== 'similar_products';
        log('back_in_stock_panel_closed', {
          skuId: offer?.skuId ?? '',
          panelStatus,
          by,
        });
        dispatch({ type: 'panelClosed' });
      },

      settlePill() {
        dispatch({ type: 'pillSettled' });
      },

      updateDraft(changes: Partial<BackInStockDraft>) {
        dispatch({ type: 'draftChanged', changes });
      },

      changeDdi(ddi: string, nationalNumber: string) {
        dispatch({ type: 'ddiChanged', ddi, nationalNumber });
      },

      loadPhoneCountry(phoneCountry: PhoneCountry) {
        dispatch({ type: 'phoneCountryLoaded', phoneCountry });
      },

      failValidation(fieldErrors: BackInStockFieldErrors) {
        dispatch({ type: 'validationFailed', fieldErrors });
      },

      startSubmit() {
        dispatch({ type: 'submitStarted' });
      },

      settleSubmit() {
        dispatch({ type: 'submitSettled' });
      },
    };
  }, []);

  const value = useMemo<BackInStockOfferApi>(
    () => ({
      ...actions,
      state,
      isOfferActive: isActive,
      shouldShowPill,
      shouldHideLauncher,
      shouldRestorePillFocusRef,
    }),
    [actions, state, isActive, shouldShowPill, shouldHideLauncher],
  );

  return (
    <BackInStockOfferContext.Provider value={value}>
      {children}
    </BackInStockOfferContext.Provider>
  );
}

export function useBackInStockOffer(): BackInStockOfferApi {
  const offerApi = useContext(BackInStockOfferContext);
  if (!offerApi) {
    throw new Error(
      'useBackInStockOffer must be used within BackInStockOfferProvider',
    );
  }
  return offerApi;
}

export default BackInStockOfferContext;
