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
 * Confirm password adalah field UI murni, tidak dikirim ke backend.
 * identity_number tanpa format baku: backend tidak punya validator.
 */
export const registerSchema = z
  .object({
    email: z.string().min(1, "Email wajib diisi"),
    password: z
      .string()
      .min(8, "Kata sandi minimal 8 karakter")
      .max(72, "Kata sandi maksimal 72 karakter"),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
    full_name: z.string().min(1, "Nama lengkap wajib diisi").trim(),
    identity_number: z.string().min(1, "Nomor identitas wajib diisi"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Kata sandi dan konfirmasi tidak cocok",
    path: ["confirmPassword"],
  });

export type RegisterValues = z.infer<typeof registerSchema>;
