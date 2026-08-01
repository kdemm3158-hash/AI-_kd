import { listConversations, listKnowledge } from "@/lib/db";

export async function GET() {
  const [conversations, knowledge] = await Promise.all([listConversations(), listKnowledge()]);
  return Response.json({
    conversations,
    knowledgeCount: knowledge.length,
    publishedKnowledgeCount: knowledge.filter((item) => item.status === "published").length,
  });
}

