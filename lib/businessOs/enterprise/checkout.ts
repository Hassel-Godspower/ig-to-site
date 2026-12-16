/**
 * Paystack checkout helpers for enterprise module activation.
 */

import { initializeTransaction, verifyTransaction } from "@/lib/paystack";
import { activateEntitlement, requestActivation } from "./entitlements";
import { getEnterpriseModule, type EnterpriseModuleKey } from "./catalog";

export async function startEnterpriseCheckout(opts: {
  tenantId: string;
  jobId: string | null;
  email: string;
  moduleKey: string;
  callbackUrl: string;
}): Promise<{
  authorizationUrl: string;
  reference: string;
  amountNgn: number;
  amountKobo: number;
}> {
  const mod = getEnterpriseModule(opts.moduleKey);
  if (!mod) throw new Error("Unknown enterprise module");

  await requestActivation({
    tenantId: opts.tenantId,
    moduleKey: mod.key as EnterpriseModuleKey,
  });

  const amountKobo = Math.round(mod.priceNgn * 100);
  const init = await initializeTransaction({
    email: opts.email,
    amount: amountKobo,
    currency: "NGN",
    callbackUrl: opts.callbackUrl,
    metadata: {
      type: "goke_enterprise_module",
      moduleKey: mod.key,
      tenantId: opts.tenantId,
      jobId: opts.jobId || "",
    },
  });

  await requestActivation({
    tenantId: opts.tenantId,
    moduleKey: mod.key as EnterpriseModuleKey,
    paymentRef: init.reference,
  });

  return {
    authorizationUrl: init.authorizationUrl,
    reference: init.reference,
    amountNgn: mod.priceNgn,
    amountKobo,
  };
}

/**
 * After Paystack success (callback verify or webhook).
 * Activates module when metadata.type === goke_enterprise_module.
 */
export async function completeEnterprisePayment(reference: string): Promise<{
  activated: boolean;
  moduleKey?: string;
  tenantId?: string;
  status: string;
}> {
  const tx = await verifyTransaction(reference);
  if (tx.status !== "success") {
    return { activated: false, status: tx.status || "failed" };
  }

  const meta = (tx.metadata || {}) as Record<string, string>;
  if (meta.type !== "goke_enterprise_module") {
    return { activated: false, status: "ignored_not_enterprise" };
  }

  const moduleKey = String(meta.moduleKey || "").trim();
  const tenantId = String(meta.tenantId || "").trim();
  if (!moduleKey || !tenantId) {
    return { activated: false, status: "missing_metadata" };
  }

  const mod = getEnterpriseModule(moduleKey);
  if (!mod) return { activated: false, status: "unknown_module" };

  if (
    tx.amount != null &&
    Math.abs(Number(tx.amount) - Math.round(mod.priceNgn * 100)) > 1
  ) {
    console.warn(
      "[enterprise] amount mismatch",
      reference,
      tx.amount,
      mod.priceNgn * 100
    );
  }

  await activateEntitlement({
    tenantId,
    moduleKey,
    paymentRef: reference,
    expiresAt:
      mod.monthlyNgn > 0
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null,
  });

  return {
    activated: true,
    moduleKey,
    tenantId,
    status: "success",
  };
}
