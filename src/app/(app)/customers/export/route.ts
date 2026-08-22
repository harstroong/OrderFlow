import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listCustomers } from "@/lib/customers/queries";
import { isSegmentFilter, isSortKey, DEFAULT_SORT, CUSTOMER_SEGMENT_LABEL } from "@/lib/customers/segmentation";

// Server-side, filter-aware CSV export of the Customers list. Reuses the same
// customers_list() RPC (and therefore the same segmentation thresholds) as
// the /customers page itself, so the exported rows always match what the
// seller sees on screen for the same filters.

const DANGEROUS_LEADING_CHARS = new Set(["=", "+", "-", "@"]);

/**
 * CSV-injection protection: if a field's first character would be
 * interpreted by Excel/Sheets as the start of a formula (=, +, -, @), prefix
 * it with a leading apostrophe so it's forced to render as plain text. Also
 * applies standard CSV quoting (wrap + double-up embedded quotes) whenever a
 * field contains a comma, quote, or newline.
 */
function csvField(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? "" : String(value);

  if (str.length > 0 && DANGEROUS_LEADING_CHARS.has(str[0])) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

function csvRow(fields: (string | number | null | undefined)[]): string {
  return fields.map(csvField).join(",") + "\r\n";
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) {
    return NextResponse.json({ error: "Sesi kamu tidak valid. Silakan login ulang." }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const segmentParam = searchParams.get("segment") ?? undefined;
  const sortParam = searchParams.get("sort") ?? undefined;
  const search = searchParams.get("search");
  const archived = searchParams.get("archived") === "1";

  const segment = isSegmentFilter(segmentParam) ? segmentParam : "all";
  const sort = isSortKey(sortParam) ? sortParam : DEFAULT_SORT;

  const { customers } = await listCustomers(supabase, {
    workspaceId: ctx.workspaceId,
    segment,
    search: search || null,
    sort,
    archived,
    limit: 100000,
    offset: 0,
  });

  const rows: string[] = [];
  rows.push(
    csvRow([
      "Nama",
      "Email",
      "Telepon",
      "Tipe",
      "Tidak Aktif",
      "Order Dibayar",
      "Total Belanja (IDR)",
      "Pembelian Pertama",
      "Pembelian Terakhir",
      "Bergabung",
    ]),
  );

  for (const c of customers) {
    rows.push(
      csvRow([
        c.name,
        c.email,
        c.phone ?? "",
        c.segment ? (CUSTOMER_SEGMENT_LABEL[c.segment] ?? c.segment) : "",
        c.isInactive ? "Ya" : "Tidak",
        c.paidOrdersCount,
        c.totalSpent,
        c.firstPaidAt ?? "",
        c.lastPaidAt ?? "",
        c.createdAt,
      ]),
    );
  }

  const csv = rows.join("");
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customers-${dateStamp}.csv"`,
    },
  });
}
