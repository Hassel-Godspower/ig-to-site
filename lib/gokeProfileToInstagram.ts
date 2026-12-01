/**
 * Map Social Intelligence GokeProfile → InstagramProfile for generateSite().
 * Only copies non-empty extracted fields — never invents contact or captions.
 */

import type { GokeProfile } from "./socialIntelligence/types";

/**
 * Soft shape matching InstagramProfile from parseInstagramExport.
 * When dropped into the main repo, TypeScript will accept assignment
 * to the real InstagramProfile type.
 */
export type SoftInstagramProfile = {
  username: string;
  name: string;
  bio: string;
  posts: { caption: string; imageUrls: string[] }[];
  mediaUrls: string[];
  profilePicUrl?: string;
  logoUrl?: string;
  brandColor?: string;
  externalUrl?: string;
  category?: string;
};

export function gokeProfileToInstagram(
  g: GokeProfile,
  fallbackHandle?: string
): SoftInstagramProfile {
  const handle =
    (g.profile.username || fallbackHandle || "business")
      .replace(/^@/, "")
      .replace(/[^a-zA-Z0-9._]/g, "")
      .slice(0, 30) || "business";

  const name =
    g.profile.name?.trim() ||
    (fallbackHandle
      ? fallbackHandle.replace(/[._]+/g, " ")
      : "") ||
    handle;

  const bioParts = [
    g.profile.headline,
    g.profile.description,
    g.contact.address,
    g.contact.phones[0],
    g.profile.website,
  ].filter(Boolean);

  const bio = bioParts.join("\n").trim();

  const mediaFromAssets = (g.media || [])
    .filter((m) => m.type === "image" || m.type === "unknown")
    .map((m) => m.url)
    .filter((u) => /^https?:\/\//i.test(u));

  const posts: { caption: string; imageUrls: string[] }[] = [];

  for (const p of g.posts || []) {
    const urls = (p.media || [])
      .map((m) => m.url)
      .filter((u) => /^https?:\/\//i.test(u));
    if ((p.text && p.text.trim()) || urls.length) {
      posts.push({
        caption: (p.text || "").trim().slice(0, 500),
        imageUrls: urls.slice(0, 5),
      });
    }
  }

  for (const s of (g.commerce.services || []).slice(0, 8)) {
    posts.push({
      caption: [s.name, s.description, s.price].filter(Boolean).join("\n"),
      imageUrls: [],
    });
  }

  for (const pr of (g.commerce.products || []).slice(0, 8)) {
    posts.push({
      caption: [pr.name, pr.description, pr.price].filter(Boolean).join("\n"),
      imageUrls:
        pr.imageUrl && /^https?:\/\//i.test(pr.imageUrl) ? [pr.imageUrl] : [],
    });
  }

  if (!posts.length && bio) {
    posts.push({
      caption: bio.slice(0, 500),
      imageUrls: mediaFromAssets.slice(0, 1),
    });
  }

  const mediaUrls = [
    ...new Set([
      ...mediaFromAssets,
      ...posts.flatMap((p) => p.imageUrls || []),
    ]),
  ].slice(0, 24);

  const avatar =
    g.profile.avatarUrl ||
    g.branding.logoUrl ||
    mediaUrls[0] ||
    undefined;

  const brandColor =
    g.branding.colors.find((c) => /^#[0-9a-fA-F]{6}$/.test(c)) || undefined;

  const phone = g.contact.whatsapp || g.contact.phones[0];

  const profile: SoftInstagramProfile = {
    username: handle,
    name: name.trim() || handle,
    bio,
    posts,
    mediaUrls,
    profilePicUrl: avatar,
    logoUrl: g.branding.logoUrl || avatar,
    brandColor,
    externalUrl: g.profile.website,
    category: g.profile.category,
  };

  if (phone && !profile.bio.includes(phone)) {
    profile.bio = `${profile.bio}\n${phone}`.trim();
  }

  return profile;
}

/** True when extraction has enough real signal to prefer over templateProfile. */
export function isUsefulExtraction(g: GokeProfile): boolean {
  if (g.extraction.completeness >= 25) return true;
  if (g.profile.name && g.profile.description) return true;
  if ((g.media?.length || 0) >= 2) return true;
  if ((g.posts?.length || 0) >= 1 && g.profile.name) return true;
  if (g.contact.phones.length || g.contact.emails.length) return true;
  return false;
}
