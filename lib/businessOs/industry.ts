import type { BosIndustry } from "./types";

/** Map gòke niche blueprint ids → Business OS industry + default modules. */
const NICHE_MAP: Record<string, { industry: BosIndustry; modules: string[] }> = {
  spa: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "communications", "analytics"],
  },
  wellness: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "communications", "analytics"],
  },
  massage: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "communications", "analytics"],
  },
  beauty: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "communications", "analytics"],
  },
  salon: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "staff", "communications", "analytics"],
  },
  photography: {
    industry: "creative",
    modules: ["crm", "tasks", "projects", "communications", "analytics"],
  },
  photographer: {
    industry: "creative",
    modules: ["crm", "tasks", "projects", "communications", "analytics"],
  },
  portfolio: {
    industry: "creative",
    modules: ["crm", "tasks", "projects", "communications", "analytics"],
  },
  creative: {
    industry: "creative",
    modules: ["crm", "tasks", "projects", "communications", "analytics"],
  },
  fitness: {
    industry: "wellness",
    modules: ["crm", "tasks", "bookings", "services", "communications", "analytics"],
  },
  restaurant: {
    industry: "restaurant",
    modules: ["crm", "tasks", "orders", "reservations", "communications", "analytics"],
  },
  hotel: {
    industry: "hospitality",
    modules: ["crm", "tasks", "reservations", "communications", "analytics"],
  },
  real_estate: {
    industry: "real_estate",
    modules: ["crm", "tasks", "properties", "communications", "analytics"],
  },
  ecommerce: {
    industry: "commerce",
    modules: ["crm", "tasks", "products", "orders", "communications", "analytics"],
  },
  retail: {
    industry: "commerce",
    modules: ["crm", "tasks", "products", "orders", "communications", "analytics"],
  },
  professional: {
    industry: "professional",
    modules: ["crm", "tasks", "projects", "consultations", "communications", "analytics"],
  },
  consultant: {
    industry: "professional",
    modules: ["crm", "tasks", "projects", "consultations", "communications", "analytics"],
  },
  clinic: {
    industry: "clinic",
    modules: ["crm", "tasks", "appointments", "communications", "analytics"],
  },
  general_business: {
    industry: "general",
    modules: ["crm", "tasks", "communications", "analytics"],
  },
  general: {
    industry: "general",
    modules: ["crm", "tasks", "communications", "analytics"],
  },
};

export function resolveIndustryFromNiche(nicheId: string): {
  industry: BosIndustry;
  modules: string[];
} {
  const key = String(nicheId || "general")
    .toLowerCase()
    .replace(/\s+/g, "_");
  return (
    NICHE_MAP[key] ||
    NICHE_MAP[key.split("_")[0]] || {
      industry: "general",
      modules: ["crm", "tasks", "communications", "analytics"],
    }
  );
}
