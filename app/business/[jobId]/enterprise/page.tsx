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

type Ticket = {
  id: string;
  number: string;
  subject: string;
  status: string;
  priority: string;
  requester_name: string | null;
  requester_email: string | null;
  updated_at: string;
};

type Message = {
  id: string;
  author_type: string;
  author_email: string | null;
  body: string;
  created_at: string;
};

export default function SupportPage() {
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

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [openTotal, setOpenTotal] = useState(0);
  const [urgent, setUrgent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState("");
  const [subject, setSubject] = useState("");
  const [desc, setDesc] = useState("");
  const [reqName, setReqName] = useState("");

  const load = useCallback(async () => {
    if (!access || !jobId) return;
    setError(null);
    try {
      const [tr, sr] = await Promise.all([
        fetch(`/api/business/enterprise/support/tickets?${qs}`),
        fetch(`/api/business/enterprise/support/tickets?${qs}&snapshot=1`),
      ]);
      const tj = await tr.json();
      const sj = await sr.json();
      if (!tr.ok) throw new Error(tj.error || "Failed to load tickets");
      if (!sr.ok) throw new Error(sj.error || "Failed to load snapshot");
      setTickets(tj.tickets || []);
      setOpenTotal(Number(sj.openTotal) || 0);
      setUrgent(Number(sj.counts?.urgent) || 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openTicket(id: string) {
    setSelected(id);
    try {
      const res = await fetch(
        `/api/business/enterprise/support/tickets?${qs}&ticketId=${encodeURIComponent(id)}`
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Load failed");
      setMessages(j.messages || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/support/tickets?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            subject,
            description: desc || undefined,
            requesterName: reqName || undefined,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Create failed");
      setSubject("");
      setDesc("");
      setReqName("");
      await load();
      if (j.ticket?.id) await openTicket(j.ticket.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/business/enterprise/support/tickets?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            action: "add_message",
            ticketId: selected,
            body: reply,
            authorType: "agent",
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Reply failed");
      setReply("");
      await openTicket(selected);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: string) {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/business/enterprise/support/tickets?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            action: "set_status",
            ticketId: selected,
            status,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Status update failed");
      await openTicket(selected);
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
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <a
          href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
          style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
        >
          ← Enterprise
        </a>
        <h1 style={{ margin: "12px 0 4px", fontSize: 26, fontWeight: 700 }}>
          Support
        </h1>
        <p style={{ margin: "0 0 14px", color: C.muted, fontSize: 14 }}>
          Ticket queue for customer requests. Not included in site ZIP.
        </p>

        <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
          <Pill label="Open" value={String(openTotal)} />
          <Pill label="Urgent" value={String(urgent)} />
        </div>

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
            gridTemplateColumns: "1fr 1.2fr",
            gap: 14,
          }}
        >
          <div>
            <div
              style={{
                background: C.card,
                border: `1px solid ${C.line}`,
                borderRadius: 14,
                padding: 14,
                marginBottom: 12,
                display: "grid",
                gap: 8,
              }}
            >
              <strong style={{ fontSize: 14 }}>New ticket</strong>
              <input
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                style={inp}
              />
              <input
                placeholder="Requester name"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                style={inp}
              />
              <textarea
                placeholder="Description"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                rows={3}
                style={{ ...inp, resize: "vertical" }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void create()}
                style={btn}
              >
                Create ticket
              </button>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void openTicket(t.id)}
                  style={{
                    textAlign: "left",
                    background: selected === t.id ? C.accent : C.card,
                    border: `1px solid ${C.line}`,
                    borderRadius: 12,
                    padding: 12,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13 }}>
                    {t.number} · {t.subject}
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
                    {t.status} · {t.priority}
                    {t.requester_name ? ` · ${t.requester_name}` : ""}
                  </div>
                </button>
              ))}
              {!tickets.length && (
                <p style={{ color: C.muted, fontSize: 13 }}>No tickets yet.</p>
              )}
            </div>
          </div>

          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              padding: 16,
              minHeight: 320,
            }}
          >
            {!selected ? (
              <p style={{ color: C.muted }}>Select a ticket</p>
            ) : (
              <>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 12,
                  }}
                >
                  {["in_progress", "pending", "resolved", "closed"].map(
                    (s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(s)}
                        style={chip}
                      >
                        {s.replace("_", " ")}
                      </button>
                    )
                  )}
                </div>
                <div
                  style={{
                    display: "grid",
                    gap: 10,
                    maxHeight: 360,
                    overflow: "auto",
                    marginBottom: 12,
                  }}
                >
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        background: "#f4f6f1",
                        borderRadius: 10,
                        padding: 10,
                        fontSize: 13,
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 11, color: C.muted }}>
                        {m.author_type}
                        {m.author_email ? ` · ${m.author_email}` : ""} ·{" "}
                        {new Date(m.created_at).toLocaleString()}
                      </div>
                      <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap" }}>
                        {m.body}
                      </p>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Agent reply…"
                    style={{ ...inp, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendReply()}
                    style={btn}
                  >
                    Send
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <style>{`
        @media (max-width: 720px) {
          div[style*="grid-template-columns: 1fr 1.2fr"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

function Pill({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 12,
        padding: "10px 14px",
        border: "1px solid rgba(26,31,24,0.08)",
      }}
    >
      <div style={{ fontSize: 11, color: "#5c6658", fontWeight: 700 }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

const inp: Record<string, string | number> = {
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(26,31,24,0.12)",
  font: "inherit",
  width: "100%",
  boxSizing: "border-box",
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
const chip: Record<string, string | number> = {
  background: "#fff",
  border: "1px solid rgba(26,31,24,0.12)",
  borderRadius: 999,
  padding: "6px 12px",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};
