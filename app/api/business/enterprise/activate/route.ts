import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  activateEntitlement,
  getEnterpriseModule,
  requestActivation,
  formatNgn,
} from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/**
 * POST { access, jobId, moduleKey, mode?: "request" | "confirm", paymentRef? }
 *
 * - mode=request (default): creates pending_payment entitlement; returns amount for Paystack
 * - mode=confirm: marks active after verified payment
 *   In production: only call confirm from Paystack webhook with verified signature.
 *   GOKE_ENTERPRISE_ALLOW_DIRECT_ACTIVATE=true enables owner self-confirm for staging.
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
    const moduleKey = String(body.moduleKey || "").trim();
    const mode = String(body.mode || "request").trim();
    const paymentRef = body.paymentRef
      ? String(body.paymentRef).trim()
      : null;

    if (!moduleKey) {
      return NextResponse.json({ error: "moduleKey required" }, { status: 400 });
    }

    const mod = getEnterpriseModule(moduleKey);
    if (!mod) {
      return NextResponse.json({ error: "Unknown module" }, { status: 404 });
    }

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.admin",
    });

    if (mode === "confirm") {
      const allowDirect =
        process.env.GOKE_ENTERPRISE_ALLOW_DIRECT_ACTIVATE === "true";
      if (!allowDirect && !paymentRef) {
        return NextResponse.json(
          {
            error:
              "Payment confirmation requires a verified paymentRef or staging flag GOKE_ENTERPRISE_ALLOW_DIRECT_ACTIVATE",
          },
          { status: 403 }
        );
      }

      const row = await activateEntitlement({
        tenantId: ctx.tenantId,
        moduleKey: mod.key,
        paymentRef,
        expiresAt: mod.monthlyNgn > 0
          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          : null,
      });

      return NextResponse.json({
        ok: true,
        entitlement: row,
        module: mod,
        message: `${mod.name} is active on this Business OS workspace.`,
      });
    }

    const row = await requestActivation({
      tenantId: ctx.tenantId,
      moduleKey: mod.key,
      paymentRef,
    });

    return NextResponse.json({
      ok: true,
      entitlement: row,
      module: mod,
      amountNgn: mod.priceNgn,
      amountLabel: formatNgn(mod.priceNgn),
      monthlyNgn: mod.monthlyNgn,
      monthlyLabel: mod.monthlyNgn ? formatNgn(mod.monthlyNgn) : null,
      paystack: {
        // Client / server can initialise Paystack with these fields
        email: ctx.email,
        amountKobo: Math.round(mod.priceNgn * 100),
        metadata: {
          type: "goke_enterprise_module",
          moduleKey: mod.key,
          tenantId: ctx.tenantId,
          jobId: ctx.jobId,
        },
      },
      message: `Activation pending payment for ${mod.name}.`,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
