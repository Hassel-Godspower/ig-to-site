import { platformFromHost } from "./normalize";
import type { Platform } from "./types";

export interface DetectedSource {
  input: string;
  canonicalUrl: string;
  platform: Platform;
  username?: string;
}

/** Accept full URL or @handle / handle (defaults to Instagram). */
export function detectSource(input: string): DetectedSource {
  const raw = input.trim();
  let candidate = raw;

  // Bare Instagram-style handle → instagram.com/{handle}
  if (/^@?[a-zA-Z0-9._]{2,30}$/.test(raw) && !raw.includes("/")) {
    const h = raw.replace(/^@/, "");
    candidate = `https://www.instagram.com/${h}/`;
  } else if (!/^https?:\/\//i.test(raw)) {
    candidate = `https://${raw.replace(/^@/, "")}`;
  }

  const u = new URL(candidate);
  const platform = platformFromHost(u.hostname);
  const parts = u.pathname.split("/").filter(Boolean);

  let username: string | undefined;
  if (platform === "instagram") {
    username = parts[0]?.startsWith("p")
      ? undefined
      : parts[0]?.replace(/^@/, "");
  }
  if (platform === "tiktok") {
    username = parts.find((p) => p.startsWith("@"))?.slice(1);
  }
  if (platform === "facebook") username = parts[0];
  if (platform === "linkedin") username = parts[1] ?? parts[0];
  if (platform === "x") username = parts[0];

  return {
    input: raw,
    canonicalUrl: u.toString(),
    platform,
    username,
  };
}
