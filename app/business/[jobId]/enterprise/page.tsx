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

type Lead = {
  id: string;
  title: string;
  stage: string;
  value: number;
  currency: string;
  bos_contacts?: {
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
  } | null;
};

export default function CrmProPage() {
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

  const [byStage, setByStage] = useState<Record<string, Lead[]>>({});
  const [openValue, setOpenValue] = useState(0);
  const [weighted, setWeighted] = useState(0);
  const [activityCount, setActivityCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string>("");
  const [note, setNote] = useState("");
  const [acts, setActs] = useState<
    { id: string; kind: string; subject: string; body: string | null; occurred_at: string }[]
  >([]);

  const load = useCallback(async () => {
    if (!access || !jobId) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/business/enterprise/crm-pro/pipeline?${qs}`
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Pipeline failed");
      setByStage(j.byStage || {});
      setOpenValue(Number(j.openValue) || 0);
      setWeighted(Number(j.weightedPipeline) || 0);
      setActivityCount(Number(j.activityCount) || 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadActs(leadId: string) {
    setSelected(leadId);
    try {
      const res = await fetch(
        `/api/business/enterprise/crm-pro/activities?${qs}&leadId=${encodeURIComponent(leadId)}`
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Activities failed");
      setActs(j.activities || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function addNote() {
    if (!selected || !note.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/business/enterprise/crm-pro/activities?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            access,
            jobId,
            leadId: selected,
            kind: "note",
            subject: note.slice(0, 80),
            body: note,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not save");
      setNote("");
      await loadActs(selected);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function convert(leadId: string, stage: "won" | "lost") {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/business/enterprise/crm-pro/convert?${qs}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ access, jobId, leadId, stage }),
        }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Convert failed");
      await load();
      if (selected === leadId) await loadActs(leadId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const stages = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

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
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <a
          href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
          style={{ color: C.muted, textDecoration: "none", fontSize: 14 }}
        >
          ← Enterprise
        </a>
        <h1 style={{ margin: "12px 0 4px", fontSize: 26, fontWeight: 700 }}>
          CRM Pro
        </h1>
        <p style={{ margin: "0 0 12px", color: C.muted, fontSize: 14 }}>
          Pipeline value, convert, and activity timeline. Requires CRM Pro
          entitlement.
        </p>
        <div style={{ display: "flex", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
          <Stat label="Open value" value={String(openValue)} />
          <Stat label="Weighted" value={String(weighted)} />
          <Stat label="Activities" value={String(activityCount)} />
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
            gridTemplateColumns: "repeat(auto-fill,minmax(140px,1fr))",
            gap: 10,
            marginBottom: 20,
          }}
        >
          {stages.map((s) => (
            <div
              key={s}
              style={{
                background: C.card,
                border: `1px solid ${C.line}`,
                borderRadius: 12,
                padding: 10,
                minHeight: 120,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  color: C.muted,
                  marginBottom: 8,
                }}
              >
                {s}
              </div>
              {(byStage[s] || []).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => void loadActs(l.id)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    background: selected === l.id ? C.accent : "#f4f6f1",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 8px",
                    marginBottom: 6,
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{l.title}</div>
                  <div style={{ color: C.muted }}>
                    {l.currency} {Number(l.value || 0).toLocaleString()}
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>

        {selected && (
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              padding: 16,
            }}
          >
            <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              <button type="button" disabled={busy} onClick={() => void convert(selected, "won")} style={btnDark}>
                Convert won
              </button>
              <button type="button" disabled={busy} onClick={() => void convert(selected, "lost")} style={btnGhost}>
                Mark lost
              </button>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add note / call log…"
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: `1px solid ${C.line}`,
                  font: "inherit",
                }}
              />
              <button type="button" disabled={busy} onClick={() => void addNote()} style={btnDark}>
                Save
              </button>
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {acts.map((a) => (
                <div key={a.id} style={{ fontSize: 13, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
                  <strong>
                    {a.kind} · {a.subject}
                  </strong>
                  <div style={{ color: C.muted, fontSize: 12 }}>
                    {new Date(a.occurred_at).toLocaleString()}
                  </div>
                  {a.body && <p style={{ margin: "4px 0 0" }}>{a.body}</p>}
                </div>
              ))}
              {!acts.length && (
                <p style={{ color: C.muted, fontSize: 13 }}>No activities yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 12,
        padding: "10px 14px",
        border: "1px solid rgba(26,31,24,0.08)",
      }}
    >
      <div style={{ fontSize: 11, color: "#5c6658", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

const btnDark: Record<string, string | number> = {
  background: "#1a1f18",
  color: "#fff",
  border: "none",
  borderRadius: 999,
  padding: "8px 14px",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
};
const btnGhost: Record<string, string | number> = {
  background: "#fff",
  border: "1px solid rgba(26,31,24,0.12)",
  borderRadius: 999,
  padding: "8px 14px",
  fontWeight: 600,
  fontSize: 12,
  cursor: "pointer",
};
