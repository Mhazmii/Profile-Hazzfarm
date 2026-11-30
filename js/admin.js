/* Admin Hazz Farm — semua data lewat API server (Vercel + Blob).
   Username + password dicek di server; token sesi (HMAC, 30 menit)
   disimpan di browser dan dikirim di setiap aksi admin. */
(function () {
  "use strict";

  /* ============ tema terang/gelap ============
     Default terang; pilihan disimpan di localStorage ('hazz-theme'),
     kunci yang sama dengan situs publik supaya konsisten. Web tidak
     lagi mengikuti mode gelap HP otomatis. */
  var THEME_KEY = "hazz-theme";
  function currentTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      return t === "dark" ? "dark" : "light";
    } catch (e) { return "light"; }
  }
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var m = document.querySelector('meta[name="color-scheme"]');
    if (m) m.setAttribute("content", t);
    var btns = document.querySelectorAll(".themebtn");
    for (var i = 0; i < btns.length; i++) {
      var dark = t === "dark";
      btns[i].setAttribute("aria-label", dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
      btns[i].setAttribute("title", dark ? "Mode terang" : "Mode gelap");
      var lab = btns[i].querySelector(".theme-label");
      if (lab) lab.textContent = dark ? "Mode terang" : "Mode gelap";
    }
  }
  function setTheme(t) {
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    applyTheme(t);
  }
  applyTheme(currentTheme());
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".themebtn") : null;
    if (!b) return;
    setTheme(currentTheme() === "dark" ? "light" : "dark");
  });

  var TOKEN_KEY = "hazz-admin-token";
  var token = null;
  try { token = localStorage.getItem(TOKEN_KEY) || null; } catch (e) {}
  var products = [];
  var articles = [];
  var siteContent = null;
  var username = "";

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(n) { return "Rp" + Number(n).toLocaleString("id-ID"); }
  function byId(id) { for (var i = 0; i < products.length; i++) if (products[i].id === id) return products[i]; return null; }
  function showAlert(id, msg) { var el = $("#" + id); if (!el) return; el.textContent = msg || ""; el.classList.toggle("show", !!msg); }
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }
  function saveToken(t) {
    token = t;
    try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  function api(path, body) {
    return fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body || {}),
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); });
  }
  function needLogin(msg) {
    saveToken(null);
    refreshPanels();
    if (msg) showAlert("loginAlert", msg);
  }

  /* ---------- panel ---------- */
  function refreshPanels() {
    var hasToken = !!token;
    $("#setupPanel").hidden = true;
    $("#loginPanel").hidden = true;
    $("#dashPanel").hidden = true;
    $("#logoutBtn").hidden = !hasToken;
    if (!hasToken) { $("#loginPanel").hidden = false; return; }
    $("#dashPanel").hidden = false;
  }

  /* ---------- tab dashboard (hanya tampilan: satu bagian terlihat,
     sisanya disembunyikan supaya halaman tidak terasa panjang) ---------- */
  function showAdminTab(name) {
    document.querySelectorAll("[data-atab]").forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-atab") === name ? "true" : "false");
    });
    document.querySelectorAll("[data-apane]").forEach(function (p) {
      p.hidden = p.getAttribute("data-apane") !== name;
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-atab]") : null;
    if (b) showAdminTab(b.getAttribute("data-atab"));
  });
  function updateLockUI(locked, retrySec) {
    var btn = $("#loginBtn");
    if (locked) {
      var mins = Math.ceil(retrySec / 60);
      showAlert("lockAlert", "Terlalu banyak percobaan masuk. Login terkunci, coba lagi dalam " + mins + " menit.");
      if (btn) btn.disabled = true;
      setTimeout(function () { if (btn) btn.disabled = false; showAlert("lockAlert", ""); }, retrySec * 1000);
    } else {
      showAlert("lockAlert", "");
      if (btn) btn.disabled = false;
    }
  }

  /* ---------- sesi ---------- */
  var lastActivity = Date.now();
  ["click", "keydown", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, function () { lastActivity = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    if (token && Date.now() - lastActivity > 30 * 60 * 1000) {
      needLogin("Sesi berakhir karena 30 menit tidak ada aktivitas. Silakan masuk lagi.");
    }
  }, 20000);

  /* ---------- setup & login ---------- */
  $("#setupForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var u = $("#suUser").value.trim();
    var p1 = $("#suPass1").value, p2 = $("#suPass2").value;
    if (p1.length < 8) { showAlert("setupAlert", "Password minimal 8 karakter."); return; }
    if (p1 !== p2) { showAlert("setupAlert", "Konfirmasi password tidak sama."); return; }
    api("/api/auth", { action: "setup", username: u, password: p1, confirm: p2 })
      .then(function (r) {
        if (r.status === 200 && r.data.token) {
          saveToken(r.data.token); username = r.data.username || u;
          showAlert("setupAlert", "");
          loadState();
          toast("Akun admin dibuat. Selamat datang, " + username + ".");
        } else {
          showAlert("setupAlert", r.data.error || "Gagal membuat akun.");
        }
      })
      .catch(function () { showAlert("setupAlert", "Terjadi gangguan. Coba lagi."); });
  });

  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var u = $("#loginUser").value.trim();
    var p = $("#loginPass").value;
    api("/api/auth", { action: "login", username: u, password: p })
      .then(function (r) {
        $("#loginPass").value = "";
        if (r.status === 200 && r.data.token) {
          saveToken(r.data.token); username = r.data.username || u;
          showAlert("loginAlert", "");
          loadState();
          toast("Selamat datang, " + username + ".");
        } else if (r.status === 423) {
          showAlert("loginAlert", "Username atau password salah.");
          updateLockUI(true, r.data.retrySec || 900);
        } else {
          showAlert("loginAlert", r.data.error || "Username atau password salah.");
        }
      })
      .catch(function () { showAlert("loginAlert", "Terjadi gangguan. Coba lagi."); });
  });

  $("#logoutBtn").addEventListener("click", function () {
    needLogin("");
    toast("Anda sudah keluar dari admin.");
  });

  /* ---------- state ---------- */
  function loadState() {
    api("/api/admin", { token: token, action: "state" })
      .then(function (r) {
        if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
        if (r.status !== 200) { refreshPanels(); toast("Gagal memuat data admin. Periksa koneksi lalu muat ulang halaman."); return; }
        products = r.data.products || [];
        articles = r.data.articles || [];
        siteContent = r.data.content || null;
        username = r.data.username || username;
        refreshPanels();
        renderAdminStats();
        renderAdminList();
        renderArticleList();
        fillContentForm();
      })
      .catch(function () { refreshPanels(); toast("Gagal memuat data admin. Periksa koneksi lalu muat ulang halaman."); });
  }

  /* ---------- statistik & daftar produk ---------- */
  function renderAdminStats() {
    var box = $("#adminStats"); if (!box) return;
    var visible = products.filter(function (p) { return p.status !== "hidden"; }).length;
    var ready = products.filter(function (p) { return p.status === "ready"; }).length;
    var soon = products.filter(function (p) { return p.status === "soon"; }).length;
    var low = products.filter(function (p) { return p.status === "ready" && p.stock <= 5; }).length;
    box.innerHTML =
      '<div class="astat"><b>' + products.length + '</b><span>Total produk (' + visible + ' tampil di katalog)</span></div>'
      + '<div class="astat"><b>' + ready + '</b><span>Produk tersedia / bisa dipesan</span></div>'
      + '<div class="astat"><b>' + soon + '</b><span>Produk segera hadir</span></div>'
      + '<div class="astat warnstat"><b>' + low + '</b><span>Stok menipis atau habis (≤ 5)</span></div>';
    var tc = $("#tabCount"); if (tc) tc.textContent = products.length;
  }
  var adminQuery = "";
  var adminStatus = "semua";
  function renderAdminList() {
    var box = $("#adminList"); if (!box) return;
    if (!products.length) { box.innerHTML = '<p style="color:var(--muted)">Belum ada produk sama sekali. Tambahkan lewat formulir di atas.</p>'; return; }
    var q = adminQuery.trim().toLowerCase();
    var list = products.filter(function (p) {
      if (adminStatus !== "semua" && p.status !== adminStatus) return false;
      if (q && p.name.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    if (!list.length) { box.innerHTML = '<p style="color:var(--muted)">Tidak ada produk yang cocok dengan pencarian / filter ini.</p>'; return; }
    box.innerHTML = list.map(function (p) {
      var isLow = p.status === "ready" && p.stock <= 5;
      var pill = p.status === "hidden" ? '<span class="pill hiddenp">Disembunyikan</span>'
        : p.status === "soon" ? '<span class="pill soon">Segera Hadir</span>'
        : (p.stock <= 0 ? '<span class="pill lowp">Stok Habis</span>'
          : (p.stock <= 5 ? '<span class="pill lowp">Stok Menipis</span>' : '<span class="pill">Tersedia</span>'));
      var priceTxt = p.price ? fmt(p.price) + " / " + esc(p.unit) : "Harga via WhatsApp";
      return '<div class="arow' + (isLow ? " low" : "") + '"><img src="' + esc(p.img) + '" alt="" />'
        + '<div class="inf"><b>' + esc(p.name) + "</b><small>" + (p.cat === "pertanian" ? "Pertanian" : "Peternakan") + " · " + priceTxt + "</small></div>"
        + pill
        + '<span class="stockctl"><button type="button" data-stock="' + esc(p.id) + '|-1" aria-label="Kurangi stok ' + esc(p.name) + '">−</button><output aria-live="polite">Stok ' + p.stock + '</output><button type="button" data-stock="' + esc(p.id) + '|1" aria-label="Tambah stok ' + esc(p.name) + '">+</button></span>'
        + '<span class="acts">'
        + '<button class="mini" type="button" data-toggle="' + esc(p.id) + '">' + (p.status === "hidden" ? "Tampilkan" : "Sembunyikan") + "</button>"
        + '<button class="mini" type="button" data-edit="' + esc(p.id) + '">Ubah</button>'
        + '<button class="mini danger" type="button" data-del="' + esc(p.id) + '">Hapus</button>'
        + "</span></div>";
    }).join("");
  }

  /* ---------- daftar & formulir artikel ---------- */
  function artById(id) { for (var i = 0; i < articles.length; i++) if (articles[i].id === id) return articles[i]; return null; }
  function renderArticleList() {
    var box = $("#articleList"); if (!box) return;
    var tc = $("#tabArtCount"); if (tc) tc.textContent = articles.length;
    if (!articles.length) { box.innerHTML = '<p style="color:var(--muted)">Belum ada artikel sama sekali. Tambahkan lewat formulir di atas.</p>'; return; }
    box.innerHTML = articles.map(function (a) {
      var pill = a.status === "hidden" ? '<span class="pill hiddenp">Disembunyikan</span>' : '<span class="pill">Tampil</span>';
      var thumb = a.img ? '<img src="/api/asset?f=' + esc(a.img) + '" alt="" />' : "";
      return '<div class="arow">' + thumb
        + '<div class="inf"><b>' + esc(a.title) + "</b><small>" + esc(a.intro || "") + "</small></div>"
        + pill
        + '<span class="acts">'
        + '<button class="mini" type="button" data-art-toggle="' + esc(a.id) + '">' + (a.status === "hidden" ? "Tampilkan" : "Sembunyikan") + "</button>"
        + '<button class="mini" type="button" data-art-edit="' + esc(a.id) + '">Ubah</button>'
        + '<button class="mini danger" type="button" data-art-del="' + esc(a.id) + '">Hapus</button>'
        + "</span></div>";
    }).join("");
  }
  /* ---------- foto artikel ---------- */
  var artPhotoFile = null; // file baru yang dipilih, belum diunggah
  var MAX_PHOTO_BYTES = 2 * 1024 * 1024;
  var PHOTO_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1 };
  function showArtPhotoPreview(src) {
    var box = $("#aPhotoPrev"); if (!box) return;
    box.innerHTML = src ? '<img src="' + esc(src) + '" alt="Pratinjau foto artikel" />' : "";
    var rm = $("#aRemovePhoto"); if (rm) rm.hidden = !src;
  }
  function clearArtPhoto() {
    artPhotoFile = null;
    var input = $("#aPhoto"); if (input) input.value = "";
    var img = $("#aImg"); if (img) img.value = "";
    showArtPhotoPreview("");
  }
  $("#aPhoto").addEventListener("change", function () {
    var f = this.files && this.files[0];
    if (!f) { artPhotoFile = null; return; }
    if (!PHOTO_TYPES[f.type]) { toast("Foto harus JPG, PNG, atau WebP."); this.value = ""; artPhotoFile = null; return; }
    if (f.size > MAX_PHOTO_BYTES) { toast("Foto terlalu besar (maks. 2 MB)."); this.value = ""; artPhotoFile = null; return; }
    artPhotoFile = f;
    // Pratinjau sebagai data: URL (diizinkan CSP img-src data:).
    var rd = new FileReader();
    rd.onload = function () { showArtPhotoPreview(rd.result); };
    rd.readAsDataURL(f);
  });
  $("#aRemovePhoto").addEventListener("click", function () {
    clearArtPhoto();
    toast("Foto akan dihapus saat artikel disimpan.");
  });
  function uploadArtPhoto(file, articleId, oldFile) {
    return new Promise(function (resolve, reject) {
      var rd = new FileReader();
      rd.onload = function () {
        var dataUrl = String(rd.result || "");
        var comma = dataUrl.indexOf(",");
        var b64 = comma >= 0 ? dataUrl.slice(comma + 1) : "";
        api("/api/upload", { token: token, articleId: articleId, mime: file.type, data: b64, oldFile: oldFile || "" })
          .then(function (r) {
            if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); reject(new Error("sesi")); return; }
            if (r.status !== 200 || !r.data.file) { reject(new Error(r.data.error || "Gagal mengunggah foto.")); return; }
            resolve(r.data.file);
          })
          .catch(function () { reject(new Error("Gagal mengunggah foto.")); });
      };
      rd.onerror = function () { reject(new Error("Foto tidak bisa dibaca.")); };
      rd.readAsDataURL(file);
    });
  }
  function resetArtForm() {
    $("#artForm").reset();
    $("#aId").value = ""; $("#aStatus").value = "ready";
    clearArtPhoto();
    $("#saveArtBtn").textContent = "Simpan Artikel";
    showAlert("artAlert", "");
  }
  $("#resetArtFormBtn").addEventListener("click", resetArtForm);
  $("#artForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = $("#aTitle").value.trim();
    if (!title || title.length > 120) { toast("Judul artikel wajib diisi (maks. 120 karakter)."); return; }
    var saveBtn = $("#saveArtBtn");
    var articleId = $("#aId").value || ("a" + Date.now().toString(36));
    var oldImg = $("#aImg").value || "";
    saveBtn.disabled = true; saveBtn.textContent = "Menyimpan…";
    function deleteOrphan(file) {
      // Best-effort: foto sudah terunggah tapi artikel gagal disimpan.
      api("/api/upload", { token: token, action: "delete", file: file }).catch(function () {});
    }
    function doSave(imgName, isNewUpload) {
      var article = {
        id: articleId,
        title: title,
        intro: $("#aIntro").value.trim().slice(0, 500),
        body: $("#aBody").value.trim().slice(0, 5000),
        status: $("#aStatus").value === "hidden" ? "hidden" : "ready",
        img: imgName || "",
      };
      api("/api/admin", { token: token, action: "saveArticle", article: article })
        .then(function (r) {
          saveBtn.disabled = false; saveBtn.textContent = "Simpan Artikel";
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status !== 200) { if (isNewUpload && imgName) deleteOrphan(imgName); toast(r.data.error || "Gagal menyimpan artikel."); return; }
          articles = r.data.articles || articles;
          renderArticleList();
          var msg = $("#aId").value ? "Artikel sudah diperbarui." : "Artikel sudah ditambahkan.";
          resetArtForm();
          showAlert("artAlert", msg);
          toast(msg);
        })
        .catch(function () {
          saveBtn.disabled = false; saveBtn.textContent = "Simpan Artikel";
          if (isNewUpload && imgName) deleteOrphan(imgName);
          toast("Gagal menyimpan artikel.");
        });
    }
    // Foto baru diunggah dulu, baru artikel disimpan dengan nama file-nya.
    if (artPhotoFile) {
      saveBtn.textContent = "Mengunggah foto…";
      uploadArtPhoto(artPhotoFile, articleId, oldImg)
        .then(function (file) { doSave(file, true); })
        .catch(function (err) {
          saveBtn.disabled = false; saveBtn.textContent = "Simpan Artikel";
          if (err && err.message !== "sesi") toast(err.message || "Gagal mengunggah foto.");
        });
    } else {
      doSave(oldImg, false);
    }
  });

  /* ---------- formulir produk ---------- */
  function resetForm() {
    $("#prodForm").reset();
    $("#fId").value = ""; $("#fStock").value = 0;
    $("#saveProdBtn").textContent = "Simpan Produk";
    showAlert("formAlert", "");
  }
  $("#resetFormBtn").addEventListener("click", resetForm);
  $("#adminSearch").addEventListener("input", function () { adminQuery = this.value; renderAdminList(); });
  $("#adminStatusFilter").addEventListener("change", function () { adminStatus = this.value; renderAdminList(); });
  $("#exportCsvBtn").addEventListener("click", function () {
    function cell(v) {
      var s = String(v == null ? "" : v);
      // Cegah formula injection di spreadsheet: sel yang diawali = + - @
      // (setelah spasi/tab) diawali tanda kutip satu.
      if (/^[ \t]*[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }
    var rows = [["Nama", "Kategori", "Harga (Rp)", "Satuan", "Stok", "Status", "Label", "Deskripsi"]];
    products.forEach(function (p) {
      rows.push([p.name, p.cat, p.price == null ? "" : p.price, p.unit, p.stock,
        p.status === "ready" ? "Tersedia" : (p.status === "soon" ? "Segera Hadir" : "Disembunyikan"),
        p.badge || "", p.desc || ""]);
    });
    var csv = rows.map(function (r) { return r.map(cell).join(","); }).join("\r\n");
    var blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "katalog-hazz-farm.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast("CSV katalog sudah diunduh.");
  });

  $("#prodForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("#fName").value.trim();
    if (!name || name.length > 60) { toast("Nama produk wajib diisi (maks. 60 karakter)."); return; }
    var priceRaw = $("#fPrice").value.trim();
    var price = null;
    if (priceRaw !== "") {
      price = Math.floor(Number(priceRaw));
      if (isNaN(price) || price < 0) { toast("Harga tidak valid."); return; }
    }
    var stock = Math.floor(Number($("#fStock").value));
    if (isNaN(stock) || stock < 0) stock = 0;
    var saveBtn = $("#saveProdBtn");
    saveBtn.disabled = true; saveBtn.textContent = "Menyimpan…";
    var product = {
      id: $("#fId").value || undefined,
      name: name,
      cat: $("#fCat").value === "peternakan" ? "peternakan" : "pertanian",
      price: price,
      unit: $("#fUnit").value.trim() || "pcs",
      stock: stock,
      status: $("#fStatus").value,
      img: $("#fImg").value,
      badge: $("#fBadge").value.trim().slice(0, 24),
      desc: $("#fDesc").value.trim().slice(0, 220),
    };
    api("/api/admin", { token: token, action: "saveProduct", product: product })
      .then(function (r) {
        saveBtn.disabled = false; saveBtn.textContent = "Simpan Produk";
        if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
        if (r.status !== 200) { toast(r.data.error || "Gagal menyimpan produk."); return; }
        products = r.data.products || products;
        renderAdminStats(); renderAdminList();
        var msg = $("#fId").value ? "Produk sudah diperbarui." : "Produk sudah ditambahkan ke katalog.";
        resetForm();
        showAlert("formAlert", msg);
        toast(msg);
      })
      .catch(function () { saveBtn.disabled = false; saveBtn.textContent = "Simpan Produk"; toast("Gagal menyimpan produk."); });
  });

  /* ---------- aksi baris produk ---------- */
  var pendingDelete = null;
  var pendingArtDelete = null;
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    var sc = t.closest("[data-stock]");
    if (sc) {
      // Kunci tombol selama request: klik cepat beruntun tidak menimpa hitungan.
      sc.disabled = true;
      var parts = sc.getAttribute("data-stock").split("|");
      api("/api/admin", { token: token, action: "setStock", id: parts[0], delta: Number(parts[1]) })
        .then(function (r) {
          sc.disabled = false;
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status === 200) { products = r.data.products; renderAdminStats(); renderAdminList(); }
          else { toast("Gagal mengubah stok."); }
        })
        .catch(function () { sc.disabled = false; toast("Gagal mengubah stok."); });
      return;
    }
    var tg = t.closest("[data-toggle]");
    if (tg) {
      api("/api/admin", { token: token, action: "toggleProduct", id: tg.getAttribute("data-toggle") })
        .then(function (r) {
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status === 200) { products = r.data.products; renderAdminStats(); renderAdminList(); }
          else { toast("Gagal mengubah status produk."); }
        })
        .catch(function () { toast("Gagal mengubah status produk."); });
      return;
    }
    var ed = t.closest("[data-edit]");
    if (ed) {
      var p3 = byId(ed.getAttribute("data-edit"));
      if (p3) {
        $("#fId").value = p3.id; $("#fName").value = p3.name; $("#fCat").value = p3.cat;
        $("#fPrice").value = p3.price == null ? "" : p3.price;
        $("#fUnit").value = p3.unit; $("#fStock").value = p3.stock; $("#fStatus").value = p3.status;
        $("#fImg").value = p3.img; $("#fBadge").value = p3.badge || ""; $("#fDesc").value = p3.desc || "";
        $("#saveProdBtn").textContent = "Simpan Perubahan";
        showAdminTab("produk");
        window.scrollTo({ top: 0, behavior: "smooth" });
        $("#fName").focus();
      }
      return;
    }
    var del = t.closest("[data-del]");
    if (del) {
      var p4 = byId(del.getAttribute("data-del"));
      if (p4) {
        pendingDelete = p4.id;
        dlgTrigger = del;
        $("#confirmTitle").textContent = "Hapus produk?";
        $("#confirmText").textContent = "Produk “" + p4.name + "” akan dihapus permanen dari katalog. Lanjutkan?";
        $("#confirmDlg").showModal();
      }
      return;
    }
    var atg = t.closest("[data-art-toggle]");
    if (atg) {
      api("/api/admin", { token: token, action: "toggleArticle", id: atg.getAttribute("data-art-toggle") })
        .then(function (r) {
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status === 200) { articles = r.data.articles || []; renderArticleList(); }
          else { toast("Gagal mengubah status artikel."); }
        })
        .catch(function () { toast("Gagal mengubah status artikel."); });
      return;
    }
    var aed = t.closest("[data-art-edit]");
    if (aed) {
      var a3 = artById(aed.getAttribute("data-art-edit"));
      if (a3) {
        $("#aId").value = a3.id; $("#aTitle").value = a3.title;
        $("#aIntro").value = a3.intro || ""; $("#aBody").value = a3.body || ""; $("#aStatus").value = a3.status;
        artPhotoFile = null;
        var aPhotoInput = $("#aPhoto"); if (aPhotoInput) aPhotoInput.value = "";
        $("#aImg").value = a3.img || "";
        showArtPhotoPreview(a3.img ? "/api/asset?f=" + a3.img : "");
        $("#saveArtBtn").textContent = "Simpan Perubahan";
        showAdminTab("artikel");
        window.scrollTo({ top: 0, behavior: "smooth" });
        $("#aTitle").focus();
      }
      return;
    }
    var adel = t.closest("[data-art-del]");
    if (adel) {
      var a4 = artById(adel.getAttribute("data-art-del"));
      if (a4) {
        pendingArtDelete = a4.id;
        dlgTrigger = adel;
        $("#confirmTitle").textContent = "Hapus artikel?";
        $("#confirmText").textContent = "Artikel “" + a4.title + "” akan dihapus permanen dari halaman Artikel. Lanjutkan?";
        $("#confirmDlg").showModal();
      }
      return;
    }
  });
  /* ---------- dialog konfirmasi hapus ---------- */
  var dlgTrigger = null; // tombol yang membuka dialog, untuk kembalikan fokus
  $("#confirmDlg").addEventListener("close", function () {
    pendingDelete = null;
    pendingArtDelete = null;
    if (dlgTrigger && document.contains(dlgTrigger)) dlgTrigger.focus();
    dlgTrigger = null;
  });
  $("#confirmCancel").addEventListener("click", function () { pendingDelete = null; pendingArtDelete = null; $("#confirmDlg").close(); });
  $("#confirmOk").addEventListener("click", function () {
    if (pendingDelete) {
      api("/api/admin", { token: token, action: "deleteProduct", id: pendingDelete })
        .then(function (r) {
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status === 200) {
            products = r.data.products; renderAdminStats(); renderAdminList();
            toast("Produk sudah dihapus.");
          } else { toast("Gagal menghapus produk."); }
        })
        .catch(function () { toast("Gagal menghapus produk."); });
      pendingDelete = null;
    }
    if (pendingArtDelete) {
      api("/api/admin", { token: token, action: "deleteArticle", id: pendingArtDelete })
        .then(function (r) {
          if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
          if (r.status === 200) {
            articles = r.data.articles || []; renderArticleList();
            toast("Artikel sudah dihapus.");
          } else { toast("Gagal menghapus artikel."); }
        })
        .catch(function () { toast("Gagal menghapus artikel."); });
      pendingArtDelete = null;
    }
    $("#confirmDlg").close();
  });

  /* ---------- konten halaman ---------- */
  var CONTENT_FIELDS = [
    ["hero", "kicker"], ["hero", "title"], ["hero", "titleEm"], ["hero", "lead"],
    ["hero", "badgeTitle"], ["hero", "badgeText"],
    ["tentang", "title"], ["tentang", "text"], ["tentang", "location"], ["tentang", "manager"],
    ["lini", "title"], ["lini", "text"],
    ["kemitraan", "title"], ["kemitraan", "text"],
    ["contact", "address"], ["contact", "waDisplay"], ["contact", "waNumber"],
    ["contact", "waLine"], ["contact", "email"], ["contact", "instagram"],
    ["cod", "bandar"], ["cod", "luar"], ["cod", "full"],
  ];
  function fieldId(section, key) { return "c-" + section + "-" + key; }
  function fillContentForm() {
    if (!siteContent) return;
    CONTENT_FIELDS.forEach(function (pair) {
      var el = document.getElementById(fieldId(pair[0], pair[1]));
      if (el && siteContent[pair[0]] && typeof siteContent[pair[0]][pair[1]] === "string") {
        el.value = siteContent[pair[0]][pair[1]];
      }
    });
  }
  $("#contentForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var patch = {};
    CONTENT_FIELDS.forEach(function (pair) {
      var el = document.getElementById(fieldId(pair[0], pair[1]));
      if (!el) return;
      patch[pair[0]] = patch[pair[0]] || {};
      patch[pair[0]][pair[1]] = el.value;
    });
    api("/api/admin", { token: token, action: "saveContent", content: patch })
      .then(function (r) {
        if (r.status === 401) { needLogin("Sesi admin sudah berakhir. Masuk lagi."); return; }
        if (r.status !== 200) { showAlert("contentAlert", r.data.error || "Gagal menyimpan konten."); return; }
        siteContent = r.data.content;
        showAlert("contentAlert", "Konten halaman sudah disimpan dan langsung tampil di situs.");
        toast("Konten halaman sudah disimpan.");
      })
      .catch(function () { showAlert("contentAlert", "Terjadi gangguan. Coba lagi."); });
  });

  /* ---------- ganti password ---------- */
  $("#passForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var oldP = $("#pwOld").value, n1 = $("#pwNew1").value, n2 = $("#pwNew2").value;
    if (n1.length < 8) { showAlert("passAlert", "Password baru minimal 8 karakter."); return; }
    if (n1 !== n2) { showAlert("passAlert", "Konfirmasi password baru tidak sama."); return; }
    api("/api/admin", { token: token, action: "changePassword", currentPassword: oldP, newPassword: n1, confirm: n2 })
      .then(function (r) {
        if (r.status === 401) { showAlert("passAlert", r.data.error || "Sesi berakhir. Masuk lagi."); return; }
        if (r.status !== 200) { showAlert("passAlert", r.data.error || "Gagal mengganti password."); return; }
        if (r.data.token) saveToken(r.data.token);
        $("#passForm").reset();
        showAlert("passAlert", "");
        toast("Password sudah diganti.");
      })
      .catch(function () { showAlert("passAlert", "Terjadi gangguan. Coba lagi."); });
  });

  /* ---------- init ---------- */
  (function init() {
    /* JS sudah jalan: hapus catatan "Memuat..." — form masuk sudah
       tampil langsung di HTML, tidak menunggu API. */
    var ld = $("#adminLoading"); if (ld) ld.remove();
    /* Batas waktu: kalau status API tidak kembali dalam 5 detik
       (sinyal lemot / fetch menggantung), tampilkan form masuk apa
       adanya — halaman tidak boleh kosong. Fetch yang terlambat tetap
       mengoreksi panel begitu jawabannya sampai. */
    var settled = false;
    var initTimer = setTimeout(function () {
      if (settled) return;
      settled = true;
      $("#loginPanel").hidden = false;
      showAlert("loginAlert", "Koneksi lambat — form masuk ditampilkan apa adanya. Kalau gagal masuk, muat ulang halaman.");
    }, 5000);
    function done() { settled = true; clearTimeout(initTimer); }
    if (!token) {
      api("/api/auth", { action: "status" })
        .then(function (r) {
          done();
          if (r.data && r.data.needsSetup) {
            $("#setupPanel").hidden = false;
            $("#loginPanel").hidden = true;
          } else {
            $("#loginPanel").hidden = false;
            if (r.data && r.data.locked) updateLockUI(true, r.data.retrySec || 900);
          }
          $("#logoutBtn").hidden = true;
          $("#dashPanel").hidden = true;
        })
        .catch(function () { done(); $("#loginPanel").hidden = false; });
      return;
    }
    api("/api/auth", { action: "me", token: token })
      .then(function (r) {
        done();
        if (r.status === 200 && r.data.ok) {
          username = r.data.username || "";
          loadState();
        } else {
          needLogin("");
          $("#loginPanel").hidden = false;
        }
      })
      .catch(function () { done(); $("#loginPanel").hidden = false; });
  })();
})();
