"use client";

import type { ReactNode } from "react";
import { LazyMotion, MotionConfig } from "motion/react";

const muatFitur = () => import("./fitur-gerak").then((modul) => modul.default);

/**
 * Pengaturan animasi untuk seluruh aplikasi. Mode strict melarang `motion.*`,
 * jadi komponen harus memakai `m.*` yang jauh lebih kecil ukurannya.
 */
export function GerakProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={muatFitur} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
