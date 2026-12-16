/**
 * Enterprise barrel — do NOT star-export catalog.formatMoney
 * (conflicts with lib/businessOs/currency.formatMoney).
 */

export type {
  EnterpriseModuleKey,
  SupportedCurrency,
  EnterpriseModule,
} from "./catalog";

export {
  DISPLAY_FX_USD,
  ENTERPRISE_CATALOG,
  getEnterpriseModule,
  priceInCurrency,
  detectCurrency,
  // formatMoney intentionally omitted — use @/lib/businessOs/currency
  formatMoney as formatEnterprisePrice,
} from "./catalog";

export * from "./entitlements";
export * from "./publishGuard";
export * from "./checkout";
export * from "./finance";
export * from "./crmPro";
