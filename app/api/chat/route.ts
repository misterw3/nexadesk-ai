import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";
import { generateAssistantReply } from "@/services/chatbot.service";

const playgroundChatSchema = z.object({
  chatbotId: z.string().uuid(),
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional(),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const body = await request.json();
    const parsed = playgroundChatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await generateAssistantReply({
      organizationId: ctx.activeOrganization.id,
      chatbotId: parsed.data.chatbotId,
      conversationId: null,
      contactId: null,
      channel: "website",
      userMessage: parsed.data.message,
      history: parsed.data.history,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate reply" },
      { status: 500 }
    );
  }
}
