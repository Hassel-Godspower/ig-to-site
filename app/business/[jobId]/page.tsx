"use client";

/**
 * Business OS — owner CRM / sales dashboard
 * UX cues: soft sidebar, Needs-you queue, pipeline board, funnel metrics
 * Auth: /business/[jobId]?access=TOKEN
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
  description?: string | null;
  due_at?: string | null;
  created_at?: string;
  related_lead_id?: string | null;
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

type NavId = "home" | "pipeline" | "tasks" | "activity";

const STAGES = [
  { id: "new", label: "New" },
  { id: "qualified", label: "Qualified" },
  { id: "proposal", label: "Proposal" },
  { id: "negotiation", label: "Talking" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
] as const;

/* ─── design tokens (soft “office” feel) ─── */
const C = {
  bg: "#f4f6f1",
  panel: "#eef1ea",
  card: "#ffffff",
  ink: "#1a1f18",
  muted: "#5c6658",
  line: "rgba(26,31,24,0.08)",
  accent: "#c8e86a",
  accentInk: "#1a1f18",
  accentSoft: "#e8f5b8",
  warn: "#f59e0b",
  hot: "#059669",
  side: "#e8ece3",
  sideActive: "#dfe8c8",
};

function contactLabel(l: Lead) {
  const c = l.bos_contacts;
  if (!c) return "";
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  return name || c.email || c.phone || "";
}

