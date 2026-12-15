"use client";

/**
 * Workspace settings — currency & timezone for worldwide operators.
 * /business/[jobId]/settings?access=
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

const C = {
  bg: "#f4f6f1",
  card: "#ffffff",
  ink: "#1a1f18",
  muted: "#5c6658",
  line: "rgba(26,31,24,0.08)",
  accent: "#c8e86a",
  panel: "#eef1ea",
};

type CurrencyOpt = {
  code: string;
  name: string;
  symbol: string;
  regions: string;
};

export default function WorkspaceSettingsPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");

  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [timezone, setTimezone] = useState("Africa/Lagos");
  const [currencies, setCurrencies] = useState<CurrencyOpt[]>([]);
  const [timezones, setTimezones] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    return p.toString();
  }, [access, jobId]);

  const load = useCallback(async () => {
    if (!access || !jobId) {
      setError("Open settings from your dashboard access link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/business/settings?${qs}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not load settings");
      setName(String(j.name || ""));
      setCurrency(String(j.currency || "NGN").toUpperCase());
      setTimezone(String(j.timezone || "Africa/Lagos"));
      setCurrencies(Array.isArray(j.currencies) ? j.currencies : []);
      setTimezones(Array.isArray(j.timezones) ? j.timezones : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch(`/api/business/settings?${qs}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, name, currency, timezone }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Save failed");
      setSaved(j.message || "Settings saved");
      if (j.tenant?.currency) setCurrency(j.tenant.currency);
      if (j.tenant?.timezone) setTimezone(j.tenant.timezone);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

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
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <a
            href={`/business/${jobId}?access=${encodeURIComponent(access)}`}
            style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
          >
            ← Business OS
          </a>
          <span style={{ flex: 1 }} />
          <a
            href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
            style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
          >
            Enterprise
          </a>
        </div>

        <div
          style={{
            background: C.panel,
            borderRadius: 20,
            padding: "22px 22px 18px",
            marginBottom: 18,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              opacity: 0.55,
            }}
          >
            Workspace
          </p>
          <h1 style={{ margin: "6px 0 0", fontSize: 26, fontWeight: 700 }}>
            Currency & region
          </h1>
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 14,
              color: C.muted,
              lineHeight: 1.45,
            }}
          >
            gòke is available worldwide. Choose the currency you want for
            enterprise pricing and reports. Your public website is unchanged.
          </p>
        </div>

        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 14,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}
        {saved && (
          <div
            style={{
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 14,
              fontSize: 14,
            }}
          >
            {saved}
          </div>
        )}

        {loading ? (
          <p style={{ color: C.muted }}>Loading…</p>
        ) : (
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: 20,
              display: "grid",
              gap: 16,
            }}
          >
            <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>Business name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: `1px solid ${C.line}`,
                  font: "inherit",
                }}
              />
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: `1px solid ${C.line}`,
                  font: "inherit",
                  background: "#fff",
                }}
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.symbol}) · {c.regions}
                  </option>
                ))}
              </select>
              <span style={{ fontSize: 12, color: C.muted }}>
                Enterprise feature prices are shown in this currency. Settlement
                may still use your payment provider’s supported currencies.
              </span>
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>Timezone</span>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: `1px solid ${C.line}`,
                  font: "inherit",
                  background: "#fff",
                }}
              >
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              style={{
                marginTop: 4,
                background: C.accent,
                border: "none",
                borderRadius: 999,
                padding: "12px 18px",
                fontWeight: 700,
                fontSize: 14,
                cursor: busy ? "wait" : "pointer",
              }}
            >
              {busy ? "Saving…" : "Save settings"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
