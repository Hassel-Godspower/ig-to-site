import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { completeEnterprisePayment } from "@/lib/businessOs/enterprise/checkout";

export const runtime = "nodejs";

/**
 * POST { access, jobId, reference }
 * Client callback after Paystack redirect — verifies and activates module.
 */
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
    const reference = String(
      body.reference || req.nextUrl.searchParams.get("reference") || ""
    ).trim();

    if (!reference) {
      return NextResponse.json({ error: "reference required" }, { status: 400 });
    }

    // Auth so randoms cannot probe references without a valid access link
    await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.admin",
    });

    const result = await completeEnterprisePayment(reference);
    return NextResponse.json({ ok: true, ...result });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
