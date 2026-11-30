// Lapisan data Hazz Farm: Vercel Blob (JSON) + auth server-side.
//
// - Seluruh data (admin, produk, konten halaman) tinggal di satu dokumen
//   JSON privat di Blob store "hazzfarm-data". Pengunjung tidak pernah
//   bisa membaca dokumen ini langsung — hanya lewat API server.
// - Password admin disimpan sebagai hash scrypt + salt, tidak pernah polos.
// - Sesi memakai token HMAC-SHA256 (ADMIN_SECRET) yang kedaluwarsa 30 menit.
import { put, list } from '@vercel/blob';
import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { seedData } from './seed.js';

const SESSION_MINUTES = 30;
export const LOCK_SCHEDULE_MIN = [15, 30, 60, 120, 240]; // makin lama tiap kuncian

export function blobToken() {
  const t = process.env.BLOB_READ_WRITE_TOKEN;
  if (!t) throw new Error('BLOB_READ_WRITE_TOKEN belum terpasang');
  return t;
}

// Host store Blob privat yang sama dipakai api/asset.js — dipakai juga
// untuk menghapus blob foto lama (upload ganti foto / hapus artikel).
export const ASSET_BLOB_HOST = 'b1bmqtmqpjxuiwym.private.blob.vercel-storage.com';
export function assetBlobUrl(file) {
  return `https://${ASSET_BLOB_HOST}/assets/${file}`;
}

// Penyimpanan memakai SATU dokumen JSON di Blob, tapi setiap penulisan
// memakai pathname UNIK (data-<waktu>-<acak>.json). Alasannya: menimpa
// pathname yang sama tidak konsisten dibaca — CDN bisa menyajikan versi
// lama sesaat setelah tulis, dan itu fatal untuk kunci login. Dengan
// pathname baru, baca selalu mengambil blob terbaru dari list() API
// (bukan dari cache CDN), dan versi lama dihapus setelah tulis berhasil.
const DATA_PREFIX = process.env.BLOB_DATA_PREFIX || 'data-';
const LEGACY_PATHNAME = 'data.json';

// --- Anti-reseed (perbaikan insiden 29 Nov 2026) ---
// list() Vercel Blob bisa SESAAAT mengembalikan daftar kosong saat propagasi
// (misalnya beririsan dengan penghapusan blob lama setelah tulis). Versi lama
// kode menyimpulkan "store kosong" dari satu kali list() lalu menimpa seluruh
// data dengan seed — akun admin, produk, dan konten ikut hilang, dan /admin
// kembali ke mode setup sehingga siapa pun bisa mengambil alih situs.
// Aturannya sekarang:
//   1. list() diulang beberapa kali dengan jeda sebelum yakin store kosong.
//   2. getData() TIDAK PERNAH reseed diam-diam — kalau tetap kosong, GAGAL.
//      Seed awal hanya lewat jalur manual eksplisit (seedStoreIfEmpty).
//   3. writeBlob() hanya menghapus blob lama SETELAH blob baru terkonfirmasi
//      terlihat di list() dua kali berturut-turut, dan SELALU menyisakan satu
//      versi sebelumnya sebagai cadangan — store tidak boleh tinggal nol blob.
const READ_RETRIES = 5; // berapa kali list() diulang sebelum yakin kosong
const READ_RETRY_MS = 400; // jeda antar percobaan (ms)
const WRITE_CONFIRM_READS = 2; // blob baru harus terlihat berturut-turut
const WRITE_CONFIRM_MS = 400;

async function listDataBlobsWithRetry(token) {
  let last = [];
  for (let i = 0; i < READ_RETRIES; i++) {
    last = await listDataBlobs(token);
    if (last.length) return last;
    if (i < READ_RETRIES - 1) await new Promise((r) => setTimeout(r, READ_RETRY_MS));
  }
  return last; // [] hanya setelah semua percobaan gagal menemukan blob
}

