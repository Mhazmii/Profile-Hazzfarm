// Seed manual SATU KALI untuk store Vercel Blob yang benar-benar kosong.
//
// Dipakai HANYA saat store memang baru/kosong (misalnya project dibuat ulang).
// Menolak bila store sudah berisi data — tidak pernah menimpa data yang ada
// (akun admin, produk, konten). BUKAN bagian API web; file ini tidak disajikan
// ke pengunjung.
//
// Jalankan dari folder project dengan token Blob milik project:
//   BLOB_READ_WRITE_TOKEN=... node scripts/seed-store.mjs
import { seedStoreIfEmpty } from '../lib/store.js';

try {
  const seed = await seedStoreIfEmpty();
  console.log('Seed berhasil. Produk:', seed.products.length);
} catch (e) {
  console.error('Seed dibatalkan/gagal:', e.message);
  process.exit(1);
}
