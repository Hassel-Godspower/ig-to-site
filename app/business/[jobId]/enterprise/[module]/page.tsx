"use client";

/**
 * Gated enterprise module shell.
 * Real transactional engines from UNIFY land here over time;
 * access requires an active entitlement for this moduleKey.
 */

import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

const C = {
  bg: "#f4f6f1",
  card: "#ffffff",
  ink: "#1a1f18",
  muted: "#5c6658",
  line: "rgba(26,31,24,0.08)",
  accent: "#c8e86a",
};

const LABELS: Record<string, string> = {
  finance: "Finance",
  hr: "People & HR",
  reception: "Front Desk",
  procurement: "Procurement",
  inventory: "Inventory",
  projects: "Projects",
  crm_pro: "Sales & CRM Pro",
  support: "Customer Support",
  documents: "Documents",
  approvals: "Approvals",
  analytics: "Business Intelligence",
  workflows: "Workflow Studio",
  admin: "Organisation & Access",
};

export default function EnterpriseModulePage() {
  const params = useParams();
  const search = useSearchParams();
  const jobId = String(params?.jobId || "");
  const moduleKey = String(params?.module || "");
  const access = String(search.get("access") || "");

  const [active, setActive] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    if (!access || !jobId || !moduleKey) {
      setError("Missing access or module.");
      setActive(false);
      return;
    }
    try {
      const p = new URLSearchParams({ access, jobId, moduleKey });
      const res = await fetch(`/api/business/enterprise/status?${p}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Status check failed");
      setActive(Boolean(j.active));
      if (!j.active) setError("This module is not activated for this site.");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setActive(false);
    }
  }, [access, jobId, moduleKey]);

  useEffect(() => {
    void check();
  }, [check]);

  const title = LABELS[moduleKey] || moduleKey;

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
          ← Enterprise features
        </a>

        <h1 style={{ margin: "16px 0 8px", fontSize: 26, fontWeight: 700 }}>
          {title}
        </h1>

        {active === null && (
          <p style={{ color: C.muted }}>Checking entitlement…</p>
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

        {active && (
          <div
            style={{
              background: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              padding: 24,
            }}
          >
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
              <strong>{title}</strong> is active on this workspace.
            </p>
            <p
              style={{
                margin: "12px 0 0",
                fontSize: 14,
                color: C.muted,
                lineHeight: 1.5,
              }}
            >
              Transactional screens from the UNIFY engine (invoices, leave,
              stock movements, approvals, etc.) plug into this shell module by
              module. Your public website files stay unchanged and remain the
              only downloadable package.
            </p>
            <div
              style={{
                marginTop: 20,
                padding: 14,
                borderRadius: 12,
                background: "#eef1ea",
                fontSize: 13,
                color: C.muted,
              }}
            >
              Next integration: wire{" "}
              <code style={{ color: C.ink }}>{moduleKey}</code> domain APIs under{" "}
              <code style={{ color: C.ink }}>
                /api/business/enterprise/{moduleKey}/*
              </code>{" "}
              with <code style={{ color: C.ink }}>requireEntitlement</code>.
            </div>
          </div>
        )}

        {active === false && (
          <a
            href={`/business/${jobId}/enterprise?access=${encodeURIComponent(access)}`}
            style={{
              display: "inline-block",
              marginTop: 8,
              background: C.accent,
              color: C.ink,
              borderRadius: 999,
              padding: "10px 16px",
              fontWeight: 700,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            Activate {title}
          </a>
        )}
      </div>
    </div>
  );
}
