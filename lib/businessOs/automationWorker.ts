/**
 * Process outbox events. Keep actions idempotent and cheap.
 * enquiry.received / lead.created → ensure follow-up task exists (already created at ingest).
 */

import { getSupabase } from "@/lib/supabase";
import { claimOutbox, completeOutbox, type OutboxClaim } from "./outbox";
import { createTask, listTasks } from "./crm";

async function handleClaim(claim: OutboxClaim): Promise<void> {
  const { eventName, tenantId, payload } = claim;

  if (eventName === "enquiry.received" || eventName === "lead.created") {
    const leadId = String(payload.leadId || "");
    const contactId = payload.contactId
      ? String(payload.contactId)
      : undefined;

    // Ensure at least one open follow-up task for this lead
    const tasks = await listTasks(tenantId, 30);
    const has = tasks.some(
      (t) =>
        t.related_lead_id === leadId &&
        (t.status === "open" || t.status === "in_progress")
    );
    if (!has && leadId) {
      await createTask(tenantId, {
        title: `Follow up lead ${leadId.slice(0, 8)}`,
        description: "Auto task from automation worker",
        priority: "high",
        relatedLeadId: leadId,
        relatedContactId: contactId,
        createdByEmail: "automation@goke",
      });
    }
    return;
  }

  // Unknown events: acknowledge so the queue does not stick
  console.info("[bos-worker] unhandled event", eventName, tenantId);
}

export async function runAutomationWorker(opts?: {
  limit?: number;
  secret?: string;
}): Promise<{ processed: number; ok: number; failed: number }> {
  const expected = process.env.GOKE_INTERNAL_EVENT_SECRET || "";
  if (expected && opts?.secret !== expected) {
    throw Object.assign(new Error("Unauthorized worker"), { status: 401 });
  }

  const claims = await claimOutbox(opts?.limit ?? 10);
  let ok = 0;
  let failed = 0;

  for (const claim of claims) {
    try {
      await handleClaim(claim);
      await completeOutbox(claim.outboxId, true);
      ok++;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      await completeOutbox(claim.outboxId, false, msg);
      failed++;
    }
  }

  // Touch: ensure supabase client path stays warm
  try {
    getSupabase();
  } catch {
    /* ignore */
  }

  return { processed: claims.length, ok, failed };
}
