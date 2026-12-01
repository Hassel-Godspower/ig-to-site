import { lookup } from "node:dns/promises";
import net from "node:net";

const PRIVATE_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
]);

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      ip === "::1" ||
      ip === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80:") ||
      lower.startsWith("::ffff:127.")
    );
  }
  return true;
}

/** Reject SSRF targets: private IPs, credentials, non-http(s). */
export async function assertPublicHttpUrl(input: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error("Invalid URL");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP(S) URLs are supported");
  }
  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not accepted");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    PRIVATE_HOSTS.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Private network destinations are not allowed");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Private IP destinations are not allowed");
    }
  } else {
    const records = await lookup(host, { all: true, verbatim: true }).catch(
      () => [] as { address: string }[]
    );
    if (!records.length) throw new Error("Hostname could not be resolved");
    if (records.some((r) => isPrivateIp(r.address))) {
      throw new Error("Hostname resolves to a private network address");
    }
  }
  url.hash = "";
  return url;
}
