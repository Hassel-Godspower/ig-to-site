/**
 * Site add-on catalog for the owner dashboard.
 * Keys map to existing commerce/booking unlock APIs or Business OS modules.
 * Prices: env overrides where live; others marked TBD until owner confirms.
 *
 * Platform-only — never ship this module into customer site ZIPs.
 */

export type AddonFulfillment =
  | { kind: "commerce_upgrade"; product: "commerce" | "booking" | "both" }
  | { kind: "business_os"; moduleKey: string; pathSuffix?: string }
  | { kind: "included" };

export type AddonStatusHint = "locked" | "active" | "included" | "via_business_os";

export type AddonCatalogItem = {
  key: string;
  name: string;
  group: "Commerce" | "Bookings" | "Growth" | "Operations" | "Included";
  description: string;
  /** Display price string; "TBD" when not finalized */
  priceLabel: string;
  /** Minor units for NGN charge when known; null = TBD / not checkoutable here */
  priceNgnKobo: number | null;
  fulfillment: AddonFulfillment;
  /** Which SiteRow fields imply this is already active */
  activeWhen?: "commerce_pro" | "booking_pro" | "always_included";
};

function envKobo(name: string, fallback: number | null): number | null {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function formatNgnFromKobo(kobo: number | null): string {
  if (kobo === null) return "TBD";
  if (kobo === 0) return "Included";
  const major = Math.round(kobo / 100);
  return `₦${major.toLocaleString("en-NG")}`;
}

/**
 * Catalog is built at call time so env prices are current.
 * Defaults match /api/commerce/upgrade (15k / 10k) when env unset.
 */
export function getAddonsCatalog(): AddonCatalogItem[] {
  const commerceKobo = envKobo("COMMERCE_UPGRADE_AMOUNT", 1_500_000);
  const bookingKobo = envKobo("BOOKING_UPGRADE_AMOUNT", 1_000_000);
  const bothKobo =
    commerceKobo !== null && bookingKobo !== null
      ? commerceKobo + bookingKobo
      : null;

  return [
    {
      key: "site_core",
      name: "Published web app",
      group: "Included",
      description: "Your live site, editor, and basic enquiries — included with publish.",
      priceLabel: "Included",
      priceNgnKobo: 0,
      fulfillment: { kind: "included" },
      activeWhen: "always_included",
    },
    {
      key: "commerce_pro",
      name: "Commerce Pro",
      group: "Commerce",
      description:
        "Full catalogue, cart, checkout, and order tracking on your published site.",
      priceLabel: formatNgnFromKobo(commerceKobo),
      priceNgnKobo: commerceKobo,
      fulfillment: { kind: "commerce_upgrade", product: "commerce" },
      activeWhen: "commerce_pro",
    },
    {
      key: "booking_pro",
      name: "Booking Pro",
      group: "Bookings",
      description:
        "Appointment slots, service catalogue, and booking inbox for your customers.",
      priceLabel: formatNgnFromKobo(bookingKobo),
      priceNgnKobo: bookingKobo,
      fulfillment: { kind: "commerce_upgrade", product: "booking" },
      activeWhen: "booking_pro",
    },
    {
      key: "commerce_booking_bundle",
      name: "Commerce + Booking bundle",
      group: "Commerce",
      description: "Unlock both Commerce Pro and Booking Pro in one payment.",
      priceLabel: formatNgnFromKobo(bothKobo),
      priceNgnKobo: bothKobo,
      fulfillment: { kind: "commerce_upgrade", product: "both" },
    },
    {
      key: "crm_pro",
      name: "Sales & CRM Pro",
      group: "Growth",
      description:
        "Pipeline, leads, and follow-ups beyond basic enquiries. Managed in Business OS.",
      priceLabel: "TBD",
      priceNgnKobo: null,
      fulfillment: {
        kind: "business_os",
        moduleKey: "crm_pro",
        pathSuffix: "/enterprise",
      },
    },
    {
      key: "finance",
      name: "Finance",
      group: "Operations",
      description: "Invoices, payments, and simple books. Managed in Business OS.",
      priceLabel: "TBD",
      priceNgnKobo: null,
      fulfillment: {
        kind: "business_os",
        moduleKey: "finance",
        pathSuffix: "/enterprise",
      },
    },
    {
      key: "support_desk",
      name: "Support desk",
      group: "Growth",
      description: "Ticket inbox and customer replies. Managed in Business OS.",
      priceLabel: "TBD",
      priceNgnKobo: null,
      fulfillment: {
        kind: "business_os",
        moduleKey: "support",
        pathSuffix: "/enterprise",
      },
    },
  ];
}

export type SiteAddonFlags = {
  commerceTier?: string;
  bookingTier?: string;
  isLive?: boolean;
  hasBusinessOs?: boolean;
  businessOsUrl?: string | null;
  manageUrl?: string | null;
  canUnlockCommerce?: boolean;
  canUnlockBooking?: boolean;
};

export function resolveAddonStatus(
  item: AddonCatalogItem,
  site: SiteAddonFlags
): AddonStatusHint {
  if (item.activeWhen === "always_included") return "included";
  if (item.activeWhen === "commerce_pro" && site.commerceTier === "pro")
    return "active";
  if (item.activeWhen === "booking_pro" && site.bookingTier === "pro")
    return "active";
  if (item.fulfillment.kind === "commerce_upgrade") {
    const p = item.fulfillment.product;
    if (p === "commerce" && site.commerceTier === "pro") return "active";
    if (p === "booking" && site.bookingTier === "pro") return "active";
    if (
      p === "both" &&
      site.commerceTier === "pro" &&
      site.bookingTier === "pro"
    )
      return "active";
  }
  if (item.fulfillment.kind === "business_os") return "via_business_os";
  return "locked";
}

export function catalogForClient() {
  return getAddonsCatalog().map((a) => ({
    key: a.key,
    name: a.name,
    group: a.group,
    description: a.description,
    priceLabel: a.priceLabel,
    priceNgnKobo: a.priceNgnKobo,
    fulfillment: a.fulfillment,
    activeWhen: a.activeWhen ?? null,
  }));
}
