import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { catalogWithStatus } from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/** GET catalog + activation status for this site’s Business OS tenant */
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

    const modules = await catalogWithStatus(ctx.tenantId);
    return NextResponse.json({
      modules,
      tenantId: ctx.tenantId,
      note: "Enterprise modules run on gòke only. They are never included in site ZIP / GitHub publish.",
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
