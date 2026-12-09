"use client";

/**
 * Business OS workspace — sales overview, CRM pipeline, tasks, activity.
 * Auth: dashboard access token · URL: /business/[jobId]?access=TOKEN
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

type Lead = {
  id: string;
  title: string;
  stage: string;
  source?: string;
  value?: number;
  currency?: string;
  notes?: string;
  score?: number;
  score_band?: string;
  created_at?: string;
  bos_contacts?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
  } | null;
};

type Task = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_at?: string | null;
  created_at?: string;
};

type Activity = {
  id: string;
  event_name: string;
  source?: string;
  payload?: Record<string, unknown>;
  created_at?: string;
};

type Snapshot = {
  leadCount: number;
  openTasks: number;
  highScoreLeads: number;
  pipelineValue: number;
  byStage: Record<string, number>;
};

type Workspace = {
  tenantId: string;
  jobId: string | null;
  role: string;
  industry: string;
  modules: string[];
  email: string;
};

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

const page: React.CSSProperties = {
  minHeight: "100dvh",
  background: "#0c0f14",
  color: "#f4f1ea",
  fontFamily: "system-ui, sans-serif",
};
const btnPrimary: React.CSSProperties = {
  padding: "10px 16px",
  borderRadius: 10,
  border: "none",
  background: "#c4a574",
  color: "#0c0f14",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: 13,
};
const btnSecondary: React.CSSProperties = {
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.15)",
  background: "transparent",
  color: "#f4f1ea",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 13,
  textDecoration: "none",
};
const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#161a22",
  color: "#f4f1ea",
  fontSize: 14,
};
const card: React.CSSProperties = {
  background: "#161a22",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 14,
  padding: 16,
  marginBottom: 10,
};

function bandColor(band?: string) {
  if (band === "high") return "#34d399";
  if (band === "medium") return "#fbbf24";
  return "#9ca3af";
}

function eventLabel(name: string) {
  const map: Record<string, string> = {
    "enquiry.received": "Website enquiry captured",
    "lead.created": "Lead created",
    "lead.stage_changed": "Lead stage updated",
    "automation.follow_up_ensured": "Follow-up automation ran",
  };
  return map[name] || name;
}

export default function BusinessOsPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");

  const [ws, setWs] = useState<Workspace | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "leads" | "tasks" | "activity">(
    "overview"
  );
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    return p.toString();
  }, [access, jobId]);

  const load = useCallback(async () => {
    if (!access || !jobId) {
      setError(
        "Missing access token or site id. Open this page from your dashboard link."
      );
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await fetch("/api/business/workspace", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId }),
      });

      const wRes = await fetch(`/api/business/workspace?${qs}`);
      const wJson = await wRes.json();
      if (!wRes.ok) throw new Error(wJson.error || "Workspace failed");
      setWs(wJson);

      const [lRes, tRes, aRes] = await Promise.all([
        fetch(`/api/business/crm/leads?${qs}`),
        fetch(`/api/business/crm/tasks?${qs}`),
        fetch(`/api/business/crm/activity?${qs}`),
      ]);
      const lJson = await lRes.json();
      const tJson = await tRes.json();
      const aJson = await aRes.json().catch(() => ({}));
      if (!lRes.ok) throw new Error(lJson.error || "Leads failed");
      if (!tRes.ok) throw new Error(tJson.error || "Tasks failed");
      setLeads(Array.isArray(lJson.data) ? lJson.data : []);
      setTasks(Array.isArray(tJson.data) ? tJson.data : []);
      if (aRes.ok) {
        setActivity(Array.isArray(aJson.activity) ? aJson.activity : []);
        setSnapshot(aJson.snapshot || null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addLead() {
    if (newTitle.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/business/crm/leads?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, title: newTitle.trim() }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Create failed");
      setNewTitle("");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function addTask() {
    if (newTitle.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/business/crm/tasks?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, title: newTitle.trim() }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Create failed");
      setNewTitle("");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function setStage(leadId: string, stage: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/business/crm/leads?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, leadId, stage }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Update failed");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const openTasks = tasks.filter(
    (t) => t.status === "open" || t.status === "in_progress"
  );

  return (
    <div style={page}>
      <header
        style={{
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <p style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>Business OS</p>
          <h1 style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 700 }}>
            {ws?.email ? "Sales & CRM" : "Workspace"}
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.65 }}>
            Site {jobId.slice(0, 10)}
            {ws?.industry ? ` · ${ws.industry}` : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => load()}
            style={btnSecondary}
            disabled={loading || busy}
          >
            Refresh
          </button>
          <a
            href={`/dashboard?access=${encodeURIComponent(access)}`}
            style={btnSecondary}
          >
            Dashboard
          </a>
          <a
            href={`/preview-simple/${jobId}?access=${encodeURIComponent(access)}`}
            style={btnSecondary}
          >
            Site preview
          </a>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "24px 16px 64px" }}>
        {error && (
          <div
            style={{
              background: "rgba(239,68,68,0.12)",
              border: "1px solid rgba(239,68,68,0.35)",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 20,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <p style={{ opacity: 0.6 }}>Loading workspace…</p>
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
              {(
                [
                  ["overview", "Overview"],
                  ["leads", `Pipeline (${leads.length})`],
                  ["tasks", `Tasks (${openTasks.length})`],
                  ["activity", `Activity (${activity.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  style={{
                    ...btnSecondary,
                    background: tab === id ? "#c4a574" : "transparent",
                    color: tab === id ? "#0c0f14" : "#f4f1ea",
                    borderColor:
                      tab === id ? "#c4a574" : "rgba(255,255,255,0.15)",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
                    gap: 12,
                    marginBottom: 20,
                  }}
                >
                  {[
                    {
                      label: "Leads",
                      value: snapshot?.leadCount ?? leads.length,
                    },
                    {
                      label: "Open tasks",
                      value: snapshot?.openTasks ?? openTasks.length,
                    },
                    {
                      label: "Hot leads",
                      value: snapshot?.highScoreLeads ?? 0,
                    },
                    {
                      label: "Pipeline ₦",
                      value: Math.round(snapshot?.pipelineValue ?? 0),
                    },
                  ].map((m) => (
                    <div key={m.label} style={card}>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          opacity: 0.55,
                        }}
                      >
                        {m.label}
                      </p>
                      <p
                        style={{
                          margin: "6px 0 0",
                          fontSize: 22,
                          fontWeight: 700,
                        }}
                      >
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>

                <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>
                  Pipeline by stage
                </h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
                  {STAGES.map((st) => (
                    <span
                      key={st}
                      style={{
                        fontSize: 12,
                        padding: "6px 10px",
                        borderRadius: 999,
                        background: "rgba(196,165,116,0.12)",
                        border: "1px solid rgba(196,165,116,0.25)",
                      }}
                    >
                      {st}:{" "}
                      {(snapshot?.byStage && snapshot.byStage[st]) ||
                        leads.filter((l) => l.stage === st).length}
                    </span>
                  ))}
                </div>

                <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>
                  Needs attention
                </h2>
                {leads
                  .filter(
                    (l) =>
                      (l.score_band === "high" || (l.score || 0) >= 70) &&
                      l.stage !== "won" &&
                      l.stage !== "lost"
                  )
                  .slice(0, 5)
                  .map((l) => (
                    <div key={l.id} style={card}>
                      <strong>{l.title}</strong>
                      <p style={{ margin: "6px 0 0", fontSize: 13, opacity: 0.7 }}>
                        Score {l.score ?? "—"} · {l.stage}
                      </p>
                    </div>
                  ))}
                {!leads.some(
                  (l) => l.score_band === "high" || (l.score || 0) >= 70
                ) && (
                  <p style={{ opacity: 0.5, fontSize: 14 }}>
                    No high-priority enquiries yet. Website contact forms land
                    here automatically.
                  </p>
                )}
              </>
            )}

            {(tab === "leads" || tab === "tasks") && (
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    tab === "leads" ? "New lead title…" : "New task…"
                  }
                  style={inputStyle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (tab === "leads") void addLead();
                      else void addTask();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy || newTitle.trim().length < 2}
                  onClick={() =>
                    tab === "leads" ? void addLead() : void addTask()
                  }
                  style={btnPrimary}
                >
                  Add
                </button>
              </div>
            )}

            {tab === "leads" &&
              leads.map((l) => {
                const c = l.bos_contacts;
                const contact =
                  [c?.first_name, c?.last_name].filter(Boolean).join(" ") ||
                  c?.email ||
                  c?.phone ||
                  "";
                return (
                  <div key={l.id} style={card}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <strong style={{ fontSize: 15 }}>{l.title}</strong>
                      <span
                        style={{
                          fontSize: 12,
                          color: bandColor(l.score_band),
                          fontWeight: 600,
                        }}
                      >
                        {typeof l.score === "number"
                          ? `Score ${l.score}`
                          : ""}
                        {l.score_band ? ` · ${l.score_band}` : ""}
                      </span>
                    </div>
                    {contact && (
                      <p
                        style={{
                          margin: "8px 0 0",
                          fontSize: 13,
                          opacity: 0.75,
                        }}
                      >
                        {contact}
                        {c?.email ? ` · ${c.email}` : ""}
                        {c?.phone ? ` · ${c.phone}` : ""}
                      </p>
                    )}
                    {l.notes && (
                      <p
                        style={{
                          margin: "8px 0 0",
                          fontSize: 12,
                          opacity: 0.55,
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {l.notes.slice(0, 280)}
                      </p>
                    )}
                    <div
                      style={{
                        marginTop: 12,
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 6,
                      }}
                    >
                      {STAGES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => void setStage(l.id, st)}
                          style={{
                            ...btnSecondary,
                            padding: "6px 10px",
                            fontSize: 11,
                            background:
                              l.stage === st ? "#c4a574" : "transparent",
                            color: l.stage === st ? "#0c0f14" : "#f4f1ea",
                            borderColor:
                              l.stage === st
                                ? "#c4a574"
                                : "rgba(255,255,255,0.12)",
                          }}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

            {tab === "tasks" &&
              tasks.map((t) => (
                <div key={t.id} style={card}>
                  <strong>{t.title}</strong>
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: 13,
                      opacity: 0.65,
                    }}
                  >
                    {t.status} · {t.priority}
                    {t.due_at
                      ? ` · due ${new Date(t.due_at).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
              ))}

            {tab === "activity" && (
              <>
                <p
                  style={{
                    fontSize: 13,
                    opacity: 0.6,
                    marginBottom: 16,
                    lineHeight: 1.45,
                  }}
                >
                  Recorded events from website enquiries, stage changes, and
                  automations. This is your audit trail for this site.
                </p>
                {activity.length === 0 && (
                  <p style={{ opacity: 0.5 }}>No activity recorded yet.</p>
                )}
                {activity.map((a) => (
                  <div key={a.id} style={card}>
                    <strong style={{ fontSize: 14 }}>
                      {eventLabel(a.event_name)}
                    </strong>
                    <p
                      style={{
                        margin: "6px 0 0",
                        fontSize: 12,
                        opacity: 0.55,
                      }}
                    >
                      {a.source || "system"}
                      {a.created_at
                        ? ` · ${new Date(a.created_at).toLocaleString()}`
                        : ""}
                    </p>
                    {a.payload &&
                    (a.payload.score != null || a.payload.band) ? (
                        <p
                          style={{
                            margin: "6px 0 0",
                            fontSize: 12,
                            color: bandColor(String(a.payload.band || "")),
                          }}
                        >
                          Score {String(a.payload.score ?? "—")}
                          {a.payload.band
                            ? ` (${String(a.payload.band)})`
                            : ""}
                        </p>
                      ) : null}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
