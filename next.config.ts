import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Product cover images live in the public `product-covers` Supabase
    // Storage bucket and are rendered via next/image on the products list
    // and detail pages.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dxogmjaogjnjxitprsij.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  experimental: {
    serverActions: {
      // Next.js defaults Server Action request bodies to 1mb, which is too
      // small for product cover images / digital files (Phase 3). Raised to
      // match the digital-file Storage bucket cap (200MB) set in
      // supabase/migrations/0003_phase3_digital_products.sql. See the Phase 3
      // report for the caveat that Supabase's own platform-level Storage
      // upload limit (Dashboard > Settings > Storage) may be lower and, if
      // so, is the real effective ceiling regardless of this value.
      bodySizeLimit: "200mb",
    },
  },
};

export default nextConfig;
