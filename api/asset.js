// GET /api/asset?f=<nama-file> — menyajikan gambar aset (logo, foto produk)
// yang disimpan sebagai blob PRIVAT di Vercel Blob. Gambar tidak bisa
// diakses publik langsung dari store privat, jadi fungsi ini mengambilnya
// dengan token server lalu meneruskannya ke browser dengan cache panjang
// (nama file tidak pernah berubah isinya).
import { blobToken } from '../lib/store.js';

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const STORE_HOST = 'b1bmqtmqpjxuiwym.private.blob.vercel-storage.com';

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Metode tidak diizinkan.' });
    const f = String(req.query.f || '');
    if (!/^[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/i.test(f)) {
      return res.status(400).json({ error: 'Nama file tidak valid.' });
    }
    const ext = f.slice(f.lastIndexOf('.')).toLowerCase();
    const url = `https://${STORE_HOST}/assets/${f}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${blobToken()}` }, cache: 'no-store' });
    if (!r.ok) return res.status(404).json({ error: 'Gambar tidak ditemukan.' });
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(buf);
  } catch (e) {
    console.error('api/asset gagal:', e);
    return res.status(500).json({ error: 'Terjadi gangguan.' });
  }
}
