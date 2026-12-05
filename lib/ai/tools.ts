import type { FunctionTool } from "openai/resources/responses/responses";
import { createAdminClient } from "@/lib/supabase/server";
import { searchOrganizationKnowledge } from "@/services/knowledge.service";
import type { ChannelType, Chatbot, ChatbotSettings, Organization } from "@/types/database";

export interface ToolExecutionContext {
  organization: Organization;
  chatbot: Chatbot;
  settings: ChatbotSettings;
  conversationId: string | null;
  contactId: string | null;
  channel: ChannelType;
}

export const AI_TOOL_DEFINITIONS: FunctionTool[] = [
  {
    type: "function",
    name: "search_business_knowledge",
    description:
      "Search this organization's verified uploaded business documents, FAQs, policies, and manuals.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Specific question or keywords to look up in the knowledge base.",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "search_products_or_services",
    description:
      "Search this organization's product catalog, services, packages, or verified pricing information.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Product, service, package name, or category to look up.",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_business_info",
    description:
      "Retrieve the organization's verified profile including name, category, description, website, email, phone, and address.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "get_operating_hours",
    description: "Retrieve the organization's verified operating hours.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "create_customer_lead",
    description:
      "Capture a customer lead when the customer expresses purchase interest or requests a quote/follow-up.",
    parameters: {
      type: "object",
      properties: {
        name: { type: ["string", "null"], description: "Customer full name if provided." },
        email: { type: ["string", "null"], description: "Customer email if provided." },
        phone: { type: ["string", "null"], description: "Customer phone/WhatsApp number if provided." },
        interest: { type: "string", description: "Product, service, or inquiry summary." },
        budget: { type: ["string", "null"], description: "Estimated budget if mentioned." },
      },
      required: ["name", "email", "phone", "interest", "budget"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "update_customer_info",
    description:
      "Update the current customer contact record with newly shared name, email, or phone number.",
    parameters: {
      type: "object",
      properties: {
        full_name: { type: ["string", "null"], description: "Customer name" },
        email: { type: ["string", "null"], description: "Customer email" },
        phone: { type: ["string", "null"], description: "Customer phone" },
      },
      required: ["full_name", "email", "phone"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "request_human_assistance",
    description:
      "Escalate the conversation to a human team member and pause automatic AI replies until resumed.",
    parameters: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          description: "Brief reason for escalating to a human agent.",
        },
      },
      required: ["reason"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "check_chatbot_configuration",
    description:
      "Check which capabilities (RAG, lead capture, human handoff, supported languages) are enabled for this assistant.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
];

/**
 * Executes an AI tool strictly scoped to the server-verified ToolExecutionContext.
 * The model CANNOT override organizationId, chatbotId, or conversationId.
 */
export async function executeAITool(
  toolName: string,
  rawArgs: string,
  ctx: ToolExecutionContext
): Promise<{ output: string; ragChunksCount?: number; handoffTriggered?: boolean }> {
  let args: Record<string, unknown> = {};
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {};
  } catch {
    return { output: JSON.stringify({ error: "Invalid JSON arguments" }) };
  }

  const admin = createAdminClient();
  const orgId = ctx.organization.id;

  switch (toolName) {
    case "search_business_knowledge":
    case "search_products_or_services": {
      if (!ctx.settings.enable_rag) {
        return {
          output: JSON.stringify({
            matches: [],
            note: "Knowledge base retrieval is disabled for this assistant.",
          }),
        };
      }
      const query = String(args.query || "").trim();
      const chunks = await searchOrganizationKnowledge({
        organizationId: orgId,
        chatbotId: ctx.chatbot.id,
        query:
          toolName === "search_products_or_services"
            ? `product service pricing ${query}`
            : query,
        limit: 5,
      });
      return {
        ragChunksCount: chunks.length,
        output: JSON.stringify({
          matches: chunks.map((c) => ({
            source: c.document_title,
            similarity: Number(c.similarity.toFixed(3)),
            excerpt: c.content,
          })),
        }),
      };
    }

    case "get_business_info": {
      return {
        output: JSON.stringify({
          name: ctx.organization.name,
          category: ctx.organization.category,
          description: ctx.organization.description,
          website_url: ctx.organization.website_url,
          email: ctx.organization.email,
          phone: ctx.organization.phone,
          address: ctx.organization.address,
        }),
      };
    }

    case "get_operating_hours": {
      return {
        output: JSON.stringify({
          operating_hours:
            ctx.organization.operating_hours &&
            Object.keys(ctx.organization.operating_hours).length > 0
              ? ctx.organization.operating_hours
              : "Operating hours have not been configured yet.",
        }),
      };
    }

    case "create_customer_lead": {
      if (!ctx.settings.enable_lead_capture) {
        return {
          output: JSON.stringify({
            saved: false,
            note: "Lead capture is disabled for this assistant.",
          }),
        };
      }

      const name = typeof args.name === "string" ? args.name.trim() : null;
      const email = typeof args.email === "string" ? args.email.trim() : null;
      const phone = typeof args.phone === "string" ? args.phone.trim() : null;
      const interest = String(args.interest || "General inquiry").slice(0, 500);
      const budget = typeof args.budget === "string" ? args.budget.trim() : null;

      // Update contact if present
      if (ctx.contactId && (name || email || phone)) {
        const contactPatch: Record<string, string> = {};
        if (name) contactPatch.full_name = name;
        if (email) contactPatch.email = email;
        if (phone) contactPatch.phone = phone;
        await admin
          .from("contacts")
          .update(contactPatch)
          .eq("id", ctx.contactId)
          .eq("organization_id", orgId);
      }

      const { data: lead, error } = await admin
        .from("leads")
        .insert({
          organization_id: orgId,
          contact_id: ctx.contactId,
          conversation_id: ctx.conversationId,
          name,
          email,
          phone,
          interest,
          budget,
          status: "new",
          source_channel: ctx.channel,
        })
        .select("id, status")
        .single();

      if (error) {
        return { output: JSON.stringify({ saved: false, error: error.message }) };
      }
      return { output: JSON.stringify({ saved: true, leadId: lead.id }) };
    }

    case "update_customer_info": {
      if (!ctx.contactId) {
        return {
          output: JSON.stringify({ updated: false, note: "No active contact record." }),
        };
      }
      const patch: Record<string, string> = {};
      if (typeof args.full_name === "string" && args.full_name.trim()) {
        patch.full_name = args.full_name.trim();
      }
      if (typeof args.email === "string" && args.email.trim()) {
        patch.email = args.email.trim();
      }
      if (typeof args.phone === "string" && args.phone.trim()) {
        patch.phone = args.phone.trim();
      }
      if (Object.keys(patch).length === 0) {
        return { output: JSON.stringify({ updated: false }) };
      }

      await admin
        .from("contacts")
        .update(patch)
        .eq("id", ctx.contactId)
        .eq("organization_id", orgId);

      return { output: JSON.stringify({ updated: true }) };
    }

    case "request_human_assistance": {
      if (!ctx.settings.enable_human_handoff) {
        return {
          output: JSON.stringify({
            escalated: false,
            note: "Human handoff is disabled for this assistant.",
          }),
        };
      }
      const reason = String(args.reason || "Customer requested human support").slice(
        0,
        300
      );
      if (ctx.conversationId) {
        await admin
          .from("conversations")
          .update({
            human_handoff_active: true,
            handoff_reason: reason,
            status: "waiting",
          })
          .eq("id", ctx.conversationId)
          .eq("organization_id", orgId);
      }
      return {
        handoffTriggered: true,
        output: JSON.stringify({
          escalated: true,
          message:
            "Conversation has been handed over to a human agent. Inform the customer politely that a team member will follow up.",
        }),
      };
    }

    case "check_chatbot_configuration": {
      return {
        output: JSON.stringify({
          assistant_name: ctx.chatbot.name,
          supported_languages: ctx.settings.supported_languages,
          rag_enabled: ctx.settings.enable_rag,
          lead_capture_enabled: ctx.settings.enable_lead_capture,
          human_handoff_enabled: ctx.settings.enable_human_handoff,
        }),
      };
    }

    default:
      return { output: JSON.stringify({ error: `Unknown tool: ${toolName}` }) };
  }
}
