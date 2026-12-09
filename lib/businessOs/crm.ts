import { getSupabase } from "@/lib/supabase";
import { recordBosEvent } from "./outbox";
import { scoreWebsiteEnquiry } from "./leadScore";
import type { LeadStage, TaskPriority, TaskStatus } from "./types";

export async function listContacts(tenantId: string, q?: string, limit = 50) {
  const db = getSupabase();
  let query = db
    .from("bos_contacts")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (q && q.trim()) {
    const s = `%${q.trim()}%`;
    query = query.or(
      `first_name.ilike.${s},last_name.ilike.${s},email.ilike.${s},phone.ilike.${s},company.ilike.${s}`
    );
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createContact(
  tenantId: string,
  input: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    company?: string;
    source?: string;
    tags?: string[];
  }
) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_contacts")
    .insert({
      tenant_id: tenantId,
      first_name: input.firstName || "",
      last_name: input.lastName || "",
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone || null,
      company: input.company || null,
      source: input.source || null,
      tags: input.tags || [],
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listLeads(tenantId: string, limit = 100) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_leads")
    .select("*, bos_contacts(id, first_name, last_name, email, phone)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createLead(
  tenantId: string,
  input: {
    title: string;
    contactId?: string;
    source?: string;
    value?: number;
    currency?: string;
    stage?: LeadStage;
    notes?: string;
    ownerEmail?: string;
    score?: number;
    scoreBand?: string;
  }
) {
  const db = getSupabase();
  const row: Record<string, unknown> = {
    tenant_id: tenantId,
    title: input.title.slice(0, 180),
    contact_id: input.contactId || null,
    source: input.source || null,
    value: input.value ?? 0,
    currency: input.currency || "NGN",
    stage: input.stage || "new",
    notes: input.notes || null,
    owner_email: input.ownerEmail || null,
  };
  if (typeof input.score === "number") {
    row.score = Math.max(0, Math.min(100, Math.round(input.score)));
    // Keep probability in sync as a secondary prioritization field
    row.probability = row.score;
  }
  if (input.scoreBand) row.score_band = input.scoreBand;

  const { data, error } = await db
    .from("bos_leads")
    .insert(row)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateLeadStage(
  tenantId: string,
  leadId: string,
  stage: LeadStage
) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_leads")
    .update({ stage, updated_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("id", leadId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Lead not found");

  await recordBosEvent({
    tenantId,
    eventName: "lead.stage_changed",
    source: "crm",
    idempotencyKey: `stage:${leadId}:${stage}:${Date.now()}`,
    payload: { leadId, stage },
  }).catch(() => undefined);

  return data;
}

export async function listTasks(tenantId: string, limit = 50) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_tasks")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createTask(
  tenantId: string,
  input: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    dueAt?: string;
    assigneeEmail?: string;
    relatedContactId?: string;
    relatedLeadId?: string;
    createdByEmail?: string;
  }
) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_tasks")
    .insert({
      tenant_id: tenantId,
      title: input.title.slice(0, 200),
      description: input.description || null,
      priority: input.priority || "normal",
      due_at: input.dueAt || null,
      assignee_email: input.assigneeEmail || null,
      related_contact_id: input.relatedContactId || null,
      related_lead_id: input.relatedLeadId || null,
      created_by_email: input.createdByEmail || null,
      status: "open" satisfies TaskStatus,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateTaskStatus(
  tenantId: string,
  taskId: string,
  status: TaskStatus
) {
  const db = getSupabase();
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (status === "done" || status === "cancelled") {
    patch.completed_at = new Date().toISOString();
  } else {
    patch.completed_at = null;
  }
  const { data, error } = await db
    .from("bos_tasks")
    .update(patch)
    .eq("tenant_id", tenantId)
    .eq("id", taskId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Task not found");

  await recordBosEvent({
    tenantId,
    eventName: "task.status_changed",
    source: "crm",
    idempotencyKey: `task:${taskId}:${status}:${Date.now()}`,
    payload: { taskId, status },
  }).catch(() => undefined);

  return data;
}

export async function listActivity(tenantId: string, limit = 40) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_events")
    .select("id, event_name, source, payload, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

/** Sales snapshot for dashboard overview */
export async function salesSnapshot(tenantId: string) {
  const [leads, tasks] = await Promise.all([
    listLeads(tenantId, 200),
    listTasks(tenantId, 100),
  ]);

  const byStage: Record<string, number> = {};
  let pipelineValue = 0;
  let highScore = 0;
  for (const l of leads) {
    const st = String(l.stage || "new");
    byStage[st] = (byStage[st] || 0) + 1;
    if (st !== "lost") pipelineValue += Number(l.value) || 0;
    if (Number(l.score) >= 70) highScore++;
  }

  const openTasks = tasks.filter(
    (t) => t.status === "open" || t.status === "in_progress"
  ).length;

  return {
    leadCount: leads.length,
    openTasks,
    highScoreLeads: highScore,
    pipelineValue,
    byStage,
  };
}

/** Public site enquiry → contact + scored lead + follow-up task + event */
export async function ingestWebsiteEnquiry(opts: {
  tenantId: string;
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
  source?: string;
}) {
  const parts = (opts.name || "").trim().split(/\s+/);
  const firstName = parts[0] || "Visitor";
  const lastName = parts.slice(1).join(" ") || "";

  const scored = scoreWebsiteEnquiry({
    hasName: Boolean(opts.name && opts.name.trim()),
    hasEmail: Boolean(opts.email && opts.email.includes("@")),
    hasPhone: Boolean(opts.phone && String(opts.phone).replace(/\D/g, "").length >= 7),
    messageLength: (opts.message || "").trim().length,
    source: opts.source,
  });

  let contactId: string | undefined;
  if (opts.email) {
    const existing = await listContacts(opts.tenantId, opts.email, 5);
    const match = existing.find(
      (c) => (c.email || "").toLowerCase() === opts.email!.toLowerCase()
    );
    if (match) contactId = match.id;
  }
  if (!contactId) {
    const c = await createContact(opts.tenantId, {
      firstName,
      lastName,
      email: opts.email,
      phone: opts.phone,
      source: opts.source || "website",
    });
    contactId = c.id;
  }

  const notesParts = [
    opts.message || "",
    "",
    `Score ${scored.score}/100 (${scored.band})`,
    ...scored.reasons.map((r) => `· ${r}`),
  ].filter(Boolean);

  const lead = await createLead(opts.tenantId, {
    title: opts.message
      ? `Enquiry: ${opts.message.slice(0, 80)}`
      : `Enquiry from ${opts.name || opts.email || "website"}`,
    contactId,
    source: opts.source || "website",
    stage: scored.suggestedStage,
    notes: notesParts.join("\n"),
    score: scored.score,
    scoreBand: scored.band,
  });

  await createTask(opts.tenantId, {
    title: `Follow up: ${opts.name || opts.email || "new enquiry"}`,
    description: [
      opts.message || "",
      `Priority signal: ${scored.band} (${scored.score}/100)`,
    ]
      .filter(Boolean)
      .join("\n"),
    priority: scored.suggestedPriority,
    relatedContactId: contactId,
    relatedLeadId: lead.id,
  });

  await recordBosEvent({
    tenantId: opts.tenantId,
    eventName: "enquiry.received",
    source: "website",
    idempotencyKey: `enquiry:${lead.id}`,
    payload: {
      leadId: lead.id,
      contactId,
      email: opts.email,
      phone: opts.phone,
      score: scored.score,
      band: scored.band,
    },
  });

  return {
    contactId,
    leadId: lead.id,
    score: scored.score,
    band: scored.band,
  };
}
