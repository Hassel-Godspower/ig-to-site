/**
 * Enterprise feature catalog — available worldwide.
 * Prices stored in USD (canonical). Local display can convert (e.g. NGN).
 * Platform-only; never shipped in site ZIP / GitHub publish.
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

export type SupportedCurrency = "USD" | "NGN" | "GBP" | "EUR" | "GHS" | "KES" | "ZAR";

export type EnterpriseModule = {
  key: EnterpriseModuleKey;
  name: string;
  group: string;
  description: string;
  /** One-time activation price in USD cents (canonical). */
  priceUsdCents: number;
  /** Monthly in USD cents; 0 = one-time only. */
  monthlyUsdCents: number;
  capabilities: string[];
  includedInBasic: boolean;
};

/** Approx FX for display only — charge via provider in chosen currency when possible. */
export const DISPLAY_FX_USD: Record<SupportedCurrency, number> = {
  USD: 1,
  NGN: 1600,
  GBP: 0.79,
  EUR: 0.92,
  GHS: 15.5,
  KES: 129,
  ZAR: 18.2,
};

export const ENTERPRISE_CATALOG: EnterpriseModule[] = [
  {
    key: "crm_pro",
    name: "Sales & CRM Pro",
    group: "Growth",
    description:
      "Advanced pipeline, lead conversion, accounts, and opportunity tracking beyond the basic Needs-you board.",
    priceUsdCents: 2900,
    monthlyUsdCents: 900,
    capabilities: ["crm.read", "crm.write", "crm.pro"],
    includedInBasic: false,
  },
  {
    key: "finance",
    name: "Finance",
    group: "Operations",
    description:
      "Chart of accounts, invoices, payments, journal entries, and period close.",
    priceUsdCents: 7900,
    monthlyUsdCents: 2900,
    capabilities: ["finance.read", "finance.create", "finance.approve"],
    includedInBasic: false,
  },
  {
    key: "hr",
    name: "People & HR",
    group: "People",
    description:
      "Employee records, leave, payroll calculation and approval flows.",
    priceUsdCents: 6900,
    monthlyUsdCents: 2400,
    capabilities: ["hr.read", "hr.create", "hr.update"],
    includedInBasic: false,
  },
  {
    key: "reception",
    name: "Front Desk",
    group: "People",
    description: "Visitors, appointments, reception log and meeting rooms.",
    priceUsdCents: 1900,
    monthlyUsdCents: 700,
    capabilities: ["reception.read", "reception.create"],
    includedInBasic: false,
  },
  {
    key: "procurement",
    name: "Procurement",
    group: "Operations",
    description:
      "Vendors, purchase orders, multi-step approvals, and goods receipts.",
    priceUsdCents: 5900,
    monthlyUsdCents: 1900,
    capabilities: ["procurement.read", "procurement.create"],
    includedInBasic: false,
  },
  {
    key: "inventory",
    name: "Inventory",
    group: "Operations",
    description:
      "Items, warehouses, stock movements, transfers, and negative-stock guards.",
    priceUsdCents: 5900,
    monthlyUsdCents: 1900,
    capabilities: ["inventory.read", "inventory.update"],
    includedInBasic: false,
  },
  {
    key: "projects",
    name: "Projects",
    group: "Operations",
    description: "Portfolios, tasks, milestones, and delivery health.",
    priceUsdCents: 4900,
    monthlyUsdCents: 1500,
    capabilities: ["projects.read", "projects.create", "projects.update"],
    includedInBasic: false,
  },
  {
    key: "support",
    name: "Customer Support",
    group: "Growth",
    description: "Ticket queues, status transitions, and service quality notes.",
    priceUsdCents: 3900,
    monthlyUsdCents: 1200,
    capabilities: ["support.read", "support.update"],
    includedInBasic: false,
  },
  {
    key: "documents",
    name: "Documents",
    group: "Workspace",
    description: "Controlled files, policies, contracts, and versioned records.",
    priceUsdCents: 2900,
    monthlyUsdCents: 900,
    capabilities: ["documents.read", "documents.create"],
    includedInBasic: false,
  },
  {
    key: "approvals",
    name: "Approvals",
    group: "Workspace",
    description: "Request inbox, decision history, and multi-step workflows.",
    priceUsdCents: 2900,
    monthlyUsdCents: 900,
    capabilities: ["approvals.read", "approvals.decide"],
    includedInBasic: false,
  },
  {
    key: "analytics",
    name: "Business Intelligence",
    group: "Workspace",
    description: "Cross-module metrics, funnel and operational reporting.",
    priceUsdCents: 4900,
    monthlyUsdCents: 1900,
    capabilities: ["analytics.read"],
    includedInBasic: false,
  },
  {
    key: "workflows",
    name: "Workflow Studio",
    group: "Administration",
    description: "Configure forms, approvals, automations and triggers.",
    priceUsdCents: 9900,
    monthlyUsdCents: 2900,
    capabilities: ["workflows.manage"],
    includedInBasic: false,
  },
  {
    key: "admin",
    name: "Organisation & Access",
    group: "Administration",
    description:
      "Departments, roles, member invites, and granular access control.",
    priceUsdCents: 4900,
    monthlyUsdCents: 1500,
    capabilities: ["admin.manage", "members.manage"],
    includedInBasic: false,
  },
];

export function getEnterpriseModule(
  key: string
): EnterpriseModule | undefined {
  return ENTERPRISE_CATALOG.find((m) => m.key === key);
}

export function priceInCurrency(
  usdCents: number,
  currency: SupportedCurrency
): { amountMinor: number; amountMajor: number; currency: SupportedCurrency } {
  const fx = DISPLAY_FX_USD[currency] || 1;
  // usdCents / 100 * fx → major; for NGN etc use whole units as minor≈major
  if (currency === "USD" || currency === "GBP" || currency === "EUR") {
    const major = (usdCents / 100) * fx;
    return {
      currency,
      amountMajor: Math.round(major * 100) / 100,
      amountMinor: Math.round(major * 100),
    };
  }
  // Zero-decimal style display currencies
  const major = Math.round((usdCents / 100) * fx);
  return { currency, amountMajor: major, amountMinor: major * 100 };
}

export function formatMoney(
  usdCents: number,
  currency: SupportedCurrency = "USD"
): string {
  const { amountMajor } = priceInCurrency(usdCents, currency);
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "USD" || currency === "GBP" || currency === "EUR" ? 2 : 0,
    }).format(amountMajor);
  } catch {
    return `${currency} ${amountMajor}`;
  }
}

export function detectCurrency(
  prefer?: string | null
): SupportedCurrency {
  const p = String(prefer || "").toUpperCase();
  if (p in DISPLAY_FX_USD) return p as SupportedCurrency;
  return "USD";
}
