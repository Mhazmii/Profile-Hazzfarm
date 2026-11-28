# Hazz Farm — Company Profile

Website company profile Hazz Farm, usaha pertanian & peternakan dari
Ds. Bandar, Kec. Bandar, Kab. Batang, Jawa Tengah.

Live: https://profile-hazzfarm.vercel.app/

## Struktur

```
index.html            Beranda (hero, Galeri Lapangan pinned + horizontal scroll)
pages/
  tentang.html        Tentang Perusahaan + Profil Perusahaan
  lini-bisnis.html    Lini Bisnis + Cara Kami Bekerja
  produk.html         Katalog produk (cari, urut, filter)
  kemitraan.html      Kemitraan & partai besar
  kontak.html         Kontak + FAQ + aturan COD
admin.html            Panel admin (login username + password)
css/
  style.css           Semua gaya (hijau, dark mode, animasi 60fps)
js/
  app.js              Katalog publik, keranjang WA, animasi (parallax, pinned scroll)
  admin.js            Dashboard admin (produk, konten, ganti password)
api/
  public.js           GET katalog + konten halaman (publik)
  auth.js             Setup akun admin pertama, login, cek sesi
  admin.js            CRUD produk, ubah konten, ganti password (butuh token sesi)
  asset.js            GET gambar aset dari Blob privat (cache panjang)
lib/
  store.js            Database (Vercel Blob JSON) + hash password + token HMAC
  seed.js             Data awal (9 produk, konten halaman)
assets/               Logo asli + foto lahan/produk
```

## Backend & database

- **Backend**: Vercel Serverless Functions (`api/`), Node.js, tanpa framework.
- **Database**: Vercel Blob store `hazzfarm-data` (region `sin1`, privat).
  Seluruh data tinggal di satu dokumen JSON: akun admin (hash
  password scrypt + salt), produk, konten halaman, dan status kunci login.
  Setiap penulisan memakai nama file unik (`data-<waktu>-<acak>.json`)
  dan versi lama dihapus — menimpa satu file yang sama tidak konsisten
  dibaca (CDN bisa menyajikan versi lama sesaat setelah tulis, fatal
  untuk kunci login). Baca selalu mengambil blob terbaru dari API list.
- **Gambar**: 12 file di `assets/` (logo asli + foto) diunggah ke store
  yang sama sebagai blob privat (`assets/<nama>`), disajikan lewat
  `GET /api/asset?f=<nama>` dengan cache panjang. Gambar TIDAK ikut
  di-commit ke GitHub karena konektor GitHub tidak bisa mengunggah file
  biner — folder `assets/` di repo ini adalah sumbernya; kalau ada
  gambar baru, unggah dulu ke Blob dengan nama yang sama lalu referensi
  `/api/asset?f=<nama>` sudah bisa dipakai.
- **Env var** (sudah terpasang di project Vercel):
  - `BLOB_READ_WRITE_TOKEN` — dibuat otomatis saat Blob store dihubungkan.
  - `ADMIN_SECRET` — secret HMAC untuk token sesi admin (30 menit).

## Admin

Buka `/admin`. Saat pertama dibuka, buat username + password sendiri
(minimal 8 karakter). Password hanya disimpan sebagai hash di server.

Dari panel admin bisa:
- Tambah / ubah / hapus produk, ubah harga & stok, sembunyikan produk.
- Ubah konten halaman: teks hero, Tentang, Lini Bisnis, Kemitraan,
  kontak, dan aturan COD — tanpa menyentuh kode.
- Unduh katalog sebagai CSV, ganti password.

Login salah 5x mengunci 15 menit, kuncian berikutnya makin lama
(30/60/120/240 menit). Sesi berakhir otomatis setelah 30 menit diam.

## Deploy

Setiap push ke branch `main` otomatis di-deploy Vercel ke URL yang sama.
