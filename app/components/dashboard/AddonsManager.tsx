"use client";

import { useCallback, useEffect, useState } from "react";

type Fulfillment =
  | { kind: "commerce_upgrade"; product: "commerce" | "booking" | "both" }
  | { kind: "business_os"; moduleKey: string; pathSuffix?: string }
  | { kind: "included" };

type CatalogItem = {
  key: string;
  name: string;
  group: string;
  description: string;
  priceLabel: string;
  priceNgnKobo: number | null;
  fulfillment: Fulfillment;
  activeWhen: string | null;
};

type SiteFlags = {
  jobId: string;
  commerceTier?: string;
  bookingTier?: string;
  isLive?: boolean;
  hasBusinessOs?: boolean;
  businessOsUrl?: string | null;
  manageUrl?: string | null;
  canUnlockCommerce?: boolean;
  canUnlockBooking?: boolean;
};

type Props = {
  site: SiteFlags;
  email: string;
  onError: (msg: string) => void;
  onInfo: (msg: string) => void;
};

type Status = "locked" | "active" | "included" | "via_business_os";

const GROUP_ORDER = [
  "Included",
  "Commerce",
  "Bookings",
  "Growth",
  "Operations",
];

function resolveStatus(item: CatalogItem, site: SiteFlags): Status {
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

function statusLabel(s: Status) {
  switch (s) {
    case "active":
      return "Active";
    case "included":
      return "Included";
    case "via_business_os":
      return "Business OS";
    default:
      return "Available";
  }
}

export function AddonsManager({ site, email, onError, onInfo }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/addons/catalog");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Catalog failed");
      setItems(Array.isArray(data.addons) ? data.addons : []);
      setLoadErr(null);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Catalog failed");
    }
  }, []);

  useEffect(() => {
    if (open && items.length === 0 && !loadErr) void load();
  }, [open, items.length, loadErr, load]);

  async function unlock(
    product: "commerce" | "booking" | "both",
    key: string
  ) {
    if (!email.includes("@")) {
      onError("Sign in with the email used at checkout.");
      return;
    }
    if (!site.isLive) {
      onError("Publish your site first, then unlock add-ons.");
      return;
    }
    setBusyKey(key);
    onError("");
    try {
      const res = await fetch("/api/commerce/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: site.jobId, email, product }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError((data as { error?: string }).error || "Upgrade failed");
        return;
      }
      const url = (data as { checkoutUrl?: string }).checkoutUrl;
      if (url) {
        onInfo("Redirecting to secure checkout…");
        window.location.href = url;
        return;
      }
      onError("No checkout URL returned");
    } catch {
      onError("Network error starting upgrade");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="goke-addons">
      <button
        type="button"
        className="goke-addons-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Hide add-ons" : "Manage add-ons"}
      </button>

      {open ? (
        <div className="goke-addons-panel">
          <p className="goke-addons-lead">
            Unlock tools on this site. Commerce and Booking use the existing
            Paystack upgrade. CRM, Finance and Support open in Business OS
            (prices TBD).
          </p>
          {loadErr ? (
            <p className="goke-addons-note">{loadErr}</p>
          ) : null}
          {!items.length && !loadErr ? (
            <p className="goke-addons-note">Loading catalog…</p>
          ) : null}

          {GROUP_ORDER.map((group) => {
            const list = items.filter((i) => i.group === group);
            if (!list.length) return null;
            return (
              <div key={group} className="goke-addons-group">
                <h4>{group}</h4>
                <ul>
                  {list.map((item) => {
                    const status = resolveStatus(item, site);
                    const busy = busyKey === item.key;
                    return (
                      <li key={item.key} className="goke-addon-row">
                        <div className="goke-addon-copy">
                          <div className="goke-addon-title">
                            <strong>{item.name}</strong>
                            <span
                              className={`goke-addon-badge status-${status}`}
                            >
                              {statusLabel(status)}
                            </span>
                          </div>
                          <p>{item.description}</p>
                          <span className="goke-addon-price">
                            {item.priceLabel}
                          </span>
                        </div>
                        <div className="goke-addon-actions">
                          {status === "active" || status === "included" ? (
                            item.fulfillment.kind === "commerce_upgrade" &&
                            site.manageUrl ? (
                              <a
                                className="goke-addon-btn ghost"
                                href={site.manageUrl}
                              >
                                Open manage
                              </a>
                            ) : (
                              <span className="goke-addon-muted">—</span>
                            )
                          ) : null}

                          {status === "locked" &&
                          item.fulfillment.kind === "commerce_upgrade" ? (
                            <button
                              type="button"
                              className="goke-addon-btn primary"
                              disabled={busy}
                              onClick={() => {
                                const f = item.fulfillment;
                                if (f.kind !== "commerce_upgrade") return;
                                void unlock(f.product, item.key);
                              }}
                            >
                              {busy ? "Starting…" : "Unlock"}
                            </button>
                          ) : null}

                          {status === "via_business_os" &&
                          site.businessOsUrl ? (
                            <a
                              className="goke-addon-btn ghost"
                              href={
                                site.businessOsUrl +
                                (item.fulfillment.kind === "business_os"
                                  ? item.fulfillment.pathSuffix || ""
                                  : "")
                              }
                            >
                              Open in Business OS
                            </a>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
