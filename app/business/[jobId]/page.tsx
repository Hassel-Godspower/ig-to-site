"use client";

/**
 * Minimal Business OS workspace — CRM leads + tasks for one gòke site.
 * Auth: same dashboard access token as /api/dashboard/sites
 * URL: /business/[jobId]?access=TOKEN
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

type Workspace = {
  tenantId: string;
  jobId: string | null;
  role: string;
  industry: string;
  modules: string[];
  email: string;
};

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

export default function BusinessOsPage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const access = String(search.get("access") || "");

  const [ws, setWs] = useState<Workspace | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"leads" | "tasks">("leads");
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
      setError("Missing access token or site id. Open this page from your dashboard link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Ensure workspace exists
      await fetch("/api/business/workspace", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId }),
      });

      const wRes = await fetch(`/api/business/workspace?${qs}`);
      const wJson = await wRes.json();
      if (!wRes.ok) throw new Error(wJson.error || "Workspace failed");
      setWs(wJson);

      const [lRes, tRes] = await Promise.all([
        fetch(`/api/business/crm/leads?${qs}`),
        fetch(`/api/business/crm/tasks?${qs}`),
      ]);
      const lJson = await lRes.json();
      const tJson = await tRes.json();
      if (!lRes.ok) throw new Error(lJson.error || "Leads failed");
      if (!tRes.ok) throw new Error(tJson.error || "Tasks failed");
      setLeads(Array.isArray(lJson.data) ? lJson.data : []);
      setTasks(Array.isArray(tJson.data) ? tJson.data : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [access, jobId, qs]);

  useEffect(() => {
    load();
  }, [load]);

  async function addLead() {
    const title = newTitle.trim();
    if (title.length < 2) return;
    setBusy(true);
    try {
      const res = await fetch("/api/business/crm/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, title, source: "manual" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Create failed");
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
      const res = await fetch("/api/business/crm/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, leadId, stage }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function addTask() {
    const title = newTitle.trim();
    if (title.length < 2) return;
    setBusy(true);
    try {
      const res = await fetch("/api/business/crm/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, title, priority: "normal" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Create failed");
      setNewTitle("");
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
        minHeight: "100vh",
        background: "#0c0f14",
        color: "#f4f1ea",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <header
        style={{
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ fontSize: 13, opacity: 0.6, letterSpacing: 0.04 }}>
            gòke Business OS
          </div>
          <h1 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 600 }}>
            {ws?.industry ? `${ws.industry.replace(/_/g, " ")} workspace` : "Workspace"}
          </h1>
          <div style={{ fontSize: 13, opacity: 0.55, marginTop: 4 }}>
            Site <code style={{ opacity: 0.9 }}>{jobId}</code>
            {ws?.email ? ` · ${ws.email}` : ""}
            {ws?.role ? ` · ${ws.role}` : ""}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => load()}
            style={btnSecondary}
            disabled={loading || busy}
          >
            Refresh
          </button>
          <a href={`/preview-simple/${jobId}?access=${encodeURIComponent(access)}`} style={btnSecondary}>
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
            <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
              {(["leads", "tasks"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  style={{
                    ...btnSecondary,
                    background: tab === t ? "#c4a574" : "transparent",
                    color: tab === t ? "#0c0f14" : "#f4f1ea",
                    borderColor: tab === t ? "#c4a574" : "rgba(255,255,255,0.15)",
                  }}
                >
                  {t === "leads" ? `Leads (${leads.length})` : `Tasks (${tasks.length})`}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={tab === "leads" ? "New lead title…" : "New task…"}
                style={inputStyle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (tab === "leads") addLead();
                    else addTask();
                  }
                }}
              />
              <button
                type="button"
                disabled={busy || newTitle.trim().length < 2}
                onClick={() => (tab === "leads" ? addLead() : addTask())}
                style={btnPrimary}
              >
                Add
              </button>
            </div>

            {tab === "leads" && (
              <div style={{ display: "grid", gap: 12 }}>
                {leads.length === 0 && (
                  <p style={{ opacity: 0.5, fontSize: 14 }}>
                    No leads yet. Website enquiries and manual adds appear here.
                  </p>
                )}
                {leads.map((lead) => {
                  const c = lead.bos_contacts;
                  const contactLabel = c
                    ? [c.first_name, c.last_name].filter(Boolean).join(" ") ||
                      c.email ||
                      c.phone
                    : null;
                  return (
                    <article key={lead.id} style={cardStyle}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{lead.title}</div>
                          <div style={{ fontSize: 13, opacity: 0.55, marginTop: 4 }}>
                            {contactLabel || "No contact"}
                            {lead.source ? ` · ${lead.source}` : ""}
                          </div>
                          {lead.notes && (
                            <p style={{ fontSize: 13, opacity: 0.7, margin: "8px 0 0" }}>
                              {lead.notes.slice(0, 200)}
                            </p>
                          )}
                        </div>
                        <select
                          value={lead.stage}
                          disabled={busy}
                          onChange={(e) => setStage(lead.id, e.target.value)}
                          style={{
                            ...inputStyle,
                            width: "auto",
                            minWidth: 140,
                          }}
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {tab === "tasks" && (
              <div style={{ display: "grid", gap: 12 }}>
                {tasks.length === 0 && (
                  <p style={{ opacity: 0.5, fontSize: 14 }}>
                    No tasks yet. Follow-ups from enquiries show up here.
                  </p>
                )}
                {tasks.map((task) => (
                  <article key={task.id} style={cardStyle}>
                    <div style={{ fontWeight: 600 }}>{task.title}</div>
                    <div style={{ fontSize: 13, opacity: 0.55, marginTop: 4 }}>
                      {task.status} · {task.priority}
                      {task.due_at ? ` · due ${task.due_at.slice(0, 10)}` : ""}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {ws?.modules?.length ? (
              <p style={{ marginTop: 32, fontSize: 12, opacity: 0.4 }}>
                Modules: {ws.modules.join(", ")}
              </p>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}

const btnPrimary: React.CSSProperties = {
  background: "#c4a574",
  color: "#0c0f14",
  border: "none",
  borderRadius: 10,
  padding: "10px 16px",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 14,
};

const btnSecondary: React.CSSProperties = {
  background: "transparent",
  color: "#f4f1ea",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: 10,
  padding: "10px 14px",
  fontWeight: 500,
  cursor: "pointer",
  fontSize: 14,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 10,
  padding: "10px 14px",
  color: "#f4f1ea",
  fontSize: 14,
  outline: "none",
};

const cardStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 14,
  padding: "14px 16px",
};
