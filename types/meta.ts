/** Shared types for Meta Pixel and Meta Conversions API (CAPI) events. */

export type MetaStandardEventName =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

export type MetaContentItem = {
  id: string;
  quantity: number;
  item_price?: number;
  title?: string;
  category?: string;
  delivery_category?: "in_store" | "curbside" | "home_delivery";
};

export type MetaCustomData = {
  currency?: string;
  value?: number;
  content_name?: string;
  content_category?: string;
  content_type?: "product" | "product_group";
  content_ids?: string[];
  contents?: MetaContentItem[];
  num_items?: number;
  order_id?: string;
  delivery_category?: "in_store" | "curbside" | "home_delivery";
  customer_segmentation?:
    | "new_customer_to_business"
    | "existing_customer_to_business";
  payment_method?: string;
  shipping_provider?: string;
  shipping_amount?: number;
  tax_amount?: number;
  discount_amount?: number;
};

export type MetaUserDataInput = {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  externalId?: string | null;
  clientIpAddress?: string | null;
  clientUserAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
};

export type MetaCapiEventInput = {
  eventName: MetaStandardEventName;
  eventId: string;
  eventSourceUrl?: string;
  eventTime?: number;
  userData?: MetaUserDataInput;
  customData?: MetaCustomData;
};

export type MetaClientTrackRequest = {
  eventName: MetaStandardEventName;
  eventId: string;
  eventSourceUrl?: string;
  customData?: MetaCustomData;
};
