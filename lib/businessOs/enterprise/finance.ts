/**
 * Finance module depth — invoices, lines, payments, allocations.
 * Gated by active `finance` entitlement. Platform-only.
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

export type InvoiceLineInput = {
  description: string;
  quantity?: number;
  unitPrice: number;
};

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

export type InvoiceLineRow = {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  sort_order: number;
};

export type PaymentRow = {
  id: string;
  tenant_id: string;
  customer_name: string;
  customer_email: string | null;
  currency: string;
  amount: number;
  method: string;
  reference: string | null;
  notes: string | null;
  paid_at: string;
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

export async function getInvoice(
  tenantId: string,
  invoiceId: string
): Promise<{ invoice: InvoiceRow; lines: InvoiceLineRow[] }> {
  await requireEntitlement(tenantId, "finance");
  const db = getSupabase();
  const { data: invoice, error } = await db
    .from("bos_finance_invoices")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", invoiceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!invoice) throw new Error("Invoice not found");

  const { data: lines, error: lErr } = await db
    .from("bos_finance_invoice_lines")
    .select("*")
    .eq("invoice_id", invoiceId)
    .order("sort_order", { ascending: true });
  if (lErr) throw new Error(lErr.message);

  return {
    invoice: invoice as InvoiceRow,
    lines: (lines || []) as InvoiceLineRow[],
  };
}

export async function createInvoice(opts: {
  tenantId: string;
  customerName: string;
  customerEmail?: string | null;
  currency: string;
  subtotal?: number;
  tax?: number;
  notes?: string | null;
  dueAt?: string | null;
  status?: InvoiceStatus;
  lines?: InvoiceLineInput[];
}): Promise<{ invoice: InvoiceRow; lines: InvoiceLineRow[] }> {
  await requireEntitlement(opts.tenantId, "finance");

  const linesIn = (opts.lines || []).filter((l) =>
    String(l.description || "").trim()
  );
  let subtotal: number;
  if (linesIn.length) {
    subtotal = linesIn.reduce((sum, l) => {
      const q = Math.max(0, Number(l.quantity) || 1);
      const p = Math.max(0, Number(l.unitPrice) || 0);
      return sum + q * p;
    }, 0);
  } else {
    subtotal = Math.max(0, Number(opts.subtotal) || 0);
  }
  const tax = Math.max(0, Number(opts.tax) || 0);
  const total = Math.round((subtotal + tax) * 100) / 100;

  const db = getSupabase();
  const number = await nextInvoiceNumber(opts.tenantId);

  const { data: invoice, error } = await db
    .from("bos_finance_invoices")
    .insert({
      tenant_id: opts.tenantId,
      number,
      customer_name: opts.customerName.slice(0, 160),
      customer_email: opts.customerEmail
        ? opts.customerEmail.slice(0, 180)
        : null,
      currency: (opts.currency || "NGN").toUpperCase().slice(0, 8),
      subtotal: Math.round(subtotal * 100) / 100,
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

  const lineRows: InvoiceLineRow[] = [];
  if (linesIn.length) {
    const payload = linesIn.map((l, i) => {
      const quantity = Math.max(0, Number(l.quantity) || 1);
      const unit_price = Math.max(0, Number(l.unitPrice) || 0);
      const line_total = Math.round(quantity * unit_price * 100) / 100;
      return {
        tenant_id: opts.tenantId,
        invoice_id: invoice.id,
        description: String(l.description).slice(0, 400),
        quantity,
        unit_price,
        line_total,
        sort_order: i,
      };
    });
    const { data: inserted, error: lErr } = await db
      .from("bos_finance_invoice_lines")
      .insert(payload)
      .select("*");
    if (lErr) throw new Error(lErr.message);
    lineRows.push(...((inserted || []) as InvoiceLineRow[]));
  }

  return { invoice: invoice as InvoiceRow, lines: lineRows };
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

/**
 * Record a payment and optionally allocate to one invoice.
 * Updates invoice amount_paid / status from allocation sum.
 */
export async function recordPayment(opts: {
  tenantId: string;
  amount: number;
  currency: string;
  customerName?: string;
  customerEmail?: string | null;
  method?: string;
  reference?: string | null;
  notes?: string | null;
  paidAt?: string | null;
  invoiceId?: string | null;
  allocateAmount?: number | null;
}): Promise<{ payment: PaymentRow; invoice?: InvoiceRow }> {
  await requireEntitlement(opts.tenantId, "finance");

  const amount = Math.round(Math.max(0, Number(opts.amount)) * 100) / 100;
  if (!(amount > 0)) throw new Error("Payment amount must be > 0");

  const db = getSupabase();
  const { data: payment, error } = await db
    .from("bos_finance_payments")
    .insert({
      tenant_id: opts.tenantId,
      customer_name: (opts.customerName || "").slice(0, 160),
      customer_email: opts.customerEmail
        ? opts.customerEmail.slice(0, 180)
        : null,
      currency: (opts.currency || "NGN").toUpperCase().slice(0, 8),
      amount,
      method: opts.method || "other",
      reference: opts.reference ? opts.reference.slice(0, 120) : null,
      notes: opts.notes ? opts.notes.slice(0, 2000) : null,
      paid_at: opts.paidAt || new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  let invoice: InvoiceRow | undefined;
  if (opts.invoiceId) {
    const alloc =
      opts.allocateAmount != null
        ? Math.min(amount, Math.max(0, Number(opts.allocateAmount)))
        : amount;
    if (alloc > 0) {
      const { error: aErr } = await db
        .from("bos_finance_payment_allocations")
        .insert({
          tenant_id: opts.tenantId,
          payment_id: payment.id,
          invoice_id: opts.invoiceId,
          amount: alloc,
        });
      if (aErr) throw new Error(aErr.message);
      invoice = await recomputeInvoicePaid(opts.tenantId, opts.invoiceId);
    }
  }

  return { payment: payment as PaymentRow, invoice };
}

export async function listPayments(
  tenantId: string,
  limit = 50
): Promise<PaymentRow[]> {
  await requireEntitlement(tenantId, "finance");
  const db = getSupabase();
  const { data, error } = await db
    .from("bos_finance_payments")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("paid_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as PaymentRow[];
}

async function recomputeInvoicePaid(
  tenantId: string,
  invoiceId: string
): Promise<InvoiceRow> {
  const db = getSupabase();
  const { data: allocs, error } = await db
    .from("bos_finance_payment_allocations")
    .select("amount")
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId);
  if (error) throw new Error(error.message);

  const paid = Math.round(
    (allocs || []).reduce((s, a) => s + Number(a.amount || 0), 0) * 100
  ) / 100;

  const { data: inv, error: iErr } = await db
    .from("bos_finance_invoices")
    .select("total")
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (iErr) throw new Error(iErr.message);
  if (!inv) throw new Error("Invoice not found");

  const total = Number(inv.total);
  let status: InvoiceStatus = "sent";
  if (paid <= 0) status = "sent";
  else if (paid + 0.001 >= total) status = "paid";
  else status = "partial";

  const { data, error: uErr } = await db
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
  if (uErr) throw new Error(uErr.message);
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
