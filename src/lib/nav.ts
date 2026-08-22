export interface NavItem {
  label: string;
  href: string;
  enabled: boolean;
}

// "Dashboard" (Phase 1), "Products" (Phase 3), "Order Forms" (Phase 4),
// "Orders" (Phase 6), "Customers" (Phase 7), "Notifications" (Phase 9),
// "Analytics" (Phase 8 data layer/components, given its own route + nav
// entry in Sidebar Activation Milestone 1), "Settings" (workspace name +
// account name on existing Phase 1 schema/RLS, plus a link out to the
// existing Notifications settings; Sidebar Activation Milestone 2), and
// "Landing Pages" (Sidebar Activation Milestone 3 — there is no separate
// landing_pages table; `order_forms` already IS the public single-product
// landing page served at /f/[slug], so this route reuses the exact same
// listOrderForms() query as /order-forms, just framed around the public
// link instead of the form editor; all create/edit/duplicate/archive/delete
// actions still live only on /order-forms), and "Courses" (Sidebar
// Activation Milestone 4 — there is no courses/lessons/modules table;
// Phase 3 explicitly dropped 'course' as an unused products.type category.
// products (type='digital') + product_files + order_fulfillments +
// download_events already form the digital-content/fulfillment foundation,
// and /products/[id] already manages upload/download/lifecycle for it, so
// this route reuses the exact same listProducts() query as /products,
// filtered to digital items, framed as the seller's sellable-content
// catalog; all create/edit/archive/delete actions still live only on
// /products) are real, working routes. "Integrations" (Sidebar Activation
// Milestone 8 — there is no integrations/webhooks/api_keys table and no
// third-party integrations marketplace; the two real internal provider
// abstractions in the codebase are Payment (src/lib/payments/*, Phase 5)
// and WhatsApp (src/lib/whatsapp/*, Phase 9), each already gated by a
// server-only getXEnvConfig()/isXProviderConfigured() pair; this route is a
// read-only status directory over those two providers, showing only
// non-secret fields — no API keys/tokens/secrets are ever rendered, no
// "Connect" button, no fake OAuth flow) is a real, working route. The rest
// of the primary navigation is listed per the product spec but intentionally
// disabled (not linked) until its milestone is implemented, so we never
// ship a dead link or a fake page.
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", enabled: true },
  { label: "Products", href: "/products", enabled: true },
  { label: "Orders", href: "/orders", enabled: true },
  { label: "Customers", href: "/customers", enabled: true },
  { label: "Order Forms", href: "/order-forms", enabled: true },
  { label: "Notifications", href: "/notifications", enabled: true },
  { label: "Landing Pages", href: "/landing-pages", enabled: true },
  { label: "Courses", href: "/courses", enabled: true },
  { label: "Affiliates", href: "/affiliates", enabled: false },
  { label: "Analytics", href: "/analytics", enabled: true },
  { label: "Storefront", href: "/storefront", enabled: false },
  { label: "Domains", href: "/domains", enabled: false },
  { label: "Integrations", href: "/integrations", enabled: true },
  { label: "Settings", href: "/settings", enabled: true },
  { label: "Billing", href: "/billing", enabled: false },
  { label: "Admin", href: "/admin", enabled: false },
];
