/**
 * CRM Pro — activities timeline, convert lead, pipeline snapshot.
 * Gated by active `crm_pro` entitlement. Basic CRM stays free.
 */

import { getSupabase } from "@/lib/supabase";
import { requireEntitlement } from "./entitlements";
import type { LeadStage } from "../types";

export type ActivityKind =
  | "note"
  | "call"
  | "email"
  | "meeting"
  | "whatsapp"
  | "task"
  | "other";

export type ActivityRow = {
  id: string;
  tenant_id: string;
  lead_id: string | null;
  contact_id: string | null;
  kind: ActivityKind;
  subject: string;
  body: string | null;
  occurred_at: string;
  created_by_email: string | null;
  created_at: string;
};

export async function listActivities(
  tenantId: string,
  opts?: { leadId?: string; contactId?: string; limit?: number }
): Promise<ActivityRow[]> {
  await requireEntitlement(tenantId, "crm_pro");
  const db = getSupabase();
  let q = db
    .from("bos_crm_activities")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("occurred_at", { ascending: false })
    .limit(opts?.limit || 50);
  if (opts?.leadId) q = q.eq("lead_id", opts.leadId);
  if (opts?.contactId) q = q.eq("contact_id", opts.contactId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []) as ActivityRow[];
}

export async function addActivity(opts: {
  tenantId: string;
  leadId?: string | null;
  contactId?: string | null;
  kind?: ActivityKind;
  subject: string;
  body?: string | null;
  occurredAt?: string | null;
  createdByEmail?: string | null;
}): Promise<ActivityRow> {
  await requireEntitlement(opts.tenantId, "crm_pro");
  if (!opts.leadId && !opts.contactId) {
    throw new Error("leadId or contactId required");
  }

  const db = getSupabase();
  const { data, error } = await db
    .from("bos_crm_activities")
    .insert({
      tenant_id: opts.tenantId,
      lead_id: opts.leadId || null,
      contact_id: opts.contactId || null,
      kind: opts.kind || "note",
      subject: String(opts.subject || "").slice(0, 200) || "Note",
      body: opts.body ? String(opts.body).slice(0, 4000) : null,
      occurred_at: opts.occurredAt || new Date().toISOString(),
      created_by_email: opts.createdByEmail || null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  // Touch contact last_activity_at when possible
  if (opts.contactId) {
    await db
      .from("bos_contacts")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("id", opts.contactId)
      .eq("tenant_id", opts.tenantId);
  }

  return data as ActivityRow;
}

/**
 * Convert lead → won (and optional probability/value update).
 * Creates a conversion activity when CRM Pro is active.
 */
export async function convertLead(opts: {
  tenantId: string;
  leadId: string;
  stage?: LeadStage;
  value?: number;
  notes?: string;
  email?: string;
}): Promise<{ lead: Record<string, unknown>; activity?: ActivityRow }> {
  await requireEntitlement(opts.tenantId, "crm_pro");

  const stage: LeadStage = opts.stage || "won";
  const db = getSupabase();

  const patch: Record<string, unknown> = {
    stage,
    updated_at: new Date().toISOString(),
    probability: stage === "won" ? 100 : stage === "lost" ? 0 : undefined,
  };
  if (opts.value != null) patch.value = Math.max(0, Number(opts.value));
  if (opts.notes) patch.notes = String(opts.notes).slice(0, 4000);

  // Clean undefined
  Object.keys(patch).forEach((k) => patch[k] === undefined && delete patch[k]);

  const { data: lead, error } = await db
    .from("bos_leads")
    .update(patch)
    .eq("id", opts.leadId)
    .eq("tenant_id", opts.tenantId)
    .select("*, bos_contacts(id, first_name, last_name, email, phone)")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!lead) throw new Error("Lead not found");

  const activity = await addActivity({
    tenantId: opts.tenantId,
    leadId: opts.leadId,
    contactId: lead.contact_id || lead.bos_contacts?.id || null,
    kind: "note",
    subject: stage === "won" ? "Lead converted (won)" : `Lead marked ${stage}`,
    body: opts.notes || null,
    createdByEmail: opts.email || null,
  }).catch(() => undefined);

  return { lead: lead as Record<string, unknown>, activity };
}

export async function pipelinePro(tenantId: string) {
  await requireEntitlement(tenantId, "crm_pro");
  const db = getSupabase();

  const { data: leads, error } = await db
    .from("bos_leads")
    .select(
      "id, title, stage, value, currency, probability, score, score_band, source, contact_id, created_at, bos_contacts(id, first_name, last_name, email, phone)"
    )
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);

  const stages = [
    "new",
    "qualified",
    "proposal",
    "negotiation",
    "won",
    "lost",
  ] as const;
  const byStage: Record<string, typeof leads> = {};
  for (const s of stages) byStage[s] = [];
  let weighted = 0;
  let openValue = 0;
  for (const l of leads || []) {
    const st = String(l.stage || "new");
    if (!byStage[st]) byStage[st] = [];
    byStage[st].push(l);
    const val = Number(l.value) || 0;
    const prob = Number(l.probability) || 0;
    if (st !== "won" && st !== "lost") {
      openValue += val;
      weighted += val * (prob / 100);
    }
  }

  const { count: activityCount } = await db
    .from("bos_crm_activities")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  return {
    byStage,
    openValue: Math.round(openValue * 100) / 100,
    weightedPipeline: Math.round(weighted * 100) / 100,
    activityCount: activityCount || 0,
    totalLeads: (leads || []).length,
  };
}
