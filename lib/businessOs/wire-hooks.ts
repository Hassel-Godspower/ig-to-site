/**
 * Drop-in hooks for existing gòke lifecycle.
 *
 * 1) After payment / email known (recommended):
 *    import { provisionBusinessWorkspace } from "@/lib/businessOs";
 *    await provisionBusinessWorkspace({ jobId, name, email, niche });
 *
 * 2) In completePaidJob or checkout verify — call provision once email is set.
 *
 * 3) Optional: public contact form handler
 *    import { ingestWebsiteEnquiry } from "@/lib/businessOs";
 *    // resolve tenant by goke_site_id = jobId first
 */

import { getSupabase } from "@/lib/supabase";
import { provisionBusinessWorkspace } from "./provision";
import { ingestWebsiteEnquiry } from "./crm";

/** Call when a job gets a confirmed owner email (checkout / completePaidJob). */
export async function onJobOwnerKnown(opts: {
  jobId: string;
  email: string;
  name?: string;
  niche?: string;
}): Promise<{ tenantId: string } | null> {
  try {
    const result = await provisionBusinessWorkspace({
      jobId: opts.jobId,
      name: opts.name || "Business",
      email: opts.email,
      niche: opts.niche,
    });
    return { tenantId: result.tenantId };
  } catch (e) {
    console.error("[businessOs] provision failed", e);
    return null;
  }
}

/** Public site contact form → CRM (server route only). */
export async function onPublicEnquiry(opts: {
  jobId: string;
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}) {
  const db = getSupabase();
  const { data: tenant, error } = await db
    .from("business_tenants")
    .select("id")
    .eq("goke_site_id", opts.jobId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!tenant) {
    // Auto-provision a minimal workspace so enquiries are not lost
    const provisioned = await provisionBusinessWorkspace({
      jobId: opts.jobId,
      name: opts.name || "Website",
      email: null,
      niche: "general",
    });
    return ingestWebsiteEnquiry({
      tenantId: provisioned.tenantId,
      name: opts.name,
      email: opts.email,
      phone: opts.phone,
      message: opts.message,
      source: "website",
    });
  }
  return ingestWebsiteEnquiry({
    tenantId: tenant.id,
    name: opts.name,
    email: opts.email,
    phone: opts.phone,
    message: opts.message,
    source: "website",
  });
}
