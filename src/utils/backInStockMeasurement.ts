import type {
  StorefrontEventAttributes,
  StorefrontEventName,
  TrackStorefrontEventInput,
  VisitMode,
} from '@/types/storefrontEvents';

export interface BackInStockMarkResult {
  emitted: boolean;
}

export interface BackInStockVisitTracker {
  startVisit(identity: string): boolean;
  endVisit(): boolean;
  markOfferShown(attributes: StorefrontEventAttributes): BackInStockMarkResult;
  markPanelOpened(attributes: StorefrontEventAttributes): BackInStockMarkResult;
  getVisitIdentity(): string | null;
}

export interface BackInStockVisitTrackerOptions {
  track: (input: TrackStorefrontEventInput) => void;
}

interface BackInStockVisit {
  identity: string | null;
  hasCountedAppearance: boolean;
  hasCountedPanelOpen: boolean;
}

export function toVisitMode(isBackInStockOnlyMode: boolean): VisitMode {
  return isBackInStockOnlyMode
    ? 'without_shopping_assistant'
    : 'with_shopping_assistant';
}

// A visit is keyed by product, not by URL, so a FastStore variant slug of the
// same product never counts as a new appearance (FR-032).
export function buildVisitIdentity(
  account: string,
  productId: string | null | undefined,
  pathname: string,
): string {
  const hasProductId = typeof productId === 'string' && productId !== '';
  return `${account}:${hasProductId ? productId : pathname}`;
}

export function withSessionId<T extends Record<string, unknown>>(
  detail: T,
  readSessionId: () => unknown,
): T & { sessionId?: string } {
  const sessionId = readSessionId();
  if (typeof sessionId !== 'string' || sessionId === '') return detail;
  return { ...detail, sessionId };
}

export function createBackInStockVisitTracker({
  track,
}: BackInStockVisitTrackerOptions): BackInStockVisitTracker {
  const visit: BackInStockVisit = {
    identity: null,
    hasCountedAppearance: false,
    hasCountedPanelOpen: false,
  };

  function emit(
    name: StorefrontEventName,
    attributes: StorefrontEventAttributes,
  ): void {
    track({
      name,
      attributes: {
        visitMode: attributes.visitMode,
        offerFormat: attributes.offerFormat,
      },
    });
  }

  function startVisit(identity: string): boolean {
    if (visit.identity === identity) return false;
    visit.identity = identity;
    visit.hasCountedAppearance = false;
    visit.hasCountedPanelOpen = false;
    return true;
  }

  function endVisit(): boolean {
    const hadVisit = visit.identity !== null;
    visit.identity = null;
    visit.hasCountedAppearance = false;
    visit.hasCountedPanelOpen = false;
    return hadVisit;
  }

  function markOfferShown(
    attributes: StorefrontEventAttributes,
  ): BackInStockMarkResult {
    if (visit.identity === null || visit.hasCountedAppearance) {
      return { emitted: false };
    }
    visit.hasCountedAppearance = true;
    emit('back_in_stock_offer_shown', attributes);
    return { emitted: true };
  }

  function markPanelOpened(
    attributes: StorefrontEventAttributes,
  ): BackInStockMarkResult {
    const canCount =
      visit.identity !== null &&
      visit.hasCountedAppearance &&
      !visit.hasCountedPanelOpen;
    if (!canCount) return { emitted: false };
    visit.hasCountedPanelOpen = true;
    emit('back_in_stock_panel_opened', attributes);
    return { emitted: true };
  }

  return {
    startVisit,
    endVisit,
    markOfferShown,
    markPanelOpened,
    getVisitIdentity: () => visit.identity,
  };
}
