import { env } from "cloudflare:workers";
import { conversationSeed, knowledgeSeed } from "./seeds";
import type { Conversation, KnowledgeChunk, ServiceRequestPreview } from "./types";

async function ensureTables() {
  const db = env.DB;
  if (!db) throw new Error("D1 binding DB is unavailable");
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS knowledge (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      content TEXT NOT NULL,
      version TEXT NOT NULL,
      status TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      order_id TEXT,
      intent TEXT NOT NULL,
      status TEXT NOT NULL,
      sentiment TEXT NOT NULL,
      summary TEXT NOT NULL,
      messages_json TEXT NOT NULL,
      traces_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS service_requests (
      preview_token TEXT PRIMARY KEY,
      request_id TEXT UNIQUE,
      order_id TEXT NOT NULL,
      issue TEXT NOT NULL,
      resolution TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      confirmed_at TEXT
    )`),
  ]);

  const knowledgeCount = await db.prepare("SELECT COUNT(*) AS count FROM knowledge").first<{ count: number }>();
  if (!knowledgeCount?.count) {
    await db.batch(
      knowledgeSeed.map((item) =>
        db
          .prepare("INSERT INTO knowledge (id, title, category, content, version, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .bind(item.id, item.title, item.category, item.content, item.version, item.status, item.updatedAt),
      ),
    );
  }

  const conversationCount = await db.prepare("SELECT COUNT(*) AS count FROM conversations").first<{ count: number }>();
  if (!conversationCount?.count) {
    await db.batch(
      conversationSeed.map((item) =>
        db
          .prepare("INSERT INTO conversations (id, customer_name, order_id, intent, status, sentiment, summary, messages_json, traces_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(
            item.id,
            item.customerName,
            item.orderId ?? null,
            item.intent,
            item.status,
            item.sentiment,
            item.summary,
            JSON.stringify(item.messages),
            JSON.stringify(item.traces),
            item.updatedAt,
          ),
      ),
    );
  }
  return db;
}

function mapKnowledge(row: Record<string, unknown>): KnowledgeChunk {
  return {
    id: String(row.id),
    title: String(row.title),
    category: String(row.category),
    content: String(row.content),
    version: String(row.version),
    status: row.status === "draft" ? "draft" : "published",
    updatedAt: String(row.updated_at),
  };
}

export async function getPublishedKnowledge() {
  const db = await ensureTables();
  const result = await db.prepare("SELECT * FROM knowledge WHERE status = 'published' ORDER BY id").all();
  return result.results.map((row) => mapKnowledge(row as Record<string, unknown>));
}

export async function listKnowledge() {
  const db = await ensureTables();
  const result = await db.prepare("SELECT * FROM knowledge ORDER BY id").all();
  return result.results.map((row) => mapKnowledge(row as Record<string, unknown>));
}

export async function updateKnowledge(input: Partial<KnowledgeChunk> & { id: string }) {
  const db = await ensureTables();
  const current = await db.prepare("SELECT * FROM knowledge WHERE id = ?").bind(input.id).first<Record<string, unknown>>();
  if (!current) return null;
  const next: KnowledgeChunk = {
    ...mapKnowledge(current),
    ...input,
    updatedAt: "2026-08-01 10:58",
  };
  await db
    .prepare("UPDATE knowledge SET title = ?, category = ?, content = ?, version = ?, status = ?, updated_at = ? WHERE id = ?")
    .bind(next.title, next.category, next.content, next.version, next.status, next.updatedAt, next.id)
    .run();
  return next;
}

export async function listConversations() {
  const db = await ensureTables();
  const result = await db.prepare("SELECT * FROM conversations ORDER BY id DESC").all();
  return result.results.map((row) => {
    const item = row as Record<string, unknown>;
    return {
      id: String(item.id),
      customerName: String(item.customer_name),
      orderId: item.order_id ? String(item.order_id) : undefined,
      intent: String(item.intent),
      status: String(item.status),
      sentiment: String(item.sentiment),
      summary: String(item.summary),
      messages: JSON.parse(String(item.messages_json || "[]")),
      traces: JSON.parse(String(item.traces_json || "[]")),
      updatedAt: String(item.updated_at),
    } as Conversation;
  });
}

export async function saveConversation(conversation: Conversation) {
  const db = await ensureTables();
  await db
    .prepare(`INSERT INTO conversations (id, customer_name, order_id, intent, status, sentiment, summary, messages_json, traces_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET intent = excluded.intent, status = excluded.status, sentiment = excluded.sentiment,
      summary = excluded.summary, messages_json = excluded.messages_json, traces_json = excluded.traces_json, updated_at = excluded.updated_at`)
    .bind(
      conversation.id,
      conversation.customerName,
      conversation.orderId ?? null,
      conversation.intent,
      conversation.status,
      conversation.sentiment,
      conversation.summary,
      JSON.stringify(conversation.messages),
      JSON.stringify(conversation.traces),
      conversation.updatedAt,
    )
    .run();
}

export async function upsertPreview(preview: ServiceRequestPreview) {
  const db = await ensureTables();
  await db
    .prepare(`INSERT INTO service_requests (preview_token, order_id, issue, resolution, payload_json, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'preview', ?)
      ON CONFLICT(preview_token) DO UPDATE SET payload_json = excluded.payload_json`)
    .bind(preview.previewToken, preview.orderId, preview.issue, preview.resolution, JSON.stringify(preview), "2026-08-01 10:00")
    .run();
  return preview;
}

export async function confirmPreview(previewToken: string) {
  const db = await ensureTables();
  const existing = await db
    .prepare("SELECT preview_token, request_id, status, payload_json FROM service_requests WHERE preview_token = ?")
    .bind(previewToken)
    .first<Record<string, unknown>>();
  if (!existing) return null;
  const requestId = existing.request_id ? String(existing.request_id) : "AS202608010001";
  if (existing.status !== "submitted") {
    await db
      .prepare("UPDATE service_requests SET request_id = ?, status = 'submitted', confirmed_at = ? WHERE preview_token = ?")
      .bind(requestId, "2026-08-01 10:46", previewToken)
      .run();
  }
  return {
    requestId,
    status: "submitted" as const,
    idempotent: existing.status === "submitted",
    preview: JSON.parse(String(existing.payload_json)) as ServiceRequestPreview,
  };
}

export async function resetDatabase() {
  const db = await ensureTables();
  await db.batch([
    db.prepare("DELETE FROM service_requests"),
    db.prepare("DELETE FROM conversations"),
    db.prepare("DELETE FROM knowledge"),
  ]);
  await db.batch(
    knowledgeSeed.map((item) =>
      db
        .prepare("INSERT INTO knowledge (id, title, category, content, version, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(item.id, item.title, item.category, item.content, item.version, item.status, item.updatedAt),
    ),
  );
  await db.batch(
    conversationSeed.map((item) =>
      db
        .prepare("INSERT INTO conversations (id, customer_name, order_id, intent, status, sentiment, summary, messages_json, traces_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(item.id, item.customerName, item.orderId ?? null, item.intent, item.status, item.sentiment, item.summary, "[]", "[]", item.updatedAt),
    ),
  );
}