function firstNameFromEmail(email?: string) {
  if (!email) return "there";
  const local = email.split("@")[0] || "there";
  return local.charAt(0).toUpperCase() + local.slice(1).split(/[._]/)[0];
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function bandColor(band?: string) {
  if (band === "high") return C.hot;
  if (band === "medium") return C.warn;
  return C.muted;
}

function eventLabel(name: string) {
  const map: Record<string, string> = {
    "enquiry.received": "Website enquiry captured",
    "lead.created": "Lead created",
    "lead.stage_changed": "Stage updated",
    "task.status_changed": "Task completed",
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
  const [nav, setNav] = useState<NavId>("home");
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (access) p.set("access", access);
    if (jobId) p.set("jobId", jobId);
    return p.toString();
  }, [access, jobId]);

  const load = useCallback(async () => {
    if (!access || !jobId) {
      setError("Open this page from your dashboard access link.");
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

  async function completeTask(taskId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/business/crm/tasks?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, taskId, status: "done" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not complete task");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function reopenTask(taskId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/business/crm/tasks?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access, jobId, taskId, status: "open" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not reopen task");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function waLink(phone?: string, text?: string) {
    if (!phone) return null;
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7) return null;
    const q = text ? `?text=${encodeURIComponent(text)}` : "";
    return `https://wa.me/${digits}${q}`;
  }

    const openTasks = tasks.filter(
    (t) => t.status === "open" || t.status === "in_progress"
  );

  const needsYou = useMemo(() => {
    const items: {
      id: string;
      kind: "lead" | "task";
      title: string;
      sub: string;
      leadId?: string;
      taskId?: string;
      score?: number;
      band?: string;
      email?: string;
      phone?: string;
    }[] = [];

    for (const l of leads) {
      if (l.stage === "won" || l.stage === "lost") continue;
      const hot = l.score_band === "high" || (l.score || 0) >= 55;
      const isNew = l.stage === "new" || l.stage === "qualified";
      if (hot || isNew) {
        items.push({
          id: "lead-" + l.id,
          kind: "lead",
          title: l.title,
          sub:
            contactLabel(l) ||
            (typeof l.score === "number" ? `Score ${l.score}` : "Follow up"),
          leadId: l.id,
          score: l.score,
          band: l.score_band,
          email: l.bos_contacts?.email || undefined,
          phone: l.bos_contacts?.phone || undefined,
        });
      }
    }
    for (const t of openTasks) {
      if (t.priority === "high" || t.priority === "urgent") {
        items.push({
          id: "task-" + t.id,
          kind: "task",
          title: t.title,
          sub: `${t.priority} task`,
          taskId: t.id,
        });
      }
    }
    // dedupe-ish by title, cap
    return items.slice(0, 8);
  }, [leads, openTasks]);

  const name = firstNameFromEmail(ws?.email);
  const needsCount = needsYou.length;

  const navItems: { id: NavId; label: string; badge?: number }[] = [
    { id: "home", label: "Home" },
    {
      id: "pipeline",
      label: "Pipeline",
      badge: leads.filter((l) => l.stage !== "won" && l.stage !== "lost").length,
    },
    { id: "tasks", label: "Tasks", badge: openTasks.length || undefined },
    {
      id: "activity",
      label: "Activity",
      badge: activity.length ? undefined : undefined,
    },
  ];

  function NavButton({ id, label, badge }: { id: NavId; label: string; badge?: number }) {
    const active = nav === id;
    return (
      <button
        type="button"
        onClick={() => {
          setNav(id);
          setMobileNav(false);
        }}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          textAlign: "left",
          padding: "11px 14px",
          borderRadius: 12,
          border: "none",
          cursor: "pointer",
          background: active ? C.sideActive : "transparent",
          color: C.ink,
          fontWeight: active ? 700 : 500,
          fontSize: 14,
        }}
      >
        <span>{label}</span>
        {badge != null && badge > 0 && (
          <span
            style={{
              background: C.accent,
              color: C.accentInk,
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 999,
            }}
          >
            {badge}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: C.bg,
        color: C.ink,
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        display: "flex",
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: 240,
          flexShrink: 0,
          background: C.side,
          borderRight: `1px solid ${C.line}`,
          padding: "20px 12px",
          display: mobileNav ? "flex" : undefined,
          flexDirection: "column",
          position: "sticky",
          top: 0,
          height: "100dvh",
          zIndex: 20,
          ...(typeof window !== "undefined" && window.innerWidth < 820
            ? {
                position: "fixed" as const,
                left: mobileNav ? 0 : -260,
                transition: "left 0.2s",
              }
            : {}),
        }}
        className="bos-side"
      >
        <div style={{ padding: "4px 10px 18px" }}>
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.04em",
              opacity: 0.5,
              textTransform: "uppercase",
            }}
          >
            gòke · Business OS
          </p>
          <p style={{ margin: "8px 0 0", fontWeight: 700, fontSize: 15 }}>
            {ws?.email?.split("@")[0] || "Your business"}
          </p>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: C.muted }}>
            {ws?.industry || "general"} · site {jobId.slice(0, 8)}
          </p>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          {navItems.map((n) => (
            <NavButton key={n.id} {...n} />
          ))}
        </nav>

        <div style={{ padding: 10, borderTop: `1px solid ${C.line}`, marginTop: 12 }}>
          <a
            href={`/dashboard?access=${encodeURIComponent(access)}`}
            style={{
              display: "block",
              fontSize: 13,
              color: C.muted,
              textDecoration: "none",
              marginBottom: 8,
            }}
          >
            ← All sites
          </a>
          <a
            href={`/preview-simple/${jobId}?access=${encodeURIComponent(access)}`}
            style={{
              display: "block",
              fontSize: 13,
              color: C.muted,
              textDecoration: "none",
            }}
          >
            Open site preview
          </a>
          <button
            type="button"
            onClick={() => load()}
            style={{
              marginTop: 12,
              width: "100%",
              padding: "10px",
              borderRadius: 10,
              border: `1px solid ${C.line}`,
              background: C.card,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Refresh data
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, minWidth: 0, display: "0 20px 48px" }}>
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "16px 0",
            borderBottom: `1px solid ${C.line}`,
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            onClick={() => setMobileNav((v) => !v)}
            style={{
              display: "none",
              border: `1px solid ${C.line}`,
              background: C.card,
              borderRadius: 10,
              padding: "8px 12px",
              cursor: "pointer",
            }}
            className="bos-menu-btn"
          >
            Menu
          </button>
          <div
            style={{
              flex: 1,
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 14,
              padding: "12px 16px",
              fontSize: 14,
              color: C.muted,
            }}
          >
            Ask gòke — what do you need done?
            <span style={{ opacity: 0.55 }}> (coming soon)</span>
          </div>
        </div>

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
          <p style={{ color: C.muted }}>Loading workspace…</p>
        ) : (
          <>
            {/* HOME */}
            {nav === "home" && (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0,1.4fr) minmax(220px,0.7fr)",
                    gap: 16,
                    marginBottom: 20,
                  }}
                  className="bos-hero"
                >
                  <div
                    style={{
                      background: "#d4c4f0",
                      borderRadius: 20,
                      padding: "24px 24px 20px",
                      position: "relative",
                      overflow: "hidden",
                    }}
                  >
                    <h1
                      style={{
                        margin: 0,
                        fontSize: 28,
                        fontWeight: 700,
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {greeting()}, {name}
                    </h1>
                    <p
                      style={{
                        margin: "10px 0 0",
                        fontSize: 15,
                        color: C.ink,
                        opacity: 0.85,
                        lineHeight: 1.45,
                        maxWidth: 420,
                      }}
                    >
                      {needsCount > 0
                        ? `${needsCount} thing${needsCount === 1 ? "" : "s"} need you today. Start with what needs you.`
                        : "You’re clear for now. New website enquiries will show up here."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById("needs-you");
                        el?.scrollIntoView({ behavior: "smooth" });
                      }}
                      style={{
                        marginTop: 16,
                        background: C.ink,
                        color: "#fff",
                        border: "none",
                        borderRadius: 999,
                        padding: "10px 18px",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      Start with what needs you ↓
                    </button>
                  </div>

                  <div
                    style={{
                      background: C.accent,
                      borderRadius: 20,
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, opacity: 0.7 }}>
                      Open pipeline
                    </p>
                    <p style={{ margin: "6px 0 0", fontSize: 32, fontWeight: 800 }}>
                      {snapshot?.leadCount ?? leads.length}
                    </p>
                    <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.75 }}>
                      {snapshot?.highScoreLeads ?? 0} hot ·{" "}
                      {snapshot?.openTasks ?? openTasks.length} open tasks
                    </p>
                    <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 600 }}>
                      ₦{Math.round(snapshot?.pipelineValue ?? 0).toLocaleString()}
                      <span style={{ fontWeight: 500, opacity: 0.7 }}> value</span>
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0,1.2fr) minmax(240px,0.8fr)",
                    gap: 16,
                  }}
                  className="bos-home-grid"
                >
                  {/* Needs you */}
                  <div id="needs-you">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 10,
                      }}
                    >
                      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                        Needs you{" "}
                        <span
                          style={{
                            background: C.accent,
                            borderRadius: 999,
                            padding: "2px 8px",
                            fontSize: 12,
                            marginLeft: 4,
                          }}
                        >
                          {needsCount}
                        </span>
                      </h2>
                      <span
                        style={{
                          fontSize: 12,
                          color: C.muted,
                          background: C.card,
                          border: `1px solid ${C.line}`,
                          borderRadius: 999,
                          padding: "4px 10px",
                        }}
                      >
                        One at a time
                      </span>
                    </div>

                    {needsYou.length === 0 && (
                      <div
                        style={{
                          background: C.card,
                          borderRadius: 16,
                          border: `1px solid ${C.line}`,
                          padding: 24,
                          color: C.muted,
                          fontSize: 14,
                        }}
                      >
                        Nothing urgent. When someone enquires on your site, it
                        lands here with a score and a follow-up task.
                      </div>
                    )}

                    {needsYou.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          background: C.card,
                          borderRadius: 16,
                          border: `1px solid ${C.line}`,
                          padding: "14px 16px",
                          marginBottom: 10,
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 12,
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: "1 1 180px" }}>
                          <p
                            style={{
                              margin: 0,
                              fontWeight: 600,
                              fontSize: 14,
                              lineHeight: 1.35,
                            }}
                          >
                            {item.title}
                          </p>
                          <p
                            style={{
                              margin: "4px 0 0",
                              fontSize: 12,
                              color: C.muted,
                            }}
                          >
                            {item.sub}
                            {item.band ? (
                              <span style={{ color: bandColor(item.band) }}>
                                {" "}
                                · {item.band}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {item.kind === "lead" && item.leadId && (
                            <>
                              {waLink(item.phone, `Hi, following up from your website enquiry.`) && (
                                <a
                                  href={waLink(item.phone, `Hi, following up from your website enquiry.`)!}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    background: "#25D366",
                                    color: "#fff",
                                    borderRadius: 999,
                                    padding: "8px 14px",
                                    fontWeight: 700,
                                    fontSize: 12,
                                    textDecoration: "none",
                                  }}
                                >
                                  WhatsApp
                                </a>
                              )}
                              {item.email && (
                                <a
                                  href={`mailto:${item.email}?subject=${encodeURIComponent("Following up on your enquiry")}`}
                                  style={{
                                    background: C.card,
                                    border: `1px solid ${C.line}`,
                                    borderRadius: 999,
                                    padding: "8px 14px",
                                    fontWeight: 600,
                                    fontSize: 12,
                                    textDecoration: "none",
                                    color: C.ink,
                                  }}
                                >
                                  Email
                                </a>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void setStage(item.leadId!, "qualified")
                                }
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
                                Qualify
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void setStage(item.leadId!, "won")}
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
                                Mark won
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void setStage(item.leadId!, "lost")
                                }
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: C.muted,
                                  fontSize: 12,
                                  cursor: "pointer",
                                  padding: "8px 6px",
                                }}
                              >
                                Not now
                              </button>
                            </>
                          )}
                          {item.kind === "task" && item.taskId && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void completeTask(item.taskId!)}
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
                              Done
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Funnel / snapshot */}
                  <div>
                    <h2 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700 }}>
                      Your funnel
                    </h2>
                    <div
                      style={{
                        background: C.card,
                        borderRadius: 16,
                        border: `1px solid ${C.line}`,
                        padding: 16,
                      }}
                    >
                      {[
                        {
                          label: "All leads",
                          n: snapshot?.leadCount ?? leads.length,
                          max: Math.max(snapshot?.leadCount ?? leads.length, 1),
                        },
                        {
                          label: "Qualified+",
                          n: leads.filter((l) =>
                            ["qualified", "proposal", "negotiation", "won"].includes(
                              l.stage
                            )
                          ).length,
                          max: Math.max(leads.length, 1),
                        },
                        {
                          label: "Won",
                          n: leads.filter((l) => l.stage === "won").length,
                          max: Math.max(leads.length, 1),
                        },
                        {
                          label: "Open tasks",
                          n: openTasks.length,
                          max: Math.max(tasks.length, 1),
                        },
                      ].map((row) => (
                        <div key={row.label} style={{ marginBottom: 12 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: 13,
                              marginBottom: 4,
                            }}
                          >
                            <span>{row.label}</span>
                            <span style={{ fontWeight: 700 }}>{row.n}</span>
                          </div>
                          <div
                            style={{
                              height: 8,
                              borderRadius: 999,
                              background: C.panel,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${Math.min(
                                  100,
                                  (row.n / row.max) * 100
                                )}%`,
                                background: "#7dd3c0",
                                borderRadius: 999,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                      <p
                        style={{
                          margin: "8px 0 0",
                          fontSize: 12,
                          color: C.muted,
                          lineHeight: 1.4,
                          background: C.panel,
                          borderRadius: 10,
                          padding: "10px 12px",
                        }}
                      >
                        Biggest drop: new → qualified. Move hot enquiries with
                        one tap in Needs you.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* PIPELINE board */}
            {nav === "pipeline" && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    marginBottom: 16,
                    alignItems: "center",
                  }}
                >
                  <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, flex: 1 }}>
                    Pipeline
                  </h1>
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="New lead title…"
                    style={{
                      flex: "1 1 180px",
                      maxWidth: 280,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: `1px solid ${C.line}`,
                      background: C.card,
                      fontSize: 14,
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addLead();
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy || newTitle.trim().length < 2}
                    onClick={() => void addLead()}
                    style={{
                      background: C.accent,
                      border: "none",
                      borderRadius: 12,
                      padding: "10px 16px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + New lead
                  </button>
                </div>
                <p style={{ margin: "0 0 16px", color: C.muted, fontSize: 14 }}>
                  Everything from your website form, from new to won. Move cards
                  with the stage actions.
                </p>

                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    overflowX: "auto",
                    paddingBottom: 12,
                  }}
                >
                  {STAGES.filter((s) => s.id !== "lost").map((stage) => {
                    const col = leads.filter((l) => l.stage === stage.id);
                    return (
                      <div
                        key={stage.id}
                        style={{
                          minWidth: 220,
                          maxWidth: 260,
                          flex: "1 0 220px",
                          background: C.panel,
                          borderRadius: 16,
                          padding: 10,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "6px 8px 10px",
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        >
                          <span>{stage.label}</span>
                          <span
                            style={{
                              background: C.card,
                              borderRadius: 999,
                              padding: "2px 8px",
                              fontSize: 12,
                            }}
                          >
                            {col.length}
                          </span>
                        </div>
                        {col.map((l) => (
                          <div
                            key={l.id}
                            style={{
                              background: C.card,
                              borderRadius: 12,
                              padding: 12,
                              marginBottom: 8,
                              border: `1px solid ${C.line}`,
                            }}
                          >
                            <p
                              style={{
                                margin: 0,
                                fontWeight: 600,
                                fontSize: 13,
                                lineHeight: 1.35,
                              }}
                            >
                              {l.title}
                            </p>
                            <p
                              style={{
                                margin: "6px 0 0",
                                fontSize: 11,
                                color: C.muted,
                              }}
                            >
                              {contactLabel(l) || l.source || "—"}
                              {typeof l.score === "number"
                                ? ` · ${l.score}`
                                : ""}
                            </p>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 4,
                                marginTop: 8,
                              }}
                            >
                              {STAGES.filter((s) => s.id !== l.stage)
                                .slice(0, 3)
                                .map((s) => (
                                  <button
                                    key={s.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void setStage(l.id, s.id)}
                                    style={{
                                      fontSize: 10,
                                      padding: "4px 8px",
                                      borderRadius: 8,
                                      border: `1px solid ${C.line}`,
                                      background: C.panel,
                                      cursor: "pointer",
                                    }}
                                  >
                                    → {s.label}
                                  </button>
                                ))}
                            </div>
                          </div>
                        ))}
                        {col.length === 0 && (
                          <p
                            style={{
                              fontSize: 12,
                              color: C.muted,
                              padding: 8,
                              margin: 0,
                            }}
                          >
                            Empty
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* TASKS */}
            {nav === "tasks" && (
              <>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    marginBottom: 16,
                    alignItems: "center",
                  }}
                >
                  <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, flex: 1 }}>
                    Tasks
                  </h1>
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="New task…"
                    style={{
                      flex: "1 1 180px",
                      maxWidth: 280,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: `1px solid ${C.line}`,
                      background: C.card,
                      fontSize: 14,
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addTask();
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy || newTitle.trim().length < 2}
                    onClick={() => void addTask()}
                    style={{
                      background: C.accent,
                      border: "none",
                      borderRadius: 12,
                      padding: "10px 16px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + Task
                  </button>
                </div>
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      background: C.card,
                      borderRadius: 14,
                      border: `1px solid ${C.line}`,
                      padding: 16,
                      marginBottom: 10,
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 12,
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                      <p style={{ margin: 0, fontWeight: 600 }}>{t.title}</p>
                      <p
                        style={{
                          margin: "6px 0 0",
                          fontSize: 13,
                          color: C.muted,
                        }}
                      >
                        {t.status} · {t.priority}
                        {t.description ? ` · ${t.description.slice(0, 80)}` : ""}
                      </p>
                    </div>
                    {(t.status === "open" || t.status === "in_progress") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void completeTask(t.id)}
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
                        Done
                      </button>
                    )}
                    {(t.status === "done" || t.status === "cancelled") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void reopenTask(t.id)}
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
                        Reopen
                      </button>
                    )}
                  </div>
                ))}
                {tasks.length === 0 && (
                  <p style={{ color: C.muted }}>No tasks yet.</p>
                )}
              </>
            )}

            {/* ACTIVITY */}
            {nav === "activity" && (
              <>
                <h1 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 700 }}>
                  Activity
                </h1>
                <p style={{ margin: "0 0 16px", color: C.muted, fontSize: 14 }}>
                  Recorded automations and CRM events for this site.
                </p>
                {activity.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      background: C.card,
                      borderRadius: 14,
                      border: `1px solid ${C.line}`,
                      padding: 16,
                      marginBottom: 10,
                    }}
                  >
                    <p style={{ margin: 0, fontWeight: 600, fontSize: 14 }}>
                      {eventLabel(a.event_name)}
                    </p>
                    <p
                      style={{
                        margin: "6px 0 0",
                        fontSize: 12,
                        color: C.muted,
                      }}
                    >
                      {a.source || "system"}
                      {a.created_at
                        ? ` · ${new Date(a.created_at).toLocaleString()}`
                        : ""}
                      {a.payload?.score != null
                        ? ` · score ${String(a.payload.score)}`
                        : ""}
                    </p>
                  </div>
                ))}
                {activity.length === 0 && (
                  <p style={{ color: C.muted }}>No activity yet.</p>
                )}
              </>
            )}
          </>
        )}
      </div>

      <style>{`
        @media (max-width: 820px) {
          .bos-side {
            position: fixed !important;
            left: ${mobileNav ? "0" : "-260px"};
            transition: left 0.2s;
            box-shadow: ${mobileNav ? "8px 0 24px rgba(0,0,0,0.12)" : "none"};
          }
          .bos-menu-btn { display: inline-block !important; }
          .bos-hero, .bos-home-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
      {mobileNav && (
        <div
          onClick={() => setMobileNav(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.25)",
            zIndex: 15,
          }}
        />
      )}
    </div>
  );
}
