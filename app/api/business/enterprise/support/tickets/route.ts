import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  addTicketMessage,
  createTicket,
  getTicket,
  listTickets,
  supportSnapshot,
  updateTicketStatus,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/businessOs/enterprise/support";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const ticketId = String(
      req.nextUrl.searchParams.get("ticketId") || ""
    ).trim();
    const status = String(req.nextUrl.searchParams.get("status") || "").trim();
    const snapshot = req.nextUrl.searchParams.get("snapshot") === "1";

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });

    if (snapshot) {
      const snap = await supportSnapshot(ctx.tenantId);
      return NextResponse.json({ ...snap, tenantId: ctx.tenantId });
    }

    if (ticketId) {
      const detail = await getTicket(ctx.tenantId, ticketId);
      return NextResponse.json(detail);
    }

    const tickets = await listTickets(ctx.tenantId, {
      status: status || undefined,
      limit: 80,
    });
    return NextResponse.json({ tickets });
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

    if (body.action === "set_status") {
      const ticket = await updateTicketStatus({
        tenantId: ctx.tenantId,
        ticketId: String(body.ticketId || ""),
        status: String(body.status || "open") as TicketStatus,
        actorEmail: ctx.email,
      });
      return NextResponse.json({ ok: true, ticket });
    }

    if (body.action === "add_message") {
      const message = await addTicketMessage({
        tenantId: ctx.tenantId,
        ticketId: String(body.ticketId || ""),
        body: String(body.body || ""),
        authorType: body.authorType === "customer" ? "customer" : "agent",
        authorEmail: ctx.email,
      });
      return NextResponse.json({ ok: true, message });
    }

    const subject = String(body.subject || "").trim();
    if (!subject) {
      return NextResponse.json({ error: "subject required" }, { status: 400 });
    }

    const result = await createTicket({
      tenantId: ctx.tenantId,
      subject,
      description: body.description ? String(body.description) : null,
      priority: (body.priority || "normal") as TicketPriority,
      requesterName: body.requesterName ? String(body.requesterName) : null,
      requesterEmail: body.requesterEmail ? String(body.requesterEmail) : null,
      requesterPhone: body.requesterPhone ? String(body.requesterPhone) : null,
      contactId: body.contactId ? String(body.contactId) : null,
      leadId: body.leadId ? String(body.leadId) : null,
      createdByEmail: ctx.email,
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
