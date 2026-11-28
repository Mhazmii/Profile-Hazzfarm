// Data awal Hazz Farm — dipakai sekali saat database (Vercel Blob) masih kosong.
// Setelah itu, semua perubahan admin tersimpan di Blob, bukan di file ini.
export const seedData = {
  "version": 1,
  "admin": null,
  "adminAuth": {
    "failed": 0,
    "lockedUntil": 0,
    "lockLevel": 0
  },
  "products": [
    {
      "id": "durian",
      "name": "Durian Lokal",
      "cat": "pertanian",
      "price": 60000,
      "unit": "kg",
      "stock": 20,
      "status": "ready",
      "badge": "Musiman",
      "img": "/api/asset?f=durian.jpg",
      "desc": "Durian lokal dari kebun Bandar, dipanen saat matang pohon. Daging tebal, rasa manis legit khas durian kampung."
    },
    {
      "id": "alpukat",
      "name": "Alpukat Mentega",
      "cat": "pertanian",
      "price": null,
      "unit": "kg",
      "stock": 12,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=alpukat.jpg",
      "desc": "Alpukat mentega berdaging tebal dan creamy, cocok untuk jus maupun dimakan langsung."
    },
    {
      "id": "mangga",
      "name": "Mangga Arum Manis",
      "cat": "pertanian",
      "price": null,
      "unit": "kg",
      "stock": 0,
      "status": "soon",
      "badge": "Musiman",
      "img": "/api/asset?f=mangga.jpg",
      "desc": "Mangga arum manis dari pohon kami sendiri — harum dan manis saat musimnya tiba."
    },
    {
      "id": "pisang",
      "name": "Pisang",
      "cat": "pertanian",
      "price": 15000,
      "unit": "sisir",
      "stock": 15,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=pisang.jpg",
      "desc": "Pisang segar per sisir, dipetik dari rumpun di lahan kami. Matang alami, tanpa karbitan."
    },
    {
      "id": "tomat",
      "name": "Tomat",
      "cat": "pertanian",
      "price": 15000,
      "unit": "kg",
      "stock": 25,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=tomat.jpg",
      "desc": "Tomat merah segar untuk dapur harian, dipanen merah di pohon agar rasa asam-manisnya pas."
    },
    {
      "id": "terong",
      "name": "Terong",
      "cat": "pertanian",
      "price": 10000,
      "unit": "kg",
      "stock": 18,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=terong.jpg",
      "desc": "Terong ungu segar, kulit mengilap dan daging padat — enak dibalado, disayur, atau dibakar."
    },
    {
      "id": "maggot",
      "name": "Maggot BSF",
      "cat": "peternakan",
      "price": 12000,
      "unit": "kg",
      "stock": 30,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=maggot.jpg",
      "desc": "Maggot black soldier fly hidup, pakan berprotein tinggi untuk ikan dan unggas. Dipanen dari biopond kami."
    },
    {
      "id": "ayam",
      "name": "Ayam Kampung",
      "cat": "peternakan",
      "price": 38000,
      "unit": "kg",
      "stock": 0,
      "status": "soon",
      "badge": "",
      "img": "/api/asset?f=ayam.jpg",
      "desc": "Ayam kampung umbaran yang sedang kami besarkan. Dagingnya gurih alami, tanpa suntik hormon."
    },
    {
      "id": "telur",
      "name": "Telur Ayam Kampung",
      "cat": "peternakan",
      "price": 27000,
      "unit": "butir",
      "stock": 0,
      "status": "soon",
      "badge": "",
      "img": "/api/asset?f=telur.jpg",
      "desc": "Telur dari ayam kampung umbaran kami, kuning telur oranye pekat. Segera hadir begitu produksi stabil."
    }
  ],
  "content": {
    "hero": {
      "kicker": "Perusahaan pertanian & peternakan — Batang, Jawa Tengah",
      "title": "Tumbuh dari tanah Bandar,",
      "titleEm": "dikelola sebagai perusahaan.",
      "lead": "Hazz Farm menanam, memanen, dan memasarkan hasil kebun serta ternak dari Kecamatan Bandar, Kabupaten Batang — langsung dari lahan kami ke dapur, warung, dan mitra usaha Anda.",
      "badgeTitle": "Panen segar, disiapkan sesuai pesanan",
      "badgeText": "Tidak disimpan lama — kualitas yang sampai tetap yang terbaik."
    },
    "tentang": {
      "title": "Satu farm, dikelola serius seperti perusahaan.",
      "text": "Hazz Farm berawal dari lahan keluarga di belakang Masjid Besar Babusalam, Desa Bandar. Hari ini kami mengelolanya dengan cara kerja perusahaan: komoditas direncanakan per musim, panen dicatat, dan setiap pesanan — dari satu sisir pisang sampai partai besar untuk reseller — ditangani dengan standar yang sama.",
      "location": "Belakang Masjid Besar Babusalam, Ds. Bandar, Kec. Bandar, Kab. Batang, Jawa Tengah",
      "manager": "Muhammad Hazmi"
    },
    "lini": {
      "title": "Dua divisi, satu siklus yang saling menghidupi.",
      "text": "Kotoran ternak kembali ke kebun sebagai pupuk, sisa panen dan maggot BSF menjadi pakan. Siklus tertutup ini yang membuat harga kami bisa tetap bersahabat tanpa mengorbankan kualitas."
    },
    "kemitraan": {
      "title": "Pasok rutin untuk warung, reseller, dan usaha kuliner.",
      "text": "Butuh pasokan sayur, buah, telur, atau maggot BSF dalam jumlah besar dan berulang? Kami siapkan skema partai besar dengan harga khusus mitra dan jadwal panen yang disepakati di depan."
    },
    "contact": {
      "address": "Belakang Masjid Besar Babusalam, Ds. Bandar, Kec. Bandar, Kab. Batang, Jawa Tengah. Pesanan bisa diambil sendiri di lokasi ini.",
      "waDisplay": "0823-1334-7664",
      "waNumber": "6282313347664",
      "waLine": "0823-1334-7664 — untuk pemesanan, tanya stok, dan diskusi kemitraan.",
      "email": "hazzfarm6@gmail.com",
      "instagram": "@hazzfarm.id"
    },
    "cod": {
      "bandar": "Area Bandar dan sekitarnya: COD tanpa minimal belanja.",
      "luar": "Luar Bandar atau jarak jauh: minimal belanja Rp150.000 dan ongkir menyesuaikan jarak.",
      "full": "Area Bandar dan sekitarnya: COD tanpa minimal belanja. Luar Bandar atau jarak jauh: minimal belanja Rp150.000 dan ongkir menyesuaikan jarak."
    }
  },
  "meta": {
    "createdAt": "2026-11-28T00:00:00.000Z"
  }
};
