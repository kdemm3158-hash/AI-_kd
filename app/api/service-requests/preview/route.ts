import { checkEligibility, getOrder, maskAddress, maskPhone } from "@/lib/core";
import { upsertPreview } from "@/lib/db";
import { DEMO_ORDER_ID } from "@/lib/seeds";
import type { ServiceRequestPreview } from "@/lib/types";

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    orderId?: string;
    issue?: string;
    resolution?: "exchange" | "repair";
  };
  const order = getOrder(payload.orderId || DEMO_ORDER_ID);
  const eligibility = checkEligibility(order);
  if (!order) return Response.json({ error: "订单不存在" }, { status: 404 });
  if (!eligibility.eligible) {
    return Response.json({ error: eligibility.reason, eligibility }, { status: 422 });
  }

  const preview: ServiceRequestPreview = {
    previewToken: `PV-${order.id}-${eligibility.resolution}`,
    orderId: order.id,
    productName: order.productName,
    issue: payload.issue?.trim() || "右耳无声，完成标准排障后仍可复现",
    resolution: payload.resolution || (eligibility.resolution === "repair" ? "repair" : "exchange"),
    pickupAddress: maskAddress(order.address),
    contactPhone: maskPhone(order.phone),
    eligibility,
    expiresAt: "2026-08-01 11:30",
  };
  try {
    await upsertPreview(preview);
  } catch {
    // The response remains useful as a preview, but confirmation will require persistence.
  }
  return Response.json({ preview, requiresConfirmation: true });
}

