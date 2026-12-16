import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { startEnterpriseCheckout } from "@/lib/businessOs/enterprise/checkout";
import {
  detectCurrency,
  formatMoney,
  getEnterpriseModule,
  type SupportedCurrency,
} from "@/lib/businessOs/enterprise/catalog";

export const runtime = "nodejs";

/**
 * POST { access, jobId, moduleKey }
 * Starts Paystack checkout for enterprise module activation.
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

    const base =
      process.env.BASE_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      req.nextUrl.origin;
    const callbackUrl = `${base.replace(/\/$/, "")}/business/${ctx.jobId || jobId}/enterprise?access=${encodeURIComponent(access)}&paid=1&module=${encodeURIComponent(mod.key)}`;

    const result = await startEnterpriseCheckout({
      tenantId: ctx.tenantId,
      jobId: ctx.jobId,
      email: ctx.email,
      moduleKey: mod.key,
      callbackUrl,
    });

    const displayCurrency = detectCurrency(
      (ctx as { currency?: string }).currency
    ) as SupportedCurrency;

    return NextResponse.json({
      ok: true,
      authorizationUrl: result.authorizationUrl,
      reference: result.reference,
      amountNgn: result.amountNgn,
      amountKobo: result.amountKobo,
      priceUsdCents: result.priceUsdCents,
      amountLabel: formatMoney(mod.priceUsdCents, displayCurrency),
      module: mod,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
