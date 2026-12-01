/**
 * Aggressive pure-Node Instagram public extractor (Instaloader-style logic).
 * No login, no cookies required, no paid APIs, no Python.
 *
 * Strategy order:
 *  1. i.instagram.com web_profile_info (web + Android app-id variants)
 *  2. www.instagram.com/{user}/?__a=1&__d=dis JSON
 *  3. Full HTML page → sharedData / script JSON / meta fallback
 *
 * Instagram rate-limits and changes endpoints; treat as best-effort public data.
 */

import * as cheerio from "cheerio";
import type { GokeProfile, MediaAsset, SocialPost } from "./types";
import { cleanText, mediaType, uniq } from "./normalize";
import { assertPublicHttpUrl } from "./urlSafety";

const MAX_POSTS = 24;

/** Public client ids Instagram web / Android clients have used. */
const APP_IDS = [
  "936619743392459", // classic web
  "3419628305025917", // Android webview (reported working after 2026 wall)
];

const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-S921B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 340.0.0.36.90 Android (34/14; 480dpi; 1080x2340; samsung; SM-S921B; e1s; s5e9945; en_US; 629151101)";

function pickUrl(v: unknown): string | undefined {
  if (typeof v !== "string" || !/^https?:\/\//i.test(v)) return undefined;
  return v
    .replace(/\/s\d+x\d+\//, "/")
    .replace(/\/c\d+\.\d+\.\d+\.\d+\//, "/");
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function edgeCount(obj: unknown): number | undefined {
  const r = asRecord(obj);
  if (!r) return undefined;
  const c = r.count;
  return typeof c === "number" ? c : undefined;
}

function captionFromNode(node: Record<string, unknown>): string | undefined {
  const edges = asRecord(node.edge_media_to_caption)?.edges;
  if (Array.isArray(edges) && edges[0]) {
    const text = asRecord(asRecord(edges[0])?.node)?.text;
    if (typeof text === "string") return cleanText(text);
  }
  return cleanText(node.caption as string) || cleanText(node.text as string);
}

function mediaFromNode(
  node: Record<string, unknown>,
  sourceUrl: string
): MediaAsset[] {
  const out: MediaAsset[] = [];
  const push = (url?: string, isVideo?: boolean) => {
    if (!url) return;
    out.push({
      url,
      type: isVideo ? "video" : "image",
      sourceUrl,
    });
  };

  push(
    pickUrl(node.display_url) ||
      pickUrl(node.thumbnail_src) ||
      pickUrl(
        (asRecord(node.image_versions2)?.candidates as { url?: string }[])?.[0]
          ?.url
      ),
    Boolean(node.is_video || node.video_url)
  );
  if (node.video_url) push(pickUrl(node.video_url), true);

  const sidecar = asRecord(node.edge_sidecar_to_children)?.edges;
  if (Array.isArray(sidecar)) {
    for (const edge of sidecar) {
      const child = asRecord(asRecord(edge)?.node);
      if (!child) continue;
      push(
        pickUrl(child.display_url) || pickUrl(child.thumbnail_src),
        Boolean(child.is_video)
      );
      if (child.video_url) push(pickUrl(child.video_url), true);
    }
  }

  return out;
}

/** Map Instagram user object → GokeProfile partial (Instaloader field parity). */
function mapUser(user: Record<string, unknown>): Partial<GokeProfile> {
  const username = cleanText(user.username as string);
  const name =
    cleanText(user.full_name as string) ||
    cleanText(user.fullName as string) ||
    username;
  const bio = cleanText(
    (user.biography as string) || (user.bio as string) || ""
  );
  const avatar =
    pickUrl(user.profile_pic_url_hd) ||
    pickUrl(
      user.hd_profile_pic_url_info &&
        asRecord(user.hd_profile_pic_url_info)?.url
    ) ||
    pickUrl(user.profile_pic_url) ||
    pickUrl(user.profilePicUrl);

  const website =
    cleanText(user.external_url as string) ||
    cleanText(user.externalUrl as string) ||
    cleanText(user.website as string);

  const category =
    cleanText(user.category_name as string) ||
    cleanText(user.business_category_name as string) ||
    cleanText(user.category as string);

  const media: MediaAsset[] = [];
  const posts: SocialPost[] = [];

  const timeline =
    asRecord(user.edge_owner_to_timeline_media)?.edges ||
    asRecord(user.edge_felix_video_timeline)?.edges ||
    [];

  if (Array.isArray(timeline)) {
    for (const edge of timeline.slice(0, MAX_POSTS)) {
      const node = asRecord(asRecord(edge)?.node);
      if (!node) continue;
      const shortcode =
        cleanText(node.shortcode as string) || String(node.id || "");
      const postUrl = shortcode
        ? `https://www.instagram.com/p/${shortcode}/`
        : `https://www.instagram.com/${username || ""}/`;
      const assets = mediaFromNode(node, postUrl);
      for (const a of assets) media.push(a);

      const text = captionFromNode(node);
      if (text || assets.length) {
        posts.push({
          id: String(node.id || shortcode),
          url: postUrl,
          text,
          media: assets,
          likes:
            edgeCount(node.edge_liked_by) ??
            edgeCount(node.edge_media_preview_like),
          comments: edgeCount(node.edge_media_to_comment),
          platform: "instagram",
        });
      }
    }
  }

  const recent = (user.recentPosts || user.posts || []) as Record<
    string,
    unknown
  >[];
  if (Array.isArray(recent)) {
    for (const p of recent.slice(0, MAX_POSTS)) {
      const url =
        pickUrl(p.displayUrl) ||
        pickUrl(p.thumbnailUrl) ||
        pickUrl(p.imageUrl) ||
        pickUrl(p.display_url);
      if (url) {
        media.push({
          url,
          type: mediaType(url) === "video" ? "video" : "image",
          sourceUrl: String(p.url || p.permalink || ""),
        });
      }
    }
  }

  const uniqueMedia = uniq(media.map((m) => m.url)).map((url) => {
    const found = media.find((m) => m.url === url)!;
    return found;
  });

  return {
    profile: {
      kind: "business",
      name,
      username,
      description: bio,
      website,
      avatarUrl: avatar,
      category,
    },
    contact: {
      emails: [],
      phones: [],
      openingHours: [],
    },
    branding: {
      logoUrl: avatar,
      colors: [],
      keywords: [],
    },
    media: uniqueMedia,
    posts,
    socialProfiles: username
      ? [
          {
            platform: "instagram",
            url: `https://www.instagram.com/${username}/`,
            username,
          },
        ]
      : [],
    reputation: { testimonials: [] },
  };
}

function hasSignal(p: Partial<GokeProfile>): boolean {
  return Boolean(
    p.profile?.name ||
      p.profile?.description ||
      (p.media?.length ?? 0) > 0 ||
      (p.posts?.length ?? 0) > 0
  );
}

async function fetchJson(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<unknown | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      headers,
      redirect: "follow",
    });
    if (!r.ok) return null;
    const text = await r.text();
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function extractUserFromPayload(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;
  const root = data as Record<string, unknown>;

  const fromData = asRecord(asRecord(root.data)?.user);
  if (fromData?.username || fromData?.full_name) return fromData;

  const graphqlUser = asRecord(asRecord(root.graphql)?.user);
  if (graphqlUser?.username || graphqlUser?.full_name) return graphqlUser;

  const directUser = asRecord(root.user);
  if (directUser?.username || directUser?.full_name) return directUser;

  let found: Record<string, unknown> | null = null;
  const walk = (obj: unknown, depth = 0) => {
    if (found || depth > 8 || !obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
      obj.forEach((x) => walk(x, depth + 1));
      return;
    }
    const o = obj as Record<string, unknown>;
    if (
      (o.username || o.full_name) &&
      (o.profile_pic_url ||
        o.biography !== undefined ||
        o.edge_owner_to_timeline_media)
    ) {
      found = o;
      return;
    }
    Object.values(o).forEach((v) => walk(v, depth + 1));
  };
  walk(root);
  return found;
}

/** 1) web_profile_info on i.instagram.com with multiple app-id / UA pairs */
async function tryWebProfileInfo(
  username: string,
  timeoutMs: number
): Promise<{ user: Record<string, unknown>; method: string } | null> {
  const endpoints = [
    `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
    `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
  ];

  const attempts: { appId: string; ua: string; label: string }[] = [
    { appId: APP_IDS[0], ua: DESKTOP_UA, label: "web" },
    { appId: APP_IDS[1], ua: ANDROID_UA, label: "android" },
    { appId: APP_IDS[0], ua: ANDROID_UA, label: "web-android-ua" },
  ];

  for (const endpoint of endpoints) {
    for (const attempt of attempts) {
      const data = await fetchJson(
        endpoint,
        {
          "user-agent": attempt.ua,
          accept: "*/*",
          "accept-language": "en-US,en;q=0.9",
          "x-ig-app-id": attempt.appId,
          referer: `https://www.instagram.com/${username}/`,
          origin: "https://www.instagram.com",
        },
        timeoutMs
      );
      const user = extractUserFromPayload(data);
      if (user) {
        return {
          user,
          method: `instagram:web_profile_info:${attempt.label}`,
        };
      }
    }
  }
  return null;
}

/** 2) Legacy ?__a=1&__d=dis JSON */
async function tryA1Json(
  username: string,
  timeoutMs: number
): Promise<{ user: Record<string, unknown>; method: string } | null> {
  const url = `https://www.instagram.com/${encodeURIComponent(username)}/?__a=1&__d=dis`;
  const data = await fetchJson(
    url,
    {
      "user-agent": DESKTOP_UA,
      accept: "application/json",
      "accept-language": "en-US,en;q=0.9",
      "x-ig-app-id": APP_IDS[0],
      referer: "https://www.instagram.com/",
    },
    timeoutMs
  );
  const user = extractUserFromPayload(data);
  if (user) return { user, method: "instagram:a1_json" };
  return null;
}

/** 3) Full HTML page — sharedData, script JSON blobs, meta tags */
async function tryHtmlProfile(
  username: string,
  timeoutMs: number
): Promise<{ partial: Partial<GokeProfile>; method: string } | null> {
  const pageUrl = `https://www.instagram.com/${encodeURIComponent(username)}/`;
  await assertPublicHttpUrl(pageUrl);

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(pageUrl, {
      signal: controller.signal,
      headers: {
        "user-agent": DESKTOP_UA,
        accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        "upgrade-insecure-requests": "1",
      },
      redirect: "follow",
    });
    if (!r.ok) return null;
    const html = await r.text();
    const $ = cheerio.load(html);

    let user: Record<string, unknown> | null = null;
    const sharedMatch = html.match(
      /window\._sharedData\s*=\s*(\{.+?\});<\/script>/s
    );
    if (sharedMatch) {
      try {
        const shared = JSON.parse(sharedMatch[1]);
        user =
          (asRecord(
            asRecord(
              asRecord(asRecord(shared.entry_data)?.ProfilePage)?.[0]
            )?.graphql
          )?.user as Record<string, unknown> | null) ||
          (asRecord(
            asRecord(asRecord(shared.entry_data)?.ProfilePage)?.[0]
          )?.user as Record<string, unknown> | null);
      } catch {
        /* ignore */
      }
    }

    if (!user) {
      const requireMatch = html.match(
        /window\.__additionalDataLoaded\s*\(\s*['"][^'"]+['"]\s*,\s*(\{.+?\})\s*\)\s*;/s
      );
      if (requireMatch) {
        try {
          user = extractUserFromPayload(JSON.parse(requireMatch[1]));
        } catch {
          /* ignore */
        }
      }
    }

    if (!user) {
      $('script[type="application/json"]').each((_, el) => {
        if (user) return;
        try {
          const raw = $(el).html() || "";
          if (
            !raw.includes("profile_pic") &&
            !raw.includes("full_name") &&
            !raw.includes("biography")
          )
            return;
          user = extractUserFromPayload(JSON.parse(raw));
        } catch {
          /* ignore */
        }
      });
    }

    if (user) {
      return { partial: mapUser(user), method: "instagram:html_shared" };
    }

    const ogTitle = cleanText($('meta[property="og:title"]').attr("content"));
    const ogDesc = cleanText(
      $('meta[property="og:description"]').attr("content")
    );
    const ogImage = pickUrl($('meta[property="og:image"]').attr("content"));
    if (ogTitle || ogDesc || ogImage) {
      const name = ogTitle?.replace(/\s*[(@•|].*$/, "").trim() || username;
      return {
        partial: {
          profile: {
            kind: "business",
            name,
            username,
            description: ogDesc,
            avatarUrl: ogImage,
          },
          contact: { emails: [], phones: [], openingHours: [] },
          branding: { logoUrl: ogImage, colors: [], keywords: [] },
          media: ogImage
            ? [{ url: ogImage, type: "image", sourceUrl: pageUrl }]
            : [],
          posts: [],
          socialProfiles: [
            { platform: "instagram", url: pageUrl, username },
          ],
        },
        method: "instagram:html_meta",
      };
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Extract public Instagram profile for a username or profile URL.
 * Returns null when nothing useful was found.
 */
export async function extractLocalInstagram(
  input: string,
  opts: { timeoutMs?: number; maxAssets?: number } = {}
): Promise<{
  profile: Partial<GokeProfile>;
  method: string;
  warnings: string[];
} | null> {
  const timeoutMs = opts.timeoutMs ?? 14_000;
  const warnings: string[] = [];

  let username = input.trim().replace(/^@/, "");
  if (username.includes("instagram.com")) {
    try {
      const u = new URL(
        username.startsWith("http") ? username : `https://${username}`
      );
      const part = u.pathname.split("/").filter(Boolean)[0];
      if (part && !["p", "reel", "tv", "stories", "explore"].includes(part)) {
        username = part.replace(/^@/, "");
      }
    } catch {
      /* keep */
    }
  }
  username = username.replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30);
  if (username.length < 2) {
    warnings.push("Invalid Instagram username");
    return null;
  }

  // 1) web_profile_info variants
  const web = await tryWebProfileInfo(username, timeoutMs);
  if (web) {
    const partial = mapUser(web.user);
    if (hasSignal(partial)) {
      if (opts.maxAssets && partial.media) {
        partial.media = partial.media.slice(0, opts.maxAssets);
      }
      return { profile: partial, method: web.method, warnings };
    }
  }

  // 2) ?__a=1 JSON
  const a1 = await tryA1Json(username, Math.min(timeoutMs, 10_000));
  if (a1) {
    const partial = mapUser(a1.user);
    if (hasSignal(partial)) {
      if (opts.maxAssets && partial.media) {
        partial.media = partial.media.slice(0, opts.maxAssets);
      }
      return { profile: partial, method: a1.method, warnings };
    }
  }

  // 3) HTML sharedData / meta
  const html = await tryHtmlProfile(username, timeoutMs);
  if (html && hasSignal(html.partial)) {
    if (opts.maxAssets && html.partial.media) {
      html.partial.media = html.partial.media.slice(0, opts.maxAssets);
    }
    return {
      profile: html.partial,
      method: html.method,
      warnings,
    };
  }

  warnings.push(
    "Instagram public endpoints returned no usable profile (rate-limit, private, or blocked)"
  );
  return null;
}
