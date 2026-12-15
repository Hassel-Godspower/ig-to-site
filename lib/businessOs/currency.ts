/**
 * Worldwide currency support for Business OS + enterprise pricing.
 * Base catalog prices are stored in NGN; display converts with static mid rates.
 * Payment gateways still settle in the processor’s supported currency (e.g. Paystack NGN/GHS/ZAR/USD).
 */

export type CurrencyCode =
  | "NGN"
  | "USD"
  | "EUR"
  | "GBP"
  | "GHS"
  | "KES"
  | "ZAR"
  | "CAD"
  | "AUD"
  | "INR"
  | "AED"
  | "XOF"
  | "XAF"
  | "EGP"
  | "TZS"
  | "UGX"
  | "RWF"
  | "CHF"
  | "JPY"
  | "CNY"
  | "SGD"
  | "BRL"
  | "MXN";

export type CurrencyMeta = {
  code: CurrencyCode;
  name: string;
  symbol: string;
  /** Approximate units of this currency per 1 NGN (mid-market, for display only). */
  perNgn: number;
  decimals: number;
  regions: string;
};

/**
 * Display FX only — not for settlement accounting.
 * Update periodically; payment confirmation still uses gateway amounts.
 */
export const CURRENCIES: CurrencyMeta[] = [
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", perNgn: 1, decimals: 0, regions: "Nigeria" },
  { code: "USD", name: "US Dollar", symbol: "$", perNgn: 1 / 1600, decimals: 2, regions: "Global / US" },
  { code: "EUR", name: "Euro", symbol: "€", perNgn: 1 / 1750, decimals: 2, regions: "Europe" },
  { code: "GBP", name: "British Pound", symbol: "£", perNgn: 1 / 2050, decimals: 2, regions: "UK" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", perNgn: 1 / 100, decimals: 2, regions: "Ghana" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh", perNgn: 1 / 12.5, decimals: 0, regions: "Kenya" },
  { code: "ZAR", name: "South African Rand", symbol: "R", perNgn: 1 / 90, decimals: 2, regions: "South Africa" },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$", perNgn: 1 / 1150, decimals: 2, regions: "Canada" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", perNgn: 1 / 1050, decimals: 2, regions: "Australia" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", perNgn: 1 / 19, decimals: 0, regions: "India" },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ", perNgn: 1 / 435, decimals: 2, regions: "UAE" },
  { code: "XOF", name: "West African CFA", symbol: "CFA", perNgn: 1 / 2.6, decimals: 0, regions: "WAEMU" },
  { code: "XAF", name: "Central African CFA", symbol: "FCFA", perNgn: 1 / 2.6, decimals: 0, regions: "CEMAC" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£", perNgn: 1 / 32, decimals: 2, regions: "Egypt" },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh", perNgn: 1 / 0.6, decimals: 0, regions: "Tanzania" },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh", perNgn: 1 / 0.42, decimals: 0, regions: "Uganda" },
  { code: "RWF", name: "Rwandan Franc", symbol: "FRw", perNgn: 1 / 1.2, decimals: 0, regions: "Rwanda" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", perNgn: 1 / 1850, decimals: 2, regions: "Switzerland" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", perNgn: 1 / 10.5, decimals: 0, regions: "Japan" },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", perNgn: 1 / 220, decimals: 2, regions: "China" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", perNgn: 1 / 1200, decimals: 2, regions: "Singapore" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", perNgn: 1 / 280, decimals: 2, regions: "Brazil" },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$", perNgn: 1 / 80, decimals: 2, regions: "Mexico" },
];

export const DEFAULT_CURRENCY: CurrencyCode = "NGN";

export function isCurrencyCode(v: string): v is CurrencyCode {
  return CURRENCIES.some((c) => c.code === v);
}

export function getCurrency(code: string | null | undefined): CurrencyMeta {
  const c = CURRENCIES.find((x) => x.code === (code || "").toUpperCase());
  return c || CURRENCIES[0];
}

/** Convert amount denominated in NGN to target currency (display). */
export function fromNgn(amountNgn: number, currency: string): number {
  const meta = getCurrency(currency);
  const raw = amountNgn * meta.perNgn;
  const f = Math.pow(10, meta.decimals);
  return Math.round(raw * f) / f;
}

export function formatMoney(
  amountNgn: number,
  currency: string
): string {
  const meta = getCurrency(currency);
  const value = fromNgn(amountNgn, meta.code);
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(value);
  } catch {
    return `${meta.symbol}${value.toLocaleString("en")}`;
  }
}

/** Common timezones for dashboard picker */
export const TIMEZONES = [
  "Africa/Lagos",
  "Africa/Accra",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Africa/Cairo",
  "Africa/Casablanca",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
] as const;

export function isTimezone(v: string): boolean {
  return (TIMEZONES as readonly string[]).includes(v) || v.includes("/");
}
