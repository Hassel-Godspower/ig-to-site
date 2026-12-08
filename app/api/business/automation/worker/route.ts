/**
 * POST /api/business/automation/worker
 * Header: x-goke-event-secret: $GOKE_INTERNAL_EVENT_SECRET
 * Cron-safe outbox consumer.
 */

import { NextRequest, NextResponse } from "next/server";
import { runAutomationWorker } from "@/lib/businessOs/automationWorker";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const secret =
      req.headers.get("x-goke-event-secret") ||
      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
      "";
    const limit = Math.min(
      Number(req.nextUrl.searchParams.get("limit") || 10) || 10,
      50
    );
    const result = await runAutomationWorker({ limit, secret });
    return NextResponse.json({
      success: true,
      processed: result.processed,
      succeeded: result.ok,
      failed: result.failed,
    });
  } catch (err: unknown) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status: number }).status)
        : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/** GET for easy uptime checks (does not process unless secret query — disabled). */
export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST with x-goke-event-secret to process outbox",
  });
}
