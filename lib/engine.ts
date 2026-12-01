/**
 * gòke Social Intelligence engine — local / free extractors only.
 * No Apify, Firecrawl, Google Places, or other paid services.
 */

import type {
  ExtractionOptions,
  ExtractionResult,
  GokeProfile,
  Platform,
  SourceRecord,
} from "./types";
import { detectSource } from "./urlDetect";
import {
  emptyProfile,
  mergeProfile,
  addSource,
  cleanText,
  scoreCompleteness,
} from "./normalize";
import { extractWebpage } from "./webpage";
import { extractLocalInstagram } from "./localInstagram";

export interface EngineConfig {
  timeoutMs?: number;
  maxPages?: number;
  maxAssets?: number;
  userAgent?: string;
}

const DEFAULT_UA =
  "Mozilla/5.0 (compatible; GokeBot/1.5; +https://highvaluesolutions.net)";

const env = (k: string) =>
  typeof process !== "undefined" ? process.env[k] : undefined;

function fieldsOf(p: Partial<GokeProfile>): string[] {
  const f: string[] = [];
  if (p.profile?.name) f.push("name");
  if (p.profile?.description) f.push("description");
  if (p.profile?.username) f.push("username");
  if (p.profile?.avatarUrl) f.push("avatar");
  if (p.profile?.website) f.push("website");
  if (p.contact?.phones?.length) f.push("phones");
  if (p.contact?.emails?.length) f.push("emails");
  if (p.media?.length) f.push("media");
  if (p.posts?.length) f.push("posts");
  return f;
}

export function createGokeEngine(config: EngineConfig = {}) {
  const timeoutMs =
    config.timeoutMs ??
    Number(env("GOKE_EXTRACTION_TIMEOUT_MS") || 20_000);
  const maxPages =
    config.maxPages ?? Number(env("GOKE_MAX_PAGES") || 6);
  const maxAssets =
    config.maxAssets ?? Number(env("GOKE_MAX_ASSETS") || 40);
  const userAgent = config.userAgent ?? DEFAULT_UA;

  async function extract(
    sources: string[],
    options: ExtractionOptions = {}
  ): Promise<ExtractionResult> {
    const started = Date.now();
    const kind = options.kind ?? "business";
    const profile = emptyProfile(kind);
    const followWebsite = options.followWebsite !== false;
    const pageBudget = Math.min(options.maxPages ?? maxPages, 10);
    const assetBudget = Math.min(options.maxAssets ?? maxAssets, 80);
    const to = options.timeoutMs ?? timeoutMs;

    const queue: string[] = [...sources].filter(Boolean).slice(0, 10);
    const seen = new Set<string>();
    let pages = 0;

    while (queue.length && pages < pageBudget) {
      const raw = queue.shift()!;
      let detected;
      try {
        detected = detectSource(raw);
      } catch (e) {
        profile.extraction.errors.push(
          `Invalid source "${raw}": ${e instanceof Error ? e.message : String(e)}`
        );
        continue;
      }

      const key = detected.canonicalUrl.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      pages += 1;

      const record: SourceRecord = {
        platform: detected.platform,
        url: detected.canonicalUrl,
        method: "pending",
        status: "failed",
        retrievedAt: new Date().toISOString(),
        fields: [],
        warnings: [],
      };

      try {
        // ——— Instagram: local free extractor ———
        if (detected.platform === "instagram" && detected.username) {
          const ig = await extractLocalInstagram(detected.username, {
            timeoutMs: to,
            maxAssets: assetBudget,
          });
          if (ig) {
            mergeProfile(profile, ig.profile);
            record.method = ig.method;
            record.status =
              (ig.profile.media?.length || 0) > 0 ||
              (ig.profile.profile?.description?.length || 0) > 10
                ? "success"
                : "partial";
            record.fields = fieldsOf(ig.profile);
            record.warnings = ig.warnings;
            if (ig.profile.profile?.website && followWebsite) {
              queue.push(ig.profile.profile.website);
            }
          } else {
            // Fall through to generic webpage on the profile URL
            const web = await extractWebpage(detected.canonicalUrl, {
              timeoutMs: to,
              maxAssets: assetBudget,
              userAgent,
            });
            mergeProfile(profile, web.profile);
            record.method = "webpage:cheerio";
            record.status = web.profile.profile?.name ? "partial" : "failed";
            record.fields = fieldsOf(web.profile);
            if (followWebsite) {
              for (const l of web.links.slice(0, 3)) queue.push(l);
            }
          }
        } else {
          // ——— Generic public webpage (sites, LinkedIn public, Maps pages, etc.) ———
          const web = await extractWebpage(detected.canonicalUrl, {
            timeoutMs: to,
            maxAssets: assetBudget,
            userAgent,
          });
          mergeProfile(profile, web.profile);
          record.method = "webpage:cheerio";
          record.status = web.profile.profile?.name ? "success" : "partial";
          record.fields = fieldsOf(web.profile);

          // Discover social links and optional website follow
          for (const l of web.links.slice(0, 4)) {
            if (followWebsite || /instagram\.com|linkedin\.com/.test(l)) {
              queue.push(l);
            }
          }
        }
      } catch (err) {
        record.status = "failed";
        record.method = record.method === "pending" ? "local" : record.method;
        const msg = err instanceof Error ? err.message : String(err);
        record.warnings = [msg];
        profile.extraction.errors.push(`${detected.platform}: ${msg}`);
      }

      addSource(profile, record);
    }

    // Finalize scoring
    profile.extraction.completedAt = new Date().toISOString();
    profile.extraction.durationMs = Date.now() - started;
    profile.extraction.completeness = scoreCompleteness(profile);
    profile.extraction.confidence = Math.min(
      95,
      Math.round(
        profile.extraction.completeness * 0.7 +
          (profile.sourceProvenance.some((s) => s.status === "success")
            ? 20
            : 0)
      )
    );

    // Prefer a real name over empty
    if (!profile.profile.name && profile.profile.username) {
      profile.profile.name = cleanText(
        profile.profile.username.replace(/[._]+/g, " ")
      );
    }

    return { profile, normalizedJson: profile };
  }

  return { extract };
}

export type GokeEngine = ReturnType<typeof createGokeEngine>;
