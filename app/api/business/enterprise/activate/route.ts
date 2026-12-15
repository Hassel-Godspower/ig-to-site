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
} from "@/lib/businessOs/enterprise";
import { formatMoney, fromNgn, getCurrency } from "@/lib/businessOs/currency";

export const runtime = "nodejs";

/**
 * POST { access, jobId, moduleKey, mode?: "request" | "confirm", paymentRef? }
 * Amounts returned in workspace currency; price_ngn stored for ledger consistency.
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

    const currency = (ctx.currency || "NGN").toUpperCase();
    const meta = getCurrency(currency);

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
        expiresAt:
          mod.monthlyNgn > 0
            ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            : null,
      });

      return NextResponse.json({
        ok: true,
        entitlement: row,
        module: mod,
        currency,
        message: `${mod.name} is active on this Business OS workspace.`,
      });
    }

    const row = await requestActivation({
      tenantId: ctx.tenantId,
      moduleKey: mod.key,
      paymentRef,
    });

    const displayAmount = fromNgn(mod.priceNgn, currency);

    return NextResponse.json({
      ok: true,
      entitlement: row,
      module: mod,
      currency,
      amountNgn: mod.priceNgn,
      amount: displayAmount,
      amountLabel: formatMoney(mod.priceNgn, currency),
      monthlyNgn: mod.monthlyNgn,
      monthly: mod.monthlyNgn ? fromNgn(mod.monthlyNgn, currency) : 0,
      monthlyLabel: mod.monthlyNgn
        ? formatMoney(mod.monthlyNgn, currency)
        : null,
      paystack: {
        // Prefer NGN/GHS/ZAR/USD when Paystack supports them; else amountNgn
        email: ctx.email,
        amountKobo: Math.round(mod.priceNgn * 100),
        currency: "NGN",
        displayCurrency: currency,
        displayAmount,
        metadata: {
          type: "goke_enterprise_module",
          moduleKey: mod.key,
          tenantId: ctx.tenantId,
          jobId: ctx.jobId,
          workspaceCurrency: currency,
        },
      },
      currencyMeta: { code: meta.code, symbol: meta.symbol, name: meta.name },
      message: `Activation pending payment for ${mod.name}.`,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
