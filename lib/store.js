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

// Penyimpanan memakai SATU dokumen JSON di Blob, tapi setiap penulisan
// memakai pathname UNIK (data-<waktu>-<acak>.json). Alasannya: menimpa
// pathname yang sama tidak konsisten dibaca — CDN bisa menyajikan versi
// lama sesaat setelah tulis, dan itu fatal untuk kunci login. Dengan
// pathname baru, baca selalu mengambil blob terbaru dari list() API
// (bukan dari cache CDN), dan versi lama dihapus setelah tulis berhasil.
const DATA_PREFIX = process.env.BLOB_DATA_PREFIX || 'data-';
const LEGACY_PATHNAME = 'data.json';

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
  const blobs = await listDataBlobs(token);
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
  // Verifikasi lewat list(): tulisan baru harus jadi yang terbaru.
  for (let i = 0; i < 5; i++) {
    const blobs = await listDataBlobs(token);
    if (latestBlob(blobs)?.pathname === name) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  // Bersihkan versi lama (best effort — gagal hapus tidak menggagalkan tulis).
  try {
    const blobs = await listDataBlobs(token);
    for (const b of blobs) {
      if (b.pathname !== name) {
        const { del } = await import('@vercel/blob');
        await del(b.url, { token }).catch(() => {});
      }
    }
  } catch (e) { /* abaikan */ }
  return data;
}

/** Ambil data; kalau Blob masih kosong, isi sekali dari seed.
    Kalau dokumen ADA tapi tidak terbaca, lempar error — jangan pernah
    menimpa data admin/produk yang sudah ada dengan seed. */
export async function getData() {
  const { found, data } = await readRaw();
  if (found) {
    if (data && Array.isArray(data.products)) return data;
    throw new Error('data.json ada tapi tidak terbaca/rusak');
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

export function makeToken(username) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_MINUTES * 60 * 1000 }),
  ).toString('base64url');
  const sig = createHmac('sha256', adminSecret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

export function verifyToken(token) {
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
    return data.u || null;
  } catch {
    return null;
  }
}

// ---------- validasi ----------

export function cleanStr(v, max = 2000) {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

const ALLOWED_IMG = new Set([
  '/api/asset?f=durian.jpg', '/api/asset?f=alpukat.jpg', '/api/asset?f=mangga.jpg',
  '/api/asset?f=pisang.jpg', '/api/asset?f=tomat.jpg', '/api/asset?f=terong.jpg',
  '/api/asset?f=maggot.jpg', '/api/asset?f=ayam.jpg', '/api/asset?f=telur.jpg',
  '/api/asset?f=kebun.jpg', '/api/asset?f=hero.jpg', '/api/asset?f=logo.png',
]);

export function validProduct(p) {
  if (!p || typeof p !== 'object') return null;
  const name = cleanStr(p.name, 60);
  if (!name) return null;
  const cat = p.cat === 'peternakan' ? 'peternakan' : 'pertanian';
  const status = ['ready', 'soon', 'hidden'].includes(p.status) ? p.status : 'ready';
  let price = null;
  if (p.price !== null && p.price !== undefined && p.price !== '') {
    price = Math.floor(Number(p.price));
    if (Number.isNaN(price) || price < 0) return null;
  }
  let stock = Math.floor(Number(p.stock));
  if (Number.isNaN(stock) || stock < 0) stock = 0;
  return {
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
      if (key === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) continue;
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
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
