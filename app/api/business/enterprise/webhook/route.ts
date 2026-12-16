import { NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/paystack";
import { completeEnterprisePayment } from "@/lib/businessOs/enterprise/checkout";

export const runtime = "nodejs";

/**
 * POST /api/business/enterprise/webhook
 * Paystack event charge.success — activate enterprise modules.
 * Configure this URL in Paystack dashboard (or reuse a central webhook that branches on metadata.type).
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: { reference?: string; metadata?: Record<string, string> };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (event.event !== "charge.success") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const reference = String(event.data?.reference || "").trim();
  const meta = event.data?.metadata || {};
  if (meta.type !== "goke_enterprise_module") {
    return NextResponse.json({ ok: true, ignored: true, reason: "not_enterprise" });
  }
  if (!reference) {
    return NextResponse.json({ error: "No reference" }, { status: 400 });
  }

  try {
    const result = await completeEnterprisePayment(reference);
    return NextResponse.json({ ok: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[enterprise webhook]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
