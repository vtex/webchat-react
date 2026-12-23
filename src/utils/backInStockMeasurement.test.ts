import {
  buildVisitIdentity,
  createBackInStockVisitTracker,
  toVisitMode,
  withSessionId,
} from './backInStockMeasurement';

const pillWithAssistant = {
  visitMode: 'with_shopping_assistant' as const,
  offerFormat: 'pill' as const,
};

function setup() {
  const track = jest.fn();
  const tracker = createBackInStockVisitTracker({ track });
  return { track, tracker };
}

describe('toVisitMode', () => {
  it('maps back-in-stock-only mode to the visit without the assistant', () => {
    expect(toVisitMode(true)).toBe('without_shopping_assistant');
  });

  it('maps every other session to the visit with the assistant', () => {
    expect(toVisitMode(false)).toBe('with_shopping_assistant');
  });
});

describe('buildVisitIdentity', () => {
  it('keys the visit by account and product id', () => {
    expect(buildVisitIdentity('store', 'product-1', '/shoe-xl/p')).toBe(
      'store:product-1',
    );
  });

  it('falls back to the pathname when the product id is missing', () => {
    expect(buildVisitIdentity('store', '', '/shoe-xl/p')).toBe(
      'store:/shoe-xl/p',
    );
    expect(buildVisitIdentity('store', null, '/shoe-xl/p')).toBe(
      'store:/shoe-xl/p',
    );
  });
});

describe('withSessionId', () => {
  it('adds the session id when the service returns one', () => {
    expect(withSessionId({ reason: 'not_pdp' }, () => 'session-1')).toEqual({
      reason: 'not_pdp',
      sessionId: 'session-1',
    });
  });

  it('omits the key when there is no session id', () => {
    expect(withSessionId({ reason: 'not_pdp' }, () => undefined)).toEqual({
      reason: 'not_pdp',
    });
    expect(withSessionId({ reason: 'not_pdp' }, () => '')).toEqual({
      reason: 'not_pdp',
    });
  });
});

describe('createBackInStockVisitTracker', () => {
  it('emits nothing when there is no visit', () => {
    const { track, tracker } = setup();

    expect(tracker.markOfferShown(pillWithAssistant)).toEqual({
      emitted: false,
    });
    expect(tracker.markPanelOpened(pillWithAssistant)).toEqual({
      emitted: false,
    });
    expect(track).not.toHaveBeenCalled();
  });

  it('emits exactly the closed event shape on the first appearance', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');

    expect(tracker.markOfferShown(pillWithAssistant)).toEqual({
      emitted: true,
    });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'with_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });

  it('counts one appearance per visit however often the offer returns', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');

    tracker.markOfferShown(pillWithAssistant);
    tracker.markOfferShown(pillWithAssistant);
    tracker.markOfferShown(pillWithAssistant);

    expect(track).toHaveBeenCalledTimes(1);
  });

  it('keeps the visit when it starts again with the same identity', () => {
    const { track, tracker } = setup();

    expect(tracker.startVisit('store:product-1')).toBe(true);
    tracker.markOfferShown(pillWithAssistant);
    expect(tracker.startVisit('store:product-1')).toBe(false);
    tracker.markOfferShown(pillWithAssistant);

    expect(track).toHaveBeenCalledTimes(1);
    expect(tracker.getVisitIdentity()).toBe('store:product-1');
  });

  it('starts a new visit for another product', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');
    tracker.markOfferShown(pillWithAssistant);

    expect(tracker.startVisit('store:product-2')).toBe(true);
    tracker.markOfferShown(pillWithAssistant);

    expect(track).toHaveBeenCalledTimes(2);
  });

  it('starts a new visit after leaving and coming back to the product', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');
    tracker.markOfferShown(pillWithAssistant);

    expect(tracker.endVisit()).toBe(true);
    expect(tracker.getVisitIdentity()).toBeNull();
    expect(tracker.startVisit('store:product-1')).toBe(true);
    tracker.markOfferShown(pillWithAssistant);

    expect(track).toHaveBeenCalledTimes(2);
  });

  it('reports no ended visit when none was active', () => {
    const { tracker } = setup();

    expect(tracker.endVisit()).toBe(false);
  });

  it('counts the panel opening only after an appearance', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');

    expect(tracker.markPanelOpened(pillWithAssistant)).toEqual({
      emitted: false,
    });
    tracker.markOfferShown(pillWithAssistant);
    expect(tracker.markPanelOpened(pillWithAssistant)).toEqual({
      emitted: true,
    });

    expect(track).toHaveBeenLastCalledWith({
      name: 'back_in_stock_panel_opened',
      attributes: {
        visitMode: 'with_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });

  it('counts one panel opening per appearance despite reopening', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');
    tracker.markOfferShown(pillWithAssistant);

    tracker.markPanelOpened(pillWithAssistant);
    tracker.markPanelOpened(pillWithAssistant);

    const openings = track.mock.calls.filter(
      ([input]) => input.name === 'back_in_stock_panel_opened',
    );
    expect(openings).toHaveLength(1);
  });

  it('carries the pill format and the visit without the assistant', () => {
    const { track, tracker } = setup();
    tracker.startVisit('store:product-1');

    tracker.markOfferShown({
      visitMode: 'without_shopping_assistant',
      offerFormat: 'pill',
    });

    expect(track).toHaveBeenCalledWith({
      name: 'back_in_stock_offer_shown',
      attributes: {
        visitMode: 'without_shopping_assistant',
        offerFormat: 'pill',
      },
    });
  });
});
