import {
  backInStockOfferReducer,
  createInitialOfferState,
  isOfferActive,
} from './backInStockOfferState';

const phoneCountry = { alpha2: 'BR', ddi: '+55' };

function offerFor(skuId, overrides = {}) {
  return {
    skuId,
    seller: '1',
    productName: 'Cool Shoe',
    preview: {
      productName: 'Cool Shoe',
      variationLabel: `Variation ${skuId}`,
      imageUrl: null,
    },
    source: 'pdp',
    ...overrides,
  };
}

function reduce(state, ...actions) {
  return actions.reduce(backInStockOfferReducer, state);
}

const initial = createInitialOfferState(phoneCountry);

describe('createInitialOfferState', () => {
  it('starts hidden, closed and with the store calling code', () => {
    expect(initial).toEqual({
      offer: null,
      pillPhase: 'hidden',
      isPanelOpen: false,
      panelStatus: 'form',
      draft: { name: '', ddi: '+55', nationalNumber: '' },
      fieldErrors: { name: false, phone: false },
      subscribedSkuIds: [],
      phoneCountry,
      isDdiEdited: false,
    });
    expect(isOfferActive(initial)).toBe(false);
  });
});

describe('backInStockOfferReducer', () => {
  it('enters the pill when an offer arrives with the chat and panel closed', () => {
    const state = reduce(initial, {
      type: 'offerPresented',
      offer: offerFor('27'),
      isChatOpen: false,
    });

    expect(state.pillPhase).toBe('entering');
    expect(isOfferActive(state)).toBe(true);
  });

  it('stores the offer without entering while the chat is open', () => {
    const state = reduce(initial, {
      type: 'offerPresented',
      offer: offerFor('27'),
      isChatOpen: true,
    });

    expect(state.pillPhase).toBe('hidden');
    expect(state.offer.skuId).toBe('27');
  });

  it('enters when the chat closes with an active offer', () => {
    const state = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: true },
      { type: 'chatClosed' },
    );

    expect(state.pillPhase).toBe('entering');
  });

  it('ignores the chat closing without an active offer', () => {
    expect(reduce(initial, { type: 'chatClosed' })).toBe(initial);
  });

  it('settles from entering to idle only', () => {
    const entering = reduce(initial, {
      type: 'offerPresented',
      offer: offerFor('27'),
      isChatOpen: false,
    });

    const idle = reduce(entering, { type: 'pillSettled' });
    expect(idle.pillPhase).toBe('idle');
    expect(reduce(idle, { type: 'pillSettled' })).toBe(idle);
  });

  it('updates a visible pill to another SKU without entering again', () => {
    const state = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: false },
      { type: 'pillSettled' },
      { type: 'offerPresented', offer: offerFor('28'), isChatOpen: false },
    );

    expect(state.pillPhase).toBe('idle');
    expect(state.offer.skuId).toBe('28');
  });

  it('hides the pill when the offer is withdrawn with the panel closed', () => {
    const state = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: false },
      { type: 'offerWithdrawn' },
    );

    expect(state.offer).toBeNull();
    expect(state.pillPhase).toBe('hidden');
  });

  describe('with the panel open', () => {
    const opened = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: false },
      { type: 'panelOpened' },
      { type: 'draftChanged', changes: { name: 'Ana' } },
    );

    it('updates the SKU and preview for another unavailable SKU', () => {
      const state = reduce(opened, {
        type: 'offerPresented',
        offer: offerFor('28'),
        isChatOpen: false,
      });

      expect(state.isPanelOpen).toBe(true);
      expect(state.offer.skuId).toBe('28');
      expect(state.offer.preview.variationLabel).toBe('Variation 28');
      expect(state.draft.name).toBe('Ana');
    });

    it('keeps everything when the offer is withdrawn', () => {
      expect(reduce(opened, { type: 'offerWithdrawn' })).toBe(opened);
    });

    it('returns a static pill on close, keeping the draft', () => {
      const state = reduce(opened, { type: 'panelClosed' });

      expect(state.isPanelOpen).toBe(false);
      expect(state.pillPhase).toBe('idle');
      expect(state.draft.name).toBe('Ana');
    });
  });

  describe('submission', () => {
    const filled = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: false },
      { type: 'panelOpened' },
    );

    it('moves form → submitting → confirmation and subscribes the SKU', () => {
      const submitting = reduce(filled, { type: 'submitStarted' });
      expect(submitting.panelStatus).toBe('submitting');

      const confirmed = reduce(submitting, { type: 'submitSettled' });
      expect(confirmed.panelStatus).toBe('confirmation');
      expect(confirmed.subscribedSkuIds).toEqual(['27']);
      expect(isOfferActive(confirmed)).toBe(false);
    });

    it('ignores a second start and a settle outside submitting', () => {
      const submitting = reduce(filled, { type: 'submitStarted' });

      expect(reduce(submitting, { type: 'submitStarted' })).toBe(submitting);
      expect(reduce(filled, { type: 'submitSettled' })).toBe(filled);
    });

    it('hides the pill after closing the confirmation', () => {
      const state = reduce(
        filled,
        { type: 'submitStarted' },
        { type: 'submitSettled' },
        { type: 'panelClosed' },
      );

      expect(state.pillPhase).toBe('hidden');
      expect(state.panelStatus).toBe('form');
    });

    it('keeps a subscribed SKU hidden and brings the pill back for another one', () => {
      const subscribed = reduce(
        filled,
        { type: 'submitStarted' },
        { type: 'submitSettled' },
        { type: 'panelClosed' },
      );

      const sameSku = reduce(subscribed, {
        type: 'offerPresented',
        offer: offerFor('27'),
        isChatOpen: false,
      });
      expect(sameSku.pillPhase).toBe('hidden');
      expect(isOfferActive(sameSku)).toBe(false);

      const otherSku = reduce(subscribed, {
        type: 'offerPresented',
        offer: offerFor('28'),
        isChatOpen: false,
      });
      expect(otherSku.pillPhase).toBe('entering');
      expect(isOfferActive(otherSku)).toBe(true);
    });

    it('keeps submitting across close and reopen while the request runs', () => {
      const state = reduce(
        filled,
        { type: 'submitStarted' },
        { type: 'panelClosed' },
        { type: 'panelOpened' },
      );

      expect(state.panelStatus).toBe('submitting');
      expect(reduce(state, { type: 'submitSettled' }).panelStatus).toBe(
        'confirmation',
      );
    });

    it('subscribes in the background when the panel closed before settling', () => {
      const state = reduce(
        filled,
        { type: 'submitStarted' },
        { type: 'panelClosed' },
        { type: 'submitSettled' },
      );

      expect(state.subscribedSkuIds).toEqual(['27']);
      expect(state.panelStatus).toBe('form');
      expect(state.pillPhase).toBe('hidden');
    });
  });

  describe('draft and validation', () => {
    it('clears the matching field error when the shopper types', () => {
      const failed = reduce(initial, {
        type: 'validationFailed',
        fieldErrors: { name: true, phone: true },
      });

      const typedName = reduce(failed, {
        type: 'draftChanged',
        changes: { name: 'A' },
      });
      expect(typedName.fieldErrors).toEqual({ name: false, phone: true });

      const typedPhone = reduce(typedName, {
        type: 'draftChanged',
        changes: { nationalNumber: '11' },
      });
      expect(typedPhone.fieldErrors).toEqual({ name: false, phone: false });
    });

    it('applies the store country only until the shopper edits the DDI', () => {
      const loaded = reduce(initial, {
        type: 'phoneCountryLoaded',
        phoneCountry: { alpha2: 'AR', ddi: '+54' },
      });
      expect(loaded.draft.ddi).toBe('+54');

      const edited = reduce(
        initial,
        { type: 'ddiChanged', ddi: '+1', nationalNumber: '' },
        {
          type: 'phoneCountryLoaded',
          phoneCountry: { alpha2: 'AR', ddi: '+54' },
        },
      );
      expect(edited.draft.ddi).toBe('+1');
      expect(edited.phoneCountry.alpha2).toBe('AR');
    });
  });

  it('resets everything on navigation except the phone country', () => {
    const state = reduce(
      initial,
      { type: 'offerPresented', offer: offerFor('27'), isChatOpen: false },
      { type: 'panelOpened' },
      { type: 'draftChanged', changes: { name: 'Ana' } },
      { type: 'submitStarted' },
      { type: 'submitSettled' },
      { type: 'navigationReset' },
    );

    expect(state).toEqual(initial);
  });
});
