/**
 * GET  /api/business/workspace?access=&jobId=
 * POST /api/business/workspace  { access, jobId, name?, niche? }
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

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const tenantId = String(req.nextUrl.searchParams.get("tenantId") || "").trim();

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

    // Must prove ownership of the job via dashboard token email
    const ctxProbe = await requireBosContext({
      accessToken: access,
      capability: "workspace.read",
    }).catch(() => null);

    // If they already have a workspace for another site, still allow provision
    // when job.email matches token email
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
    const jobEmail = (job.email || "").toLowerCase();
    if (!jobEmail || jobEmail !== verified.email) {
      // Allow if already owner context for this job
      if (!ctxProbe || ctxProbe.jobId !== jobId) {
        return NextResponse.json(
          { error: "This site is not linked to your account email yet." },
          { status: 403 }
        );
      }
    }

    const result = await provisionBusinessWorkspace({
      jobId,
      name:
        String(body.name || job.customerName || job.username || job.parsedUsername || "Business"),
      email: verified.email,
      niche: body.niche || null,
    });

    return NextResponse.json({
      ok: true,
      ...result,
      jobId,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
