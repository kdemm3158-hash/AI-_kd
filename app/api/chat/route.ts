import { enhanceWithLiveModel, hasLiveModelConfig } from "@/lib/ai";
import { createMockChatResponse } from "@/lib/core";
import { getPublishedKnowledge, saveConversation } from "@/lib/db";
import { DEMO_ORDER_ID, knowledgeSeed } from "@/lib/seeds";
import type { ChatMessage, Conversation } from "@/lib/types";

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    message?: string;
    conversationId?: string;
    orderId?: string;
    history?: ChatMessage[];
  };
  const message = payload.message?.trim();
  if (!message) {
    return Response.json({ error: "message is required" }, { status: 400 });
  }

  const conversationId = payload.conversationId || `CV-${Date.now()}`;
  let knowledge = knowledgeSeed;
  try {
    knowledge = await getPublishedKnowledge();
  } catch {
    // Static seeds keep the interview demo usable even when local persistence is unavailable.
  }

  const result = createMockChatResponse(
    message,
    conversationId,
    payload.orderId || DEMO_ORDER_ID,
    knowledge,
  );

  if (hasLiveModelConfig() && result.nextAction !== "handoff") {
    const startedAt = Date.now();
    try {
      const liveAnswer = await enhanceWithLiveModel(message, result, payload.history || []);
      if (liveAnswer) {
        result.answer = liveAnswer;
        result.modelMode = "live";
        result.traces.push({
          id: `live-${Date.now()}`,
          tool: "live_model",
          label: "真实模型润色",
          detail: `已调用 ${process.env.AI_MODEL}，业务动作仍由服务端规则控制`,
          status: "success",
          durationMs: Date.now() - startedAt,
        });
      }
    } catch (error) {
      const reason = error instanceof Error
        ? error.name === "AbortError" ? "真实模型响应超时" : error.message
        : "真实模型返回异常";
      result.modelMode = "mock-fallback";
      result.traces.push({
        id: `fallback-${Date.now()}`,
        tool: "live_model",
        label: "模型降级",
        detail: `${reason}，已保留安全降级回答`,
        status: "fallback",
        durationMs: Date.now() - startedAt,
      });
    }
  }

  const now = "10:42";
  const userMessage: ChatMessage = {
    id: `user-${Date.now()}`,
    role: "user",
    content: message,
    createdAt: now,
  };
  const assistantMessage: ChatMessage = {
    id: `assistant-${Date.now()}`,
    role: "assistant",
    content: result.answer,
    createdAt: now,
    sources: result.sources,
    traces: result.traces,
  };
  const conversation: Conversation = {
    id: conversationId,
    customerName: "林小满",
    orderId: payload.orderId || DEMO_ORDER_ID,
    intent: result.intent,
    status: result.nextAction === "handoff" ? "handoff" : result.nextAction === "none" ? "resolved" : "ai_handling",
    sentiment: result.intent === "complaint" || result.intent === "safety_risk" ? "negative" : "neutral",
    summary: `${message.slice(0, 36)} · ${result.answer.slice(0, 52)}`,
    messages: [...(payload.history || []), userMessage, assistantMessage],
    traces: result.traces,
    updatedAt: now,
  };
  try {
    await saveConversation(conversation);
  } catch {
    // Persistence failure does not block the support response.
  }

  return Response.json(result);
}
