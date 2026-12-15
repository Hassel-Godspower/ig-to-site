import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import { catalogWithStatus } from "@/lib/businessOs/enterprise";
import { formatMoney, fromNgn, getCurrency } from "@/lib/businessOs/currency";

export const runtime = "nodejs";

/** GET catalog + activation status, prices in workspace currency */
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

    const currency = (ctx.currency || "NGN").toUpperCase();
    const meta = getCurrency(currency);
    const raw = await catalogWithStatus(ctx.tenantId);

    const modules = raw.map((m) => ({
      ...m,
      priceNgn: m.priceNgn,
      monthlyNgn: m.monthlyNgn,
      price: fromNgn(m.priceNgn, currency),
      monthly: m.monthlyNgn ? fromNgn(m.monthlyNgn, currency) : 0,
      priceLabel: formatMoney(m.priceNgn, currency),
      monthlyLabel: m.monthlyNgn
        ? formatMoney(m.monthlyNgn, currency) + "/mo"
        : null,
      currency,
    }));

    return NextResponse.json({
      modules,
      tenantId: ctx.tenantId,
      currency,
      currencyMeta: { code: meta.code, symbol: meta.symbol, name: meta.name },
      note: "Enterprise modules run on gòke only. They are never included in site ZIP / GitHub publish. Display amounts use your workspace currency; gateway settlement may differ.",
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
