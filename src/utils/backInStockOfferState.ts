import type { BackInStockOfferSource } from '@/hooks/useBackInStockMeasurement';
import type { PhoneCountry } from '@/utils/phoneCountry';
import type { BackInStockPreview } from '@/utils/backInStockPreview';

export type PillPhase = 'hidden' | 'entering' | 'idle';
export type PanelStatus = 'form' | 'submitting' | 'confirmation';
export type OfferWithdrawReason = 'available' | 'unverifiable' | 'subscribed';
export type PanelCloseReason = 'close' | 'auto' | 'similar_products';

export interface BackInStockOffer {
  skuId: string;
  seller: string;
  productName: string;
  preview: BackInStockPreview;
  source: BackInStockOfferSource;
}

export interface BackInStockDraft {
  name: string;
  ddi: string;
  nationalNumber: string;
}

export interface BackInStockFieldErrors {
  name: boolean;
  phone: boolean;
}

export interface BackInStockOfferState {
  offer: BackInStockOffer | null;
  pillPhase: PillPhase;
  isPanelOpen: boolean;
  panelStatus: PanelStatus;
  draft: BackInStockDraft;
  fieldErrors: BackInStockFieldErrors;
  subscribedSkuIds: string[];
  phoneCountry: PhoneCountry;
  isDdiEdited: boolean;
}

export type BackInStockOfferAction =
  | { type: 'offerPresented'; offer: BackInStockOffer; isChatOpen: boolean }
  | { type: 'offerWithdrawn' }
  | { type: 'chatClosed' }
  | { type: 'pillSettled' }
  | { type: 'panelOpened' }
  | { type: 'panelClosed' }
  | { type: 'draftChanged'; changes: Partial<BackInStockDraft> }
  | { type: 'ddiChanged'; ddi: string; nationalNumber: string }
  | { type: 'phoneCountryLoaded'; phoneCountry: PhoneCountry }
  | { type: 'validationFailed'; fieldErrors: BackInStockFieldErrors }
  | { type: 'submitStarted' }
  | { type: 'submitSettled' }
  | { type: 'navigationReset' };

const NO_FIELD_ERRORS: BackInStockFieldErrors = { name: false, phone: false };

export function createInitialOfferState(
  phoneCountry: PhoneCountry,
): BackInStockOfferState {
  return {
    offer: null,
    pillPhase: 'hidden',
    isPanelOpen: false,
    panelStatus: 'form',
    draft: { name: '', ddi: phoneCountry.ddi, nationalNumber: '' },
    fieldErrors: NO_FIELD_ERRORS,
    subscribedSkuIds: [],
    phoneCountry,
    isDdiEdited: false,
  };
}

export function isOfferActive(state: BackInStockOfferState): boolean {
  return (
    state.offer !== null && !state.subscribedSkuIds.includes(state.offer.skuId)
  );
}

function presentOffer(
  state: BackInStockOfferState,
  offer: BackInStockOffer,
  isChatOpen: boolean,
): BackInStockOfferState {
  const isSubscribed = state.subscribedSkuIds.includes(offer.skuId);
  if (state.isPanelOpen) return { ...state, offer };
  if (isSubscribed) return { ...state, offer, pillPhase: 'hidden' };

  // The pulse plays only when the pill enters the screen (FR-006).
  const shouldEnter = state.pillPhase === 'hidden' && !isChatOpen;
  return {
    ...state,
    offer,
    pillPhase: shouldEnter ? 'entering' : state.pillPhase,
  };
}

type ActionOf<T extends BackInStockOfferAction['type']> = Extract<
  BackInStockOfferAction,
  { type: T }
>;

type OfferHandlers = {
  [T in BackInStockOfferAction['type']]: (
    state: BackInStockOfferState,
    action: ActionOf<T>,
  ) => BackInStockOfferState;
};

const OFFER_HANDLERS: OfferHandlers = {
  offerPresented: (state, { offer, isChatOpen }) =>
    presentOffer(state, offer, isChatOpen),

  // An open panel keeps its preview and draft when the SKU becomes available
  // or unverifiable (FR-013).
  offerWithdrawn: (state) =>
    state.isPanelOpen ? state : { ...state, offer: null, pillPhase: 'hidden' },

  chatClosed: (state) =>
    isOfferActive(state) && state.pillPhase === 'hidden' && !state.isPanelOpen
      ? { ...state, pillPhase: 'entering' }
      : state,

  pillSettled: (state) =>
    state.pillPhase === 'entering' ? { ...state, pillPhase: 'idle' } : state,

  panelOpened: (state) => ({
    ...state,
    isPanelOpen: true,
    panelStatus: state.panelStatus === 'submitting' ? 'submitting' : 'form',
    fieldErrors: NO_FIELD_ERRORS,
  }),

  panelClosed: (state) => ({
    ...state,
    isPanelOpen: false,
    panelStatus: state.panelStatus === 'submitting' ? 'submitting' : 'form',
    pillPhase: isOfferActive(state) ? 'idle' : 'hidden',
  }),

  draftChanged: (state, { changes }) => ({
    ...state,
    draft: { ...state.draft, ...changes },
    fieldErrors: {
      name: 'name' in changes ? false : state.fieldErrors.name,
      phone:
        'nationalNumber' in changes || 'ddi' in changes
          ? false
          : state.fieldErrors.phone,
    },
  }),

  ddiChanged: (state, { ddi, nationalNumber }) => ({
    ...state,
    isDdiEdited: true,
    draft: { ...state.draft, ddi, nationalNumber },
    fieldErrors: { ...state.fieldErrors, phone: false },
  }),

  phoneCountryLoaded: (state, { phoneCountry }) => ({
    ...state,
    phoneCountry,
    draft: state.isDdiEdited
      ? state.draft
      : { ...state.draft, ddi: phoneCountry.ddi },
  }),

  validationFailed: (state, { fieldErrors }) => ({ ...state, fieldErrors }),

  submitStarted: (state) =>
    state.panelStatus === 'form'
      ? { ...state, panelStatus: 'submitting', fieldErrors: NO_FIELD_ERRORS }
      : state,

  submitSettled: (state) => {
    if (state.panelStatus !== 'submitting' || !state.offer) return state;
    const subscribedSkuIds = state.subscribedSkuIds.includes(state.offer.skuId)
      ? state.subscribedSkuIds
      : [...state.subscribedSkuIds, state.offer.skuId];
    return {
      ...state,
      subscribedSkuIds,
      panelStatus: state.isPanelOpen ? 'confirmation' : 'form',
      pillPhase: state.isPanelOpen ? state.pillPhase : 'hidden',
    };
  },

  navigationReset: (state) => createInitialOfferState(state.phoneCountry),
};

export function backInStockOfferReducer(
  state: BackInStockOfferState,
  action: BackInStockOfferAction,
): BackInStockOfferState {
  const handler = OFFER_HANDLERS[action.type] as (
    state: BackInStockOfferState,
    action: BackInStockOfferAction,
  ) => BackInStockOfferState;
  return handler(state, action);
}
