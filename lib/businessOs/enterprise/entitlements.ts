/**
 * Enterprise entitlements — per Business OS tenant (goke_site_id = job id).
 * Active modules unlock /business/[jobId]/enterprise UI and gated APIs.
 * Never included in site publish/download payloads.
 */

import { getSupabase } from "@/lib/supabase";
import {
  ENTERPRISE_CATALOG,
  getEnterpriseModule,
  type EnterpriseModuleKey,
} from "./catalog";

export type EntitlementStatus =
  | "pending_payment"
  | "active"
  | "expired"
  | "cancelled";

export type EntitlementRow = {
  id: string;
  tenant_id: string;
  module_key: string;
  status: EntitlementStatus;
  price_ngn: number;
  activated_at: string | null;
  expires_at: string | null;
  payment_ref: string | null;
  created_at: string;
};

export async function listEntitlements(
  tenantId: string
): Promise<EntitlementRow[]> {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_enterprise_entitlements")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as EntitlementRow[];
}

export async function listActiveModuleKeys(
  tenantId: string
): Promise<string[]> {
  const rows = await listEntitlements(tenantId);
  const now = Date.now();
  return rows
    .filter((r) => {
      if (r.status !== "active") return false;
      if (r.expires_at && new Date(r.expires_at).getTime() < now) return false;
      return true;
    })
    .map((r) => r.module_key);
}

export async function hasActiveEntitlement(
  tenantId: string,
  moduleKey: string
): Promise<boolean> {
  const keys = await listActiveModuleKeys(tenantId);
  return keys.includes(moduleKey);
}

export async function requireEntitlement(
  tenantId: string,
  moduleKey: string
): Promise<void> {
  const ok = await hasActiveEntitlement(tenantId, moduleKey);
  if (!ok) {
    const mod = getEnterpriseModule(moduleKey);
    const err = new Error(
      mod
        ? `Activate ${mod.name} to use this feature`
        : "Enterprise feature not activated"
    ) as Error & { status: number };
    err.status = 402;
    throw err;
  }
}

/**
 * Create a pending entitlement (payment not yet confirmed).
 * Idempotent: if already active, returns existing; if pending, updates price.
 */
export async function requestActivation(opts: {
  tenantId: string;
  moduleKey: EnterpriseModuleKey | string;
  paymentRef?: string | null;
}): Promise<EntitlementRow> {
  const mod = getEnterpriseModule(opts.moduleKey);
  if (!mod) throw new Error("Unknown enterprise module");

  const db = getSupabase();
  const existing = await db
    .from("bos_enterprise_entitlements")
    .select("*")
    .eq("tenant_id", opts.tenantId)
    .eq("module_key", mod.key)
    .maybeSingle();

  if (existing.data?.status === "active") {
    return existing.data as EntitlementRow;
  }

  if (existing.data) {
    const { data, error } = await db
      .from("bos_enterprise_entitlements")
      .update({
        status: "pending_payment",
        price_ngn: mod.priceNgn,
        payment_ref: opts.paymentRef || existing.data.payment_ref,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as EntitlementRow;
  }

  const { data, error } = await db
    .from("bos_enterprise_entitlements")
    .insert({
      tenant_id: opts.tenantId,
      module_key: mod.key,
      status: "pending_payment",
      price_ngn: mod.priceNgn,
      payment_ref: opts.paymentRef || null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as EntitlementRow;
}

/**
 * Mark entitlement active after successful payment (webhook / admin).
 * Optional expires_at for subscription billing.
 */
export async function activateEntitlement(opts: {
  tenantId: string;
  moduleKey: string;
  paymentRef?: string | null;
  expiresAt?: string | null;
}): Promise<EntitlementRow> {
  const mod = getEnterpriseModule(opts.moduleKey);
  if (!mod) throw new Error("Unknown enterprise module");

  const db = getSupabase();
  const now = new Date().toISOString();

  const { data: existing } = await db
    .from("bos_enterprise_entitlements")
    .select("id")
    .eq("tenant_id", opts.tenantId)
    .eq("module_key", mod.key)
    .maybeSingle();

  if (existing?.id) {
    const { data, error } = await db
      .from("bos_enterprise_entitlements")
      .update({
        status: "active",
        activated_at: now,
        expires_at: opts.expiresAt || null,
        payment_ref: opts.paymentRef || null,
        price_ngn: mod.priceNgn,
        updated_at: now,
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as EntitlementRow;
  }

  const { data, error } = await db
    .from("bos_enterprise_entitlements")
    .insert({
      tenant_id: opts.tenantId,
      module_key: mod.key,
      status: "active",
      price_ngn: mod.priceNgn,
      activated_at: now,
      expires_at: opts.expiresAt || null,
      payment_ref: opts.paymentRef || null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as EntitlementRow;
}

/** Catalog + live status for dashboard UI. */
export async function catalogWithStatus(tenantId: string) {
  const rows = await listEntitlements(tenantId);
  const byKey = new Map(rows.map((r) => [r.module_key, r]));
  const now = Date.now();

  return ENTERPRISE_CATALOG.map((mod) => {
    const row = byKey.get(mod.key);
    let status: EntitlementStatus | "available" = "available";
    if (row) {
      if (
        row.status === "active" &&
        (!row.expires_at || new Date(row.expires_at).getTime() >= now)
      ) {
        status = "active";
      } else if (row.status === "active") {
        status = "expired";
      } else {
        status = row.status;
      }
    }
    return {
      ...mod,
      status,
      entitlementId: row?.id || null,
      activatedAt: row?.activated_at || null,
      expiresAt: row?.expires_at || null,
    };
  });
}
