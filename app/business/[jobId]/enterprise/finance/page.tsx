"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

const C = {
  bg: "#f4f6f1",
  card: "#ffffff",
  ink: "#1a1f18",
  muted: "#5c6658",
  line: "rgba(26,31,24,0.08)",
  accent: "#c8e86a",
};

type Invoice = {
  id: string;
  number: string;
  customer_name: string;
  customer_email: string | null;
  currency: string;
  total: number;
  amount_paid: number;
  status: string;
};
type Payment = {
  id: string;
  amount: number;
  currency: string;
  customer_name: string;
  method: string;
  paid_at: string;
  reference: string | null;
};

export default function FinanceDepthPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");
  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    return p.toString();
  }, [access, jobId]);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [currency, setCurrency] = useState("NGN");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [lineDesc, setLineDesc] = useState("Service");
  const [lineAmt, setLineAmt] = useState("");
  const [payAmt, setPayAmt] = useState("");
  const [payInvoiceId, setPayInvoiceId] = useState("");

  const load = useCallback(async () => {
    if (!access || !jobId) return;
    setError(null);
    try {
      const [ir, pr] = await Promise.all([
        fetch(`/api/business/enterprise/finance/invoices?${qs}`),
        fetch(`/api/business/enterprise/finance/payments?${qs}`),
      ]);
      const ij = await ir.json();
      const pj = await pr.json();
      if (!ir.ok) throw new Error(ij.error || "Invoices failed");
      if (!pr.ok) throw new Error(pj.error || "Payments failed");
      setInvoices(ij.invoices || []);
      setPayments(pj.payments || []);
      if (ij.currency) setCurrency(ij.currency);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createInvoice() {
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
            currency,
            status: "sent",
            lines: [
              {
                description: lineDesc || "Service",
                quantity: 1,
                unitPrice: Number(lineAmt),
              },
            ],
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Create failed");
      setName("");
      setEmail("");
      setLineAmt("");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function recordPay() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/finance/payments?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            amount: Number(payAmt),
            currency,
            customerName: name || "Customer",
            method: "transfer",
            invoiceId: payInvoiceId || undefined,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Payment failed");
      setPayAmt("");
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
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
        padding: "24px 20px 64px",
      }}
    >
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <a
          href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
          style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
        >
          ← Enterprise
        </a>
        <h1 style={{ margin: "12px 0 4px", fontSize: 26, fontWeight: 700 }}>
          Finance
        </h1>
        <p style={{ margin: "0 0 16px", color: C.muted, fontSize: 14 }}>
          Invoices with line items + payments (allocated). Not in site ZIP.
        </p>
        {error && (
          <div
            style={{
              background: "#fef2f2",
              color: "#991b1b",
              padding: 12,
              borderRadius: 12,
              marginBottom: 12,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gap: 12,
            gridTemplateColumns: "1fr 1fr",
            marginBottom: 20,
          }}
        >
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              padding: 14,
              display: "grid",
              gap: 8,
            }}
          >
            <strong>New invoice</strong>
            <input
              placeholder="Customer"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inp}
            />
            <input
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inp}
            />
            <input
              placeholder="Line description"
              value={lineDesc}
              onChange={(e) => setLineDesc(e.target.value)}
              style={inp}
            />
            <input
              placeholder={`Amount (${currency})`}
              value={lineAmt}
              onChange={(e) => setLineAmt(e.target.value)}
              style={inp}
            />
            <button type="button" disabled={busy} onClick={() => void createInvoice()} style={btn}>
              Create
            </button>
          </div>
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              padding: 14,
              display: "grid",
              gap: 8,
            }}
          >
            <strong>Record payment</strong>
            <input
              placeholder={`Amount (${currency})`}
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              style={inp}
            />
            <select
              value={payInvoiceId}
              onChange={(e) => setPayInvoiceId(e.target.value)}
              style={inp}
            >
              <option value="">No invoice allocation</option>
              {invoices
                .filter((i) => i.status !== "paid")
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} · {i.customer_name} · {i.total}
                  </option>
                ))}
            </select>
            <button type="button" disabled={busy} onClick={() => void recordPay()} style={btn}>
              Record payment
            </button>
          </div>
        </div>

        <h2 style={{ fontSize: 16 }}>Invoices</h2>
        <div style={{ display: "grid", gap: 8, marginBottom: 20 }}>
          {invoices.map((i) => (
            <div key={i.id} style={row}>
              <div>
                <strong>
                  {i.number} · {i.customer_name}
                </strong>
                <div style={{ fontSize: 12, color: C.muted }}>
                  {i.currency} {Number(i.total).toLocaleString()} · paid{" "}
                  {Number(i.amount_paid).toLocaleString()} · {i.status}
                </div>
              </div>
            </div>
          ))}
          {!invoices.length && <p style={{ color: C.muted }}>No invoices.</p>}
        </div>

        <h2 style={{ fontSize: 16 }}>Payments</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {payments.map((p) => (
            <div key={p.id} style={row}>
              <div>
                <strong>
                  {p.currency} {Number(p.amount).toLocaleString()}
                </strong>
                <div style={{ fontSize: 12, color: C.muted }}>
                  {p.customer_name || "—"} · {p.method}
                  {p.reference ? ` · ${p.reference}` : ""}
                </div>
              </div>
            </div>
          ))}
          {!payments.length && <p style={{ color: C.muted }}>No payments.</p>}
        </div>
      </div>
    </div>
  );
}

const inp: Record<string, string | number> = {
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(26,31,24,0.12)",
  font: "inherit",
};
const btn: Record<string, string | number> = {
  background: "#c8e86a",
  border: "none",
  borderRadius: 999,
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer",
  justifySelf: "start",
};
const row: Record<string, string | number> = {
  background: "#fff",
  border: "1px solid rgba(26,31,24,0.08)",
  borderRadius: 12,
  padding: 12,
};
