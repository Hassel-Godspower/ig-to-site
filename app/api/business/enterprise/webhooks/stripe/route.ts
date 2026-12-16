import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { activateEntitlement } from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/**
 * Stripe webhook — checkout.session.completed / payment_intent.succeeded
 * Prefer verifying with STRIPE_WEBHOOK_SECRET (Stripe-Signature).
 * Metadata: type=goke_enterprise_module, moduleKey, tenantId
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
  const sigHeader = req.headers.get("stripe-signature") || "";

  if (secret && sigHeader) {
    // Minimal HMAC check on last v1 segment (full Stripe verification uses timestamp tolerance)
    const parts = Object.fromEntries(
      sigHeader.split(",").map((p) => {
        const [k, v] = p.split("=");
        return [k.trim(), v];
      })
    );
    const signed = `${parts.t}.${raw}`;
    const expected = createHmac("sha256", secret).update(signed).digest("hex");
    const got = parts.v1 || "";
    try {
      const a = Buffer.from(expected);
      const b = Buffer.from(got);
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production" && !secret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET not configured" },
      { status: 503 }
    );
  }

  let event: {
    type?: string;
    data?: {
      object?: {
        id?: string;
        metadata?: {
          type?: string;
          moduleKey?: string;
          tenantId?: string;
        };
        payment_intent?: string;
      };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const type = event.type || "";
  if (
    type !== "checkout.session.completed" &&
    type !== "payment_intent.succeeded"
  ) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const obj = event.data?.object;
  const meta = obj?.metadata;
  const ref = obj?.id || obj?.payment_intent;
  if (
    meta?.type === "goke_enterprise_module" &&
    meta.tenantId &&
    meta.moduleKey &&
    ref
  ) {
    await activateEntitlement({
      tenantId: meta.tenantId,
      moduleKey: meta.moduleKey,
      paymentRef: ref,
      paymentProvider: "stripe",
    });
  }

  return NextResponse.json({ ok: true });
}
