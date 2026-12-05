import type { ResponseInputItem } from "openai/resources/responses/responses";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";
import { createAdminClient } from "@/lib/supabase/server";
import { resolveOrgAIConfig } from "@/lib/ai/openai-client";
import { buildSystemInstructions } from "@/lib/ai/prompt-builder";
import { AI_TOOL_DEFINITIONS, executeAITool } from "@/lib/ai/tools";
import { searchOrganizationKnowledge } from "@/services/knowledge.service";
import {
  enforceMonthlyTokenLimit,
  enforceSubscriptionActive,
} from "@/services/subscription.service";
import type {
  ChannelType,
  Chatbot,
  ChatbotSettings,
  Organization,
} from "@/types/database";

export interface GenerateReplyParams {
  organizationId: string;
  chatbotId: string;
  conversationId: string | null;
  contactId: string | null;
  channel: ChannelType;
  userMessage: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface GenerateReplyResult {
  reply: string;
  tokensUsed: number;
  responseTimeMs: number;
  ragChunksUsed: number;
  handoffTriggered: boolean;
  toolCalls: Array<{ name: string; arguments: string }>;
}

const CHAT_COMPLETION_TOOLS: ChatCompletionTool[] = AI_TOOL_DEFINITIONS.map(
  (t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description ?? undefined,
      parameters: (t.parameters ?? { type: "object", properties: {} }) as Record<
        string,
        unknown
      >,
    },
  })
);

