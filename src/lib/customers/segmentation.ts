// Centralized customer segmentation rules (Phase 7).
//
// Every page that needs a customer's "type" (list, detail, CSV export, stats
// cards) computes it from this one module — never re-implemented inline in a
// component. The thresholds below are also the single source of truth passed
// as arguments into the `customers_list` / `customers_stats` Postgres RPCs
// (see migration 0009_phase7_customers.sql), so the database-side filtering
// and the TypeScript-side display always agree on the same numbers.
//
// Definitions (all derived from `orders.payment_status = 'paid'` — pending,
// failed, expired, cancelled orders never count toward segmentation, same
// rule as revenue):
//   NEW        = exactly 1 paid order (lifetime).
//   RETURNING  = 2 or more paid orders (lifetime).
//   VIP        = lifetime paid revenue >= VIP_THRESHOLD_IDR. Overrides
//                New/Returning regardless of order count — a single large
//                purchase can make a customer VIP.
//   (none)     = 0 paid orders yet (order-form lead that never completed
//                payment). Not New/Returning/VIP; still shown in "All" and
//                counted as Inactive (see below).
//   INACTIVE   = independent, secondary flag — true when the customer has
//                had no paid order within INACTIVITY_DAYS days (or never
//                paid at all). A VIP or Returning customer can also be
//                Inactive at the same time.
//
// Precedence for the single "Customer Type" badge shown in the UI:
//   VIP > Returning > New > (no primary type).
//   Inactive is never allowed to displace the primary type in that badge —
//   it is always rendered as a separate, secondary indicator instead
//   (Section 20/49 of the Phase 7 spec). The "Inactive" filter tab on the
//   Customers list, however, is independent of primary type: it matches on
//   the `isInactive` flag alone, so a Returning-but-Inactive customer can
//   correctly show up under both the "Returning" and "Inactive" filters.

/** Lifetime paid revenue (IDR) at or above which a customer is classified VIP. */
export const VIP_THRESHOLD_IDR = 1_000_000;

/** Days since the last paid order after which a customer is considered inactive. */
export const INACTIVITY_DAYS = 90;

export type CustomerSegment = "vip" | "returning" | "new" | null;

export interface CustomerSegmentInput {
  paidOrdersCount: number;
  totalSpent: number;
  lastPaidAt: string | null;
}

export interface CustomerClassification {
  segment: CustomerSegment;
  isInactive: boolean;
}

export function classifyCustomer(
  input: CustomerSegmentInput,
  opts: { vipThreshold?: number; inactivityDays?: number; now?: Date } = {},
): CustomerClassification {
  const vipThreshold = opts.vipThreshold ?? VIP_THRESHOLD_IDR;
  const inactivityDays = opts.inactivityDays ?? INACTIVITY_DAYS;
  const now = opts.now ?? new Date();

  let segment: CustomerSegment;
  if (input.totalSpent >= vipThreshold && input.paidOrdersCount > 0) {
    segment = "vip";
  } else if (input.paidOrdersCount >= 2) {
    segment = "returning";
  } else if (input.paidOrdersCount === 1) {
    segment = "new";
  } else {
    segment = null;
  }

  const isInactive =
    !input.lastPaidAt ||
    now.getTime() - new Date(input.lastPaidAt).getTime() > inactivityDays * 24 * 60 * 60 * 1000;

  return { segment, isInactive };
}

export const CUSTOMER_SEGMENT_LABEL: Record<Exclude<CustomerSegment, null>, string> = {
  vip: "VIP",
  returning: "Returning",
  new: "New",
};

export type CustomerSegmentFilter = "all" | "new" | "returning" | "vip" | "inactive";

export const SEGMENT_FILTER_OPTIONS: { key: CustomerSegmentFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "returning", label: "Returning" },
  { key: "vip", label: "VIP" },
  { key: "inactive", label: "Inactive" },
];

export function isSegmentFilter(value: string | undefined | null): value is CustomerSegmentFilter {
  return !!value && SEGMENT_FILTER_OPTIONS.some((o) => o.key === value);
}

export type CustomerSortKey = "newest" | "oldest" | "highest_spend" | "most_orders" | "recent_purchase";

export const SORT_OPTIONS: { key: CustomerSortKey; label: string }[] = [
  { key: "newest", label: "Terbaru" },
  { key: "oldest", label: "Terlama" },
  { key: "highest_spend", label: "Belanja Tertinggi" },
  { key: "most_orders", label: "Order Terbanyak" },
  { key: "recent_purchase", label: "Pembelian Terakhir" },
];

export const DEFAULT_SORT: CustomerSortKey = "newest";

export function isSortKey(value: string | undefined | null): value is CustomerSortKey {
  return !!value && SORT_OPTIONS.some((o) => o.key === value);
}
