// API publik: katalog + konten halaman untuk semua pengunjung.
// Tidak pernah mengembalikan data admin (hash password, kunci login).
import { getData, json } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Metode tidak diizinkan' });
  try {
    const data = await getData();
    // Artikel: hanya yang berstatus tampil; dokumen lama tanpa field
    // articles tetap jalan (fallback array kosong, halaman memakai hardcode).
    const articles = Array.isArray(data.articles) ? data.articles : [];
    return json(res, 200, {
      products: data.products.filter((p) => p.status !== 'hidden'),
      content: data.content,
      articles: articles.filter((a) => a.status !== 'hidden'),
    });
  } catch (e) {
    console.error('api/public gagal:', e);
    return json(res, 500, { error: 'Katalog belum bisa dimuat. Coba lagi sebentar.' });
  }
}