export async function generateAssistantReply(
  params: GenerateReplyParams
): Promise<GenerateReplyResult> {
  const startedAt = Date.now();
  const admin = createAdminClient();

  // 1. Load organization, chatbot, and settings strictly scoped by organizationId
  const [{ data: org }, { data: chatbot }, { data: settings }] =
    await Promise.all([
      admin
        .from("organizations")
        .select("*")
        .eq("id", params.organizationId)
        .single(),
      admin
        .from("chatbots")
        .select("*")
        .eq("id", params.chatbotId)
        .eq("organization_id", params.organizationId)
        .single(),
      admin
        .from("chatbot_settings")
        .select("*")
        .eq("chatbot_id", params.chatbotId)
        .eq("organization_id", params.organizationId)
        .single(),
    ]);

  if (!org || !chatbot || !settings) {
    throw new Error("Chatbot or organization configuration not found.");
  }

  if (!chatbot.is_active) {
    return {
      reply:
        "Asisten AI sedang dijeda sementara. Silakan hubungi tim kami secara langsung.",
      tokensUsed: 0,
      responseTimeMs: Date.now() - startedAt,
      ragChunksUsed: 0,
      handoffTriggered: false,
      toolCalls: [],
    };
  }

  // 2. Enforce active subscription status & monthly AI token quota server-side
  const activeCheck = await enforceSubscriptionActive(params.organizationId);
  if (!activeCheck.allowed) {
    return {
      reply:
        "Layanan asisten AI sedang tidak aktif karena masa langganan telah berakhir. Silakan hubungi tim kami secara langsung.",
      tokensUsed: 0,
      responseTimeMs: Date.now() - startedAt,
      ragChunksUsed: 0,
      handoffTriggered: false,
      toolCalls: [],
    };
  }

  const tokenLimit = await enforceMonthlyTokenLimit(params.organizationId);
  if (!tokenLimit.allowed) {
    return {
      reply:
        "Asisten otomatis telah mencapai batas penggunaan bulanan. Tim kami akan segera membantu Anda.",
      tokensUsed: 0,
      responseTimeMs: Date.now() - startedAt,
      ragChunksUsed: 0,
      handoffTriggered: false,
      toolCalls: [],
    };
  }

  // 3. Initial scoped RAG retrieval
  let retrievedChunks: Awaited<ReturnType<typeof searchOrganizationKnowledge>> =
    [];
  if (settings.enable_rag) {
    try {
      retrievedChunks = await searchOrganizationKnowledge({
        organizationId: params.organizationId,
        chatbotId: params.chatbotId,
        query: params.userMessage,
        limit: 5,
      });
    } catch {
      retrievedChunks = [];
    }
  }

  const aiConfig = await resolveOrgAIConfig(
    params.organizationId,
    settings.model
  );

  if (!aiConfig) {
    return {
      reply:
        "Respons AI belum aktif karena API Key AI belum dikonfigurasi (baik di Pengaturan Organisasi maupun server).",
      tokensUsed: 0,
      responseTimeMs: Date.now() - startedAt,
      ragChunksUsed: retrievedChunks.length,
      handoffTriggered: false,
      toolCalls: [],
    };
  }

  const instructions = buildSystemInstructions({
    organization: org as Organization,
    chatbot: chatbot as Chatbot,
    settings: settings as ChatbotSettings,
    retrievedChunks,
  });

  const useCompatibleApi = aiConfig.useChatCompletions;
  const model = aiConfig.model;
  const client = aiConfig.client;

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalRagChunks = retrievedChunks.length;
  let handoffTriggered = false;
  const recordedToolCalls: Array<{ name: string; arguments: string }> = [];
  let replyText = "";

  if (useCompatibleApi) {
    // OpenAI-compatible Chat Completions API path (Google Gemini, Groq, OpenRouter, etc.)
    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: instructions },
      ...(params.history ?? []).slice(-10).map((h) => ({
        role: h.role,
        content: h.content,
      })),
      { role: "user", content: params.userMessage },
    ];

    let round = 0;
    while (round <= 3) {
      const completion = await client.chat.completions.create({
        model,
        messages,
        tools: CHAT_COMPLETION_TOOLS,
        temperature: Number(settings.temperature ?? 0.3),
        max_tokens: Number(settings.max_tokens ?? 800),
      });

      totalInputTokens += completion.usage?.prompt_tokens ?? 0;
      totalOutputTokens += completion.usage?.completion_tokens ?? 0;

      const choiceMsg = completion.choices[0]?.message;
      const toolCalls = choiceMsg?.tool_calls ?? [];

      if (toolCalls.length === 0 || round === 3) {
        replyText = choiceMsg?.content?.trim() || "";
        break;
      }

      messages.push({
        role: "assistant",
        content: choiceMsg?.content ?? null,
        tool_calls: toolCalls,
      });

      for (const tc of toolCalls) {
        if (tc.type !== "function") continue;
        recordedToolCalls.push({
          name: tc.function.name,
          arguments: tc.function.arguments,
        });

        const result = await executeAITool(
          tc.function.name,
          tc.function.arguments,
          {
            organization: org as Organization,
            chatbot: chatbot as Chatbot,
            settings: settings as ChatbotSettings,
            conversationId: params.conversationId,
            contactId: params.contactId,
            channel: params.channel,
          }
        );

        if (result.ragChunksCount) totalRagChunks += result.ragChunksCount;
        if (result.handoffTriggered) handoffTriggered = true;

        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: result.output,
        });
      }

      round += 1;
    }
  } else {
    // Official OpenAI Responses API path
    const input: ResponseInputItem[] = [];
    for (const h of (params.history ?? []).slice(-10)) {
      input.push({
        role: h.role,
        content: h.content,
      });
    }
    input.push({
      role: "user",
      content: params.userMessage,
    });

    let response = await client.responses.create({
      model,
      instructions,
      input,
      tools: AI_TOOL_DEFINITIONS,
      temperature: Number(settings.temperature ?? 0.3),
      max_output_tokens: Number(settings.max_tokens ?? 800),
    });

    totalInputTokens += response.usage?.input_tokens ?? 0;
    totalOutputTokens += response.usage?.output_tokens ?? 0;

    let round = 0;
    while (round < 3) {
      const functionCalls = (response.output ?? []).filter(
        (item) => item.type === "function_call"
      );

      if (functionCalls.length === 0) {
        break;
      }

      round += 1;
      const toolOutputs: ResponseInputItem[] = [];

      for (const call of functionCalls) {
        if (call.type !== "function_call") continue;
        recordedToolCalls.push({
          name: call.name,
          arguments: call.arguments,
        });

        const result = await executeAITool(call.name, call.arguments, {
          organization: org as Organization,
          chatbot: chatbot as Chatbot,
          settings: settings as ChatbotSettings,
          conversationId: params.conversationId,
          contactId: params.contactId,
          channel: params.channel,
        });

        if (result.ragChunksCount) {
          totalRagChunks += result.ragChunksCount;
        }
        if (result.handoffTriggered) {
          handoffTriggered = true;
        }

        toolOutputs.push({
          type: "function_call_output",
          call_id: call.call_id,
          output: result.output,
        });
      }

      response = await client.responses.create({
        model,
        instructions,
        previous_response_id: response.id,
        input: toolOutputs,
        tools: AI_TOOL_DEFINITIONS,
        temperature: Number(settings.temperature ?? 0.3),
        max_output_tokens: Number(settings.max_tokens ?? 800),
      });

      totalInputTokens += response.usage?.input_tokens ?? 0;
      totalOutputTokens += response.usage?.output_tokens ?? 0;
    }

    replyText = response.output_text?.trim() || "";
  }

  const finalReply =
    replyText ||
    settings.fallback_message ||
    "Maaf, saya belum dapat menghasilkan jawaban saat ini.";

  const totalTokens = totalInputTokens + totalOutputTokens;
  const responseTimeMs = Date.now() - startedAt;

  // Record usage metrics in database
  await admin.from("usage_records").insert({
    organization_id: params.organizationId,
    chatbot_id: params.chatbotId,
    conversation_id: params.conversationId,
    event_type: "chat_completion",
    model,
    input_tokens: totalInputTokens,
    output_tokens: totalOutputTokens,
    total_tokens: totalTokens,
    metadata: {
      channel: params.channel,
      rag_chunks: totalRagChunks,
      tool_calls: recordedToolCalls.map((t) => t.name),
    },
  });

  return {
    reply: finalReply,
    tokensUsed: totalTokens,
    responseTimeMs,
    ragChunksUsed: totalRagChunks,
    handoffTriggered,
    toolCalls: recordedToolCalls,
  };
}
