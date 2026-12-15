import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  hasActiveEntitlement,
  listActiveModuleKeys,
} from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/** GET ?moduleKey=finance — check one module; omit for all active keys */
export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const moduleKey = String(
      req.nextUrl.searchParams.get("moduleKey") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });

    if (moduleKey) {
      const active = await hasActiveEntitlement(ctx.tenantId, moduleKey);
      return NextResponse.json({
        moduleKey,
        active,
        tenantId: ctx.tenantId,
      });
    }

    const activeKeys = await listActiveModuleKeys(ctx.tenantId);
    return NextResponse.json({
      activeKeys,
      tenantId: ctx.tenantId,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
