import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit, _resetRateLimit } from "../lib/rateLimit";

beforeEach(() => _resetRateLimit());

describe("rateLimit", () => {
  it("allows up to the limit then blocks with a retry hint", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000, t).ok).toBe(true);
    const blocked = rateLimit("k", 3, 60_000, t + 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("resets after the window and isolates keys", () => {
    const t = 1_000_000;
    for (let i = 0; i < 4; i++) rateLimit("a", 3, 60_000, t);
    expect(rateLimit("b", 3, 60_000, t).ok).toBe(true);
    expect(rateLimit("a", 3, 60_000, t + 61_000).ok).toBe(true);
  });
});
