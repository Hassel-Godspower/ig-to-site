/**
 * Enterprise feature catalog (UNIFY OS modules adapted for gòke).
 * These run ONLY on the gòke platform (Business OS /enterprise routes).
 * They are NEVER written into generated site zips or GitHub publish payloads.
 */

export type EnterpriseModuleKey =
  | "finance"
  | "hr"
  | "reception"
  | "procurement"
  | "inventory"
  | "projects"
  | "crm_pro"
  | "support"
  | "documents"
  | "approvals"
  | "analytics"
  | "workflows"
  | "admin";

export type EnterpriseModule = {
  key: EnterpriseModuleKey;
  name: string;
  group: string;
  description: string;
  /** One-time activation price in NGN (Paystack-ready). */
  priceNgn: number;
  /** Monthly if billed as subscription; 0 = one-time. */
  monthlyNgn: number;
  /** Capability flags granted while entitlement is active. */
  capabilities: string[];
  /** Shown as “included in basic” vs paid. */
  includedInBasic: boolean;
};

/**
 * Basic CRM already ships with every paid site (Business OS).
 * Everything else is an activatable enterprise add-on.
 */
export const ENTERPRISE_CATALOG: EnterpriseModule[] = [
  {
    key: "crm_pro",
    name: "Sales & CRM Pro",
    group: "Growth",
    description:
      "Advanced pipeline, lead conversion, accounts, and opportunity tracking beyond the basic Needs-you board.",
    priceNgn: 15000,
    monthlyNgn: 5000,
    capabilities: ["crm.read", "crm.write", "crm.pro"],
    includedInBasic: false,
  },
  {
    key: "finance",
    name: "Finance",
    group: "Operations",
    description:
      "Chart of accounts, invoices, payments, journal entries, and period close.",
    priceNgn: 45000,
    monthlyNgn: 15000,
    capabilities: ["finance.read", "finance.create", "finance.approve"],
    includedInBasic: false,
  },
  {
    key: "hr",
    name: "People & HR",
    group: "People",
    description:
      "Employee records, leave, payroll calculation and approval flows.",
    priceNgn: 40000,
    monthlyNgn: 12000,
    capabilities: ["hr.read", "hr.create", "hr.update"],
    includedInBasic: false,
  },
  {
    key: "reception",
    name: "Front Desk",
    group: "People",
    description: "Visitors, appointments, reception log and meeting rooms.",
    priceNgn: 12000,
    monthlyNgn: 4000,
    capabilities: ["reception.read", "reception.create"],
    includedInBasic: false,
  },
  {
    key: "procurement",
    name: "Procurement",
    group: "Operations",
    description:
      "Vendors, purchase orders, multi-step approvals, and goods receipts.",
    priceNgn: 35000,
    monthlyNgn: 10000,
    capabilities: ["procurement.read", "procurement.create"],
    includedInBasic: false,
  },
  {
    key: "inventory",
    name: "Inventory",
    group: "Operations",
    description:
      "Items, warehouses, stock movements, transfers, and negative-stock guards.",
    priceNgn: 35000,
    monthlyNgn: 10000,
    capabilities: ["inventory.read", "inventory.update"],
    includedInBasic: false,
  },
  {
    key: "projects",
    name: "Projects",
    group: "Operations",
    description: "Portfolios, tasks, milestones, and delivery health.",
    priceNgn: 25000,
    monthlyNgn: 8000,
    capabilities: ["projects.read", "projects.create", "projects.update"],
    includedInBasic: false,
  },
  {
    key: "support",
    name: "Customer Support",
    group: "Growth",
    description: "Ticket queues, status transitions, and service quality notes.",
    priceNgn: 20000,
    monthlyNgn: 6000,
    capabilities: ["support.read", "support.update"],
    includedInBasic: false,
  },
  {
    key: "documents",
    name: "Documents",
    group: "Workspace",
    description: "Controlled files, policies, contracts, and versioned records.",
    priceNgn: 18000,
    monthlyNgn: 5000,
    capabilities: ["documents.read", "documents.create"],
    includedInBasic: false,
  },
  {
    key: "approvals",
    name: "Approvals",
    group: "Workspace",
    description: "Request inbox, decision history, and multi-step workflows.",
    priceNgn: 15000,
    monthlyNgn: 5000,
    capabilities: ["approvals.read", "approvals.decide"],
    includedInBasic: false,
  },
  {
    key: "analytics",
    name: "Business Intelligence",
    group: "Workspace",
    description: "Cross-module metrics, funnel and operational reporting.",
    priceNgn: 30000,
    monthlyNgn: 10000,
    capabilities: ["analytics.read"],
    includedInBasic: false,
  },
  {
    key: "workflows",
    name: "Workflow Studio",
    group: "Administration",
    description: "Configure forms, approvals, automations and triggers.",
    priceNgn: 50000,
    monthlyNgn: 15000,
    capabilities: ["workflows.manage"],
    includedInBasic: false,
  },
  {
    key: "admin",
    name: "Organisation & Access",
    group: "Administration",
    description:
      "Departments, roles, member invites, and granular access control.",
    priceNgn: 25000,
    monthlyNgn: 8000,
    capabilities: ["admin.manage", "members.manage"],
    includedInBasic: false,
  },
];

export function getEnterpriseModule(
  key: string
): EnterpriseModule | undefined {
  return ENTERPRISE_CATALOG.find((m) => m.key === key);
}

export function formatNgn(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}
