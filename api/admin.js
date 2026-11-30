// API admin: semua aksi dicek token sesinya di server.
// Tanpa token yang sah, setiap aksi ditolak — menyembunyikan tombol di
// halaman saja tidak cukup.
import {
  getData, saveData, json, readJsonBody,
  newSalt, hashPassword, verifyPassword, verifyTokenFull, makeToken,
  validProduct, validContentPatch, validArticle, cleanStr, MAX_STOCK,
  blobToken, assetBlobUrl, ALLOWED_IMG, validArticleImg,
} from '../lib/store.js';

// Hapus blob foto artikel bila sudah tidak dipakai lagi (diganti/dihapus).
// Best-effort: gagal hapus tidak menggagalkan aksi admin.
async function deleteArticlePhoto(file) {
  if (!file) return;
  try {
    const { del } = await import('@vercel/blob');
    await del(assetBlobUrl(file), { token: blobToken() });
  } catch { /* abaikan */ }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Metode tidak diizinkan' });
  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    return json(res, 400, { error: 'Data tidak valid.' });
  }

  try {
    const data = await getData();
    const t = verifyTokenFull(body.token);
    // Token harus sah, milik admin saat ini, DAN versinya cocok — ganti
    // password menaikkan versi sehingga sesi lama langsung tidak berlaku.
    if (!t || !data.admin || t.username !== data.admin.username
      || t.tokenVersion !== (data.admin.tokenVersion || 0)) {
      return json(res, 401, { error: 'Sesi admin tidak valid atau sudah berakhir.' });
    }
    const username = t.username;

    const action = body.action;

    if (action === 'state') {
      return json(res, 200, { products: data.products, content: data.content, articles: data.articles || [], username });
    }

    if (action === 'saveProduct') {
      if (typeof body.product?.img === 'string' && body.product.img && !ALLOWED_IMG.has(body.product.img)) {
        return json(res, 400, { error: 'Foto produk tidak valid.' });
      }
      const p = validProduct(body.product);
      if (!p) return json(res, 400, { error: 'Data produk tidak valid.' });
      const i = data.products.findIndex((x) => x.id === p.id);
      if (i >= 0) data.products[i] = p;
      else data.products.push(p);
      await saveData(data);
      return json(res, 200, { ok: true, products: data.products });
    }

    if (action === 'deleteProduct') {
      const id = cleanStr(body.id, 40);
      if (!data.products.some((x) => x.id === id)) return json(res, 404, { error: 'Produk tidak ditemukan.' });
      data.products = data.products.filter((x) => x.id !== id);
      await saveData(data);
      return json(res, 200, { ok: true, products: data.products });
    }

    if (action === 'setStock') {
      const id = cleanStr(body.id, 40);
      const p = data.products.find((x) => x.id === id);
      if (!p) return json(res, 404, { error: 'Produk tidak ditemukan.' });
      p.stock = Math.min(MAX_STOCK, Math.max(0, p.stock + Math.trunc(Number(body.delta) || 0)));
      await saveData(data);
      return json(res, 200, { ok: true, products: data.products });
    }

    if (action === 'toggleProduct') {
      const id = cleanStr(body.id, 40);
      const p = data.products.find((x) => x.id === id);
      if (!p) return json(res, 404, { error: 'Produk tidak ditemukan.' });
      if (p.status === 'hidden') {
        p.status = p.prevStatus || 'ready';
        delete p.prevStatus;
      } else {
        p.prevStatus = p.status;
        p.status = 'hidden';
      }
      await saveData(data);
      return json(res, 200, { ok: true, products: data.products });
    }

    if (action === 'saveArticle') {
      if (typeof body.article?.img === 'string' && body.article.img && !validArticleImg(body.article.img)) {
        return json(res, 400, { error: 'Foto artikel tidak valid.' });
      }
      const a = validArticle(body.article);
      if (!a) return json(res, 400, { error: 'Data artikel tidak valid.' });
      if (!Array.isArray(data.articles)) data.articles = [];
      const i = data.articles.findIndex((x) => x.id === a.id);
      const oldImg = i >= 0 ? (data.articles[i].img || '') : '';
      if (i >= 0) {
        // Edit tidak boleh me-reset createdAt / body yang sudah tersimpan.
        a.createdAt = data.articles[i].createdAt || a.createdAt;
        if (body.article == null || body.article.body === undefined) a.body = data.articles[i].body || '';
        data.articles[i] = a;
      } else data.articles.push(a);
      await saveData(data);
      // Foto lama sudah tidak dipakai lagi (diganti / dihapus) → bersihkan blob-nya.
      if (oldImg && oldImg !== a.img) await deleteArticlePhoto(oldImg);
      return json(res, 200, { ok: true, articles: data.articles });
    }

    if (action === 'deleteArticle') {
      const id = cleanStr(body.id, 40);
      if (!Array.isArray(data.articles)) data.articles = [];
      const gone = data.articles.find((x) => x.id === id);
      if (!gone) return json(res, 404, { error: 'Artikel tidak ditemukan.' });
      data.articles = data.articles.filter((x) => x.id !== id);
      await saveData(data);
      if (gone && gone.img) await deleteArticlePhoto(gone.img);
      return json(res, 200, { ok: true, articles: data.articles });
    }

    if (action === 'toggleArticle') {
      const id = cleanStr(body.id, 40);
      if (!Array.isArray(data.articles)) data.articles = [];
      const a = data.articles.find((x) => x.id === id);
      if (!a) return json(res, 404, { error: 'Artikel tidak ditemukan.' });
      a.status = a.status === 'hidden' ? 'ready' : 'hidden';
      await saveData(data);
      return json(res, 200, { ok: true, articles: data.articles });
    }

    if (action === 'saveContent') {
      let patched;
      try {
        patched = validContentPatch(body.content, data.content);
      } catch (e) {
        return json(res, 400, { error: e.message || 'Konten tidak valid.' });
      }
      data.content = patched;
      await saveData(data);
      return json(res, 200, { ok: true, content: data.content });
    }

    if (action === 'changePassword') {
      const cur = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const next = typeof body.newPassword === 'string' ? body.newPassword : '';
      const confirm = typeof body.confirm === 'string' ? body.confirm : '';
      if (!verifyPassword(cur, data.admin.salt, data.admin.hash)) {
        return json(res, 401, { error: 'Password lama salah.' });
      }
      if (next.length < 8) return json(res, 400, { error: 'Password baru minimal 8 karakter.' });
      if (next === cur) return json(res, 400, { error: 'Password baru tidak boleh sama dengan password lama.' });
      if (next !== confirm) return json(res, 400, { error: 'Konfirmasi password baru tidak sama.' });
      const salt = newSalt();
      data.admin.salt = salt;
      data.admin.hash = hashPassword(next, salt);
      // Matikan semua sesi yang sedang berjalan (termasuk perangkat lain).
      data.admin.tokenVersion = (data.admin.tokenVersion || 0) + 1;
      await saveData(data);
      // Sesi sendiri tetap hidup: balas dengan token versi baru.
      return json(res, 200, { ok: true, token: makeToken(username, data.admin.tokenVersion) });
    }

    return json(res, 400, { error: 'Aksi tidak dikenal.' });
  } catch (e) {
    console.error('api/admin gagal:', e);
    return json(res, 500, { error: 'Terjadi gangguan. Coba lagi sebentar.' });
  }
}
