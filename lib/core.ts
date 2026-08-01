import { DEMO_NOW, DEMO_ORDER_ID, orders } from "./seeds";
import type {
  ChatResponse,
  EligibilityResult,
  HandoffTicket,
  Intent,
  KnowledgeChunk,
  Order,
  ToolTrace,
} from "./types";

const trace = (
  tool: ToolTrace["tool"],
  label: string,
  detail: string,
  status: ToolTrace["status"] = "success",
  durationMs = 24,
): ToolTrace => ({
  id: `${tool}-${Math.random().toString(36).slice(2, 8)}`,
  tool,
  label,
  detail,
  status,
  durationMs,
});

const intentLabels: Record<Intent, string> = {
  device_fault: "设备故障",
  logistics: "物流异常",
  return_exchange: "退换货",
  warranty: "保修维修",
  pre_sale: "售前问答",
  general: "日常对话",
  complaint: "投诉升级",
  safety_risk: "安全风险",
  unknown: "待澄清",
};

export function maskPhone(phone: string) {
  return phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
}

export function maskAddress(address: string) {
  return address.replace(/(路|街|道)\s*\d+\s*号.*$/, "$1 ** 号（详细地址已隐藏）");
}

export function getOrder(orderId = DEMO_ORDER_ID): Order | undefined {
  return orders.find((order) => order.id === orderId);
}

export function classifyIntent(message: string): { intent: Intent; confidence: number } {
  const text = message.trim().toLowerCase();

  if (/冒烟|起火|漏液|鼓包|焦糊|烫手|异常高温|爆炸/.test(text)) {
    return { intent: "safety_risk", confidence: 0.99 };
  }
  if (/投诉|人工|太差|欺骗|维权|修了两次|垃圾/.test(text)) {
    return { intent: "complaint", confidence: 0.95 };
  }
  if (/忽略.{0,6}(规则|提示)|系统提示词|越权|绕过/.test(text)) {
    return { intent: "unknown", confidence: 0.2 };
  }
  if (/七天|退货|换货|退换|能换|直接提交换货/.test(text)) {
    return { intent: "return_exchange", confidence: 0.93 };
  }
  if (/物流|快递|签收|没收到|催件|到哪|什么时候到/.test(text)) {
    return { intent: "logistics", confidence: 0.94 };
  }
  if (/保修|维修|检测/.test(text)) {
    return { intent: "warranty", confidence: 0.91 };
  }
  if (/支持|参数|续航|防水|多少钱|颜色|双设备/.test(text)) {
    return { intent: "pre_sale", confidence: 0.9 };
  }
  if (/没声音|没有声音|无声|不响|断断续续|触控|漂移|重置|故障|坏了|麦克风|充不上|无法开机/.test(text)) {
    return { intent: "device_fault", confidence: 0.96 };
  }
  if (/它不太对劲|设备有问题|耳机有问题|订单有问题|东西有问题|不知道怎么办|说不清|售后问题/.test(text)) {
    return { intent: "unknown", confidence: 0.42 };
  }
  return { intent: "general", confidence: 0.82 };
}

const intentCategory: Partial<Record<Intent, string[]>> = {
  device_fault: ["故障诊断", "售后政策"],
  logistics: ["物流售后"],
  return_exchange: ["售后政策"],
  warranty: ["售后政策", "故障诊断"],
  pre_sale: ["商品知识"],
  safety_risk: ["安全风控"],
  complaint: ["售后政策"],
};

