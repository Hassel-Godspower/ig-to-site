/**
 * POST /api/site/[jobId]/enquiry
 * Public contact form → Business OS contact + lead + follow-up task.
 * No auth. Rate-limit at edge/WAF in production.
 */

import { NextRequest, NextResponse } from "next/server";
import { onPublicEnquiry } from "@/lib/businessOs/wire-hooks";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId: rawId } = await ctx.params;
    const jobId = String(rawId || "").trim();
    if (!jobId || jobId.length > 40) {
      return NextResponse.json({ error: "Invalid site" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().slice(0, 180);
    const phone = String(body.phone || "").trim().slice(0, 40);
    const message = String(body.message || body.note || "").trim().slice(0, 4000);

    if (!name && !email && !phone) {
      return NextResponse.json(
        { error: "Provide at least a name, email, or phone" },
        { status: 400 }
      );
    }

    if (email && !email.includes("@")) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    const result = await onPublicEnquiry({
      jobId,
      name: name || undefined,
      email: email || undefined,
      phone: phone || undefined,
      message: message || undefined,
    });

    return NextResponse.json({
      ok: true,
      leadId: result.leadId,
      contactId: result.contactId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    // Avoid leaking schema errors to public
    console.error("[enquiry]", message);
    return NextResponse.json(
      { error: "Could not submit enquiry. Try again later." },
      { status: 500 }
    );
  }
}
