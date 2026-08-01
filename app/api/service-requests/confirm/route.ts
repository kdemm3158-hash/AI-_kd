import { confirmPreview } from "@/lib/db";

export async function POST(request: Request) {
  const payload = (await request.json()) as { previewToken?: string; confirmed?: boolean };
  if (!payload.previewToken || payload.confirmed !== true) {
    return Response.json(
      { error: "必须携带有效预览令牌并明确确认后才能提交", code: "CONFIRMATION_REQUIRED" },
      { status: 403 },
    );
  }
  const result = await confirmPreview(payload.previewToken);
  if (!result) return Response.json({ error: "预览不存在或已失效" }, { status: 404 });
  return Response.json(result);
}

