/**
 * Tenant resolution for Business OS — adapted to gòke dashboard tokens.
 * Never trust tenantId from the client without email/membership proof.
 */

import { getSupabase } from "@/lib/supabase";
import { verifyDashboardToken } from "@/lib/dashboardAuth";
import { BosAuthError, hasCapability } from "./capabilities";
import type { BosCapability, BosIndustry, BosRole, TenantContext } from "./types";

function mapTenantRow(row: Record<string, unknown>): {
  id: string;
  gokeSiteId: string | null;
  name: string;
  industry: BosIndustry;
  ownerEmail: string | null;
  modules: string[];
  currency: string;
  timezone: string;
} {
  return {
    id: String(row.id),
    gokeSiteId: row.goke_site_id ? String(row.goke_site_id) : null,
    name: String(row.name || ""),
    industry: (row.industry as BosIndustry) || "general",
    ownerEmail: row.owner_email ? String(row.owner_email).toLowerCase() : null,
    modules: Array.isArray(row.modules) ? (row.modules as string[]) : [],
    currency: String(row.currency || "NGN").toUpperCase(),
    timezone: String(row.timezone || "Africa/Lagos"),
  };
}

/** Extract access token from Authorization Bearer, ?access=, or body.access */
export function extractAccessToken(req: {
  headers: Headers;
  nextUrl?: { searchParams: URLSearchParams };
}): string {
  const auth = req.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  if (req.nextUrl?.searchParams?.get("access")) {
    return String(req.nextUrl.searchParams.get("access")).trim();
  }
  return "";
}

export async function requireBosContext(opts: {
  accessToken: string;
  jobId?: string | null;
  tenantId?: string | null;
  capability?: BosCapability;
}): Promise<TenantContext> {
  const verified = verifyDashboardToken(opts.accessToken);
  if (!verified?.email) {
    throw new BosAuthError("Access link invalid or expired. Request a new one.", 401);
  }
  const email = verified.email.toLowerCase();
  const db = getSupabase();

  // Prefer explicit tenant, then job/site id
  let tenantQuery = db.from("business_tenants").select("*");
  if (opts.tenantId) {
    tenantQuery = tenantQuery.eq("id", opts.tenantId);
  } else if (opts.jobId) {
    tenantQuery = tenantQuery.eq("goke_site_id", opts.jobId);
  } else {
    // Fall back to any tenant owned / membership for this email (single)
    const { data: memberRows, error: mErr } = await db
      .from("business_members")
      .select("tenant_id, role")
      .ilike("member_email", email)
      .limit(5);
    if (mErr) throw new Error(mErr.message);
    if (!memberRows?.length) {
      // owner_email fallback
      const { data: owned, error: oErr } = await db
        .from("business_tenants")
        .select("*")
        .ilike("owner_email", email)
        .limit(2);
      if (oErr) throw new Error(oErr.message);
      if (!owned?.length) {
        throw new BosAuthError("No Business OS workspace for this account.", 403);
      }
      if (owned.length > 1) {
        throw new BosAuthError("Specify jobId or tenantId for this account.", 400);
      }
      const t = mapTenantRow(owned[0] as Record<string, unknown>);
      const ctx: TenantContext = {
        tenantId: t.id,
        jobId: t.gokeSiteId,
        email,
        role: "owner",
        industry: t.industry,
        modules: t.modules,
        currency: t.currency,
        timezone: t.timezone,
      };
      if (opts.capability && !hasCapability(ctx.role, opts.capability)) {
        throw new BosAuthError(`Missing capability: ${opts.capability}`, 403);
      }
      return ctx;
    }
    if (memberRows.length > 1 && !opts.jobId && !opts.tenantId) {
      throw new BosAuthError("Specify jobId or tenantId for this account.", 400);
    }
    const { data: trow, error: tErr } = await db
      .from("business_tenants")
      .select("*")
      .eq("id", memberRows[0].tenant_id)
      .maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!trow) throw new BosAuthError("Workspace not found.", 404);
    const t = mapTenantRow(trow as Record<string, unknown>);
    const role = (memberRows[0].role as BosRole) || "owner";
    const ctx: TenantContext = {
      tenantId: t.id,
      jobId: t.gokeSiteId,
      email,
      role,
      industry: t.industry,
      modules: t.modules,
      currency: t.currency,
      timezone: t.timezone,
    };
    if (opts.capability && !hasCapability(ctx.role, opts.capability)) {
      throw new BosAuthError(`Missing capability: ${opts.capability}`, 403);
    }
    return ctx;
  }

  const { data: trow, error: tErr } = await tenantQuery.maybeSingle();
  if (tErr) throw new Error(tErr.message);
  if (!trow) throw new BosAuthError("Workspace not found.", 404);
  const t = mapTenantRow(trow as Record<string, unknown>);

  // Authorize: owner_email or membership
  const isOwner = t.ownerEmail && t.ownerEmail === email;
  const { data: membership } = await db
    .from("business_members")
    .select("role")
    .eq("tenant_id", t.id)
    .ilike("member_email", email)
    .maybeSingle();

  if (!isOwner && !membership) {
    throw new BosAuthError("You do not have access to this workspace.", 403);
  }

  const role: BosRole = isOwner
    ? "owner"
    : ((membership?.role as BosRole) || "editor");

  const ctx: TenantContext = {
    tenantId: t.id,
    jobId: t.gokeSiteId,
    email,
    role,
    industry: t.industry,
    modules: t.modules,
    currency: t.currency,
    timezone: t.timezone,
  };

  if (opts.capability && !hasCapability(ctx.role, opts.capability)) {
    throw new BosAuthError(`Missing capability: ${opts.capability}`, 403);
  }
  return ctx;
}
