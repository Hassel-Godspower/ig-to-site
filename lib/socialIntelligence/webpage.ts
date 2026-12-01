/**
 * Free local webpage extractor using Cheerio.
 * Public HTML + JSON-LD + Open Graph only. No paid services.
 */

import * as cheerio from "cheerio";
import type { GokeProfile, MediaAsset } from "./types";
import {
  cleanText,
  emailsFrom,
  phonesFrom,
  mediaType,
  uniq,
  inferKind,
} from "./normalize";
import { assertPublicHttpUrl } from "./urlSafety";

const SOCIAL_HOSTS = [
  "instagram.com",
  "facebook.com",
  "tiktok.com",
  "linkedin.com",
  "x.com",
  "twitter.com",
  "youtube.com",
];

function jsonLd($: cheerio.CheerioAPI): unknown[] {
  const out: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, e) => {
    try {
      const x = JSON.parse($(e).contents().text());
      out.push(...(Array.isArray(x) ? x : [x]));
    } catch {
      /* ignore */
    }
  });
  return out;
}

function flattenJsonLd(nodes: unknown[]): Record<string, unknown>[] {
  const all: Record<string, unknown>[] = [];
  const walk = (x: unknown) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) {
      x.forEach(walk);
      return;
    }
    all.push(x as Record<string, unknown>);
    Object.values(x).forEach((v) => {
      if (typeof v === "object") walk(v);
    });
  };
  nodes.forEach(walk);
  return all;
}

export async function extractWebpage(
  input: string,
  opts: { timeoutMs: number; maxAssets: number; userAgent: string }
): Promise<{
  profile: Partial<GokeProfile>;
  finalUrl: string;
  links: string[];
}> {
  const safe = await assertPublicHttpUrl(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

  try {
    let current = safe;
    let res: Response | undefined;

    for (let hop = 0; hop < 6; hop++) {
      res = await fetch(current.toString(), {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": opts.userAgent,
          accept:
            "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) throw new Error(`Redirect ${res.status} without Location`);
        if (hop === 5) throw new Error("Too many redirects");
        current = await assertPublicHttpUrl(
          new URL(location, current).toString()
        );
        continue;
      }
      break;
    }

    if (!res) throw new Error("No response received");
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${current.hostname}`);

    const finalSafe = await assertPublicHttpUrl(current.toString());
    const html = await res.text();
    const $ = cheerio.load(html);
    const text = $("body").text().replace(/\s+/g, " ").slice(0, 80_000);

    const ld = flattenJsonLd(jsonLd($));
    const org =
      ld.find(
        (n) =>
          /Organization|LocalBusiness|Person|ProfessionalService|Store|Restaurant/i.test(
            String(n["@type"] || "")
          )
      ) || {};

    const title =
      cleanText($("title").first().text()) ||
      cleanText($('meta[property="og:title"]').attr("content")) ||
      cleanText($('meta[name="twitter:title"]').attr("content"));

    const description =
      cleanText($('meta[name="description"]').attr("content")) ||
      cleanText($('meta[property="og:description"]').attr("content")) ||
      cleanText(org.description as string);

    const imageUrls: string[] = [];
    const ogImage = $('meta[property="og:image"]').attr("content");
    if (ogImage) {
      try {
        imageUrls.push(new URL(ogImage, finalSafe).toString());
      } catch {
        /* ignore */
      }
    }

    $("img[src], img[data-src], img[data-lazy-src]").each((_, e) => {
      const src =
        $(e).attr("src") ||
        $(e).attr("data-src") ||
        $(e).attr("data-lazy-src");
      if (src) {
        try {
          imageUrls.push(new URL(src, finalSafe).toString());
        } catch {
          /* ignore */
        }
      }
    });

    const assets: MediaAsset[] = uniq(imageUrls)
      .slice(0, opts.maxAssets)
      .map((url) => ({
        url,
        type: mediaType(url) === "unknown" ? "image" : mediaType(url),
        sourceUrl: finalSafe.toString(),
      }));

    const links: string[] = [];
    $("a[href]").each((_, e) => {
      try {
        const u = new URL($(e).attr("href")!, finalSafe);
        if (
          SOCIAL_HOSTS.some(
            (h) => u.hostname === h || u.hostname.endsWith("." + h)
          )
        ) {
          links.push(u.toString());
        }
      } catch {
        /* ignore */
      }
    });

    const addr = org.address as Record<string, unknown> | string | undefined;
    const address = cleanText(
      typeof addr === "string"
        ? addr
        : addr && typeof addr === "object"
          ? [
              addr.streetAddress,
              addr.addressLocality,
              addr.addressRegion,
              addr.addressCountry,
            ]
              .filter(Boolean)
              .join(", ")
          : undefined
    );

    const profile: Partial<GokeProfile> = {
      profile: {
        kind: inferKind(
          `${title ?? ""} ${description ?? ""} ${text.slice(0, 3000)}`
        ),
        name: cleanText(org.name as string) || title,
        description,
        website: finalSafe.toString(),
        avatarUrl: assets[0]?.url,
      },
      contact: {
        emails: uniq([
          ...emailsFrom(text),
          ...(org.email ? [String(org.email)] : []),
        ]),
        phones: uniq([
          ...phonesFrom(text),
          ...(org.telephone ? [String(org.telephone)] : []),
        ]),
        address,
        openingHours: Array.isArray(org.openingHours)
          ? org.openingHours.map(String)
          : org.openingHours
            ? [String(org.openingHours)]
            : [],
      },
      branding: {
        logoUrl:
          typeof org.logo === "string"
            ? org.logo
            : (org.logo as { url?: string })?.url,
        colors: [],
        keywords: [],
      },
      media: assets,
    };

    return {
      profile,
      finalUrl: finalSafe.toString(),
      links: uniq(links),
    };
  } finally {
    clearTimeout(timer);
  }
}
