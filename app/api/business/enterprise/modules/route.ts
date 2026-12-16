import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  catalogWithStatus,
  detectCurrency,
  formatEnterprisePrice,
  priceInCurrency,
  type SupportedCurrency,
} from "@/lib/businessOs/enterprise";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const currency = detectCurrency(
      req.nextUrl.searchParams.get("currency") ||
        req.headers.get("x-goke-currency")
    );

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.read",
    });

    const modules = await catalogWithStatus(ctx.tenantId, currency);
    const priced = modules.map((m) => {
      const one = priceInCurrency(m.priceUsdCents, currency as SupportedCurrency);
      const month = priceInCurrency(
        m.monthlyUsdCents,
        currency as SupportedCurrency
      );
      return {
        ...m,
        priceLabel: formatEnterprisePrice(m.priceUsdCents, currency),
        monthlyLabel: m.monthlyUsdCents
          ? formatEnterprisePrice(m.monthlyUsdCents, currency)
          : null,
        priceUsdCents: m.priceUsdCents,
        amountMinor: one.amountMinor,
        monthlyAmountMinor: month.amountMinor,
        currency,
      };
    });

    return NextResponse.json({
      modules: priced,
      currency,
      tenantId: ctx.tenantId,
      availableWorldwide: true,
      note: "Enterprise modules run on gòke only and are available worldwide. They are never included in site ZIP / GitHub publish.",
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
