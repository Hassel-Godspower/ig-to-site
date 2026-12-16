import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { activateByPaymentRef, activateEntitlement } from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/**
 * Paystack webhook — charge.success for enterprise modules.
 * Set PAYSTACK_SECRET_KEY in env. Metadata must include moduleKey + tenantId.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.PAYSTACK_SECRET_KEY || "";
  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";

  if (secret) {
    const hash = createHmac("sha512", secret).update(raw).digest("hex");
    if (hash !== signature) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "PAYSTACK_SECRET_KEY not configured" },
      { status: 503 }
    );
  }

  let body: {
    event?: string;
    data?: {
      reference?: string;
      metadata?: {
        type?: string;
        moduleKey?: string;
        tenantId?: string;
      };
    };
  };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.event !== "charge.success") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const ref = body.data?.reference;
  const meta = body.data?.metadata;
  if (!ref) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  if (meta?.type === "goke_enterprise_module" && meta.tenantId && meta.moduleKey) {
    await activateEntitlement({
      tenantId: meta.tenantId,
      moduleKey: meta.moduleKey,
      paymentRef: ref,
      paymentProvider: "paystack",
    });
  } else {
    await activateByPaymentRef({
      paymentRef: ref,
      paymentProvider: "paystack",
    });
  }

  return NextResponse.json({ ok: true });
}
