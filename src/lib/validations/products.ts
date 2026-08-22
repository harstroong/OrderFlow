import { z } from "zod";

export const PRODUCT_TYPES = ["digital", "physical"] as const;
export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;

export const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB, matches the storage bucket cap
export const ACCEPTED_COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Digital files aren't restricted to a single mime type (spec: PDF, ZIP, MP4,
// DOCX, XLSX, ...). We only enforce the size cap here; the Storage bucket
// itself has no allowed_mime_types restriction (see migration 0003).
export const MAX_DIGITAL_FILE_BYTES = 200 * 1024 * 1024; // 200 MB, matches bucket cap

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama produk minimal 3 karakter")
    .max(150, "Nama produk maksimal 150 karakter"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter")
    .max(160, "Slug maksimal 160 karakter")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung"),
  description: z.string().trim().max(5000, "Deskripsi terlalu panjang").optional().or(z.literal("")),
  type: z.enum(PRODUCT_TYPES).default("digital"),
  price: z.coerce
    .number({ message: "Harga harus berupa angka" })
    .min(0, "Harga tidak boleh negatif")
    .max(999_999_999, "Harga terlalu besar"),
  status: z.enum(["draft", "active"]).default("draft"),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
