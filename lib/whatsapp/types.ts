export interface WhatsAppPhoneNumberInfo {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
}

export interface WhatsAppInboundMessage {
  from: string; // Customer WhatsApp ID (phone number without +)
  id: string; // wamid...
  timestamp: string;
  type: "text" | "image" | "document" | "audio" | "video" | "sticker" | "interactive" | "button" | string;
  text?: {
    body: string;
  };
  button?: {
    text: string;
  };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
  };
}

export interface WhatsAppWebhookValue {
  messaging_product: "whatsapp";
  metadata: {
    display_phone_number: string;
    phone_number_id: string;
  };
  contacts?: Array<{
    profile?: { name?: string };
    wa_id: string;
  }>;
  messages?: WhatsAppInboundMessage[];
  statuses?: Array<{
    id: string;
    status: string;
    timestamp: string;
    recipient_id: string;
  }>;
}

export interface WhatsAppWebhookPayload {
  object: string;
  entry?: Array<{
    id: string;
    changes?: Array<{
      field: string;
      value: WhatsAppWebhookValue;
    }>;
  }>;
}
