// Mirrors `webchat-service-storefront-events` 1.0.0 from the 012 architecture
// document (arch-v3). The unions are closed on purpose: events MUST NOT carry
// anything beyond these attributes (FR-035), and `offerFormat` is only `pill`
// (FR-036).

export type VisitMode =
  | 'with_shopping_assistant'
  | 'without_shopping_assistant';

export type OfferFormat = 'pill';

export type StorefrontEventName =
  | 'back_in_stock_offer_shown'
  | 'back_in_stock_panel_opened';

export interface StorefrontEventAttributes {
  visitMode: VisitMode;
  offerFormat: OfferFormat;
}

export interface TrackStorefrontEventInput {
  name: StorefrontEventName;
  attributes: StorefrontEventAttributes;
}

export type StorefrontEventErrorCode =
  | 'VALIDATION'
  | 'HTTP'
  | 'NETWORK'
  | 'TIMEOUT';

export interface StorefrontEventErrorPayload {
  code: StorefrontEventErrorCode;
  eventName: string;
  status?: number;
  attempt: number;
}

export interface SubscribeBackInStockMeasurementFields {
  visitMode?: VisitMode;
  offerFormat?: OfferFormat;
}