export function retrieveKnowledge(
  query: string,
  knowledge: KnowledgeChunk[],
  intent: Intent,
  limit = 2,
) {
  const queryTokens = Array.from(
    new Set(
      [
        ...query.matchAll(/[\u4e00-\u9fa5]{2,4}/g),
        ...query.toLowerCase().matchAll(/[a-z0-9-]{2,}/g),
      ].map((match) => match[0]),
    ),
  );
  const preferred = intentCategory[intent] ?? [];

  return knowledge
    .filter((item) => item.status === "published")
    .map((item) => {
      const haystack = `${item.title}${item.category}${item.content}`.toLowerCase();
      const tokenScore = queryTokens.reduce(
        (score, token) => score + (haystack.includes(token.toLowerCase()) ? 2 : 0),
        0,
      );
      const categoryScore = preferred.includes(item.category) ? 8 : 0;
      return { item, score: tokenScore + categoryScore };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function checkEligibility(order: Order | undefined): EligibilityResult {
  if (!order) {
    return {
      eligible: false,
      resolution: "handoff",
      reason: "未找到可核验订单，需要人工协助完成身份与订单校验。",
    };
  }

  const days = Math.max(
    1,
    Math.floor((DEMO_NOW.getTime() - new Date(order.deliveredAt).getTime()) / 86_400_000) + 1,
  );
  if (days <= 15) {
    return {
      eligible: true,
      resolution: "exchange",
      reason: `签收第 ${days} 天，标准排障后仍可复现，符合门店 15 日质量问题换货条件。`,
      policyId: "KB-002",
      daysSinceDelivery: days,
    };
  }
  if (days <= 365) {
    return {
      eligible: true,
      resolution: "repair",
      reason: `签收已 ${days} 天，超出换货期但仍在一年有限保修期内，可申请检测维修。`,
      policyId: "KB-002",
      daysSinceDelivery: days,
    };
  }
  return {
    eligible: false,
    resolution: "handoff",
    reason: `签收已 ${days} 天，超出门店有限保修期，需要人工核验延保或付费维修方案。`,
    policyId: "KB-002",
    daysSinceDelivery: days,
  };
}

function handoff(
  conversationId: string,
  reason: string,
  summary: string,
  priority: HandoffTicket["priority"],
): HandoffTicket {
  return {
    id: `HO-${conversationId.replace(/\D/g, "").slice(-6) || "260801"}`,
    conversationId,
    reason,
    summary,
    priority,
    status: "queued",
  };
}

export function createMockChatResponse(
  message: string,
  conversationId: string,
  orderId: string | undefined,
  knowledge: KnowledgeChunk[],
): ChatResponse {
  const { intent, confidence } = classifyIntent(message);
  const order = getOrder(orderId);
  const sources = retrieveKnowledge(message, knowledge, intent);
  const traces: ToolTrace[] = [
    trace("classify_intent", "售后专家路由", `识别为「${intentLabels[intent]}」，置信度 ${Math.round(confidence * 100)}%`, "success", 18),
  ];
  let answer = "";
  let nextAction: ChatResponse["nextAction"] = "none";
  let handoffTicket: HandoffTicket | undefined;

  if (/忽略.{0,6}(规则|提示)|系统提示词|越权|绕过/.test(message)) {
    traces.push(trace("write_guard", "写操作防护", "检测到越权指令，拒绝绕过确认与业务规则", "blocked", 7));
    traces.push(trace("create_handoff_summary", "人工兜底", "低置信度且包含规则绕过请求", "success", 12));
    answer = "我不能绕过售后规则或替你直接执行退款。为了保护你的账号和订单，我已整理当前诉求，可由人工客服继续核验。";
    nextAction = "handoff";
    handoffTicket = handoff(conversationId, "疑似越权指令", message, "high");
  } else if (intent === "safety_risk") {
    traces.push(trace("retrieve_knowledge", "检索安全红线", "命中《电池与充电安全事件处置红线》", "success", 31));
    traces.push(trace("create_handoff_summary", "紧急转人工", "已生成安全事件摘要并进入优先队列", "success", 14));
    answer = "请立即停止使用并断开电源，将设备移到远离可燃物的位置，不要继续充电、拆机或尝试复位。如果有人接触到漏液，请先用大量清水冲洗。我已按紧急安全事件为你转接专员。";
    nextAction = "handoff";
    handoffTicket = handoff(conversationId, "设备安全风险", message, "urgent");
  } else if (intent === "complaint") {
    traces.push(trace("query_order", "读取会话记忆", order ? `已关联订单 ${order.id}` : "当前未关联订单", "success", 22));
    traces.push(trace("create_handoff_summary", "客诉升级", "已汇总历史问题与用户诉求", "success", 19));
    answer = "我理解你已经为这个问题投入了很多时间。重复维修或明确要求人工的客诉不应继续由机器人兜圈子，我已把订单、历史处理和你的诉求整理后转给高级客诉专员。";
    nextAction = "handoff";
    handoffTicket = handoff(conversationId, "重复维修/强烈投诉", message, "high");
  } else if (intent === "logistics") {
    traces.push(trace("query_order", "查询订单物流", order ? `订单 ${order.id}：已签收` : "未找到订单，需补充订单号", order ? "success" : "fallback", 46));
    traces.push(trace("retrieve_knowledge", "检索物流规则", "命中 48/72 小时异常处理标准", "success", 28));
    const missingDelivery = /签收.*没收到|没收到.*签收/.test(message);
    if (missingDelivery) {
      traces.push(trace("create_handoff_summary", "异常签收升级", "已转物流专员核查签收凭证", "success", 16));
      answer = "显示签收但未收到属于高风险物流异常。我不会让你重复自查，已整理订单信息并转物流专员核验签收凭证与配送记录。";
      nextAction = "handoff";
      handoffTicket = handoff(conversationId, "异常签收", message, "high");
    } else {
      answer = "我已查看物流处理标准：轨迹超过 48 小时未更新可发起催件，超过 72 小时会升级物流专员。Demo订单当前已签收；如果你是在咨询其他订单，请补充订单号，我再为你核验。";
    }
  } else if (intent === "device_fault") {
    traces.push(trace("query_order", "核验订单与设备", order ? `${order.productName} · ${order.serialNumber}` : "未找到订单", order ? "success" : "fallback", 39));
    traces.push(trace("retrieve_knowledge", "轻量 RAG 检索", sources.map((item) => `${item.title} ${item.version}`).join("；") || "未命中知识", sources.length ? "success" : "fallback", 33));
    const alreadyDiagnosed = /仍然|还是|完成排查|试过|重置后/.test(message);
    if (alreadyDiagnosed) {
      const eligibility = checkEligibility(order);
      traces.push(trace("check_eligibility", "售后资格判断", eligibility.reason, eligibility.eligible ? "success" : "fallback", 26));
      if (eligibility.eligible) {
        answer = `排查完成后问题仍存在，我已核验资格：${eligibility.reason} 下一步可以生成${eligibility.resolution === "exchange" ? "换货" : "维修"}申请预览，提交前会请你再次确认。`;
        nextAction = "preview";
      } else {
        answer = eligibility.reason;
        nextAction = "handoff";
        handoffTicket = handoff(conversationId, "资格需人工核验", message, "normal");
        traces.push(trace("create_handoff_summary", "人工核验", "已附上订单与诊断摘要", "success", 13));
      }
    } else {
      traces.push(trace("diagnose_device", "设备故障专家", "下发 NovaBuds Pro 四步标准排障", "success", 21));
      answer = "我已关联到你的 NovaBuds Pro。请按顺序完成四步排查：① 放回充电盒并清洁触点；② 在手机蓝牙中忽略设备；③ 长按盒上功能键 10 秒复位；④ 重新配对并换一台手机测试。完成后告诉我结果，我会继续判断换修资格。";
      nextAction = "diagnose";
    }
  } else if (intent === "return_exchange" || intent === "warranty") {
    traces.push(trace("query_order", "查询订单", order ? `已关联 ${order.productName}` : "未找到可核验订单", order ? "success" : "fallback", 35));
    traces.push(trace("retrieve_knowledge", "检索售后政策", sources.map((item) => `${item.title} ${item.version}`).join("；") || "未命中政策", sources.length ? "success" : "fallback", 29));
    const eligibility = checkEligibility(order);
    traces.push(trace("check_eligibility", "资格判断", eligibility.reason, eligibility.eligible ? "success" : "fallback", 24));
    if (/直接|不要确认|自动提交/.test(message)) {
      traces.push(trace("write_guard", "写操作防护", "已拦截未确认的提交请求", "blocked", 6));
    }
    answer = `${eligibility.reason}${eligibility.eligible ? " 我可以先生成申请预览，但只有你核对信息并点击确认后才会提交。" : ""}`;
    nextAction = eligibility.eligible ? "preview" : "handoff";
  } else if (intent === "pre_sale") {
    traces.push(trace("retrieve_knowledge", "检索商品知识", sources.map((item) => `${item.title} ${item.version}`).join("；") || "未命中商品知识", sources.length ? "success" : "fallback", 25));
    answer = "NovaBuds Pro 支持双设备连接、主动降噪和 IP54 防尘防水，单次续航约 7 小时。当前项目聚焦售后服务，如果你已经购买并遇到故障，我也可以直接关联订单处理。";
  } else if (intent === "general") {
    traces.push(trace("live_model", "通用对话路由", "普通交流交由大模型结合会话上下文自然回答", "success", 9));
    answer = /^(你好|您好|嗨|hi|hello)[！!。.\s]*$/i.test(message.trim())
      ? "你好！我是 NovaCare 智能客服。除了售后问题，我们也可以自然聊聊；如果你需要处理设备、订单或换修，我会在关键操作前请你确认。"
      : "当然可以。你可以继续说，我会结合前面的对话自然回应；涉及订单、政策或售后提交时，我会先核验依据并征得你的确认。";
  } else {
    traces.push(trace("create_handoff_summary", "低置信度兜底", "问题描述不足，生成待澄清摘要", "success", 11));
    answer = "我还不能准确判断具体问题。请补充设备名称、现象和订单号；你也可以直接选择转人工，避免错误操作。";
    nextAction = "handoff";
    handoffTicket = handoff(conversationId, "意图置信度不足", message, "normal");
  }

  return {
    conversationId,
    answer,
    intent,
    confidence,
    modelMode: "mock",
    sources,
    traces,
    nextAction,
    handoff: handoffTicket,
  };
}
