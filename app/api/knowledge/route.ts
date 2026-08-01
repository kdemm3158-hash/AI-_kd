import { listKnowledge, updateKnowledge } from "@/lib/db";
import type { KnowledgeChunk } from "@/lib/types";

export async function GET() {
  return Response.json({ knowledge: await listKnowledge() });
}

export async function PATCH(request: Request) {
  const payload = (await request.json()) as Partial<KnowledgeChunk> & { id?: string };
  if (!payload.id) return Response.json({ error: "id is required" }, { status: 400 });
  const item = await updateKnowledge({ ...payload, id: payload.id });
  if (!item) return Response.json({ error: "知识条目不存在" }, { status: 404 });
  return Response.json({ item });
}

