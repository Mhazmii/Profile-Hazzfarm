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
      "desc": "Komoditas buah yang menjadi bagian dari pengembangan tanaman buah Hazz Farm."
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
      "desc": "Alpukat dengan karakteristik daging buah yang lembut dan tekstur menyerupai mentega."
    },
    {
      "id": "alpukat-aligator",
      "name": "Alpukat Aligator",
      "cat": "pertanian",
      "price": null,
      "unit": "kg",
      "stock": 0,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=alpukat.jpg",
      "desc": "Varietas alpukat dengan bentuk buah yang khas dan ukuran relatif besar."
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
      "desc": "Komoditas buah yang dikembangkan untuk memenuhi kebutuhan pasar."
    },
    {
      "id": "kangkung",
      "name": "Kangkung",
      "cat": "pertanian",
      "price": null,
      "unit": "ikat",
      "stock": 0,
      "status": "ready",
      "badge": "",
      "img": "/api/asset?f=kebun.jpg",
      "desc": "Sayuran hijau yang praktis untuk berbagai kebutuhan konsumsi."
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
      "desc": "Hasil budidaya tanaman tomat yang dapat dimanfaatkan sebagai bahan kebutuhan sehari-hari."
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
      "desc": "Komoditas sayuran yang dibudidayakan sebagai bagian dari pengembangan pertanian Hazz Farm."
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
      "desc": "Pengembangan budidaya maggot Black Soldier Fly sebagai bagian dari pemanfaatan sumber daya organik dan alternatif pakan ternak."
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
      "desc": "Produk hasil peternakan ayam petelur Hazz Farm."
    }
  ],
  "articles": [
    {
      "id": "ayo-bertani",
      "title": "Ayo Bertani!",
      "intro": "Pertanian bukan hanya tentang lahan dan tanaman. Pertanian juga tentang kreativitas, peluang, dan masa depan.",
      "status": "ready",
      "createdAt": "2026-11-28T00:00:00.000Z"
    },
    {
      "id": "unsur-hara-npk",
      "title": "Mengenal Unsur Hara NPK",
      "intro": "Mengenal fungsi Nitrogen (N), Fosfor (P), dan Kalium (K) sebagai unsur hara utama yang dibutuhkan tanaman.",
      "status": "ready",
      "createdAt": "2026-11-28T00:00:00.000Z"
    },
    {
      "id": "budidaya-cabai",
      "title": "Mengenal Budidaya Cabai",
      "intro": "Belajar mengenai proses budidaya cabai, mulai dari persiapan media tanam, pemupukan, perawatan, hingga pengendalian hama dan penyakit.",
      "status": "ready",
      "createdAt": "2026-11-28T00:00:00.000Z"
    },
    {
      "id": "maggot-bsf",
      "title": "Mengenal Maggot BSF",
      "intro": "Memahami potensi maggot sebagai bagian dari pengelolaan limbah organik dan pengembangan peternakan.",
      "status": "ready",
      "createdAt": "2026-11-28T00:00:00.000Z"
    }
  ],
  "content": {
    "hero": {
      "kicker": "Tumbuh Bersama Alam, Berkembang Bersama Inovasi",
      "title": "Selamat Datang di Hazz Farm",
      "titleEm": "Dari Alam, Untuk Kehidupan.",
      "lead": "Hazz Farm merupakan usaha yang bergerak di bidang pertanian dan peternakan dengan semangat untuk mengembangkan potensi alam melalui inovasi dan pengelolaan yang berkelanjutan. Kami percaya bahwa pertanian bukan sekadar pekerjaan, tetapi juga peluang untuk membangun masa depan yang lebih baik.",
      "badgeTitle": "Panen segar, disiapkan sesuai pesanan",
      "badgeText": "Tidak disimpan lama — kualitas yang sampai tetap yang terbaik."
    },
    "tentang": {
      "title": "Mengenal Lebih Dekat Hazz Farm",
      "text": "Hazz Farm adalah usaha agribisnis yang berfokus pada pengembangan sektor pertanian dan peternakan. Berawal dari ketertarikan terhadap dunia pertanian, Hazz Farm terus berkembang melalui berbagai kegiatan budidaya, pengelolaan hasil panen, serta eksperimen di bidang peternakan dan pertanian. Kami ingin membuktikan bahwa dunia pertanian dapat berkembang dengan kreativitas, teknologi, dan semangat generasi muda.",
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
