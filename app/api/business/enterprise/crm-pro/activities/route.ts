import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  addActivity,
  listActivities,
} from "@/lib/businessOs/enterprise/crmPro";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const leadId = String(req.nextUrl.searchParams.get("leadId") || "").trim();
    const contactId = String(
      req.nextUrl.searchParams.get("contactId") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });

    const activities = await listActivities(ctx.tenantId, {
      leadId: leadId || undefined,
      contactId: contactId || undefined,
      limit: 80,
    });
    return NextResponse.json({ activities });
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

    const subject = String(body.subject || body.note || "").trim();
    if (!subject) {
      return NextResponse.json({ error: "subject required" }, { status: 400 });
    }

    const activity = await addActivity({
      tenantId: ctx.tenantId,
      leadId: body.leadId ? String(body.leadId) : null,
      contactId: body.contactId ? String(body.contactId) : null,
      kind: body.kind || "note",
      subject,
      body: body.body ? String(body.body) : null,
      createdByEmail: ctx.email,
    });
    return NextResponse.json({ ok: true, activity });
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
