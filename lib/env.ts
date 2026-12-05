import { z } from "zod";

const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_BASE_URL: z.string().url().optional(),
  OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().min(1).default("text-embedding-3-small"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ENCRYPTION_KEY: z.string().min(32).optional(),
  TELEGRAM_WEBHOOK_BASE_URL: z.string().url().optional(),
  MIDTRANS_SERVER_KEY: z.string().optional(),
  MIDTRANS_CLIENT_KEY: z.string().optional(),
  MIDTRANS_IS_PRODUCTION: z.enum(["true", "false"]).optional(),
  XENDIT_SECRET_KEY: z.string().optional(),
  XENDIT_WEBHOOK_VERIFICATION_TOKEN: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      undefined,
    SUPABASE_SECRET_KEY:
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || undefined,
    OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-4o-mini",
    OPENAI_EMBEDDING_MODEL:
      process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
    APP_URL: process.env.APP_URL || "http://localhost:3000",
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || undefined,
    TELEGRAM_WEBHOOK_BASE_URL:
      process.env.TELEGRAM_WEBHOOK_BASE_URL || undefined,
    MIDTRANS_SERVER_KEY: process.env.MIDTRANS_SERVER_KEY || undefined,
    MIDTRANS_CLIENT_KEY: process.env.MIDTRANS_CLIENT_KEY || undefined,
    MIDTRANS_IS_PRODUCTION:
      process.env.MIDTRANS_IS_PRODUCTION === "true" ? "true" : "false",
    XENDIT_SECRET_KEY: process.env.XENDIT_SECRET_KEY || undefined,
    XENDIT_WEBHOOK_VERIFICATION_TOKEN:
      process.env.XENDIT_WEBHOOK_VERIFICATION_TOKEN || undefined,
  });

  if (!parsed.success) {
    // Return safe defaults while exposing validation issues via getIntegrationStatus()
    return {
      OPENAI_MODEL: "gpt-4o-mini",
      OPENAI_EMBEDDING_MODEL: "text-embedding-3-small",
      APP_URL: "http://localhost:3000",
    };
  }

  return parsed.data;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && url.startsWith("http"));
}

export function isSupabaseAdminConfigured(): boolean {
  const key =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return isSupabaseConfigured() && Boolean(key);
}

export function isOpenAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function isEncryptionConfigured(): boolean {
  const key = process.env.ENCRYPTION_KEY;
  return Boolean(key && key.length >= 32);
}

export function isTelegramWebhookBaseConfigured(): boolean {
  const base = process.env.TELEGRAM_WEBHOOK_BASE_URL;
  return Boolean(base && base.startsWith("https://"));
}

export function getIntegrationStatus() {
  return {
    supabase: isSupabaseConfigured(),
    supabaseAdmin: isSupabaseAdminConfigured(),
    openai: isOpenAIConfigured(),
    encryption: isEncryptionConfigured(),
    telegramWebhookBase: isTelegramWebhookBaseConfigured(),
    midtrans: Boolean(process.env.MIDTRANS_SERVER_KEY),
    xendit: Boolean(process.env.XENDIT_SECRET_KEY),
  };
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
