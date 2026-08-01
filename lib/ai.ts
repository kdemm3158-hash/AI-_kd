import type { ChatMessage, ChatResponse } from "./types";

interface CompatibleChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export function hasLiveModelConfig() {
  const mode = (process.env.AI_MODE || "auto").toLowerCase();
  if (mode === "mock") return false;
  return Boolean(process.env.AI_BASE_URL && process.env.AI_API_KEY && process.env.AI_MODEL);
}

export async function enhanceWithLiveModel(
  message: string,
  draft: ChatResponse,
  history: ChatMessage[] = [],
) {
  const baseUrl = process.env.AI_BASE_URL?.replace(/\/$/, "");
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!baseUrl || !apiKey || !model) return null;

  const isDeepSeekV4 = model.startsWith("deepseek-v4");
  const thinkingMode = process.env.AI_THINKING_MODE === "enabled" ? "enabled" : "disabled";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const groundedContext = draft.sources
      .map((source) => `[${source.id} ${source.title} ${source.version}] ${source.content}`)
      .join("\n");
    const recentHistory = history
      .filter((item) => item.role === "user" || item.role === "assistant")
      .slice(-8)
      .map((item) => ({ role: item.role, content: item.content }));
    const isGeneralConversation = draft.intent === "general";
    const systemPrompt = isGeneralConversation
      ? "你是 NovaCare 智能客服。你可以用自然、友善的中文进行日常寒暄、常识问答和连续对话，也可以引导用户描述售后问题。不得假装查询了未调用的系统，不得编造订单、政策或处理结果；涉及退款、换货、维修等写操作时，只能说明需要核验并等待用户明确确认。"
      : "你是 NovaCare 3C 数码售后客服。工具、资格、风险和下一步动作已由服务端规则确定。你只能润色草稿，不得新增政策、承诺赔付、修改工具结果或声称已经提交写操作。用简洁、友善的中文回答。";
    const currentPrompt = isGeneralConversation
      ? message
      : `用户问题：${message}\n确定性草稿：${draft.answer}\n知识依据：\n${groundedContext || "无"}`;
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        ...(isDeepSeekV4 ? { thinking: { type: thinkingMode } } : {}),
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          ...recentHistory,
          { role: "user", content: currentPrompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      let providerMessage = "";
      try {
        const errorBody = (await response.json()) as { error?: { code?: string; message?: string } };
        providerMessage = errorBody.error?.code || errorBody.error?.message || "";
      } catch {
        // Keep a stable, non-sensitive fallback when the provider returns non-JSON.
      }
      if (response.status === 429) throw new Error("模型额度不足（HTTP 429）");
      if (response.status === 401 || response.status === 403) throw new Error("模型密钥无效或无访问权限");
      throw new Error(`模型接口异常（HTTP ${response.status}${providerMessage ? ` · ${providerMessage}` : ""}）`);
    }
    const data = (await response.json()) as CompatibleChatResponse;
    const answer = data.choices?.[0]?.message?.content?.trim();
    return answer || null;
  } finally {
    clearTimeout(timeout);
  }
}