async function listDataBlobs(token) {
  const { blobs } = await list({ prefix: DATA_PREFIX, token });
  const re = new RegExp('^' + DATA_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\d+-[0-9a-f]+\\.json$');
  return blobs.filter((b) => re.test(b.pathname));
}

function latestBlob(blobs) {
  if (!blobs.length) return null;
  return blobs.reduce((a, b) => (new Date(b.uploadedAt) > new Date(a.uploadedAt) ? b : a));
}

async function readRaw() {
  const token = blobToken();
  const blobs = await listDataBlobsWithRetry(token);
  let hit = latestBlob(blobs);
  if (!hit && DATA_PREFIX === 'data-') {
    // Fallback: dokumen lama satu-nama (bila pernah dibuat deployment awal).
    const { blobs: legacy } = await list({ prefix: LEGACY_PATHNAME, token });
    hit = legacy.find((b) => b.pathname === LEGACY_PATHNAME) || null;
  }
  if (!hit) return { found: false, data: null };
  const res = await fetch(hit.url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return { found: true, data: null };
  return { found: true, data: await res.json() };
}

async function writeBlob(data) {
  const token = blobToken();
  data.meta = { ...(data.meta || {}), updatedAt: new Date().toISOString() };
  data.version = (data.version || 0) + 1;
  const name = `${DATA_PREFIX}${Date.now()}-${randomBytes(4).toString('hex')}.json`;
  await put(name, JSON.stringify(data), {
    access: 'private',
    addRandomSuffix: false,
    contentType: 'application/json',
    token,
  });
  // Konfirmasi blob baru terlihat di list() DUA KALI berturut-turut sebelum
  // menyentuh blob lama — satu kali lihat bisa jadi hasil cache/stale.
  let confirmed = 0;
  for (let i = 0; i < 6 && confirmed < WRITE_CONFIRM_READS; i++) {
    const blobs = await listDataBlobs(token);
    if (latestBlob(blobs)?.pathname === name) confirmed += 1;
    else confirmed = 0;
    if (confirmed < WRITE_CONFIRM_READS) await new Promise((r) => setTimeout(r, WRITE_CONFIRM_MS));
  }
  if (confirmed < WRITE_CONFIRM_READS) {
    // Blob baru belum terkonfirmasi — JANGAN hapus blob lama. Data lama tetap
    // jadi cadangan dan pembaca berikutnya masih menemukannya.
    console.error('writeBlob: blob baru tidak terkonfirmasi di list(), blob lama dipertahankan:', name);
    return data;
  }
  // Hapus versi lama, tapi SELALU sisakan satu versi sebelumnya sebagai
  // cadangan — store tidak boleh pernah tinggal nol blob.
  try {
    const blobs = await listDataBlobs(token);
    const others = blobs
      .filter((b) => b.pathname !== name)
      .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    for (const b of others.slice(1)) {
      const { del } = await import('@vercel/blob');
      await del(b.url, { token }).catch(() => {});
    }
  } catch (e) { /* abaikan */ }
  return data;
}

/** Ambil data. GAGAL dengan error bila store tampak kosong setelah retry —
    jangan pernah reseed diam-diam (lihat catatan anti-reseed di atas).
    Kalau dokumen ADA tapi tidak terbaca, lempar error juga — jangan pernah
    menimpa data admin/produk yang sudah ada dengan seed. */
export async function getData() {
  const { found, data } = await readRaw();
  if (found) {
    if (data && Array.isArray(data.products)) return data;
    throw new Error('data.json ada tapi tidak terbaca/rusak');
  }
  throw new Error('Store data tidak ditemukan setelah beberapa kali percobaan. Reseed otomatis dimatikan demi keamanan — jalankan seed manual bila store memang baru.');
}

/** Seed manual SATU KALI untuk store yang benar-benar kosong (misalnya saat
    pertama kali dibuat). Menolak bila ada blob apa pun — tidak pernah
    menimpa data yang ada. Dijalankan lewat scripts/seed-store.mjs, bukan
    dari API publik. */
export async function seedStoreIfEmpty() {
  const token = blobToken();
  const blobs = await listDataBlobsWithRetry(token);
  if (blobs.length) throw new Error('Store sudah berisi data — seed dibatalkan.');
  if (DATA_PREFIX === 'data-') {
    const { blobs: legacy } = await list({ prefix: LEGACY_PATHNAME, token });
    if (legacy.some((b) => b.pathname === LEGACY_PATHNAME)) {
      throw new Error('Store sudah berisi data (legacy) — seed dibatalkan.');
    }
  }
  const seed = JSON.parse(JSON.stringify(seedData));
  await writeBlob(seed);
  return seed;
}

export async function saveData(data) {
  return writeBlob(data);
}

// ---------- password & sesi ----------

export function newSalt() {
  return randomBytes(16).toString('hex');
}

export function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}

export function verifyPassword(password, salt, hash) {
  try {
    const a = Buffer.from(hashPassword(password, salt), 'hex');
    const b = Buffer.from(hash, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function adminSecret() {
  const s = process.env.ADMIN_SECRET;
  if (!s) throw new Error('ADMIN_SECRET belum terpasang');
  return s;
}

export function makeToken(username, tokenVersion = 0) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_MINUTES * 60 * 1000, v: tokenVersion }),
  ).toString('base64url');
  const sig = createHmac('sha256', adminSecret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

// Kembalikan { username, tokenVersion } bila token sah dan belum kedaluwarsa.
// Versi token dicocokkan dengan data.admin.tokenVersion oleh pemanggil —
// ganti password menaikkan versi sehingga semua sesi lama langsung mati.
export function verifyTokenFull(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expect = createHmac('sha256', adminSecret()).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expect);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || Date.now() > data.exp) return null;
    if (typeof data.u !== 'string' || !data.u) return null;
    return { username: data.u, tokenVersion: typeof data.v === 'number' ? data.v : 0 };
  } catch {
    return null;
  }
}

export function verifyToken(token) {
  const full = verifyTokenFull(token);
  return full ? full.username : null;
}

// ---------- validasi ----------

