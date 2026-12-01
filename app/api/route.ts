/**
 * POST /api/intelligence/extract
 * Local-only social intelligence. No paid extractors.
 */

import { NextRequest, NextResponse } from "next/server";
import { createGokeEngine } from "@/lib/socialIntelligence";
import {
  gokeProfileToInstagram,
  isUsefulExtraction,
} from "@/lib/gokeProfileToInstagram";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sources = Array.isArray(body.sources)
      ? body.sources.map((s: unknown) => String(s || "").trim()).filter(Boolean)
      : body.source
        ? [String(body.source).trim()]
        : body.handle
          ? [String(body.handle).trim()]
          : [];

    if (sources.length < 1 || sources.length > 10) {
      return NextResponse.json(
        { error: "Provide 1–10 public URLs or handles in sources[]" },
        { status: 400 }
      );
    }

    const kind =
      body.kind === "professional" ||
      body.kind === "business" ||
      body.kind === "creator" ||
      body.kind === "personal"
        ? body.kind
        : "business";

    const engine = createGokeEngine();
    const { profile } = await engine.extract(sources, {
      kind,
      followWebsite: body.followWebsite !== false,
      includePosts: Boolean(body.includePosts),
      maxAssets: Math.min(Number(body.maxAssets) || 40, 80),
    });

    const handleGuess =
      profile.profile.username ||
      sources[0]?.replace(/^@/, "").split("/").filter(Boolean).pop() ||
      undefined;

    const instagramProfile = gokeProfileToInstagram(profile, handleGuess);

    return NextResponse.json({
      ok: true,
      useful: isUsefulExtraction(profile),
      confidence: profile.extraction.confidence,
      completeness: profile.extraction.completeness,
      warnings: profile.extraction.warnings,
      errors: profile.extraction.errors,
      provenance: profile.sourceProvenance.map((s) => ({
        platform: s.platform,
        url: s.url,
        method: s.method,
        status: s.status,
      })),
      profile,
      instagramProfile,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
