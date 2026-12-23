import { NextResponse } from "next/server";
import { catalogForClient } from "@/lib/addonsCatalog";

export const runtime = "nodejs";

/** GET /api/addons/catalog — public price list for dashboard UI */
export async function GET() {
  return NextResponse.json({
    currency: "NGN",
    note: "Commerce/Booking prices charge via existing Paystack upgrade. Business OS modules open in-app; prices TBD until owner confirms.",
    addons: catalogForClient(),
  });
}
