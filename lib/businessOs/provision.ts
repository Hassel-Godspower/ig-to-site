/**
 * Provision a Business OS workspace for a gòke site (job).
 * Idempotent on goke_site_id.
 */

import { getSupabase } from "@/lib/supabase";
import { resolveIndustryFromNiche } from "./industry";
import type { BosIndustry } from "./types";

export type ProvisionInput = {
  jobId: string;
  name: string;
  email?: string | null;
  niche?: string | null;
  industry?: BosIndustry | null;
  currency?: string;
  timezone?: string;
};

export type ProvisionResult = {
  tenantId: string;
  created: boolean;
  industry: BosIndustry;
  modules: string[];
};

export async function provisionBusinessWorkspace(
  input: ProvisionInput
): Promise<ProvisionResult> {
  const jobId = String(input.jobId || "").trim();
  if (!jobId) throw new Error("jobId is required to provision Business OS");

  const email = input.email?.trim().toLowerCase() || null;
  const resolved = input.industry
    ? {
        industry: input.industry,
        modules: resolveIndustryFromNiche(input.industry).modules,
      }
    : resolveIndustryFromNiche(input.niche || "general");

  const db = getSupabase();

  const { data: existing, error: findErr } = await db
    .from("business_tenants")
    .select("id, industry, modules, owner_email")
    .eq("goke_site_id", jobId)
    .maybeSingle();
  if (findErr) throw new Error(`Workspace lookup failed: ${findErr.message}`);

  if (existing) {
    // Backfill owner_email / modules if empty
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (email && !existing.owner_email) patch.owner_email = email;
    if (!existing.modules?.length) patch.modules = resolved.modules;
    if (Object.keys(patch).length > 1) {
      await db.from("business_tenants").update(patch).eq("id", existing.id);
    }
    if (email) {
      await db.from("business_members").upsert(
        {
          tenant_id: existing.id,
          member_email: email,
          role: "owner",
        },
        { onConflict: "tenant_id,member_email" }
      );
    }
    return {
      tenantId: existing.id,
      created: false,
      industry: (existing.industry as BosIndustry) || resolved.industry,
      modules: (existing.modules as string[]) || resolved.modules,
    };
  }

  const { data: created, error: insErr } = await db
    .from("business_tenants")
    .insert({
      goke_site_id: jobId,
      name: (input.name || "Business").slice(0, 120),
      industry: resolved.industry,
      owner_email: email,
      modules: resolved.modules,
      currency: input.currency || "NGN",
      timezone: input.timezone || "Africa/Lagos",
    })
    .select("id, industry, modules")
    .single();

  if (insErr) throw new Error(`Workspace create failed: ${insErr.message}`);

  if (email) {
    await db.from("business_members").upsert(
      {
        tenant_id: created.id,
        member_email: email,
        role: "owner",
      },
      { onConflict: "tenant_id,member_email" }
    );
  }

  return {
    tenantId: created.id,
    created: true,
    industry: created.industry as BosIndustry,
    modules: (created.modules as string[]) || resolved.modules,
  };
}
