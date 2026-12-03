import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
  listLeads,
  createLead,
  updateLeadStage,
} from "@/lib/businessOs";
import type { LeadStage } from "@/lib/businessOs";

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
      capability: "crm.read",
    });
    const data = await listLeads(ctx.tenantId);
    return NextResponse.json({ data, tenantId: ctx.tenantId });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const access =
      String(body.access || "").trim() ||
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(body.jobId || req.nextUrl.searchParams.get("jobId") || "").trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "crm.write",
    });

    if (body.leadId && body.stage) {
      const data = await updateLeadStage(
        ctx.tenantId,
        String(body.leadId),
        body.stage as LeadStage
      );
      return NextResponse.json({ data });
    }

    const title = String(body.title || "").trim();
    if (title.length < 2) {
      return NextResponse.json({ error: "title required" }, { status: 400 });
    }

    const data = await createLead(ctx.tenantId, {
      title,
      contactId: body.contactId,
      source: body.source,
      value: body.value,
      currency: body.currency,
      stage: body.stage,
      notes: body.notes,
      ownerEmail: ctx.email,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
