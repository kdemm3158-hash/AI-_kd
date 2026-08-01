import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const knowledge = sqliteTable("knowledge", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  content: text("content").notNull(),
  version: text("version").notNull(),
  status: text("status").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  orderId: text("order_id"),
  intent: text("intent").notNull(),
  status: text("status").notNull(),
  sentiment: text("sentiment").notNull(),
  summary: text("summary").notNull(),
  messagesJson: text("messages_json").notNull(),
  tracesJson: text("traces_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const serviceRequests = sqliteTable("service_requests", {
  previewToken: text("preview_token").primaryKey(),
  requestId: text("request_id").unique(),
  orderId: text("order_id").notNull(),
  issue: text("issue").notNull(),
  resolution: text("resolution").notNull(),
  payloadJson: text("payload_json").notNull(),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
  confirmedAt: text("confirmed_at"),
});
