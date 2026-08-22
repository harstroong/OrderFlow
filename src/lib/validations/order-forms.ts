import { z } from "zod";

export const ORDER_FORM_STATUSES = ["draft", "active", "archived"] as const;
export const FIELD_TYPES = ["text", "email", "phone", "textarea", "number", "select", "checkbox"] as const;

const slugRegex = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const colorRegex = /^#[0-9a-fA-F]{6}$/;

export const orderFormFieldSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Label kolom wajib diisi.").max(150, "Label terlalu panjang."),
  fieldType: z.enum(FIELD_TYPES),
  name: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Nama kolom wajib diisi.")
    .max(100, "Nama kolom terlalu panjang.")
    .regex(/^[a-z0-9_]+$/, "Nama kolom hanya boleh huruf kecil, angka, dan underscore."),
  placeholder: z.string().trim().max(200).optional().or(z.literal("")),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1)).max(20).optional(),
  sortOrder: z.number().int().default(0),
});

export type OrderFormFieldValues = z.infer<typeof orderFormFieldSchema>;

export const orderFormFieldsArraySchema = z.array(orderFormFieldSchema).max(30, "Maksimal 30 kolom kustom.");

export const createOrderFormSchema = z.object({
  name: z.string().trim().min(3, "Nama form minimal 3 karakter.").max(150, "Nama form maksimal 150 karakter."),
  productId: z.string().uuid("Pilih produk terlebih dahulu."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter.")
    .max(160, "Slug maksimal 160 karakter.")
    .regex(slugRegex, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  title: z.string().trim().max(200, "Judul terlalu panjang.").optional().or(z.literal("")),
  subtitle: z.string().trim().max(200, "Subjudul terlalu panjang.").optional().or(z.literal("")),
  buttonText: z.string().trim().min(1, "Teks tombol wajib diisi.").max(60, "Teks tombol terlalu panjang.").default("Beli Sekarang"),
  collectName: z.coerce.boolean().default(true),
  collectPhone: z.coerce.boolean().default(true),
  collectAddress: z.coerce.boolean().default(false),
});

export type CreateOrderFormValues = z.infer<typeof createOrderFormSchema>;

export const orderFormSettingsSchema = z.object({
  name: z.string().trim().min(3, "Nama form minimal 3 karakter.").max(150, "Nama form maksimal 150 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Slug minimal 3 karakter.")
    .max(160, "Slug maksimal 160 karakter.")
    .regex(slugRegex, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  title: z.string().trim().max(200).optional().or(z.literal("")),
  subtitle: z.string().trim().max(200).optional().or(z.literal("")),
  buttonText: z.string().trim().min(1, "Teks tombol wajib diisi.").max(60),
  successTitle: z.string().trim().min(1, "Judul sukses wajib diisi.").max(200),
  successMessage: z.string().trim().min(1, "Pesan sukses wajib diisi.").max(1000),
  collectName: z.coerce.boolean(),
  collectPhone: z.coerce.boolean(),
  collectAddress: z.coerce.boolean(),
  primaryColor: z.string().trim().regex(colorRegex, "Warna harus format hex, contoh #4338CA.").default("#4338ca"),
  backgroundColor: z.string().trim().regex(colorRegex, "Warna harus format hex, contoh #FFFFFF.").default("#ffffff"),
  showProductCover: z.coerce.boolean(),
  showProductDescription: z.coerce.boolean(),
  showPrice: z.coerce.boolean(),
  showSecureBadge: z.coerce.boolean(),
  redirectAfterSubmit: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || /^https?:\/\//.test(v), "URL harus diawali http:// atau https://"),
});

export type OrderFormSettingsValues = z.infer<typeof orderFormSettingsSchema>;
