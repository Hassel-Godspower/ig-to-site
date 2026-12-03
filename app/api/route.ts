import { NextRequest, NextResponse } from "next/server";
import {
  BosAuthError,
  extractAccessToken,
  requireBosContext,
  listContacts,
  createContact,
} from "@/lib/businessOs";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const access =
      extractAccessToken(req) ||
      String(req.nextUrl.searchParams.get("access") || "");
    const jobId = String(req.nextUrl.searchParams.get("jobId") || "").trim();
    const q = String(req.nextUrl.searchParams.get("q") || "").trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "crm.read",
    });
    const data = await listContacts(ctx.tenantId, q || undefined);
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
    const jobId = String(body.jobId || req.nextUrl.searchParams.get("jobId") || "").trim();
    const ctx = await requireBosContext({
      accessToken: access,
      jobId: jobId || null,
      capability: "crm.write",
    });
    const data = await createContact(ctx.tenantId, {
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      company: body.company,
      source: body.source,
      tags: body.tags,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: unknown) {
    const status = err instanceof BosAuthError ? err.status : 500;
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status });
  }
}
