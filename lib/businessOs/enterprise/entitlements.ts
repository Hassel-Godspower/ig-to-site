/**
 * Enterprise entitlements — worldwide, multi-currency metadata.
 */

import { getSupabase } from "@/lib/supabase";
import {
  ENTERPRISE_CATALOG,
  getEnterpriseModule,
  type EnterpriseModuleKey,
  type SupportedCurrency,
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
  price_usd_cents: number;
  currency: string;
  amount_minor: number;
  activated_at: string | null;
  expires_at: string | null;
  payment_ref: string | null;
  payment_provider: string | null;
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

export async function requestActivation(opts: {
  tenantId: string;
  moduleKey: EnterpriseModuleKey | string;
  currency?: SupportedCurrency;
  amountMinor?: number;
  paymentRef?: string | null;
  paymentProvider?: string | null;
}): Promise<EntitlementRow> {
  const mod = getEnterpriseModule(opts.moduleKey);
  if (!mod) throw new Error("Unknown enterprise module");

  const currency = opts.currency || "USD";
  const amountMinor =
    typeof opts.amountMinor === "number"
      ? opts.amountMinor
      : mod.priceUsdCents;

  const db = getSupabase();
  const { data: existing } = await db
    .from("bos_enterprise_entitlements")
    .select("*")
    .eq("tenant_id", opts.tenantId)
    .eq("module_key", mod.key)
    .maybeSingle();

  if (existing?.status === "active") {
    return existing as EntitlementRow;
  }

  const patch = {
    status: "pending_payment" as const,
    price_usd_cents: mod.priceUsdCents,
    currency,
    amount_minor: amountMinor,
    payment_ref: opts.paymentRef || existing?.payment_ref || null,
    payment_provider: opts.paymentProvider || existing?.payment_provider || null,
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    const { data, error } = await db
      .from("bos_enterprise_entitlements")
      .update(patch)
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
      ...patch,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as EntitlementRow;
}

export async function activateEntitlement(opts: {
  tenantId: string;
  moduleKey: string;
  paymentRef?: string | null;
  paymentProvider?: string | null;
  expiresAt?: string | null;
}): Promise<EntitlementRow> {
  const mod = getEnterpriseModule(opts.moduleKey);
  if (!mod) throw new Error("Unknown enterprise module");

  const db = getSupabase();
  const now = new Date().toISOString();

  const { data: existing } = await db
    .from("bos_enterprise_entitlements")
    .select("id, currency, amount_minor, price_usd_cents")
    .eq("tenant_id", opts.tenantId)
    .eq("module_key", mod.key)
    .maybeSingle();

  const base = {
    status: "active" as const,
    activated_at: now,
    expires_at:
      opts.expiresAt ||
      (mod.monthlyUsdCents > 0
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null),
    payment_ref: opts.paymentRef || null,
    payment_provider: opts.paymentProvider || null,
    price_usd_cents: mod.priceUsdCents,
    updated_at: now,
  };

  if (existing?.id) {
    const { data, error } = await db
      .from("bos_enterprise_entitlements")
      .update(base)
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
      currency: "USD",
      amount_minor: mod.priceUsdCents,
      ...base,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as EntitlementRow;
}

/** Activate by payment_ref from webhook (tenant+module in metadata). */
export async function activateByPaymentRef(opts: {
  paymentRef: string;
  paymentProvider: string;
  tenantId?: string;
  moduleKey?: string;
}): Promise<EntitlementRow | null> {
  const db = getSupabase();

  if (opts.tenantId && opts.moduleKey) {
    return activateEntitlement({
      tenantId: opts.tenantId,
      moduleKey: opts.moduleKey,
      paymentRef: opts.paymentRef,
      paymentProvider: opts.paymentProvider,
    });
  }

  const { data: row } = await db
    .from("bos_enterprise_entitlements")
    .select("*")
    .eq("payment_ref", opts.paymentRef)
    .maybeSingle();

  if (!row) return null;

  return activateEntitlement({
    tenantId: row.tenant_id,
    moduleKey: row.module_key,
    paymentRef: opts.paymentRef,
    paymentProvider: opts.paymentProvider,
  });
}

export async function catalogWithStatus(
  tenantId: string,
  currency: SupportedCurrency = "USD"
) {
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
      displayCurrency: currency,
    };
  });
}
