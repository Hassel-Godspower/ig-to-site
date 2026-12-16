import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { pipelinePro } from "@/lib/businessOs/enterprise/crmPro";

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
      capability: "workspace.read",
    });
    const pipeline = await pipelinePro(ctx.tenantId);
    return NextResponse.json({
      ...pipeline,
      currency: ctx.currency,
      tenantId: ctx.tenantId,
    });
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
