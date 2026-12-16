import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  listPayments,
  recordPayment,
} from "@/lib/businessOs/enterprise/finance";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });
    const payments = await listPayments(ctx.tenantId, 100);
    return NextResponse.json({ payments, currency: ctx.currency });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const access =
      String(body.access || "").trim() ||
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(
      body.jobId || req.nextUrl.searchParams.get("jobId") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.admin",
    });

    const amount = Number(body.amount);
    if (!(amount > 0)) {
      return NextResponse.json({ error: "amount must be > 0" }, { status: 400 });
    }

    const result = await recordPayment({
      tenantId: ctx.tenantId,
      amount,
      currency: String(body.currency || ctx.currency || "NGN"),
      customerName: body.customerName ? String(body.customerName) : "",
      customerEmail: body.customerEmail
        ? String(body.customerEmail)
        : null,
      method: body.method ? String(body.method) : "transfer",
      reference: body.reference ? String(body.reference) : null,
      notes: body.notes ? String(body.notes) : null,
      invoiceId: body.invoiceId ? String(body.invoiceId) : null,
      allocateAmount:
        body.allocateAmount != null ? Number(body.allocateAmount) : null,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err: unknown) {
    const status =
      err instanceof BosAuthError
        ? err.status
        : err && typeof err === "object" && "status" in err
          ? Number((err as { status: number }).status)
          : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
