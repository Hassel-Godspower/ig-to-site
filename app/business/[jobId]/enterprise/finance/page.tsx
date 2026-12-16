"use client";

/**
 * Enterprise Finance — invoices (gated by entitlement).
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

type Invoice = {
  id: string;
  number: string;
  customer_name: string;
  customer_email: string | null;
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
  amount_paid: number;
  status: string;
  created_at: string;
};

export default function FinanceInvoicesPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [currency, setCurrency] = useState("NGN");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    return p.toString();
  }, [access, jobId]);

  const load = useCallback(async () => {
    if (!access || !jobId) {
      setError("Open Finance from your Business OS access link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/finance/invoices?${qs}`
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Failed to load invoices");
      setInvoices(Array.isArray(j.invoices) ? j.invoices : []);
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

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/finance/invoices?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            customerName: name,
            customerEmail: email || undefined,
            subtotal: Number(amount),
            currency,
            status: "sent",
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not create invoice");
      setName("");
      setEmail("");
      setAmount("");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function markPaid(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/finance/invoices?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            action: "mark_paid",
            invoiceId: id,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Update failed");
      await load();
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
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <a
          href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
          style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
        >
          ← Enterprise
        </a>
        <h1 style={{ margin: "14px 0 6px", fontSize: 26, fontWeight: 700 }}>
          Finance · Invoices
        </h1>
        <p style={{ margin: "0 0 18px", color: C.muted, fontSize: 14 }}>
          Platform-only. Not included in your website download.
        </p>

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
            {/Activate Finance/i.test(error) && (
              <div style={{ marginTop: 8 }}>
                <a
                  href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
                  style={{ color: "#991b1b", fontWeight: 700 }}
                >
                  Activate Finance →
                </a>
              </div>
            )}
          </div>
        )}

        <div
          style={{
            background: C.card,
            border: `1px solid ${C.line}`,
            borderRadius: 16,
            padding: 16,
            marginBottom: 18,
            display: "grid",
            gap: 10,
          }}
        >
          <strong style={{ fontSize: 14 }}>New invoice</strong>
          <input
            placeholder="Customer name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: `1px solid ${C.line}`,
              font: "inherit",
            }}
          />
          <input
            placeholder="Customer email (optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: `1px solid ${C.line}`,
              font: "inherit",
            }}
          />
          <input
            placeholder={`Amount (${currency})`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: `1px solid ${C.line}`,
              font: "inherit",
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void create()}
            style={{
              background: C.accent,
              border: "none",
              borderRadius: 999,
              padding: "10px 16px",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              justifySelf: "start",
            }}
          >
            Create invoice
          </button>
        </div>

        {loading ? (
          <p style={{ color: C.muted }}>Loading…</p>
        ) : invoices.length === 0 ? (
          <p style={{ color: C.muted }}>No invoices yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {invoices.map((inv) => (
              <div
                key={inv.id}
                style={{
                  background: C.card,
                  border: `1px solid ${C.line}`,
                  borderRadius: 14,
                  padding: 14,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  alignItems: "center",
                }}
              >
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {inv.number} · {inv.customer_name}
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
                    {inv.currency} {Number(inv.total).toLocaleString()} ·{" "}
                    {inv.status}
                    {inv.customer_email ? ` · ${inv.customer_email}` : ""}
                  </div>
                </div>
                {inv.status !== "paid" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void markPaid(inv.id)}
                    style={{
                      background: C.ink,
                      color: "#fff",
                      border: "none",
                      borderRadius: 999,
                      padding: "8px 14px",
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Mark paid
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
