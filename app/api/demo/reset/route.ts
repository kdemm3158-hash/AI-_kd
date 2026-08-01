import { resetDatabase } from "@/lib/db";

export async function POST() {
  await resetDatabase();
  return Response.json({ ok: true, message: "NovaCare Demo 数据已重置" });
}

