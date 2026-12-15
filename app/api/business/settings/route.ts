import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
} from "@/lib/businessOs";
import {
  CURRENCIES,
  TIMEZONES,
  isCurrencyCode,
  isTimezone,
  getCurrency,
} from "@/lib/businessOs/currency";

export const runtime = "nodejs";

/** GET workspace settings + currency/timezone options */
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

    const db = getSupabase();
    const { data, error } = await db
      .from("business_tenants")
      .select("id, name, industry, currency, timezone, owner_email, modules")
      .eq("id", ctx.tenantId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    return NextResponse.json({
      tenantId: ctx.tenantId,
      jobId: ctx.jobId,
      name: data.name,
      industry: data.industry,
      currency: String(data.currency || ctx.currency || "NGN").toUpperCase(),
      timezone: String(data.timezone || ctx.timezone || "Africa/Lagos"),
      currencies: CURRENCIES.map((c) => ({
        code: c.code,
        name: c.name,
        symbol: c.symbol,
        regions: c.regions,
      })),
      timezones: TIMEZONES,
      email: ctx.email,
      role: ctx.role,
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * PATCH /api/business/settings
 * Body: { access, jobId, currency?, timezone?, name? }
 * Owner/admin only.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const access =
      String(body.access || "").trim() ||
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(
      body.jobId || req.nextUrl.searchParams.get("jobId") || ""
    ).trim();

    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "workspace.admin",
    });

    const patch: Record<string, string> = {};

    if (body.currency != null) {
      const code = String(body.currency).trim().toUpperCase();
      if (!isCurrencyCode(code)) {
        return NextResponse.json(
          { error: `Unsupported currency: ${code}` },
          { status: 400 }
        );
      }
      patch.currency = code;
    }

    if (body.timezone != null) {
      const tz = String(body.timezone).trim();
      if (!isTimezone(tz) || tz.length > 64) {
        return NextResponse.json(
          { error: `Unsupported timezone: ${tz}` },
          { status: 400 }
        );
      }
      patch.timezone = tz;
    }

    if (body.name != null) {
      const name = String(body.name).trim().slice(0, 120);
      if (name) patch.name = name;
    }

    if (!Object.keys(patch).length) {
      return NextResponse.json({ error: "No changes" }, { status: 400 });
    }

    patch.updated_at = new Date().toISOString();

    const db = getSupabase();
    const { data, error } = await db
      .from("business_tenants")
      .update(patch)
      .eq("id", ctx.tenantId)
      .select("id, name, currency, timezone, industry")
      .single();
    if (error) throw new Error(error.message);

    return NextResponse.json({
      ok: true,
      tenant: data,
      currencyMeta: getCurrency(data.currency),
      message: "Settings saved",
    });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
