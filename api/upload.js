// POST /api/upload — upload foto artikel oleh admin.
// - Hanya admin bertoken sah (cek yang sama seperti api/admin.js).
// - Body JSON: { token, articleId, mime, data, oldFile? } dengan data
//   berupa gambar base64 (tanpa prefix "data:...;base64,").
// - JPG/PNG/WebP, maks. 2 MB. Disimpan sebagai blob PRIVAT di store yang
//   sama, pathname assets/artikel-<id>-<waktu>-<acak>.<ext>, disajikan
//   lewat GET /api/asset?f=<nama-file> seperti foto produk.
// - Base64 dipilih daripada multipart: tanpa dependensi tambahan, dan
//   ukuran total tetap di bawah batas body serverless Vercel (4,5 MB).
// - Foto lama (oldFile) dihapus bila ada, best-effort — gagal hapus
//   tidak menggagalkan upload.
import { put, del } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
import {
  getData, json, blobToken, verifyTokenFull,
  assetBlobUrl, validArticleImg,
} from '../lib/store.js';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB file asli
const MAX_BODY_BYTES = 7 * 1024 * 1024 / 2; // ~3,5 MB body JSON (base64 2 MB ≈ 2,7 MB)
const MAX_B64_CHARS = 3_000_000; // base64 untuk 2 MB ≈ 2,8 juta karakter
const MIME_TO_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const ARTICLE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

async function readRawBody(req, maxBytes) {
  // Batas body juga berlaku bila platform sudah mem-parse JSON duluan.
  if (req.body && typeof req.body === 'object') {
    if (JSON.stringify(req.body).length > maxBytes) throw new Error('Body terlalu besar.');
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('Body terlalu besar.');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Metode tidak diizinkan.' });
  let body;
  try {
    body = await readRawBody(req, MAX_BODY_BYTES);
  } catch {
    return json(res, 413, { error: 'File terlalu besar (maks. 2 MB).' });
  }
  try {
    // --- auth admin (sama seperti api/admin.js) ---
    const data = await getData();
    const t = verifyTokenFull(body.token);
    if (!t || !data.admin || t.username !== data.admin.username
      || t.tokenVersion !== (data.admin.tokenVersion || 0)) {
      return json(res, 401, { error: 'Sesi admin tidak valid atau sudah berakhir.' });
    }

    // --- hapus blob foto yatim (save artikel gagal setelah upload) ---
    if (body.action === 'delete') {
      const file = typeof body.file === 'string' ? body.file.trim() : '';
      if (!/^artikel-[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/.test(file)) {
        return json(res, 400, { error: 'Nama file tidak valid.' });
      }
      try { await del(assetBlobUrl(file), { token: blobToken() }); } catch { /* abaikan */ }
      return json(res, 200, { ok: true });
    }

    // --- validasi input ---
    const articleId = typeof body.articleId === 'string' ? body.articleId.trim().toLowerCase() : '';
    if (!ARTICLE_ID_RE.test(articleId)) {
      return json(res, 400, { error: 'ID artikel tidak valid.' });
    }
    const ext = MIME_TO_EXT[body.mime];
    if (!ext) {
      return json(res, 400, { error: 'Format gambar harus JPG, PNG, atau WebP.' });
    }
    const b64 = typeof body.data === 'string' ? body.data.replace(/\s/g, '') : '';
    if (!b64 || b64.length > MAX_B64_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
      return json(res, 400, { error: 'Data gambar tidak valid.' });
    }
    const buf = Buffer.from(b64, 'base64');
    if (!buf.length || buf.length > MAX_FILE_BYTES) {
      return json(res, 413, { error: 'File terlalu besar (maks. 2 MB).' });
    }
    // Cek isi file (magic bytes), bukan hanya klaim mime dari client.
    const magicOk = ext === 'jpg'
      ? buf[0] === 0xFF && buf[1] === 0xD8
      : ext === 'png'
        ? buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47
        : buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    if (!magicOk) {
      return json(res, 400, { error: 'Isi file bukan gambar JPG, PNG, atau WebP yang valid.' });
    }
    const oldFile = validArticleImg(body.oldFile);

    // --- simpan ke Blob privat ---
    const file = `artikel-${articleId}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}.${ext}`;
    await put(`assets/${file}`, buf, {
      access: 'private',
      addRandomSuffix: false,
      contentType: body.mime,
      token: blobToken(),
    });

    // --- hapus foto lama bila diganti (best-effort) ---
    if (oldFile && oldFile !== file) {
      try { await del(assetBlobUrl(oldFile), { token: blobToken() }); } catch { /* abaikan */ }
    }
    return json(res, 200, { ok: true, file });
  } catch (e) {
    console.error('api/upload gagal:', e);
    return json(res, 500, { error: 'Terjadi gangguan. Coba lagi sebentar.' });
  }
}
