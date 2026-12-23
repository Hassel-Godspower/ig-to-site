/**
 * Persona-driven design systems for professional sites.
 * Keeps themeForProfile + googleFontsLink (main API) and adds layout modes
 * for craft portfolio patterns (sticky rail, long single, work grid).
 */

import type { ProfessionalProfile } from "./professionalProfile";

export type ProLayoutMode =
  | "split_sticky"
  | "long_single"
  | "work_grid"
  | "multipage_editorial";

export type ProfessionalTheme = {
  id: string;
  label: string;
  ink: string;
  surface: string;
  surface2: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  displayFont: string;
  bodyFont: string;
  heroStyle: "split" | "centered" | "editorial";
  radius: string;
  /** Preferred structure for first generate */
  layout: ProLayoutMode;
  ctaPrimary: string;
};

const THEMES: Record<string, ProfessionalTheme> = {
  /** Default / general — light Linear-adjacent craft */
  general: {
    id: "general",
    label: "Professional",
    ink: "#fafafa",
    surface: "#ffffff",
    surface2: "#f4f4f5",
    line: "rgba(24, 24, 27, 0.1)",
    text: "#18181b",
    muted: "#52525b",
    accent: "#6d28d9",
    onAccent: "#ffffff",
    displayFont: '"Inter", system-ui, -apple-system, sans-serif',
    bodyFont: '"Inter", system-ui, -apple-system, sans-serif',
    heroStyle: "split",
    radius: "12px",
    layout: "multipage_editorial",
    ctaPrimary: "Get in touch",
  },
  consultant: {
    id: "consultant",
    label: "Consultant",
    ink: "#f8fafc",
    surface: "#ffffff",
    surface2: "#f1f5f9",
    line: "rgba(15, 23, 42, 0.1)",
    text: "#0f172a",
    muted: "#475569",
    accent: "#0f766e",
    onAccent: "#ffffff",
    displayFont: '"Cormorant Garamond", Georgia, serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "editorial",
    radius: "10px",
    layout: "multipage_editorial",
    ctaPrimary: "Start a conversation",
  },
  engineer: {
    id: "engineer",
    label: "Engineer",
    ink: "#f8fafc",
    surface: "#ffffff",
    surface2: "#f1f5f9",
    line: "rgba(15, 23, 42, 0.12)",
    text: "#0f172a",
    muted: "#64748b",
    accent: "#0d9488",
    onAccent: "#ffffff",
    displayFont: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    bodyFont: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    heroStyle: "split",
    radius: "8px",
    layout: "split_sticky",
    ctaPrimary: "Get in touch",
  },
  designer: {
    id: "designer",
    label: "Designer",
    ink: "#fafafa",
    surface: "#ffffff",
    surface2: "#f4f4f5",
    line: "rgba(24, 24, 27, 0.1)",
    text: "#09090b",
    muted: "#52525b",
    accent: "#db2777",
    onAccent: "#ffffff",
    displayFont: '"Syne", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "centered",
    radius: "16px",
    layout: "work_grid",
    ctaPrimary: "View work",
  },
  founder: {
    id: "founder",
    label: "Founder",
    ink: "#f8fafc",
    surface: "#ffffff",
    surface2: "#f1f5f9",
    line: "rgba(15, 23, 42, 0.1)",
    text: "#0f172a",
    muted: "#475569",
    accent: "#4f46e5",
    onAccent: "#ffffff",
    displayFont: '"Inter", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "split",
    radius: "12px",
    layout: "multipage_editorial",
    ctaPrimary: "Book a call",
  },
  marketer: {
    id: "marketer",
    label: "Marketer",
    ink: "#fafafa",
    surface: "#ffffff",
    surface2: "#f4f4f5",
    line: "rgba(24, 24, 27, 0.1)",
    text: "#18181b",
    muted: "#52525b",
    accent: "#c026d3",
    onAccent: "#ffffff",
    displayFont: '"Syne", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "centered",
    radius: "14px",
    layout: "work_grid",
    ctaPrimary: "Work with me",
  },
  legal: {
    id: "legal",
    label: "Legal",
    ink: "#f8fafc",
    surface: "#ffffff",
    surface2: "#f1f5f9",
    line: "rgba(15, 23, 42, 0.1)",
    text: "#0f172a",
    muted: "#475569",
    accent: "#b45309",
    onAccent: "#ffffff",
    displayFont: '"Cormorant Garamond", Georgia, serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "editorial",
    radius: "8px",
    layout: "multipage_editorial",
    ctaPrimary: "Contact chambers",
  },
  creative: {
    id: "creative",
    label: "Creative",
    ink: "#fafafa",
    surface: "#ffffff",
    surface2: "#f4f4f5",
    line: "rgba(24, 24, 27, 0.1)",
    text: "#09090b",
    muted: "#52525b",
    accent: "#ea580c",
    onAccent: "#ffffff",
    displayFont: '"Syne", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    heroStyle: "centered",
    radius: "16px",
    layout: "work_grid",
    ctaPrimary: "See the work",
  },
};

export function themeForProfile(p: ProfessionalProfile): ProfessionalTheme {
  const id = p.persona || "general";
  return THEMES[id] || THEMES.general;
}

export function googleFontsLink(theme: ProfessionalTheme): string {
  if (theme.displayFont.includes("Cormorant")) {
    return "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap";
  }
  if (theme.displayFont.includes("Syne")) {
    return "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap";
  }
  return "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";
}

/** How much structured content we have (thin → fewer pages) */
export function contentScore(p: ProfessionalProfile): number {
  let s = 0;
  if ((p.experience || []).length > 0) s += 2;
  if ((p.projects || []).length > 0) s += 2;
  if ((p.skills || []).length > 3) s += 1;
  if ((p.about || "").length > 80) s += 1;
  return s;
}

export function resolveLayout(
  theme: ProfessionalTheme,
  _score: number
): ProLayoutMode {
  // Always keep persona layout; multipage HTML is enforced in the generator.
  // Thin data still gets full page set (editable placeholders).
  return theme.layout;
}
