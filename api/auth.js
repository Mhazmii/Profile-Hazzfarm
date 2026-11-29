// API auth admin: setup pertama, login, cek sesi.
// - Akun admin dibuat Hazmi sendiri saat pertama membuka /admin.
// - Password disimpan sebagai hash scrypt + salt (tidak pernah polos).
// - Salah 5x -> kunci 15 menit, kuncian berikutnya makin lama (30/60/120/240).
// - Pesan gagal selalu sama, tanpa petunjuk apakah username atau password yang salah.
import {
  getData, saveData, json, readJsonBody,
  newSalt, hashPassword, verifyPassword, makeToken, verifyToken,
  LOCK_SCHEDULE_MIN, cleanStr,
} from '../lib/store.js';

const GENERIC_FAIL = 'Username atau password salah.';

function lockState(data) {
  const a = data.adminAuth || { failed: 0, lockedUntil: 0, lockLevel: 0 };
  const locked = Date.now() < (a.lockedUntil || 0);
  return { a, locked, retrySec: locked ? Math.ceil((a.lockedUntil - Date.now()) / 1000) : 0 };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Metode tidak diizinkan' });
  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    return json(res, 400, { error: 'Data tidak valid.' });
  }
  const action = body.action;

  try {
    const data = await getData();

    if (action === 'status') {
      const { locked, retrySec } = lockState(data);
      return json(res, 200, { needsSetup: !data.admin, locked, retrySec });
    }

    if (action === 'setup') {
      if (data.admin) return json(res, 400, { error: 'Akun admin sudah dibuat.' });
      const username = cleanStr(body.username, 30);
      const password = typeof body.password === 'string' ? body.password : '';
      const confirm = typeof body.confirm === 'string' ? body.confirm : '';
      if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
        return json(res, 400, { error: 'Username 3–30 karakter: huruf, angka, titik, garis bawah, atau strip.' });
      }
      if (password.length < 8) return json(res, 400, { error: 'Password minimal 8 karakter.' });
      if (password !== confirm) return json(res, 400, { error: 'Konfirmasi password tidak sama.' });
      const salt = newSalt();
      data.admin = { username, salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString() };
      data.adminAuth = { failed: 0, lockedUntil: 0, lockLevel: 0 };
      await saveData(data);
      return json(res, 200, { ok: true, token: makeToken(username), username });
    }

    // SEMENTARA (hapus setelah dipakai): reset akun admin bila pemilik lupa
    // username/password. Dijaga kunci sekali pakai di env ADMIN_RESET_KEY.
    // Hanya menghapus akun admin + status kunci; produk & konten tidak disentuh.
    if (action === 'reset') {
      const key = process.env.ADMIN_RESET_KEY;
      if (!key || body.key !== key) return json(res, 401, { error: 'Tidak diizinkan.' });
      data.admin = null;
      data.adminAuth = { failed: 0, lockedUntil: 0, lockLevel: 0 };
      await saveData(data);
      return json(res, 200, { ok: true, reset: true });
    }

    if (action === 'login') {
      if (!data.admin) return json(res, 200, { needsSetup: true });
      const { a, locked, retrySec } = lockState(data);
      if (locked) return json(res, 423, { error: 'Terlalu banyak percobaan masuk. Coba lagi nanti.', retrySec });
      const username = cleanStr(body.username, 30);
      const password = typeof body.password === 'string' ? body.password : '';
      const ok = username === data.admin.username
        && verifyPassword(password, data.admin.salt, data.admin.hash);
      if (!ok) {
        a.failed = (a.failed || 0) + 1;
        if (a.failed >= 5) {
          const mins = LOCK_SCHEDULE_MIN[Math.min(a.lockLevel || 0, LOCK_SCHEDULE_MIN.length - 1)];
          a.lockLevel = (a.lockLevel || 0) + 1;
          a.lockedUntil = Date.now() + mins * 60 * 1000;
          a.failed = 0;
          data.adminAuth = a;
          await saveData(data);
          return json(res, 423, { error: GENERIC_FAIL, retrySec: mins * 60 });
        }
        data.adminAuth = a;
        await saveData(data);
        return json(res, 401, { error: GENERIC_FAIL });
      }
      data.adminAuth = { failed: 0, lockedUntil: 0, lockLevel: 0 };
      await saveData(data);
      return json(res, 200, { ok: true, token: makeToken(data.admin.username), username: data.admin.username });
    }

    if (action === 'me') {
      const u = verifyToken(body.token);
      if (!u || !data.admin || u !== data.admin.username) {
        return json(res, 401, { error: 'Sesi tidak valid atau sudah berakhir.' });
      }
      return json(res, 200, { ok: true, username: u });
    }

    return json(res, 400, { error: 'Aksi tidak dikenal.' });
  } catch (e) {
    console.error('api/auth gagal:', e);
    return json(res, 500, { error: 'Terjadi gangguan. Coba lagi sebentar.' });
  }
}
