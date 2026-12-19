import { describe, it, expect } from "vitest";
import { assertPaymentForJob } from "../lib/paystack";
import { NGN_AMOUNT_KOBO } from "../lib/pricing";

const ok = {
  status: "success",
  amount: NGN_AMOUNT_KOBO,
  currency: "NGN",
  metadata: { jobId: "job1" },
};

describe("assertPaymentForJob", () => {
  it("accepts a successful, correctly bound payment", () => {
    expect(assertPaymentForJob(ok, "job1")).toEqual({ ok: true });
  });
  it("rejects a payment for another job", () => {
    expect(assertPaymentForJob(ok, "job2").ok).toBe(false);
  });
  it("rejects missing metadata, wrong amount and unsuccessful status", () => {
    expect(assertPaymentForJob({ ...ok, metadata: {} }, "job1").ok).toBe(false);
    expect(assertPaymentForJob({ ...ok, amount: 100 }, "job1").ok).toBe(false);
    expect(assertPaymentForJob({ ...ok, status: "failed" }, "job1").ok).toBe(false);
  });
  it("rejects an add-on payment used to publish a site", () => {
    const addon = { ...ok, metadata: { jobId: "job1", type: "goke_enterprise_module" } };
    expect(assertPaymentForJob(addon, "job1").ok).toBe(false);
  });
});
