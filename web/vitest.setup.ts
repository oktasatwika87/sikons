import "@testing-library/jest-dom/vitest";
import { MotionGlobalConfig } from "motion/react";
import { vi } from "vitest";

// Animasi langsung ke posisi akhir, supaya test tidak ikut menunggu geraknya.
MotionGlobalConfig.skipAnimations = true;

// jsdom tidak punya matchMedia dan scrollIntoView. Test dijalankan seperti di
// layar lebar milik pengguna yang mengurangi gerak.
if (typeof window !== "undefined") {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: () => false,
  });
  Element.prototype.scrollIntoView = () => {};
}
