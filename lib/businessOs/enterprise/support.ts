/**
 * Customer Support — tickets + message thread.
 * Gated by active `support` entitlement. Platform-only.
 */

import { getSupabase } from "@/lib/supabase";
import { requireEntitlement } from "./entitlements";

export type TicketStatus =
  | "open"
  | "pending"
  | "in_progress"
  | "resolved"
  | "closed";

export type TicketPriority = "low" | "normal" | "high" | "urgent";

export type TicketRow = {
  id: string;
  tenant_id: string;
  number: string;
  subject: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  requester_name: string | null;
  requester_email: string | null;
  requester_phone: string | null;
  contact_id: string | null;
  lead_id: string | null;
  assignee_email: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MessageRow = {
  id: string;
  ticket_id: string;
  author_type: "agent" | "customer" | "system";
  author_email: string | null;
  body: string;
  created_at: string;
};

export async function listTickets(
  tenantId: string,
  opts?: { status?: string; limit?: number }
): Promise<TicketRow[]> {
  await requireEntitlement(tenantId, "support");
  const db = getSupabase();
  let q = db
    .from("bos_support_tickets")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(opts?.limit || 80);
  if (opts?.status) q = q.eq("status", opts.status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []) as TicketRow[];
}

export async function getTicket(
  tenantId: string,
  ticketId: string
): Promise<{ ticket: TicketRow; messages: MessageRow[] }> {
  await requireEntitlement(tenantId, "support");
  const db = getSupabase();
  const { data: ticket, error } = await db
    .from("bos_support_tickets")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", ticketId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!ticket) throw new Error("Ticket not found");

  const { data: messages, error: mErr } = await db
    .from("bos_support_messages")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (mErr) throw new Error(mErr.message);

  return {
    ticket: ticket as TicketRow,
    messages: (messages || []) as MessageRow[],
  };
}

export async function createTicket(opts: {
  tenantId: string;
  subject: string;
  description?: string | null;
  priority?: TicketPriority;
  requesterName?: string | null;
  requesterEmail?: string | null;
  requesterPhone?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  assigneeEmail?: string | null;
  createdByEmail?: string | null;
}): Promise<{ ticket: TicketRow; messages: MessageRow[] }> {
  await requireEntitlement(opts.tenantId, "support");

  const subject = String(opts.subject || "").trim().slice(0, 200);
  if (!subject) throw new Error("subject required");

  const db = getSupabase();
  const number = await nextTicketNumber(opts.tenantId);

  const { data: ticket, error } = await db
    .from("bos_support_tickets")
    .insert({
      tenant_id: opts.tenantId,
      number,
      subject,
      description: opts.description
        ? String(opts.description).slice(0, 4000)
        : null,
      status: "open",
      priority: opts.priority || "normal",
      requester_name: opts.requesterName
        ? opts.requesterName.slice(0, 120)
        : null,
      requester_email: opts.requesterEmail
        ? opts.requesterEmail.slice(0, 180)
        : null,
      requester_phone: opts.requesterPhone
        ? opts.requesterPhone.slice(0, 40)
        : null,
      contact_id: opts.contactId || null,
      lead_id: opts.leadId || null,
      assignee_email: opts.assigneeEmail || null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const messages: MessageRow[] = [];
  if (opts.description) {
    const { data: msg, error: mErr } = await db
      .from("bos_support_messages")
      .insert({
        tenant_id: opts.tenantId,
        ticket_id: ticket.id,
        author_type: "customer",
        author_email: opts.requesterEmail || null,
        body: String(opts.description).slice(0, 4000),
      })
      .select("*")
      .single();
    if (mErr) throw new Error(mErr.message);
    messages.push(msg as MessageRow);
  }

  return { ticket: ticket as TicketRow, messages };
}

export async function updateTicketStatus(opts: {
  tenantId: string;
  ticketId: string;
  status: TicketStatus;
  actorEmail?: string | null;
}): Promise<TicketRow> {
  await requireEntitlement(opts.tenantId, "support");

  const patch: Record<string, unknown> = {
    status: opts.status,
    updated_at: new Date().toISOString(),
  };
  if (opts.status === "resolved" || opts.status === "closed") {
    patch.resolved_at = new Date().toISOString();
  }

  const db = getSupabase();
  const { data, error } = await db
    .from("bos_support_tickets")
    .update(patch)
    .eq("id", opts.ticketId)
    .eq("tenant_id", opts.tenantId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Ticket not found");

  await db.from("bos_support_messages").insert({
    tenant_id: opts.tenantId,
    ticket_id: opts.ticketId,
    author_type: "system",
    author_email: opts.actorEmail || null,
    body: `Status changed to ${opts.status}`,
  });

  return data as TicketRow;
}

export async function addTicketMessage(opts: {
  tenantId: string;
  ticketId: string;
  body: string;
  authorType?: "agent" | "customer" | "system";
  authorEmail?: string | null;
}): Promise<MessageRow> {
  await requireEntitlement(opts.tenantId, "support");
  const body = String(opts.body || "").trim().slice(0, 4000);
  if (!body) throw new Error("message body required");

  const db = getSupabase();
  const { data: ticket, error: tErr } = await db
    .from("bos_support_tickets")
    .select("id, status")
    .eq("id", opts.ticketId)
    .eq("tenant_id", opts.tenantId)
    .maybeSingle();
  if (tErr) throw new Error(tErr.message);
  if (!ticket) throw new Error("Ticket not found");

  const { data, error } = await db
    .from("bos_support_messages")
    .insert({
      tenant_id: opts.tenantId,
      ticket_id: opts.ticketId,
      author_type: opts.authorType || "agent",
      author_email: opts.authorEmail || null,
      body,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  // Bump ticket + reopen if closed/resolved and customer replies
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (
    opts.authorType === "customer" &&
    (ticket.status === "resolved" || ticket.status === "closed")
  ) {
    updates.status = "open";
    updates.resolved_at = null;
  } else if (opts.authorType === "agent" && ticket.status === "open") {
    updates.status = "in_progress";
  }

  await db
    .from("bos_support_tickets")
    .update(updates)
    .eq("id", opts.ticketId)
    .eq("tenant_id", opts.tenantId);

  return data as MessageRow;
}

export async function supportSnapshot(tenantId: string) {
  await requireEntitlement(tenantId, "support");
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_support_tickets")
    .select("status, priority")
    .eq("tenant_id", tenantId);
  if (error) throw new Error(error.message);

  const counts: Record<string, number> = {
    open: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
    urgent: 0,
  };
  for (const t of data || []) {
    const s = String(t.status || "open");
    counts[s] = (counts[s] || 0) + 1;
    if (t.priority === "urgent" && s !== "closed" && s !== "resolved") {
      counts.urgent += 1;
    }
  }
  return {
    counts,
    openTotal:
      (counts.open || 0) + (counts.pending || 0) + (counts.in_progress || 0),
  };
}

async function nextTicketNumber(tenantId: string): Promise<string> {
  const db = getSupabase();
  const { count } = await db
    .from("bos_support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  const n = (count || 0) + 1;
  return `TCK-${String(n).padStart(5, "0")}`;
}
