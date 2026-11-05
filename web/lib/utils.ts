import { createCn } from "cn/config";

// Ukuran huruf tambahan dari @theme di app/globals.css. Tanpa daftar ini cn()
// membaca "text-jam" sebagai warna teks, sehingga cn("text-jam", "text-primary")
// diam-diam membuang text-jam.
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["mini", "jam", "jam-besar", "judul-masuk"] }],
    },
  },
});
