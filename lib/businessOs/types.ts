/** Business OS core types (gòke-adapted). */

export type BosIndustry =
  | "commerce"
  | "real_estate"
  | "hospitality"
  | "clinic"
  | "restaurant"
  | "professional"
  | "general"
  | "wellness"
  | "creative";

export type BosRole =
  | "owner"
  | "admin"
  | "manager"
  | "sales"
  | "editor"
  | "support"
  | "analyst";

export type BosCapability =
  | "workspace.read"
  | "workspace.admin"
  | "crm.read"
  | "crm.write"
  | "tasks.read"
  | "tasks.write"
  | "automation.read"
  | "automation.publish"
  | "communications.read"
  | "analytics.read";

export type LeadStage =
  | "new"
  | "qualified"
  | "proposal"
  | "negotiation"
  | "won"
  | "lost";

export type TaskStatus = "open" | "in_progress" | "done" | "cancelled";
export type TaskPriority = "low" | "normal" | "high" | "urgent";

export type TenantContext = {
  tenantId: string;
  jobId: string | null;
  email: string;
  role: BosRole;
  industry: BosIndustry;
  modules: string[];
  /** ISO 4217 — owner-chosen display & pricing currency */
  currency: string;
  timezone: string;
};

export type BusinessTenant = {
  id: string;
  gokeSiteId: string | null;
  name: string;
  industry: BosIndustry;
  ownerEmail: string | null;
  modules: string[];
  currency: string;
  timezone: string;
};
