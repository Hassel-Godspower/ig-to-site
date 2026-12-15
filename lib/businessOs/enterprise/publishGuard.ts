/**
 * Hard rule: generated / published / downloadable site payloads
 * must never include enterprise platform source.
 *
 * Call before writing to storage, GitHub, or ZIP responses.
 */

const BLOCKED_PATH_FRAGMENTS = [
  "businessOs/enterprise",
  "unify-enterprise",
  "bos_enterprise",
  "/enterprise/",
  "lib/businessOs/enterprise",
  "app/business/",
  "app/api/business/",
  "supabase/migrations/bos_",
];

const ALLOWED_SITE_EXTENSIONS = new Set([
  ".html",
  ".css",
  ".js",
  ".json",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".mp4",
  ".webm",
  ".txt",
  ".xml",
  ".map",
]);

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}

/**
 * Strip any path that looks like platform/enterprise code from a files map.
 * Safe to run on generateSite output before save/publish/download.
 */
export function filterPublicSiteFiles(
  files: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, content] of Object.entries(files)) {
    const lower = name.replace(/\\/g, "/").toLowerCase();
    if (BLOCKED_PATH_FRAGMENTS.some((f) => lower.includes(f.toLowerCase()))) {
      continue;
    }
    // Disallow nested app/ routes that are not static site assets
    if (
      lower.startsWith("app/") ||
      lower.startsWith("lib/") ||
      lower.startsWith("node_modules/") ||
      lower.includes("package.json") ||
      lower.includes("tsconfig")
    ) {
      continue;
    }
    const ext = extOf(name);
    if (ext && !ALLOWED_SITE_EXTENSIONS.has(ext)) {
      continue;
    }
    out[name] = content;
  }
  return out;
}

export function assertNoEnterpriseLeak(files: Record<string, string>): void {
  for (const name of Object.keys(files)) {
    const lower = name.replace(/\\/g, "/").toLowerCase();
    if (BLOCKED_PATH_FRAGMENTS.some((f) => lower.includes(f.toLowerCase()))) {
      throw new Error(
        `Refusing to publish/download enterprise path in site package: ${name}`
      );
    }
  }
}
