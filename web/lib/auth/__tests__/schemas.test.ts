import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";

describe("loginSchema", () => {
  it("valid: email + password terisi", () => {
    const result = loginSchema.safeParse({ email: "test@example.com", password: "password123" });
    expect(result.success).toBe(true);
  });

  it("invalid: email kosong", () => {
    const result = loginSchema.safeParse({ email: "", password: "password123" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Email belum diisi.");
  });

  it("invalid: password kosong", () => {
    const result = loginSchema.safeParse({ email: "test@example.com", password: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Kata sandi belum diisi.");
  });
});

describe("registerSchema", () => {
  it("valid: semua field terisi", () => {
    const result = registerSchema.safeParse({
      email: "student@uni.ac.id",
      password: "password123",
      full_name: "Budi Santoso",
      identity_number: "1234567890",
    });
    expect(result.success).toBe(true);
  });

  it("invalid: password < 8 karakter", () => {
    const result = registerSchema.safeParse({
      email: "test@example.com",
      password: "short",
      full_name: "Budi",
      identity_number: "123",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Kata sandi minimal 8 karakter.");
  });

  it("invalid: full_name kosong", () => {
    const result = registerSchema.safeParse({
      email: "test@example.com",
      password: "password123",
      full_name: "",
      identity_number: "123",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Nama belum diisi.");
  });

  it("invalid: identity_number kosong", () => {
    const result = registerSchema.safeParse({
      email: "test@example.com",
      password: "password123",
      full_name: "Budi",
      identity_number: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("NIM belum diisi.");
  });

  it("TIDAK ada validasi format identity_number (backend tidak punya)", () => {
    const result = registerSchema.safeParse({
      email: "test@example.com",
      password: "password123",
      full_name: "Budi",
      identity_number: "NIMPALSUSU",
    });
    expect(result.success).toBe(true);
  });
});
