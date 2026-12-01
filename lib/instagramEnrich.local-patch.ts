/**
 * Local Social Intelligence enrich helper (no paid APIs).
 *
 * Import in generate-handle or instagramEnrich:
 *   import { enrichViaSocialIntelligence } from "@/lib/instagramEnrich.local-patch";
 */

import { createGokeEngine } from "./socialIntelligence";
import {
  gokeProfileToInstagram,
  isUsefulExtraction,
} from "./gokeProfileToInstagram";

type SoftInstagramProfile = ReturnType<typeof gokeProfileToInstagram>;

/**
 * Try free local extractors on instagram.com/{handle} (+ optional site).
 * Returns null if extraction is not useful enough.
 */
export async function enrichViaSocialIntelligence(
  handle: string,
  extraSources: string[] = []
): Promise<{ profile: SoftInstagramProfile; source: string } | null> {
  const h = handle.replace(/^@/, "").trim();
  if (h.length < 2) return null;

  try {
    const engine = createGokeEngine();
    const sources = [
      `https://www.instagram.com/${encodeURIComponent(h)}/`,
      ...extraSources.filter(Boolean),
    ];
    const { profile } = await engine.extract(sources, {
      kind: "business",
      followWebsite: true,
      maxAssets: 24,
    });

    if (!isUsefulExtraction(profile)) return null;

    const ig = gokeProfileToInstagram(profile, h);
    return {
      profile: ig,
      source: `local:${profile.sourceProvenance
        .map((s) => s.method)
        .filter(Boolean)
        .join("+") || "cheerio"}`,
    };
  } catch {
    return null;
  }
}
