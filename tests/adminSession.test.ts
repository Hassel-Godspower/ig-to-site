import { describe, it, expect, beforeEach } from "vitest";
import {
  createAdminSession,
  verifyAdminSession,
} from "../lib/adminSession";

beforeEach(() => {
  process.env.ADMIN_PASSWORD = "correct horse battery staple";
  delete process.env.ADMIN_SESSION_SECRET;
});

describe("admin session", () => {
  it("round-trips and never contains the password", async () => {
    const token = await createAdminSession();
    expect(token).toBeTruthy();
    expect(token).not.toContain("correct horse");
    expect(await verifyAdminSession(token)).toBe(true);
  });

  it("rejects the raw password, empty values and garbage", async () => {
    expect(await verifyAdminSession("correct horse battery staple")).toBe(false);
    expect(await verifyAdminSession("")).toBe(false);
    expect(await verifyAdminSession(undefined)).toBe(false);
    expect(await verifyAdminSession("v1.9999999999.zz")).toBe(false);
  });

  it("rejects a tampered expiry or signature", async () => {
    const token = (await createAdminSession())!;
    const [v, exp, sig] = token.split(".");
    expect(await verifyAdminSession(`${v}.${Number(exp) + 1000}.${sig}`)).toBe(false);
    const flipped = sig.slice(0, -1) + (sig.endsWith("0") ? "1" : "0");
    expect(await verifyAdminSession(`${v}.${exp}.${flipped}`)).toBe(false);
  });

  it("expires", async () => {
    const issued = Date.now() - 8 * 24 * 60 * 60 * 1000; // 8 days ago, TTL is 7
    const token = (await createAdminSession(issued))!;
    expect(await verifyAdminSession(token)).toBe(false);
  });

  it("is invalidated by changing the secret", async () => {
    const token = await createAdminSession();
    process.env.ADMIN_SESSION_SECRET = "a-different-long-random-secret";
    expect(await verifyAdminSession(token)).toBe(false);
  });

  it("fails closed when no secret is configured", async () => {
    delete process.env.ADMIN_PASSWORD;
    expect(await createAdminSession()).toBeNull();
    expect(await verifyAdminSession("v1.9999999999.00")).toBe(false);
  });
});
