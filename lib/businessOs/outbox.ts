import { getSupabase } from "@/lib/supabase";

/** Record domain event + outbox row (idempotent on tenant_id + idempotency_key). */
export async function recordBosEvent(input: {
  tenantId: string;
  eventName: string;
  source?: string;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
}): Promise<{ eventId: string; queued: boolean; duplicate?: boolean }> {
  const db = getSupabase();
  const { data: existing } = await db
    .from("bos_events")
    .select("id")
    .eq("tenant_id", input.tenantId)
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existing?.id) {
    return { eventId: existing.id, queued: false, duplicate: true };
  }

  const { data: ev, error } = await db
    .from("bos_events")
    .insert({
      tenant_id: input.tenantId,
      event_name: input.eventName,
      source: input.source || "goke",
      idempotency_key: input.idempotencyKey,
      payload: input.payload || {},
    })
    .select("id")
    .single();

  if (error) {
    // Race: unique violation
    if (/duplicate|unique/i.test(error.message)) {
      const { data: again } = await db
        .from("bos_events")
        .select("id")
        .eq("tenant_id", input.tenantId)
        .eq("idempotency_key", input.idempotencyKey)
        .maybeSingle();
      if (again?.id) {
        return { eventId: again.id, queued: false, duplicate: true };
      }
    }
    throw new Error(error.message);
  }

  const { error: oErr } = await db.from("bos_outbox").insert({
    tenant_id: input.tenantId,
    event_id: ev.id,
    status: "pending",
    available_at: new Date().toISOString(),
  });
  if (oErr) throw new Error(oErr.message);

  return { eventId: ev.id, queued: true };
}

export type OutboxClaim = {
  outboxId: string;
  eventId: string;
  tenantId: string;
  eventName: string;
  payload: Record<string, unknown>;
  attempts: number;
};

/** Claim up to N pending outbox rows (service role). */
export async function claimOutbox(limit = 10): Promise<OutboxClaim[]> {
  const db = getSupabase();
  const { data: rows, error } = await db
    .from("bos_outbox")
    .select("id, event_id, tenant_id, attempts, status, available_at")
    .in("status", ["pending", "failed"])
    .lte("available_at", new Date().toISOString())
    .order("available_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(error.message);
  if (!rows?.length) return [];

  const claimed: OutboxClaim[] = [];
  for (const row of rows) {
    const { data: locked, error: uErr } = await db
      .from("bos_outbox")
      .update({
        status: "processing",
        attempts: (row.attempts || 0) + 1,
      })
      .eq("id", row.id)
      .in("status", ["pending", "failed"])
      .select("id, event_id, tenant_id, attempts")
      .maybeSingle();

    if (uErr || !locked) continue;

    const { data: ev } = await db
      .from("bos_events")
      .select("id, event_name, payload")
      .eq("id", locked.event_id)
      .maybeSingle();

    if (!ev) {
      await db
        .from("bos_outbox")
        .update({ status: "failed", last_error: "Event missing" })
        .eq("id", locked.id);
      continue;
    }

    claimed.push({
      outboxId: locked.id,
      eventId: ev.id,
      tenantId: locked.tenant_id,
      eventName: ev.event_name,
      payload: (ev.payload as Record<string, unknown>) || {},
      attempts: locked.attempts || 1,
    });
  }
  return claimed;
}

export async function completeOutbox(
  outboxId: string,
  ok: boolean,
  errorMsg?: string
) {
  const db = getSupabase();
  if (ok) {
    await db
      .from("bos_outbox")
      .update({ status: "done", last_error: null })
      .eq("id", outboxId);
    return;
  }
  const backoffMin = 2;
  const available = new Date(Date.now() + backoffMin * 60 * 1000).toISOString();
  await db
    .from("bos_outbox")
    .update({
      status: "failed",
      last_error: (errorMsg || "failed").slice(0, 500),
      available_at: available,
    })
    .eq("id", outboxId);
}
