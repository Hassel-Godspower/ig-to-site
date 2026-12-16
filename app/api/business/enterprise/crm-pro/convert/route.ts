import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { convertLead } from "@/lib/businessOs/enterprise/crmPro";
import type { LeadStage } from "@/lib/businessOs";

export const runtime = "nodejs";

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
    const leadId = String(body.leadId || "").trim();
    if (!leadId) {
      return NextResponse.json({ error: "leadId required" }, { status: 400 });
    }

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.admin",
    });

    const stage = (body.stage || "won") as LeadStage;
    const result = await convertLead({
      tenantId: ctx.tenantId,
      leadId,
      stage,
      value: body.value != null ? Number(body.value) : undefined,
      notes: body.notes ? String(body.notes) : undefined,
      email: ctx.email,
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
