/**
 * Signed, expiring admin session (replaces storing ADMIN_PASSWORD in the cookie).
 *
 * Uses Web Crypto only, so it works in Edge middleware and in Node route handlers.
 * Cookie value: "v1.<expUnixSeconds>.<hmacSha256Hex>".
 *
 * Set ADMIN_SESSION_SECRET to a long random value. If it is unset we fall back to
 * ADMIN_PASSWORD as the HMAC key (the cookie never contains the password itself,
 * but a weak password could be guessed offline from a stolen cookie).
 */

export const ADMIN_COOKIE = "admin_session";
export const ADMIN_SESSION_TTL_SEC = 60 * 60 * 24 * 7;

const enc = new TextEncoder();

function secretMaterial(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    ""
  );
}

function hmacKey(secret: string, usage: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usage
  );
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function createAdminSession(
  nowMs: number = Date.now()
): Promise<string | null> {
  const secret = secretMaterial();
  if (!secret) return null;
  const exp = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SEC;
  const payload = `v1.${exp}`;
  const key = await hmacKey(secret, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifyAdminSession(
  token: string | undefined | null,
  nowMs: number = Date.now()
): Promise<boolean> {
  const secret = secretMaterial();
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < nowMs / 1000) return false;
  const sig = fromHex(parts[2]);
  if (!sig) return false;
  // subtle.verify expects BufferSource with a real ArrayBuffer (not ArrayBufferLike).
  const sigBytes = new Uint8Array(sig.byteLength);
  sigBytes.set(sig);
  const key = await hmacKey(secret, ["verify"]);
  // subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(`v1.${exp}`));
}

/** Convenience for route handlers: reads the cookie off a NextRequest-like object. */
export async function isAdminRequest(req: {
  cookies: { get(name: string): { value: string } | undefined };
}): Promise<boolean> {
  return verifyAdminSession(req.cookies.get(ADMIN_COOKIE)?.value);
}
