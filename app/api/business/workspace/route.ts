/**
 * GET /api/business/workspace?access=&jobId=
 * POST /api/business/workspace  { access, jobId, name?, niche?, currency?, timezone? }
 *   — resolve or provision workspace for a gòke site
 */

import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/jobStore";
import {
  extractAccessToken,
  requireBosContext,
  provisionBusinessWorkspace,
  BosAuthError,
} from "@/lib/businessOs";
import { isCurrencyCode, isTimezone, DEFAULT_CURRENCY } from "@/lib/businessOs/currency";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const tenantId = String(
      req.nextUrl.searchParams.get("tenantId") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      tenantId: tenantId || null,
      capability: "workspace.read",
    });

    return NextResponse.json({
      ok: true,
      tenantId: ctx.tenantId,
      jobId: ctx.jobId,
      role: ctx.role,
      industry: ctx.industry,
      modules: ctx.modules,
      email: ctx.email,
      currency: ctx.currency || DEFAULT_CURRENCY,
      timezone: ctx.timezone || "Africa/Lagos",
    });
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
    const jobId = String(body.jobId || "").trim();
    if (!jobId) {
      return NextResponse.json({ error: "jobId required" }, { status: 400 });
    }

    const { verifyDashboardToken } = await import("@/lib/dashboardAuth");
    const verified = verifyDashboardToken(access);
    if (!verified?.email) {
      return NextResponse.json(
        { error: "Access link invalid or expired." },
        { status: 401 }
      );
    }

    const job = await getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const jobEmail = String(
      (job as { email?: string }).email || ""
    ).toLowerCase();
    if (jobEmail && jobEmail !== verified.email.toLowerCase()) {
      return NextResponse.json(
        { error: "This site is not linked to your account." },
        { status: 403 }
      );
    }

    let currency = body.currency
      ? String(body.currency).trim().toUpperCase()
      : undefined;
    if (currency && !isCurrencyCode(currency)) {
      return NextResponse.json(
        { error: `Unsupported currency: ${currency}` },
        { status: 400 }
      );
    }

    let timezone = body.timezone ? String(body.timezone).trim() : undefined;
    if (timezone && !isTimezone(timezone)) {
      return NextResponse.json(
        { error: `Unsupported timezone: ${timezone}` },
        { status: 400 }
      );
    }

    const result = await provisionBusinessWorkspace({
      jobId,
      name:
        String(body.name || (job as { title?: string }).title || "Business").slice(
          0,
          120
        ),
      email: verified.email,
      niche: body.niche ? String(body.niche) : undefined,
      currency: currency || DEFAULT_CURRENCY,
      timezone: timezone || "Africa/Lagos",
    });

    return NextResponse.json({
      ok: true,
      tenantId: result.tenantId,
      modules: result.modules,
      industry: result.industry,
      currency: currency || DEFAULT_CURRENCY,
      timezone: timezone || "Africa/Lagos",
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
