import type {
  GokeProfile,
  Platform,
  ProfileKind,
  MediaAsset,
  SourceRecord,
} from "./types";

export const emptyProfile = (
  kind: ProfileKind = "unknown"
): GokeProfile => ({
  profile: { kind },
  contact: { emails: [], phones: [], openingHours: [] },
  branding: { colors: [], keywords: [] },
  professional: {
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    achievements: [],
  },
  commerce: { products: [], services: [], currencies: [] },
  reputation: { testimonials: [] },
  socialProfiles: [],
  media: [],
  posts: [],
  sourceProvenance: [],
  extraction: {
    startedAt: new Date().toISOString(),
    confidence: 0,
    completeness: 0,
    warnings: [],
    errors: [],
  },
});

export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs.filter(Boolean))];
}

export function cleanText(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/g, " ").trim();
  return s || undefined;
}

export function emailsFrom(text: string): string[] {
  return uniq(
    text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []
  ).map((x) => x.toLowerCase());
}

export function phonesFrom(text: string): string[] {
  return uniq(text.match(/(?:\+?\d[\d\s().-]{6,}\d)/g) ?? [])
    .map((x) => x.trim())
    .filter((x) => {
      const d = x.replace(/\D/g, "");
      return d.length >= 8 && d.length <= 15;
    });
}

export function mergeProfile(
  target: GokeProfile,
  incoming: Partial<GokeProfile>
): GokeProfile {
  const mergeObj = (a: Record<string, unknown>, b: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(b ?? {})) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        a[k] = uniq([
          ...(Array.isArray(a[k]) ? (a[k] as unknown[]) : []),
          ...v,
        ]);
      } else if (typeof v === "object" && !Array.isArray(v)) {
        a[k] = mergeObj(
          (a[k] as Record<string, unknown>) ?? {},
          v as Record<string, unknown>
        );
      } else if (a[k] === undefined || a[k] === "") {
        a[k] = v;
      }
    }
    return a;
  };
  return mergeObj(
    target as unknown as Record<string, unknown>,
    incoming as unknown as Record<string, unknown>
  ) as unknown as GokeProfile;
}

export function addSource(p: GokeProfile, s: SourceRecord) {
  p.sourceProvenance.push(s);
}

export function inferKind(text: string): ProfileKind {
  const t = text.toLowerCase();
  if (
    /shop|store|restaurant|salon|clinic|company|business|services|products|book now|photography|photographer|portrait/.test(
      t
    )
  )
    return "business";
  if (
    /engineer|developer|lawyer|doctor|consultant|designer|architect|founder|director|professional/.test(
      t
    )
  )
    return "professional";
  if (/creator|influencer|youtube|podcast/.test(t)) return "creator";
  return "unknown";
}

export function mediaType(url: string): MediaAsset["type"] {
  const p = url.toLowerCase().split("?")[0];
  if (/\.(mp4|mov|webm|m3u8)$/.test(p)) return "video";
  if (/\.(mp3|wav|m4a|ogg)$/.test(p)) return "audio";
  if (/\.(png|jpe?g|webp|gif|avif|svg)$/.test(p)) return "image";
  return "unknown";
}

export function platformFromHost(host: string): Platform {
  const h = host.toLowerCase().replace(/^www\./, "");
  if (h === "instagram.com" || h === "instagr.am") return "instagram";
  if (h === "facebook.com" || h === "fb.com" || h === "m.facebook.com")
    return "facebook";
  if (h === "tiktok.com" || h === "vm.tiktok.com") return "tiktok";
  if (h === "linkedin.com" || h === "lnkd.in") return "linkedin";
  if (h === "x.com" || h === "twitter.com") return "x";
  if (h === "youtube.com" || h === "youtu.be") return "youtube";
  if (
    h === "maps.app.goo.gl" ||
    h.startsWith("maps.") ||
    (h === "google.com" && false)
  )
    return "google_maps";
  if (h === "maps.app.goo.gl" || h.startsWith("maps.")) return "google_maps";
  return "website";
}

/** Score how complete a profile is (0–100). Used for useful checks. */
export function scoreCompleteness(p: GokeProfile): number {
  let s = 0;
  if (p.profile.name) s += 15;
  if (p.profile.description && p.profile.description.length > 20) s += 15;
  if (p.profile.username) s += 5;
  if (p.profile.avatarUrl) s += 10;
  if (p.profile.website) s += 5;
  if (p.contact.phones.length) s += 10;
  if (p.contact.emails.length) s += 5;
  if (p.media.length >= 1) s += 10;
  if (p.media.length >= 3) s += 10;
  if (p.posts.length >= 1) s += 10;
  if (p.commerce.services.length || p.commerce.products.length) s += 5;
  return Math.min(100, s);
}
