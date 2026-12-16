/**
 * Minimal Finance module (UNIFY-inspired) — invoices only.
 * Gated by active `finance` entitlement. Platform-only; never in site ZIP.
 */

import { getSupabase } from "@/lib/supabase";
import { requireEntitlement } from "./entitlements";

export type InvoiceStatus =
  | "draft"
  | "sent"
  | "partial"
  | "paid"
  | "void"
  | "overdue";

export type InvoiceRow = {
  id: string;
  tenant_id: string;
  number: string;
  customer_name: string;
  customer_email: string | null;
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
  amount_paid: number;
  status: InvoiceStatus;
  due_at: string | null;
  notes: string | null;
  created_at: string;
};

export async function listInvoices(
  tenantId: string,
  limit = 50
): Promise<InvoiceRow[]> {
  await requireEntitlement(tenantId, "finance");
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_finance_invoices")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as InvoiceRow[];
}

export async function createInvoice(opts: {
  tenantId: string;
  customerName: string;
  customerEmail?: string | null;
  currency: string;
  subtotal: number;
  tax?: number;
  notes?: string | null;
  dueAt?: string | null;
  status?: InvoiceStatus;
}): Promise<InvoiceRow> {
  await requireEntitlement(opts.tenantId, "finance");

  const subtotal = Math.max(0, Number(opts.subtotal) || 0);
  const tax = Math.max(0, Number(opts.tax) || 0);
  const total = Math.round((subtotal + tax) * 100) / 100;

  const db = getSupabase();
  const number = await nextInvoiceNumber(opts.tenantId);

  const { data, error } = await db
    .from("bos_finance_invoices")
    .insert({
      tenant_id: opts.tenantId,
      number,
      customer_name: opts.customerName.slice(0, 160),
      customer_email: opts.customerEmail
        ? opts.customerEmail.slice(0, 180)
        : null,
      currency: (opts.currency || "NGN").toUpperCase().slice(0, 8),
      subtotal,
      tax,
      total,
      amount_paid: 0,
      status: opts.status || "draft",
      due_at: opts.dueAt || null,
      notes: opts.notes ? opts.notes.slice(0, 2000) : null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as InvoiceRow;
}

export async function markInvoicePaid(
  tenantId: string,
  invoiceId: string,
  amountPaid?: number
): Promise<InvoiceRow> {
  await requireEntitlement(tenantId, "finance");
  const db = getSupabase();
  const { data: existing, error: e1 } = await db
    .from("bos_finance_invoices")
    .select("*")
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (e1) throw new Error(e1.message);
  if (!existing) throw new Error("Invoice not found");

  const paid =
    amountPaid != null
      ? Math.max(0, Number(amountPaid))
      : Number(existing.total);

  const status: InvoiceStatus =
    paid >= Number(existing.total) - 0.001 ? "paid" : "partial";

  const { data, error } = await db
    .from("bos_finance_invoices")
    .update({
      amount_paid: paid,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as InvoiceRow;
}

async function nextInvoiceNumber(tenantId: string): Promise<string> {
  const db = getSupabase();
  const { count } = await db
    .from("bos_finance_invoices")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  const n = (count || 0) + 1;
  const year = new Date().getFullYear();
  return `INV-${year}-${String(n).padStart(4, "0")}`;
}
