"use client";

/**
 * Enterprise feature store — available worldwide.
 * Multi-currency display; Stripe / Paystack ready.
 * Never included in site ZIP.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

type Mod = {
  key: string;
  name: string;
  group: string;
  description: string;
  priceLabel?: string;
  monthlyLabel?: string | null;
  status: string;
  priceUsdCents?: number;
};

const CURRENCIES = ["USD", "EUR", "GBP", "NGN", "GHS", "KES", "ZAR"] as const;

const C = {
  bg: "#f4f6f1",
  panel: "#eef1ea",
  card: "#ffffff",
  ink: "#1a1f18",
  muted: "#5c6658",
  line: "rgba(26,31,24,0.08)",
  accent: "#c8e86a",
  warn: "#b45309",
};

export default function EnterpriseHubPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");

  const [currency, setCurrency] = useState<string>("USD");
  const [modules, setModules] = useState<Mod[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    p.set("currency", currency);
    return p.toString();
  }, [access, jobId, currency]);

  const load = useCallback(async () => {
    if (!access || !jobId) {
      setError("Open this page from your dashboard access link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/business/enterprise/modules?${qs}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Failed to load modules");
      setModules(Array.isArray(j.modules) ? j.modules : []);
      if (j.note) setNote(j.note);
      if (j.currency) setCurrency(j.currency);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function activate(moduleKey: string, mode: "request" | "confirm") {
    setBusyKey(moduleKey);
    setError(null);
    try {
      const res = await fetch(`/api/business/enterprise/activate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          access,
          jobId,
          moduleKey,
          mode,
          currency,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Activation failed");
      setNote(
        j.message ||
          (j.amountLabel ? `Pay ${j.amountLabel} to activate.` : null)
      );
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyKey(null);
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, Mod[]>();
    for (const m of modules) {
      const list = map.get(m.group) || [];
      list.push(m);
      map.set(m.group, list);
    }
    return Array.from(map.entries());
  }, [modules]);

  const activeCount = modules.filter((m) => m.status === "active").length;

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: C.bg,
        color: C.ink,
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        padding: "24px 20px 64px",
      }}
    >
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <a
            href={`/business/${jobId}?access=${encodeURIComponent(access)}`}
            style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
          >
            ← Business OS
          </a>
          <span style={{ flex: 1 }} />
          <label style={{ fontSize: 13, color: C.muted }}>
            Currency{" "}
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              style={{
                marginLeft: 6,
                padding: "6px 10px",
                borderRadius: 8,
                border: `1px solid ${C.line}`,
                background: C.card,
              }}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          style={{
            background: "#d4c4f0",
            borderRadius: 20,
            padding: "24px 24px 20px",
            marginBottom: 20,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.04em",
              opacity: 0.55,
              textTransform: "uppercase",
            }}
          >
            gòke · Enterprise · Worldwide
          </p>
          <h1
            style={{
              margin: "8px 0 0",
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
            Activate enterprise features
          </h1>
          <p
            style={{
              margin: "10px 0 0",
              fontSize: 15,
              lineHeight: 1.45,
              maxWidth: 560,
              opacity: 0.9,
            }}
          >
            Available to businesses everywhere. Your public website stays
            downloadable as simple pages; Finance, HR, Inventory and the rest
            stay private on the gòke platform after you activate them.
          </p>
          <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 600 }}>
            {activeCount} active · {modules.length} available · prices in{" "}
            {currency}
          </p>
        </div>

        {note && (
          <div
            style={{
              background: C.panel,
              border: `1px solid ${C.line}`,
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 16,
              fontSize: 13,
              color: C.muted,
            }}
          >
            {note}
          </div>
        )}

        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 16,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <p style={{ color: C.muted }}>Loading enterprise catalog…</p>
        ) : (
          groups.map(([group, list]) => (
            <section key={group} style={{ marginBottom: 28 }}>
              <h2
                style={{
                  margin: "0 0 12px",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: C.muted,
                }}
              >
                {group}
              </h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                  gap: 12,
                }}
              >
                {list.map((m) => {
                  const active = m.status === "active";
                  const pending = m.status === "pending_payment";
                  return (
                    <div
                      key={m.key}
                      style={{
                        background: C.card,
                        borderRadius: 16,
                        border: `1px solid ${C.line}`,
                        padding: 16,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                          {m.name}
                        </h3>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: 999,
                            background: active
                              ? C.accent
                              : pending
                                ? "#fef3c7"
                                : C.panel,
                            color: active ? C.ink : pending ? C.warn : C.muted,
                          }}
                        >
                          {active
                            ? "Active"
                            : pending
                              ? "Pending payment"
                              : "Available"}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 13,
                          color: C.muted,
                          lineHeight: 1.4,
                          flex: 1,
                        }}
                      >
                        {m.description}
                      </p>
                      <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
                        {m.priceLabel || "—"}
                        {m.monthlyLabel && (
                          <span
                            style={{
                              fontWeight: 500,
                              color: C.muted,
                              fontSize: 12,
                            }}
                          >
                            {" "}
                            · then {m.monthlyLabel}/mo
                          </span>
                        )}
                      </p>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {!active && (
                          <button
                            type="button"
                            disabled={busyKey === m.key}
                            onClick={() => void activate(m.key, "request")}
                            style={{
                              background: C.accent,
                              border: "none",
                              borderRadius: 999,
                              padding: "8px 14px",
                              fontWeight: 700,
                              fontSize: 12,
                              cursor: "pointer",
                            }}
                          >
                            {pending ? "Resume activation" : "Activate"}
                          </button>
                        )}
                        {pending && (
                          <button
                            type="button"
                            disabled={busyKey === m.key}
                            onClick={() => void activate(m.key, "confirm")}
                            style={{
                              background: C.card,
                              border: `1px solid ${C.line}`,
                              borderRadius: 999,
                              padding: "8px 14px",
                              fontWeight: 600,
                              fontSize: 12,
                              cursor: "pointer",
                            }}
                          >
                            Confirm payment
                          </button>
                        )}
                        {active && (
                          <a
                            href={`/business/${jobId}/enterprise/${m.key}?access=${encodeURIComponent(access)}`}
                            style={{
                              background: C.ink,
                              color: "#fff",
                              borderRadius: 999,
                              padding: "8px 14px",
                              fontWeight: 700,
                              fontSize: 12,
                              textDecoration: "none",
                            }}
                          >
                            Open module
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}

        <div
          style={{
            marginTop: 32,
            padding: 16,
            borderRadius: 14,
            border: `1px dashed ${C.line}`,
            fontSize: 13,
            color: C.muted,
            lineHeight: 1.5,
          }}
        >
          <strong style={{ color: C.ink }}>Worldwide · download policy</strong>
          <br />
          Site ZIP / GitHub publish only includes public pages. Enterprise
          modules (any country) stay on the platform. Payments: Stripe
          (global) and Paystack (supported African currencies).
        </div>
      </div>
    </div>
  );
}
