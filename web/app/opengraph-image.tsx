import { ImageResponse } from "next/og";

export const alt = "SIKONS, buku agenda konsultasi dosen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const MARGIN = "3px solid rgba(168, 50, 45, 0.55)";

/** Gambar yang muncul waktu tautan SIKONS dibagikan. */
export default function GambarPratinjau() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#F3F4F1",
          color: "#1E2124",
        }}
      >
        <div
          style={{
            width: 12,
            height: "100%",
            marginLeft: 128,
            borderLeft: MARGIN,
            borderRight: MARGIN,
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "flex-start",
            paddingLeft: 72,
          }}
        >
          <div style={{ fontSize: 148, fontWeight: 800, letterSpacing: -5 }}>
            SIKONS
          </div>
          <div style={{ marginTop: 4, fontSize: 46, color: "#4A5056" }}>
            Buku agenda konsultasi dosen
          </div>
          <div
            style={{
              marginTop: 52,
              padding: "10px 28px",
              border: "4px solid #1F4E8C",
              borderRadius: 10,
              background: "#D6E6F8",
              color: "#1F4E8C",
              fontSize: 40,
              fontWeight: 700,
              transform: "rotate(-4deg)",
            }}
          >
            Terjadwal
          </div>
        </div>
      </div>
    ),
    size
  );
}
