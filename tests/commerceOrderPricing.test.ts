import { describe, it, expect } from "vitest";
import {
  priceOrderItems,
  OrderPricingError,
} from "../lib/commerceOrderPricing";

const catalogue = [
  { id: "a", name: "Ankara dress", priceKobo: 1_500_000, active: true },
  { id: "b", name: "Head wrap", priceKobo: 300_000, active: true },
  { id: "c", name: "Retired item", priceKobo: 100, active: false },
];

describe("priceOrderItems", () => {
  it("uses catalogue prices and ignores anything the browser claims", () => {
    const items = priceOrderItems(catalogue, [
      { id: "a", qty: 2, priceKobo: 1, name: "FREE" } as never,
    ]);
    expect(items).toEqual([
      { id: "a", name: "Ankara dress", priceKobo: 1_500_000, qty: 2 },
    ]);
  });

  it("merges duplicate lines", () => {
    const items = priceOrderItems(catalogue, [
      { id: "b", qty: 1 },
      { id: "b", qty: 2 },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].qty).toBe(3);
  });

  it("rejects unknown and inactive products", () => {
    expect(() => priceOrderItems(catalogue, [{ id: "zzz", qty: 1 }])).toThrow(
      OrderPricingError
    );
    expect(() => priceOrderItems(catalogue, [{ id: "c", qty: 1 }])).toThrow(
      OrderPricingError
    );
  });

  it("rejects missing ids and bad quantities", () => {
    expect(() => priceOrderItems(catalogue, [{ qty: 1 }])).toThrow(
      OrderPricingError
    );
    expect(() => priceOrderItems(catalogue, [{ id: "a", qty: 0 }])).toThrow(
      OrderPricingError
    );
    expect(() => priceOrderItems(catalogue, [{ id: "a", qty: -3 }])).toThrow(
      OrderPricingError
    );
  });

  it("caps quantity at 99 and rejects empty orders", () => {
    expect(priceOrderItems(catalogue, [{ id: "a", qty: 500 }])[0].qty).toBe(99);
    expect(() => priceOrderItems(catalogue, [])).toThrow(OrderPricingError);
  });
});
