import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useChatContext } from '@/contexts/ChatContext';
import { recordConversationStarterEvent } from '@/utils/conversationStartersLog';
import {
  BackInStockVisitTracker,
  createBackInStockVisitTracker,
  withSessionId,
} from '@/utils/backInStockMeasurement';
import type {
  StorefrontEventErrorPayload,
  TrackStorefrontEventInput,
} from '@/types/storefrontEvents';

const BackInStockMeasurementContext =
  createContext<BackInStockVisitTracker | null>(null);

export interface BackInStockMeasurementProviderProps {
  children?: ReactNode;
}

export function BackInStockMeasurementProvider({
  children,
}: BackInStockMeasurementProviderProps) {
  const { service } = useChatContext();
  const serviceRef = useRef(service);
  serviceRef.current = service;

  const trackerRef = useRef<BackInStockVisitTracker | null>(null);
  if (trackerRef.current === null) {
    trackerRef.current = createBackInStockVisitTracker({
      track: (input: TrackStorefrontEventInput) => {
        // Older service builds have no storefront events API yet.
        const trackStorefrontEvent = serviceRef.current?.trackStorefrontEvent;
        if (typeof trackStorefrontEvent !== 'function') return;
        trackStorefrontEvent.call(serviceRef.current, input);
      },
    });
  }

  useEffect(() => {
    if (typeof service?.on !== 'function') return undefined;

    const handleTrackError = (payload: StorefrontEventErrorPayload) => {
      recordConversationStarterEvent(
        'back_in_stock_track_error',
        'warn',
        withSessionId(
          {
            code: payload?.code,
            eventName: payload?.eventName,
            status: payload?.status,
            attempt: payload?.attempt,
          },
          () => service.getSessionId?.(),
        ),
      );
    };

    service.on('storefrontEvent:error', handleTrackError);
    return () => service.off?.('storefrontEvent:error', handleTrackError);
  }, [service]);

  return (
    <BackInStockMeasurementContext.Provider value={trackerRef.current}>
      {children}
    </BackInStockMeasurementContext.Provider>
  );
}

export function useBackInStockVisitTracker(): BackInStockVisitTracker {
  const tracker = useContext(BackInStockMeasurementContext);
  if (!tracker) {
    throw new Error(
      'useBackInStockVisitTracker must be used within BackInStockMeasurementProvider',
    );
  }
  return tracker;
}

export default BackInStockMeasurementContext;
