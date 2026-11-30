// API auth admin: setup pertama, login, cek sesi.
// - Akun admin dibuat Hazmi sendiri saat pertama membuka /admin.
// - Password disimpan sebagai hash scrypt + salt (tidak pernah polos).
// - Salah 5x -> kunci 15 menit, kuncian berikutnya makin lama (30/60/120/240).
// - Pesan gagal selalu sama, tanpa petunjuk apakah username atau password yang salah.
import {
  getData, saveData, json, readJsonBody,
  newSalt, hashPassword, verifyPassword, makeToken, verifyTokenFull,
  LOCK_SCHEDULE_MIN, cleanStr,
} from '../lib/store.js';

const GENERIC_FAIL = 'Username atau password salah.';

// Hash palsu untuk login yang username-nya tidak ada — scrypt tetap dijalankan
// supaya waktu respons tidak membocorkan apakah username-nya benar.
const DUMMY_HASH = hashPassword('__hazz-farm-tidak-ada__', '0'.repeat(32));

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
      const { locked } = lockState(data);
      return json(res, 200, { needsSetup: !data.admin, locked });
    }

    if (action === 'setup') {
      if (data.admin) return json(res, 400, { error: 'Akun admin sudah dibuat.' });
      // Validasi panjang SEBELUM memotong: username yang dipotong lalu
      // lolos validasi akan menyimpan nama yang berbeda dari yang diketik.
      const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
      if (rawUsername.length < 3 || rawUsername.length > 30) {
        return json(res, 400, { error: 'Username 3–30 karakter: huruf, angka, titik, garis bawah, atau strip.' });
      }
      const username = rawUsername;
      const password = typeof body.password === 'string' ? body.password : '';
      const confirm = typeof body.confirm === 'string' ? body.confirm : '';
      if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
        return json(res, 400, { error: 'Username 3–30 karakter: huruf, angka, titik, garis bawah, atau strip.' });
      }
      if (password.length < 8) return json(res, 400, { error: 'Password minimal 8 karakter.' });
      if (password !== confirm) return json(res, 400, { error: 'Konfirmasi password tidak sama.' });
      const salt = newSalt();
      data.admin = { username, salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString(), tokenVersion: 0 };
      data.adminAuth = { failed: 0, lockedUntil: 0, lockLevel: 0 };
      await saveData(data);
      return json(res, 200, { ok: true, token: makeToken(username, 0), username });
    }

    if (action === 'login') {
      if (!data.admin) return json(res, 200, { needsSetup: true });
      const { a, locked, retrySec } = lockState(data);
      if (locked) return json(res, 423, { error: 'Terlalu banyak percobaan masuk. Coba lagi nanti.', retrySec });
      const username = cleanStr(body.username, 30);
      const password = typeof body.password === 'string' ? body.password : '';
      // Selalu jalankan scrypt sekalipun username salah / akun belum ada,
      // supaya waktu respons tidak membocorkan apakah username-nya benar.
      const passOk = verifyPassword(
        password,
        data.admin ? data.admin.salt : '0'.repeat(32),
        data.admin ? data.admin.hash : DUMMY_HASH,
      );
      const ok = !!data.admin && username === data.admin.username && passOk;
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
      return json(res, 200, { ok: true, token: makeToken(data.admin.username, data.admin.tokenVersion || 0), username: data.admin.username });
    }

    if (action === 'me') {
      const t = verifyTokenFull(body.token);
      if (!t || !data.admin || t.username !== data.admin.username
        || t.tokenVersion !== (data.admin.tokenVersion || 0)) {
        return json(res, 401, { error: 'Sesi tidak valid atau sudah berakhir.' });
      }
      return json(res, 200, { ok: true, username: t.username });
    }

    return json(res, 400, { error: 'Aksi tidak dikenal.' });
  } catch (e) {
    console.error('api/auth gagal:', e);
    return json(res, 500, { error: 'Terjadi gangguan. Coba lagi sebentar.' });
  }
}
