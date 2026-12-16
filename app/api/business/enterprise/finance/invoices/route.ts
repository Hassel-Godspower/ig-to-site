import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  createInvoice,
  getInvoice,
  listInvoices,
  markInvoicePaid,
} from "@/lib/businessOs/enterprise/finance";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const invoiceId = String(
      req.nextUrl.searchParams.get("invoiceId") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });

    if (invoiceId) {
      const detail = await getInvoice(ctx.tenantId, invoiceId);
      return NextResponse.json({ ...detail, currency: ctx.currency });
    }

    const invoices = await listInvoices(ctx.tenantId, 100);
    return NextResponse.json({
      invoices,
      tenantId: ctx.tenantId,
      currency: ctx.currency,
    });
  } catch (err: unknown) {
    return jsonErr(err);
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

    if (body.action === "mark_paid" && body.invoiceId) {
      const inv = await markInvoicePaid(
        ctx.tenantId,
        String(body.invoiceId),
        body.amountPaid != null ? Number(body.amountPaid) : undefined
      );
      return NextResponse.json({ ok: true, invoice: inv });
    }

    const customerName = String(body.customerName || body.name || "").trim();
    if (!customerName) {
      return NextResponse.json(
        { error: "customerName required" },
        { status: 400 }
      );
    }

    const lines = Array.isArray(body.lines)
      ? body.lines.map((l: { description?: string; quantity?: number; unitPrice?: number; unit_price?: number }) => ({
          description: String(l.description || ""),
          quantity: Number(l.quantity ?? 1),
          unitPrice: Number(l.unitPrice ?? l.unit_price ?? 0),
        }))
      : undefined;

    const subtotal = Number(body.subtotal ?? body.amount ?? 0);
    if ((!lines || !lines.length) && !(subtotal > 0)) {
      return NextResponse.json(
        { error: "subtotal or lines required" },
        { status: 400 }
      );
    }

    const result = await createInvoice({
      tenantId: ctx.tenantId,
      customerName,
      customerEmail: body.customerEmail
        ? String(body.customerEmail).trim()
        : null,
      currency: String(body.currency || ctx.currency || "NGN"),
      subtotal,
      tax: body.tax != null ? Number(body.tax) : 0,
      notes: body.notes ? String(body.notes) : null,
      dueAt: body.dueAt ? String(body.dueAt) : null,
      status: body.status === "sent" ? "sent" : "draft",
      lines,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err: unknown) {
    return jsonErr(err);
  }
}

function jsonErr(err: unknown) {
  const status =
    err instanceof BosAuthError
      ? err.status
      : err && typeof err === "object" && "status" in err
        ? Number((err as { status: number }).status)
        : 500;
  const message = err instanceof Error ? err.message : String(err);
  return NextResponse.json({ error: message }, { status });
}
