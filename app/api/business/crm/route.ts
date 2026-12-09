import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
  listActivity,
  salesSnapshot,
} from "@/lib/businessOs";

export const runtime = "nodejs";

/** GET activity feed + sales snapshot for Business OS dashboard */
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

    const [activity, snapshot] = await Promise.all([
      listActivity(ctx.tenantId, 50),
      salesSnapshot(ctx.tenantId),
    ]);

    return NextResponse.json({
      activity,
      snapshot,
      tenantId: ctx.tenantId,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
