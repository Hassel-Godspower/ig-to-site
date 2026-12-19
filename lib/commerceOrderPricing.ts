/**
 * Server-side order pricing. The browser may only say WHICH products and HOW MANY;
 * names and prices always come from the merchant's catalogue in the database.
 */

export interface CatalogProductLike {
  id: string;
  name: string;
  priceKobo: number;
  active?: boolean;
}

export interface RequestedItem {
  id?: unknown;
  qty?: unknown;
}

export interface PricedItem {
  id: string;
  name: string;
  priceKobo: number;
  qty: number;
}

export class OrderPricingError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "OrderPricingError";
  }
}

const MAX_QTY = 99;

export function priceOrderItems(
  products: CatalogProductLike[],
  requested: RequestedItem[]
): PricedItem[] {
  const byId = new Map<string, CatalogProductLike>();
  for (const p of products) {
    if (p.active !== false) byId.set(String(p.id), p);
  }

  // Merge duplicate lines so quantity limits apply per product.
  const qtyById = new Map<string, number>();
  for (const r of requested) {
    const id = String(r?.id ?? "").trim();
    if (!id) throw new OrderPricingError("Every item needs a product id");
    const qty = Math.floor(Number(r?.qty ?? 1));
    if (!Number.isFinite(qty) || qty < 1) {
      throw new OrderPricingError("Quantity must be at least 1");
    }
    qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }

  const items: PricedItem[] = [];
  for (const [id, qty] of qtyById) {
    const p = byId.get(id);
    if (!p) throw new OrderPricingError("Unknown or unavailable product: " + id);
    items.push({
      id: String(p.id),
      name: String(p.name),
      priceKobo: Math.max(0, Math.round(Number(p.priceKobo) || 0)),
      qty: Math.min(MAX_QTY, qty),
    });
  }

  if (!items.length) throw new OrderPricingError("No valid items");
  return items;
}
