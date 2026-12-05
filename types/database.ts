export type OrganizationRole = "owner" | "admin" | "member";

export type BusinessCategory =
  | "property_real_estate"
  | "automotive_dealership"
  | "ecommerce"
  | "restaurant_cafe"
  | "education_courses"
  | "travel_tourism"
  | "professional_services"
  | "hotel_hospitality"
  | "retail_store"
  | "other";

export const BUSINESS_CATEGORIES: { value: BusinessCategory; label: string; description: string }[] = [
  { value: "property_real_estate", label: "Property & Real Estate", description: "Developers, agents, rentals, and property management" },
  { value: "automotive_dealership", label: "Automotive & Dealerships", description: "Car/motorcycle dealers, service centers, spare parts" },
  { value: "ecommerce", label: "E-Commerce", description: "Online stores, DTC brands, marketplaces" },
  { value: "restaurant_cafe", label: "Restaurants & Cafes", description: "F&B, catering, coffee shops, bakeries" },
  { value: "education_courses", label: "Education & Courses", description: "Schools, bootcamps, tutoring, online courses" },
  { value: "travel_tourism", label: "Travel & Tourism", description: "Tour operators, travel agencies, ticketing" },
  { value: "professional_services", label: "Professional Services", description: "Legal, accounting, consulting, agencies, clinics" },
  { value: "hotel_hospitality", label: "Hotels & Hospitality", description: "Hotels, villas, resorts, event venues" },
  { value: "retail_store", label: "Retail Stores", description: "Brick-and-mortar shops, showrooms, distributors" },
  { value: "other", label: "Other Business", description: "General business and custom workflows" },
];

export type ChannelType = "website" | "telegram" | "whatsapp";
export type ConversationStatus = "open" | "waiting" | "resolved";
export type MessageSenderType = "customer" | "assistant" | "human_agent" | "system";
export type DocumentStatus = "pending" | "processing" | "indexed" | "failed";
export type LeadStatus = "new" | "contacted" | "qualified" | "converted" | "lost";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled";
export type TelegramConnectionStatus = "connected" | "disconnected" | "error";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  is_super_admin: boolean;
  default_organization_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  category: BusinessCategory;
  description: string | null;
  website_url: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  operating_hours: Record<string, string> | null;
  logo_url: string | null;
  default_language: "id" | "en" | "auto";
  onboarding_completed: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrganizationRole;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, "id" | "email" | "full_name" | "avatar_url">;
}

export interface Chatbot {
  id: string;
  organization_id: string;
  public_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  primary_channel: "website" | "telegram" | "both";
  created_at: string;
  updated_at: string;
  chatbot_settings?: ChatbotSettings | null;
}

export interface ChatbotSettings {
  id: string;
  organization_id: string;
  chatbot_id: string;
  system_prompt: string;
  tone: "professional" | "friendly" | "formal" | "concise";
  welcome_message: string;
  fallback_message: string;
  supported_languages: string[];
  model: string;
  temperature: number;
  max_tokens: number;
  enable_lead_capture: boolean;
  enable_human_handoff: boolean;
  enable_rag: boolean;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocument {
  id: string;
  organization_id: string;
  chatbot_id: string | null;
  title: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  status: DocumentStatus;
  chunk_count: number;
  error_message: string | null;
  uploaded_by: string | null;
  indexed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeChunk {
  id: string;
  organization_id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Contact {
  id: string;
  organization_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  telegram_user_id: string | null;
  telegram_username: string | null;
  whatsapp_wa_id?: string | null;
  visitor_id: string | null;
  source_channel: ChannelType;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  organization_id: string;
  contact_id: string | null;
  conversation_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  interest: string | null;
  budget: string | null;
  status: LeadStatus;
  source_channel: ChannelType;
  notes: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  organization_id: string;
  chatbot_id: string;
  contact_id: string | null;
  channel: ChannelType;
  external_chat_id: string | null;
  status: ConversationStatus;
  human_handoff_active: boolean;
  handoff_reason: string | null;
  assigned_to: string | null;
  last_message_at: string;
  last_message_preview: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  contacts?: Contact | null;
  chatbots?: Pick<Chatbot, "id" | "name" | "public_id"> | null;
}

export interface Message {
  id: string;
  organization_id: string;
  conversation_id: string;
  sender_type: MessageSenderType;
  sender_id: string | null;
  content: string;
  channel: ChannelType;
  external_message_id: string | null;
  tokens_used: number | null;
  response_time_ms: number | null;
  rag_chunks_used: number;
  tool_calls: Record<string, unknown>[] | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TelegramConnection {
  id: string;
  organization_id: string;
  chatbot_id: string;
  bot_id: string;
  bot_username: string;
  bot_display_name: string;
  webhook_url: string | null;
  status: TelegramConnectionStatus;
  last_error: string | null;
  connected_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppConnection {
  id: string;
  organization_id: string;
  chatbot_id: string;
  phone_number_id: string;
  waba_id: string | null;
  display_phone_number: string | null;
  verified_name: string | null;
  webhook_url: string | null;
  status: "connected" | "disconnected" | "error";
  last_error: string | null;
  connected_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WidgetConfiguration {
  id: string;
  organization_id: string;
  chatbot_id: string;
  enabled: boolean;
  title: string;
  subtitle: string | null;
  welcome_message: string;
  primary_color: string;
  position: "bottom-right" | "bottom-left";
  logo_url: string | null;
  allowed_domains: string[];
  placeholder_text: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_monthly_idr: number;
  price_monthly_usd: number;
  max_chatbots: number;
  max_documents: number;
  max_team_members: number;
  max_monthly_conversations: number;
  max_monthly_ai_tokens: number;
  max_telegram_connections: number;
  allow_widget_customization: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  organization_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  payment_provider: "midtrans" | "xendit" | "manual" | null;
  external_subscription_id: string | null;
  current_period_start: string;
  current_period_end: string;
  created_at: string;
  updated_at: string;
  subscription_plans?: SubscriptionPlan | null;
}

export interface AuditLog {
  id: string;
  organization_id: string | null;
  actor_user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
