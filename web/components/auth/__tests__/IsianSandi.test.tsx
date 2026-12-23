import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { IsianSandi } from "@/components/auth/IsianSandi";

// Formulir daftar tidak punya isian ulang kata sandi. Gantinya tombol mata ini,
// supaya salah ketik kelihatan sebelum dikirim.
describe("IsianSandi", () => {
  it("ketikannya tersembunyi, dan bisa ditampilkan lewat tombol mata", async () => {
    const user = userEvent.setup();
    render(<IsianSandi nomor={4} name="password" />);

    const isian = screen.getByLabelText("Kata sandi");
    await user.type(isian, "password123");
    expect(isian).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Tampilkan kata sandi" }));
    expect(isian).toHaveAttribute("type", "text");
    expect(isian).toHaveValue("password123");

    await user.click(screen.getByRole("button", { name: "Sembunyikan kata sandi" }));
    expect(isian).toHaveAttribute("type", "password");
  });
});