export function cleanStr(v, max = 2000) {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

export const ALLOWED_IMG = new Set([
  '/api/asset?f=durian.jpg', '/api/asset?f=alpukat.jpg', '/api/asset?f=mangga.jpg',
  '/api/asset?f=pisang.jpg', '/api/asset?f=tomat.jpg', '/api/asset?f=terong.jpg',
  '/api/asset?f=maggot.jpg', '/api/asset?f=ayam.jpg', '/api/asset?f=telur.jpg',
  '/api/asset?f=kebun.jpg', '/api/asset?f=hero.jpg', '/api/asset?f=logo.png',
]);

// Batas wajar supaya nilai absurd tidak bisa masuk lewat API admin.
export const MAX_STOCK = 1000000;
export const MAX_BODY_BYTES = 512 * 1024; // 512 KB — cukup untuk produk/konten

export function validProduct(p) {
  if (!p || typeof p !== 'object') return null;
  const name = cleanStr(p.name, 60);
  if (!name) return null;
  const cat = p.cat === 'peternakan' ? 'peternakan' : 'pertanian';
  const status = ['ready', 'soon', 'hidden'].includes(p.status) ? p.status : 'ready';
  let price = null;
  if (p.price !== null && p.price !== undefined && p.price !== '') {
    price = Math.floor(Number(p.price));
    if (!Number.isFinite(price) || price < 0) return null;
  }
  let stock = Math.floor(Number(p.stock));
  if (Number.isNaN(stock) || stock < 0) stock = 0;
  if (stock > MAX_STOCK) stock = MAX_STOCK;
  const out = {
    id: typeof p.id === 'string' && p.id ? p.id.slice(0, 40) : 'p' + Date.now().toString(36),
    name,
    cat,
    price,
    unit: cleanStr(p.unit, 20) || 'pcs',
    stock,
    status,
    badge: cleanStr(p.badge, 24),
    img: ALLOWED_IMG.has(p.img) ? p.img : '/api/asset?f=durian.jpg',
    desc: cleanStr(p.desc, 220),
  };
  // Status sebelum disembunyikan (dipakai toggle untuk kembali ke 'soon').
  if (['ready', 'soon'].includes(p.prevStatus)) out.prevStatus = p.prevStatus;
  return out;
}

// Nama file foto artikel: hanya nama file (tanpa path/URL), pola yang sama
// dengan yang diterima api/asset.js. Kosong/tidak valid = tanpa foto.
export const ARTICLE_IMG_RE = /^[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/;
export function validArticleImg(v) {
  if (typeof v !== 'string') return '';
  const f = v.trim().toLowerCase();
  return ARTICLE_IMG_RE.test(f) ? f : '';
}

export function validArticle(a) {
  if (!a || typeof a !== 'object') return null;
  const title = cleanStr(a.title, 120);
  if (!title) return null;
  const status = a.status === 'hidden' ? 'hidden' : 'ready';
  return {
    id: typeof a.id === 'string' && a.id ? a.id.slice(0, 40) : 'a' + Date.now().toString(36),
    title,
    intro: cleanStr(a.intro, 500),
    body: cleanStr(a.body, 5000),
    status,
    img: validArticleImg(a.img),
    createdAt: typeof a.createdAt === 'string' && a.createdAt ? a.createdAt.slice(0, 30) : new Date().toISOString(),
  };
}

export function validContentPatch(patch, current) {
  const out = JSON.parse(JSON.stringify(current));
  const fields = {
    hero: ['kicker', 'title', 'titleEm', 'lead', 'badgeTitle', 'badgeText'],
    tentang: ['title', 'text', 'location', 'manager'],
    lini: ['title', 'text'],
    kemitraan: ['title', 'text'],
    contact: ['address', 'waDisplay', 'waNumber', 'waLine', 'email', 'instagram'],
    cod: ['bandar', 'luar', 'full'],
  };
  for (const [section, keys] of Object.entries(fields)) {
    if (!patch || typeof patch[section] !== 'object') continue;
    for (const key of keys) {
      if (typeof patch[section][key] !== 'string') continue;
      let v = patch[section][key].trim().slice(0, 2000);
      if (key === 'waNumber') v = v.replace(/[^0-9]/g, '').slice(0, 15);
      if (key === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('Email tidak valid.');
      out[section] = out[section] || {};
      out[section][key] = v;
    }
  }
  return out;
}

// ---------- util respons ----------

export function json(res, status, obj) {
  res.status(status).json(obj);
}

export async function readJsonBody(req) {
  // Batas body juga berlaku bila platform sudah mem-parse JSON duluan:
  // ukur dari hasil stringify, bukan dari stream yang tidak lagi ada.
  if (req.body && typeof req.body === 'object') {
    if (JSON.stringify(req.body).length > MAX_BODY_BYTES) throw new Error('Body terlalu besar.');
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('Body terlalu besar.');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (JSON.stringify(parsed).length > MAX_BODY_BYTES) throw new Error('Body terlalu besar.');
  return parsed;
}
