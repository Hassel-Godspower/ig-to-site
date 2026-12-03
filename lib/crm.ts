import { getSupabase } from "@/lib/supabase";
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
  }
) {
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_leads")
    .insert({
      tenant_id: tenantId,
      title: input.title.slice(0, 180),
      contact_id: input.contactId || null,
      source: input.source || null,
      value: input.value ?? 0,
      currency: input.currency || "NGN",
      stage: input.stage || "new",
      notes: input.notes || null,
      owner_email: input.ownerEmail || null,
    })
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

/** Public site enquiry → contact + lead (server-only). */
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

  const lead = await createLead(opts.tenantId, {
    title: opts.message
      ? `Enquiry: ${opts.message.slice(0, 80)}`
      : `Enquiry from ${opts.name || opts.email || "website"}`,
    contactId,
    source: opts.source || "website",
    stage: "new",
    notes: opts.message || undefined,
  });

  await createTask(opts.tenantId, {
    title: `Follow up: ${opts.name || opts.email || "new enquiry"}`,
    description: opts.message || undefined,
    priority: "high",
    relatedContactId: contactId,
    relatedLeadId: lead.id,
  });

  const db = getSupabase();
  await db.from("bos_events").upsert(
    {
      tenant_id: opts.tenantId,
      event_name: "enquiry.received",
      source: "website",
      idempotency_key: `enquiry:${lead.id}`,
      payload: {
        leadId: lead.id,
        contactId,
        email: opts.email,
        phone: opts.phone,
      },
    },
    { onConflict: "tenant_id,idempotency_key", ignoreDuplicates: true }
  );

  return { contactId, leadId: lead.id };
}
