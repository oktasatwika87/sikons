interface KolomBukuProps {
  judul: string[];
}

/** Baris judul kolom di atas halaman buku. Hanya hiasan untuk mata. */
export function KolomBuku({ judul }: KolomBukuProps) {
  return (
    <div className="g-kolom" aria-hidden="true">
      {judul.map((teks, i) => (
        <span key={i}>{teks}</span>
      ))}
    </div>
  );
}
