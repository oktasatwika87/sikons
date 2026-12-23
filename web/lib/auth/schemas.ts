import { z } from "zod";

/** Email wajib "@": sesuai validasi backend (strings.Contains). */
const email = z
  .string()
  .trim()
  .min(1, "Email belum diisi.")
  .includes("@", { message: "Email belum benar." });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Kata sandi belum diisi."),
});

export type LoginValues = z.infer<typeof loginSchema>;

/**
 * Register: field persis sama dengan registerRequest di backend:
 * email, password, full_name, identity_number.
 * Tidak ada field role (hardcoded 'student' di backend).
 *
 * identity_number tanpa format baku: backend tidak punya validator.
 */
export const registerSchema = z.object({
  full_name: z.string().trim().min(1, "Nama belum diisi."),
  identity_number: z.string().trim().min(1, "NIM belum diisi."),
  email,
  password: z
    .string()
    .min(1, "Kata sandi belum diisi.")
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(72, "Kata sandi maksimal 72 karakter."),
});

export type RegisterValues = z.infer<typeof registerSchema>;
