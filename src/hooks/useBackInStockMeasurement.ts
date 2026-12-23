import { useMemo } from 'react';
import { useChatContext } from '@/contexts/ChatContext';
import { useBackInStockVisitTracker } from '@/contexts/BackInStockMeasurementContext';
import { recordConversationStarterEvent } from '@/utils/conversationStartersLog';
import { toVisitMode, withSessionId } from '@/utils/backInStockMeasurement';
import type { OfferFormat } from '@/types/storefrontEvents';

export type BackInStockOfferSource = 'pdp' | 'manual';

export type BackInStockVisitEndReason =
  | 'navigation'
  | 'not_pdp'
  | 'other_product';

export interface BackInStockMarkOptions {
  offerFormat: OfferFormat;
  source: BackInStockOfferSource;
  skuId?: string;
}

export interface BackInStockMeasurement {
  startVisit(identity: string): void;
  endVisit(reason: BackInStockVisitEndReason): void;
  markOfferShown(options: BackInStockMarkOptions): void;
  markPanelOpened(options: BackInStockMarkOptions): void;
}

export function useBackInStockMeasurement(): BackInStockMeasurement {
  const tracker = useBackInStockVisitTracker();
  const { service, config, isBackInStockOnlyMode } = useChatContext();
  const isEmbedded = config?.embedded === true;

  return useMemo(() => {
    const log = (phase: string, detail: Record<string, unknown>) => {
      recordConversationStarterEvent(
        phase,
        'info',
        withSessionId(detail, () => service?.getSessionId?.()),
      );
    };

    // Simulations and the merchant preview must not inflate the store counts.
    const isExcluded = (source: BackInStockOfferSource) =>
      isEmbedded || source === 'manual';

    const visitMode = toVisitMode(isBackInStockOnlyMode === true);

    return {
      startVisit(identity: string) {
        const previousIdentity = tracker.getVisitIdentity();
        if (!tracker.startVisit(identity)) return;
        if (previousIdentity !== null) {
          log('back_in_stock_visit_ended', { reason: 'other_product' });
        }
        log('back_in_stock_visit_started', { productIdentity: identity });
      },

      endVisit(reason: BackInStockVisitEndReason) {
        if (tracker.endVisit()) {
          log('back_in_stock_visit_ended', { reason });
        }
      },

      markOfferShown({ offerFormat, source, skuId = '' }) {
        if (isExcluded(source)) return;
        const { emitted } = tracker.markOfferShown({ visitMode, offerFormat });
        log('back_in_stock_offer_shown', {
          skuId,
          visitMode,
          offerFormat,
          elapsedMs: Math.round(performance.now()),
          counted: emitted,
        });
      },

      markPanelOpened({ offerFormat, source, skuId = '' }) {
        if (isExcluded(source)) return;
        const { emitted } = tracker.markPanelOpened({ visitMode, offerFormat });
        log('back_in_stock_panel_opened', {
          skuId,
          offerFormat,
          counted: emitted,
        });
      },
    };
  }, [tracker, service, isEmbedded, isBackInStockOnlyMode]);
}

export default useBackInStockMeasurement;
