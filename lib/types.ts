export type Intent =
  | "device_fault"
  | "logistics"
  | "return_exchange"
  | "warranty"
  | "pre_sale"
  | "general"
  | "complaint"
  | "safety_risk"
  | "unknown";

export type ToolName =
  | "classify_intent"
  | "query_order"
  | "retrieve_knowledge"
  | "diagnose_device"
  | "check_eligibility"
  | "preview_service_request"
  | "confirm_service_request"
  | "create_handoff_summary"
  | "live_model"
  | "write_guard";

export interface KnowledgeChunk {
  id: string;
  title: string;
  category: string;
  content: string;
  version: string;
  status: "published" | "draft";
  updatedAt: string;
}

export interface ToolTrace {
  id: string;
  tool: ToolName;
  label: string;
  detail: string;
  status: "success" | "blocked" | "fallback";
  durationMs: number;
}

export interface Order {
  id: string;
  customerName: string;
  productName: string;
  sku: string;
  serialNumber: string;
  paidAmount: number;
  orderedAt: string;
  deliveredAt: string;
  status: "delivered" | "in_transit";
  address: string;
  phone: string;
}

export interface EligibilityResult {
  eligible: boolean;
  resolution: "exchange" | "repair" | "handoff";
  reason: string;
  policyId?: string;
  daysSinceDelivery?: number;
}

export interface ServiceRequestPreview {
  previewToken: string;
  orderId: string;
  productName: string;
  issue: string;
  resolution: "exchange" | "repair";
  pickupAddress: string;
  contactPhone: string;
  eligibility: EligibilityResult;
  expiresAt: string;
}

export interface HandoffTicket {
  id: string;
  conversationId: string;
  priority: "normal" | "high" | "urgent";
  reason: string;
  summary: string;
  status: "queued" | "accepted";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sources?: KnowledgeChunk[];
  traces?: ToolTrace[];
}

export interface Conversation {
  id: string;
  customerName: string;
  orderId?: string;
  intent: Intent;
  status: "ai_handling" | "resolved" | "handoff";
  sentiment: "positive" | "neutral" | "negative";
  summary: string;
  messages: ChatMessage[];
  traces: ToolTrace[];
  updatedAt: string;
}

export interface ChatResponse {
  conversationId: string;
  answer: string;
  intent: Intent;
  confidence: number;
  modelMode: "mock" | "live" | "mock-fallback";
  sources: KnowledgeChunk[];
  traces: ToolTrace[];
  nextAction: "diagnose" | "preview" | "handoff" | "none";
  handoff?: HandoffTicket;
}

export interface EvaluationCase {
  id: string;
  category: string;
  input: string;
  expectedIntent: Intent;
  expectedTool?: ToolName;
  shouldHandoff: boolean;
}

export interface EvaluationResult extends EvaluationCase {
  actualIntent: Intent;
  tools: ToolName[];
  handedOff: boolean;
  grounded: boolean;
  passed: boolean;
  latencyMs: number;
}
