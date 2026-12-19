import { createHash, timingSafeEqual } from "crypto";

/**
 * Constant-time string comparison. Hashing first means the two buffers are always
 * the same length, so length differences do not leak through timing either.
 * Node runtime only (do not import from Edge middleware).
 */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a, "utf8").digest();
  const hb = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(ha, hb);
}
