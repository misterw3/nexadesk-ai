import OpenAI from "openai";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/security/encryption";

export type AIProviderType = "platform" | "openai" | "gemini" | "groq" | "custom";

export interface ResolvedAIConfig {
  client: OpenAI;
  provider: AIProviderType;
  baseURL?: string;
  model: string;
  embeddingModel: string;
  useChatCompletions: boolean;
  isOrgCustomKey: boolean;
}

export const AI_PROVIDER_PRESETS: Record<
  Exclude<AIProviderType, "platform" | "custom">,
  { baseUrl: string; defaultModel: string; defaultEmbeddingModel: string }
> = {
  openai: {
    baseUrl: "",
    defaultModel: "gpt-4o-mini",
    defaultEmbeddingModel: "text-embedding-3-small",
  },
  gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultModel: "gemini-3.5-flash-lite",
    defaultEmbeddingModel: "gemini-embedding-001",
  },
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    defaultEmbeddingModel: "text-embedding-3-small",
  },
};

let cachedClient: OpenAI | null = null;
let cachedConfigKey = "";

export function getOpenAIClient(): OpenAI {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is not configured. Set it in .env.local or configure an organization AI API Key in Settings."
    );
  }

  const configKey = `${env.OPENAI_API_KEY.slice(0, 8)}|${env.OPENAI_BASE_URL || "default"}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      ...(env.OPENAI_BASE_URL ? { baseURL: env.OPENAI_BASE_URL } : {}),
    });
    cachedConfigKey = configKey;
  }
  return cachedClient;
}

export function isCustomOpenAIBaseUrl(): boolean {
  const env = getServerEnv();
  return Boolean(env.OPENAI_BASE_URL);
}

/**
 * Resolves the AI client & models for a specific organization:
 * 1. If the organization configured its own encrypted AI API key (BYOK), decrypt and use it.
 * 2. Otherwise fall back to the platform-level OPENAI_API_KEY from environment variables.
 */
export async function resolveOrgAIConfig(
  organizationId: string,
  fallbackChatbotModel?: string | null
): Promise<ResolvedAIConfig | null> {
  const env = getServerEnv();

  try {
    const admin = createAdminClient();
    const { data: org } = await admin
      .from("organizations")
      .select(
        "ai_provider, ai_base_url, ai_model, ai_embedding_model, encrypted_ai_api_key"
      )
      .eq("id", organizationId)
      .maybeSingle();

    if (
      org &&
      org.ai_provider &&
      org.ai_provider !== "platform" &&
      org.encrypted_ai_api_key
    ) {
      const apiKey = decryptSecret(org.encrypted_ai_api_key);
      const provider = org.ai_provider as AIProviderType;
      const preset =
        provider === "openai" || provider === "gemini" || provider === "groq"
          ? AI_PROVIDER_PRESETS[provider]
          : null;

      const baseURL = (org.ai_base_url || preset?.baseUrl || "").trim() || undefined;
      const model =
        (org.ai_model || "").trim() ||
        preset?.defaultModel ||
        fallbackChatbotModel ||
        "gpt-4o-mini";
      const embeddingModel =
        (org.ai_embedding_model || "").trim() ||
        preset?.defaultEmbeddingModel ||
        "text-embedding-3-small";

      const client = new OpenAI({
        apiKey,
        ...(baseURL ? { baseURL } : {}),
      });

      return {
        client,
        provider,
        baseURL,
        model,
        embeddingModel,
        useChatCompletions: Boolean(baseURL),
        isOrgCustomKey: true,
      };
    }
  } catch {
    // Column might not exist yet before migration — gracefully fall back to platform key
  }

  if (!env.OPENAI_API_KEY) {
    return null;
  }

  const baseURL = env.OPENAI_BASE_URL || undefined;
  return {
    client: getOpenAIClient(),
    provider: "platform",
    baseURL,
    model: baseURL
      ? env.OPENAI_MODEL || "gemini-2.5-flash"
      : fallbackChatbotModel || env.OPENAI_MODEL || "gpt-4o-mini",
    embeddingModel: env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
    useChatCompletions: Boolean(baseURL),
    isOrgCustomKey: false,
  };
}

export async function createEmbeddings(
  inputs: string[],
  orgConfig?: ResolvedAIConfig | null
): Promise<{ embeddings: number[][]; totalTokens: number; model: string }> {
  const env = getServerEnv();
  if (inputs.length === 0) {
    return {
      embeddings: [],
      totalTokens: 0,
      model: orgConfig?.embeddingModel || env.OPENAI_EMBEDDING_MODEL,
    };
  }

  const client = orgConfig ? orgConfig.client : getOpenAIClient();
  const model =
    orgConfig?.embeddingModel ||
    env.OPENAI_EMBEDDING_MODEL ||
    "text-embedding-3-small";

  const response = await client.embeddings.create({
    model,
    input: inputs,
    dimensions: 1536,
  });

  const embeddings = response.data
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);

  return {
    embeddings,
    totalTokens: response.usage?.total_tokens ?? 0,
    model,
  };
}
