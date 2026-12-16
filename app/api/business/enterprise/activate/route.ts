import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  activateEntitlement,
  detectCurrency,
  formatEnterprisePrice,
  getEnterpriseModule,
  priceInCurrency,
  requestActivation,
  type SupportedCurrency,
} from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

/**
 * POST { access, jobId, moduleKey, mode?, currency?, paymentRef?, provider? }
 * Worldwide: currency defaults USD; NGN/GBP/EUR/GHS/KES/ZAR supported for display + charge amount.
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
    const currency = detectCurrency(body.currency) as SupportedCurrency;
    const paymentRef = body.paymentRef
      ? String(body.paymentRef).trim()
      : null;
    const provider = body.provider
      ? String(body.provider).trim()
      : currency === "NGN"
        ? "paystack"
        : "stripe";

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
              "Payment confirmation requires verified paymentRef (webhook) or GOKE_ENTERPRISE_ALLOW_DIRECT_ACTIVATE for staging",
          },
          { status: 403 }
        );
      }
      const row = await activateEntitlement({
        tenantId: ctx.tenantId,
        moduleKey: mod.key,
        paymentRef,
        paymentProvider: provider,
      });
      return NextResponse.json({
        ok: true,
        entitlement: row,
        module: mod,
        message: `${mod.name} is active worldwide on this workspace.`,
      });
    }

    const priced = priceInCurrency(mod.priceUsdCents, currency);
    const row = await requestActivation({
      tenantId: ctx.tenantId,
      moduleKey: mod.key,
      currency,
      amountMinor: priced.amountMinor,
      paymentRef,
      paymentProvider: provider,
    });

    return NextResponse.json({
      ok: true,
      entitlement: row,
      module: mod,
      currency,
      amountMinor: priced.amountMinor,
      amountLabel: formatEnterprisePrice(mod.priceUsdCents, currency),
      monthlyLabel: mod.monthlyUsdCents
        ? formatEnterprisePrice(mod.monthlyUsdCents, currency)
        : null,
      availableWorldwide: true,
      paystack:
        provider === "paystack"
          ? {
              email: ctx.email,
              amount: priced.amountMinor,
              currency: currency === "NGN" ? "NGN" : "GHS",
              metadata: {
                type: "goke_enterprise_module",
                moduleKey: mod.key,
                tenantId: ctx.tenantId,
                jobId: ctx.jobId,
              },
            }
          : null,
      stripe: {
        // amount in smallest currency unit
        amount: priced.amountMinor,
        currency: currency.toLowerCase(),
        metadata: {
          type: "goke_enterprise_module",
          moduleKey: mod.key,
          tenantId: ctx.tenantId,
          jobId: String(ctx.jobId || ""),
        },
        customer_email: ctx.email,
      },
      message: `Activation pending payment for ${mod.name}.`,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
