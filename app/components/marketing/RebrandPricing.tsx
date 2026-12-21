"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const ADDONS = [
  { name: "Orders and Payments Pro", price: "[TBD]" },
  { name: "Leads and CRM", price: "[TBD]" },
  { name: "Staff and Tasks", price: "[TBD]" },
  { name: "Follow-ups and Automation", price: "[TBD]" },
  { name: "Invoices", price: "[TBD]" },
  { name: "Custom domain", price: "[TBD]" },
  { name: "SEO and AI search", price: "[TBD]" },
  { name: "Branded pack", price: "[TBD]" },
];

type PricingInfo = {
  primary: string;
  displayCurrency: "NGN" | "USD";
};

export function RebrandPricing() {
  const [price, setPrice] = useState<PricingInfo>({
    primary: "₦20,000",
    displayCurrency: "NGN",
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pricing")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d?.primary) return;
        setPrice({
          primary: d.primary,
          displayCurrency: d.displayCurrency === "USD" ? "USD" : "NGN",
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const zero = price.displayCurrency === "USD" ? "$0" : "₦0";
  const renewal =
    price.displayCurrency === "USD" ? "$[TBD]/year" : "₦10,000 a year";

  return (
    <section className="goke-section goke-section-alt" id="pricing">
      <div className="goke-container">
        <div className="goke-section-head">
          <h2>Preview free. Pay once to publish.</h2>
        </div>

        <div className="goke-price-grid">
          <article className="goke-price-card">
            <h3>Preview</h3>
            <p className="goke-price-amount">{zero}</p>
            <p className="goke-price-note">
              Generate, edit and see your app in a phone preview. No public link.
            </p>
            <ul>
              <li>Full generation from Instagram, LinkedIn or CV</li>
              <li>Edit anytime in preview</li>
              <li>No public URL until you pay</li>
            </ul>
            <Link href="/#start-free" className="goke-btn goke-btn-ghost goke-btn-block">
              Start free
            </Link>
          </article>

          <article className="goke-price-card featured">
            <h3>Launch</h3>
            <p className="goke-price-amount">{price.primary}</p>
            <p className="goke-price-note">
              Pay once to publish. Then {renewal} to keep it live from the second
              year.
            </p>
            <ul>
              <li>Web app generation</li>
              <li>Installable on phones</li>
              <li>Basic booking</li>
              <li>Basic online store (catalogue + WhatsApp checkout)</li>
              <li>Your own link</li>
              <li>Edit anytime</li>
            </ul>
            <Link href="/business" className="goke-btn goke-btn-primary goke-btn-block">
              Build my app
            </Link>
          </article>
        </div>

        <div className="goke-addons">
          <h3>Need more? Switch on only what you use. Switch it off any time.</h3>
          <p>
            Add-ons are optional. Prices are set by the owner — placeholders until
            confirmed.
          </p>
          <div className="goke-addon-grid">
            {ADDONS.map((a) => (
              <div key={a.name} className="goke-addon-chip">
                <strong>{a.name}</strong>
                <span>{a.price}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
