import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
  listTasks,
  createTask,
  updateTaskStatus,
} from "@/lib/businessOs";
import type { TaskStatus } from "@/lib/businessOs";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "tasks.read",
    });
    const data = await listTasks(ctx.tenantId);
    return NextResponse.json({ data, tenantId: ctx.tenantId });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const access =
      String(body.access || "").trim() ||
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(
      body.jobId || req.nextUrl.searchParams.get("jobId") || ""
    ).trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "tasks.write",
    });

    // Update existing task status
    if (body.taskId && body.status) {
      const data = await updateTaskStatus(
        ctx.tenantId,
        String(body.taskId),
        body.status as TaskStatus
      );
      return NextResponse.json({ data });
    }

    const title = String(body.title || "").trim();
    if (title.length < 2) {
      return NextResponse.json({ error: "title required" }, { status: 400 });
    }
    const data = await createTask(ctx.tenantId, {
      title,
      description: body.description,
      priority: body.priority,
      dueAt: body.dueAt,
      assigneeEmail: body.assigneeEmail,
      relatedContactId: body.relatedContactId,
      relatedLeadId: body.relatedLeadId,
      createdByEmail: ctx.email,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
