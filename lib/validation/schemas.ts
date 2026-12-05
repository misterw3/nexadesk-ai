import { z } from "zod";

export const businessCategoryEnum = z.enum([
  "property_real_estate",
  "automotive_dealership",
  "ecommerce",
  "restaurant_cafe",
  "education_courses",
  "travel_tourism",
  "professional_services",
  "hotel_hospitality",
  "retail_store",
  "other",
]);

export const organizationRoleEnum = z.enum(["owner", "admin", "member"]);
export const channelEnum = z.enum(["website", "telegram", "whatsapp"]);
export const conversationStatusEnum = z.enum(["open", "waiting", "resolved"]);
export const leadStatusEnum = z.enum([
  "new",
  "contacted",
  "qualified",
  "converted",
  "lost",
]);

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const onboardingSchema = z.object({
  businessName: z.string().min(2, "Business name is required").max(120),
  category: businessCategoryEnum,
  description: z.string().min(10, "Please describe your business briefly").max(2000),
  assistantName: z.string().min(2, "Assistant name is required").max(80),
  primaryChannel: z.enum(["website", "telegram", "both"]),
  initialKnowledgeTitle: z.string().max(160).optional(),
  initialKnowledgeText: z.string().max(50000).optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(120),
  category: businessCategoryEnum,
  description: z.string().max(2000).nullable().optional(),
  website_url: z.string().url().or(z.literal("")).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  operating_hours: z.record(z.string(), z.string()).nullable().optional(),
  default_language: z.enum(["id", "en", "auto"]).optional(),
});

export const createChatbotSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
  primary_channel: z.enum(["website", "telegram", "both"]).default("both"),
});

export const updateChatbotSettingsSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
  is_active: z.boolean().optional(),
  primary_channel: z.enum(["website", "telegram", "both"]).optional(),
  system_prompt: z.string().min(10).max(6000),
  tone: z.enum(["professional", "friendly", "formal", "concise"]),
  welcome_message: z.string().min(2).max(500),
  fallback_message: z.string().min(2).max(500),
  supported_languages: z.array(z.enum(["id", "en"])).min(1),
  model: z.string().min(2).max(80),
  temperature: z.number().min(0).max(1),
  max_tokens: z.number().int().min(100).max(4096),
  enable_lead_capture: z.boolean(),
  enable_human_handoff: z.boolean(),
  enable_rag: z.boolean(),
});

export const widgetConfigSchema = z.object({
  chatbot_id: z.string().uuid(),
  enabled: z.boolean(),
  title: z.string().min(1).max(80),
  subtitle: z.string().max(120).nullable().optional(),
  welcome_message: z.string().min(1).max(500),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color"),
  position: z.enum(["bottom-right", "bottom-left"]),
  logo_url: z.string().url().or(z.literal("")).nullable().optional(),
  allowed_domains: z.array(z.string().min(1).max(255)).max(50),
  placeholder_text: z.string().min(1).max(120),
});

export const widgetChatRequestSchema = z.object({
  chatbotId: z.string().min(4).max(80),
  visitorId: z.string().min(4).max(120),
  conversationId: z.string().uuid().optional().nullable(),
  message: z.string().trim().min(1, "Message cannot be empty").max(2000, "Message is too long"),
  visitorName: z.string().max(120).optional(),
  visitorEmail: z.string().email().optional(),
});

export const telegramConnectSchema = z.object({
  chatbotId: z.string().uuid(),
  botToken: z
    .string()
    .trim()
    .regex(/^\d+:[A-Za-z0-9_-]{20,}$/, "Invalid Telegram Bot Token format"),
});

export const whatsappConnectSchema = z.object({
  chatbotId: z.string().uuid(),
  phoneNumberId: z.string().trim().min(5, "Phone Number ID wajib diisi").max(64),
  wabaId: z.string().trim().max(64).optional(),
  accessToken: z.string().trim().min(20, "Access Token Meta tidak valid"),
  appSecret: z.string().trim().max(128).optional(),
});

export const updateConversationSchema = z.object({
  status: conversationStatusEnum.optional(),
  human_handoff_active: z.boolean().optional(),
  assigned_to: z.string().uuid().nullable().optional(),
});

export const sendHumanReplySchema = z.object({
  content: z.string().trim().min(1).max(4000),
});

export const createLeadSchema = z.object({
  name: z.string().max(120).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  interest: z.string().max(500).nullable().optional(),
  budget: z.string().max(120).nullable().optional(),
  status: leadStatusEnum.default("new"),
  source_channel: channelEnum.default("website"),
  notes: z.string().max(2000).nullable().optional(),
  contact_id: z.string().uuid().nullable().optional(),
  conversation_id: z.string().uuid().nullable().optional(),
});

export const updateLeadSchema = z.object({
  name: z.string().max(120).nullable().optional(),
  email: z.string().email().or(z.literal("")).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  interest: z.string().max(500).nullable().optional(),
  budget: z.string().max(120).nullable().optional(),
  status: leadStatusEnum.optional(),
  notes: z.string().max(2000).nullable().optional(),
  assigned_to: z.string().uuid().nullable().optional(),
});

export const updateProfileSchema = z.object({
  full_name: z.string().min(2).max(120),
});

export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member"]),
});
