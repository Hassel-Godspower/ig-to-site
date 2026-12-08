/**
 * POST /api/business/automation/worker
 * Header: x-goke-event-secret: $GOKE_INTERNAL_EVENT_SECRET
 *
 * GET also supported for Vercel Cron (sends GET).
 * Auth: x-goke-event-secret | Authorization Bearer | ?secret=
 *   or Vercel Cron: Authorization Bearer $CRON_SECRET when set
 */

import { NextRequest, NextResponse } from "next/server";
import { runAutomationWorker } from "@/lib/businessOs/automationWorker";

export const runtime = "nodejs";
export const maxDuration = 60;

function extractSecret(req: NextRequest): string {
  const header =
    req.headers.get("x-goke-event-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";
  if (header) return header;
  return String(req.nextUrl.searchParams.get("secret") || "").trim();
}

async function run(req: NextRequest) {
  const secret = extractSecret(req);
  const expected =
    process.env.GOKE_INTERNAL_EVENT_SECRET || process.env.CRON_SECRET || "";

  // If a secret is configured, require a match (Vercel Cron can use CRON_SECRET)
  if (expected && secret !== expected) {
    // Vercel Cron sends Authorization: Bearer <CRON_SECRET>
    const cron = process.env.CRON_SECRET || "";
    const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    if (!cron || auth !== cron) {
      return NextResponse.json({ error: "Unauthorized worker" }, { status: 401 });
    }
  }

  const limit = Math.min(
    Number(req.nextUrl.searchParams.get("limit") || 10) || 10,
    50
  );
  const result = await runAutomationWorker({
    limit,
    // Pass expected secret so internal check passes when env is set
    secret: expected || secret || undefined,
  });

  return NextResponse.json({
    success: true,
    processed: result.processed,
    succeeded: result.ok,
    failed: result.failed,
  });
}

export async function POST(req: NextRequest) {
  try {
    return await run(req);
  } catch (err: unknown) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status: number }).status)
        : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/** Vercel Cron uses GET */
export async function GET(req: NextRequest) {
  try {
    // Health only when no cron/auth intent
    const hasAuth =
      Boolean(extractSecret(req)) ||
      Boolean(req.headers.get("authorization"));
    if (!hasAuth && !process.env.CRON_SECRET) {
      return NextResponse.json({
        ok: true,
        hint: "POST or GET with secret / Vercel Cron to process outbox",
      });
    }
    return await run(req);
  } catch (err: unknown) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status: number }).status)
        : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
