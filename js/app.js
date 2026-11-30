
  (function(){
    "use strict";
    var WA = "6282313347664"; /* default; diganti nomor dari server bila ada */

    /* ============ tema terang/gelap ============
       Default terang; pilihan pengunjung disimpan di localStorage
       ('hazz-theme') dan dipakai di semua halaman + admin. Web tidak
       lagi mengikuti mode gelap HP otomatis. */
    var THEME_KEY = "hazz-theme";
    function currentTheme(){
      try {
        var t = localStorage.getItem(THEME_KEY);
        return t === "dark" ? "dark" : "light";
      } catch (e) { return "light"; }
    }
    function applyTheme(t){
      document.documentElement.setAttribute("data-theme", t);
      var m = document.querySelector('meta[name="color-scheme"]');
      if (m) m.setAttribute("content", t);
      var btns = document.querySelectorAll(".themebtn");
      for (var i = 0; i < btns.length; i++){
        var dark = t === "dark";
        btns[i].setAttribute("aria-label", dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
        btns[i].setAttribute("title", dark ? "Mode terang" : "Mode gelap");
        var lab = btns[i].querySelector(".theme-label");
        if (lab) lab.textContent = dark ? "Mode terang" : "Mode gelap";
      }
    }
    function setTheme(t){
      try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
      applyTheme(t);
    }
    applyTheme(currentTheme());
    document.addEventListener("click", function (e){
      var b = e.target && e.target.closest ? e.target.closest(".themebtn") : null;
      if (!b) return;
      setTheme(currentTheme() === "dark" ? "light" : "dark");
      if (b.closest("#mnav")){
        var mn = document.getElementById("mnav");
        var mb = document.getElementById("menuBtn");
        if (mn) mn.classList.remove("open");
        if (mb) mb.setAttribute("aria-expanded", "false");
      }
    });

    /* ============ data dari server ============
       Produk & konten halaman diambil dari /api/public (database
       Vercel Blob) supaya perubahan admin langsung terlihat semua
       pengunjung. Tanpa API, katalog tampil kosong. */
    var products = [];
    var articles = [];
    var siteContent = null;
    var dataLoaded = false; /* true hanya bila /api/public sukses */

    /* ============ util ============ */
    function $(s, r){ return (r||document).querySelector(s); }
    function esc(s){
      return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
        return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
      });
    }
    function fmt(n){ return "Rp" + Number(n).toLocaleString("id-ID"); }
    function byId(id){ for (var i=0;i<products.length;i++) if (products[i].id===id) return products[i]; return null; }
    var toastTimer = null;
    function toast(msg){
      var t = $("#toast"); t.textContent = msg; t.classList.add("show");
      clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove("show"); }, 2600);
    }

    /* ============ ticker ============ */
    function buildTicker(){
      var track = $("#tickerTrack"); if (!track) return;
      var items = products.filter(function(p){ return p.status !== "hidden"; }).map(function(p){
        return p.name + (p.price ? " — " + fmt(p.price) + "/" + p.unit : " — tanya via WhatsApp");
      });
      var html = "";
      for (var r=0;r<2;r++){
        html += "<span>" + items.map(function(t){ return "<i></i>" + esc(t); }).join("") + "</span>";
      }
      track.innerHTML = html;
    }

    /* ============ katalog publik ============ */
    var filter = "semua";
    var searchQuery = "";
    var sortMode = "rekomendasi";
    function statusTag(p){
      if (p.status === "soon") return '<span class="tag soon">Segera Hadir</span>';
      if (p.stock <= 0) return '<span class="tag out">Stok Habis</span>';
      if (p.badge) return '<span class="tag">' + esc(p.badge) + "</span>";
      return "";
    }
    function actionBtn(p){
      if (p.status === "soon"){
        return '<button class="addbtn" type="button" disabled>Belum Tersedia</button>';
      }
      if (p.stock <= 0){
        return '<button class="addbtn" type="button" disabled>Stok Habis</button>';
      }
      if (!p.price){
        return '<a class="addbtn" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent("Halo Hazz Farm, saya mau tanya harga " + p.name + ".") + '">Tanya Harga</a>';
      }
      return '<a class="addbtn" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent("Halo Hazz Farm, saya mau pesan " + p.name + " (" + fmt(p.price) + "/" + p.unit + ").") + '">Pesan via WhatsApp</a>';
    }
    function stockLine(p){
      if (p.status === "soon") return '<div class="stockline out">Sedang disiapkan — belum bisa dipesan</div>';
      if (p.stock <= 0) return '<div class="stockline out">Stok sedang kosong — tanya jadwal panen via WhatsApp</div>';
      if (p.stock <= 5) return '<div class="stockline low">Stok menipis · sisa ' + p.stock + " " + esc(p.unit) + "</div>";
      return '<div class="stockline">Stok tersedia · ' + p.stock + " " + esc(p.unit) + "</div>";
    }
    function visibleProducts(){
      var q = searchQuery.trim().toLowerCase();
      var list = products.filter(function(p){
        if (p.status === "hidden") return false;
        if (filter !== "semua" && p.cat !== filter) return false;
        if (q && (p.name + " " + (p.desc || "")).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      if (sortMode === "murah") list.sort(function(a,b){ return (a.price == null ? Infinity : a.price) - (b.price == null ? Infinity : b.price); });
      else if (sortMode === "mahal") list.sort(function(a,b){ return (b.price == null ? -1 : b.price) - (a.price == null ? -1 : a.price); });
      else if (sortMode === "nama") list.sort(function(a,b){ return a.name.localeCompare(b.name, "id"); });
      else if (sortMode === "stok") list.sort(function(a,b){ return b.stock - a.stock; });
      return list;
    }
    function renderGrid(noAnim){
      var grid = $("#grid"); if (!grid) return;
      /* Sebelum data live tiba, biarkan fallback statis di HTML apa adanya:
         jangan timpa grid dan jangan tampilkan pesan "0 produk". */
      if (!dataLoaded) return;
      var html = "";
      var list = visibleProducts();
      list.forEach(function(p, i){
        var priceHtml = p.price
          ? '<div class="price">' + fmt(p.price) + ' <small>/ ' + esc(p.unit) + "</small></div>"
          : '<div class="price wa">Harga via WhatsApp</div>';
        html += '<article class="card' + (noAnim ? " noanim" : "") + '" style="--i:' + i + '">'
          + '<div class="ph" data-detail="' + esc(p.id) + '" title="Klik untuk detail produk"><img src="' + esc(p.img) + '" alt="Foto ' + esc(p.name) + '" loading="lazy" />' + statusTag(p) + "</div>"
          + '<div class="bd"><div class="cat">' + (p.cat === "pertanian" ? "Pertanian" : "Peternakan") + "</div>"
          + '<h3 class="clickable" data-detail="' + esc(p.id) + '" tabindex="0" role="button" aria-label="Lihat detail ' + esc(p.name) + '">' + esc(p.name) + "</h3><p>" + esc(p.desc) + "</p>"
          + stockLine(p)
          + '<div class="row">' + priceHtml + actionBtn(p) + "</div></div></article>";
      });
      grid.innerHTML = html;
      var totalVisible = products.filter(function(p){ return p.status !== "hidden"; }).length;
      var pc = $("#prodCount"); if (pc) pc.textContent = "Menampilkan " + list.length + " dari " + totalVisible + " produk.";
      var empty = $("#gridEmpty"); if (!empty) return;
      empty.hidden = list.length > 0;
      empty.textContent = searchQuery.trim()
        ? "Tidak ada produk yang cocok dengan pencarian “" + searchQuery.trim() + "”. Coba kata kunci lain."
        : "Belum ada produk pada kategori ini.";
    }
    function renderDivisi(){
      var elA = $("#listPertanian"); if (!elA) return;
      ["pertanian","peternakan"].forEach(function(cat){
        var list = products.filter(function(p){ return p.cat === cat && p.status !== "hidden"; });
        var html = list.map(function(p){
          var right = p.status === "soon" ? "Segera hadir" : (p.price ? fmt(p.price) + "/" + esc(p.unit) : "Via WhatsApp");
          return "<li><span>" + esc(p.name) + "</span><b>" + esc(right) + "</b></li>";
        }).join("");
        html += '<li><span>Produk di katalog</span><b>' + list.length + " produk</b></li>";
        $("#list" + (cat === "pertanian" ? "Pertanian" : "Peternakan")).innerHTML = html;
      });
      var sp = $("#statProduk");
      if (sp){
        var n = products.filter(function(p){ return p.status !== "hidden"; }).length;
        sp.textContent = n;
        sp.setAttribute("data-count", n);
      }
    }
    function renderAll(){ buildTicker(); renderGrid(); renderDivisi(); }

    document.querySelectorAll(".filters button").forEach(function(b){
      b.setAttribute("aria-pressed", b.classList.contains("on") ? "true" : "false");
      b.addEventListener("click", function(){
        document.querySelectorAll(".filters button").forEach(function(x){ x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
        b.classList.add("on"); b.setAttribute("aria-pressed", "true");
        filter = b.getAttribute("data-filter"); renderGrid();
      });
    });
    var ps = $("#prodSearch"); if (ps) ps.addEventListener("input", function(){ searchQuery = this.value; renderGrid(true); });
    var pso = $("#prodSort"); if (pso) pso.addEventListener("change", function(){ sortMode = this.value; renderGrid(); });

    /* ============ detail produk ============ */
    function openDetail(id){
      var p = byId(id); if (!p) return;
      var img = $("#pdImg"); img.src = p.img; img.alt = "Foto " + p.name;
      var tag = $("#pdTag");
      if (p.status === "soon"){ tag.hidden = false; tag.className = "tag soon"; tag.textContent = "Segera Hadir"; }
      else if (p.stock <= 0){ tag.hidden = false; tag.className = "tag out"; tag.textContent = "Stok Habis"; }
      else if (p.badge){ tag.hidden = false; tag.className = "tag"; tag.textContent = p.badge; }
      else tag.hidden = true;
      $("#pdCat").textContent = p.cat === "pertanian" ? "Pertanian" : "Peternakan";
      $("#pdName").textContent = p.name;
      $("#pdDesc").textContent = p.desc || "";
      var sl = $("#pdStock");
      if (p.status === "soon"){ sl.className = "stockline out"; sl.textContent = "Sedang disiapkan — belum bisa dipesan"; }
      else if (p.stock <= 0){ sl.className = "stockline out"; sl.textContent = "Stok sedang kosong — tanya jadwal panen via WhatsApp"; }
      else if (p.stock <= 5){ sl.className = "stockline low"; sl.textContent = "Stok menipis · sisa " + p.stock + " " + p.unit; }
      else { sl.className = "stockline"; sl.textContent = "Stok tersedia · " + p.stock + " " + p.unit; }
      $("#pdPrice").innerHTML = p.price
        ? fmt(p.price) + ' <small style="font-family:Archivo,sans-serif;font-weight:600;color:var(--muted);font-size:.8rem">/ ' + esc(p.unit) + "</small>"
        : '<span style="font-size:1rem;color:var(--brand)">Harga via WhatsApp</span>';
      $("#pdAction").innerHTML = actionBtn(p);
      var dlg = $("#pdDlg");
      if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    }
    $("#pdClose").addEventListener("click", function(){ $("#pdDlg").close(); });
    $("#pdDlg").addEventListener("click", function(e){ if (e.target === this) this.close(); });
    document.addEventListener("keydown", function(e){
      if ((e.key === "Enter" || e.key === " ") && e.target && e.target.getAttribute){
        if (e.target.getAttribute("data-detail")){ e.preventDefault(); openDetail(e.target.getAttribute("data-detail")); }
        else if (e.target.getAttribute("data-article")){ e.preventDefault(); openArticle(e.target.getAttribute("data-article")); }
      }
    });

    document.addEventListener("click", function(e){
      var t = e.target;
      var art = t.closest ? t.closest("[data-article]") : null;
      if (art){ openArticle(art.getAttribute("data-article")); return; }
      var det = t.closest ? t.closest("[data-detail]") : null;
      if (det){ openDetail(det.getAttribute("data-detail")); return; }
    });

    /* ============ artikel (halaman Artikel) ============
       Daftar dirender dari /api/public supaya perubahan admin langsung
       terlihat. Bila API gagal/kosong, 4 artikel hardcode di HTML
       dibiarkan apa adanya sebagai fallback — jangan timpa dengan kosong.
       Artikel hasil render langsung diberi class "in" karena observer
       reveal sudah berjalan sebelum data tiba. */
    function renderArticles(){
      var box = $("#articleList"); if (!box) return;
      var list = articles.filter(function(a){ return a.status !== "hidden"; });
      if (!list.length) return;
      var delays = ["", " d1", " d2", " d3"];
      // Nama file foto hanya yang cocok pola aman (sama seperti api/asset.js);
      // tanpa foto, kartu tampil seperti biasa.
      var imgRe = /^[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/;
      box.innerHTML = list.map(function(a, i){
        var imgHtml = (a.img && imgRe.test(a.img))
          ? '<img class="artimg" src="/api/asset?f=' + encodeURIComponent(a.img) + '" alt="" loading="lazy" />' : "";
        return '<article class="step rv in' + (delays[i % 4] || "") + '" data-article="' + esc(a.id) + '" role="button" tabindex="0">' + imgHtml + '<h3>' + esc(a.title) + '</h3><p>' + esc(a.intro || "") + '</p><span class="art-more">Baca selengkapnya</span></article>';
      }).join("");
    }

    /* ============ detail artikel (halaman Artikel) ============
       Body dibaca defensif (a.body belum tentu ada — field admin baru);
       tanpa body, dialog hanya menampilkan intro. Tanpa data/API,
       judul+intro dibaca dari kartu statis yang diklik. */
    function articleById(id){ for (var i=0;i<articles.length;i++) if (articles[i].id===id) return articles[i]; return null; }
    function openArticle(id){
      var dlg = $("#artDlg"); if (!dlg) return;
      var a = articleById(id);
      var title = "", intro = "", body = "", img = "";
      if (a){ title = a.title || ""; intro = a.intro || ""; body = a.body || ""; img = a.img || ""; }
      else {
        var card = document.querySelector('[data-article="' + id + '"]');
        if (!card) return;
        var h = card.querySelector("h3"); if (h) title = h.textContent;
        var pp = card.querySelector("p"); if (pp) intro = pp.textContent;
      }
      $("#artTitle").textContent = title;
      $("#artIntro").textContent = intro;
      var bd = $("#artBody");
      if (body){ bd.hidden = false; bd.textContent = body; } else bd.hidden = true;
      var im = $("#artImg");
      var imgRe = /^[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp)$/;
      if (img && imgRe.test(img)){ im.hidden = false; im.src = "/api/asset?f=" + encodeURIComponent(img); }
      else im.hidden = true;
      if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    }
    var artClose = $("#artClose");
    if (artClose) artClose.addEventListener("click", function(){ $("#artDlg").close(); });
    var artDlgEl = $("#artDlg");
    if (artDlgEl) artDlgEl.addEventListener("click", function(e){ if (e.target === this) this.close(); });

    /* ============ konten halaman dari server ============ */
    function applyContent(){
      if (!siteContent) return;
      var c = siteContent;
      if (c.contact){
        /* waNumber (angka, untuk href) vs waLine (teks tampilan) — keduanya
           ada di lib/seed.js; href selalu dibangun dari waNumber. */
        if (c.contact.waNumber) WA = String(c.contact.waNumber).replace(/[^0-9]/g, "");
        document.querySelectorAll('a[href^="https://wa.me/"]').forEach(function(a){
          a.setAttribute("href", a.getAttribute("href").replace(/^https:\/\/wa\.me\/\d+/, "https://wa.me/" + WA));
        });
        if (c.contact.email){
          document.querySelectorAll('a[href^="mailto:"]').forEach(function(a){
            a.setAttribute("href", "mailto:" + c.contact.email);
          });
        }
        if (c.contact.instagram){
          var handle = String(c.contact.instagram).replace(/^@/, "");
          document.querySelectorAll('a[href^="https://www.instagram.com/"]').forEach(function(a){
            a.setAttribute("href", "https://www.instagram.com/" + handle);
          });
        }
      }
      document.querySelectorAll("[data-content]").forEach(function(el){
        var v = c;
        el.getAttribute("data-content").split(".").forEach(function(k){ v = v && v[k]; });
        if (typeof v === "string" && v !== "") el.textContent = v;
      });
    }
    function loadData(){
      return fetch("/api/public", {headers: {"Accept": "application/json"}})
        .then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function(d){
          products = Array.isArray(d.products) ? d.products : [];
          articles = Array.isArray(d.articles) ? d.articles : [];
          siteContent = d.content || null;
          dataLoaded = true;
          applyContent();
          renderAll(); renderArticles();
        })
        .catch(function(){
          /* API gagal: fallback statis di HTML dibiarkan tampil; hanya
             pesan menetap di #gridEmpty, tanpa menimpa grid. */
          toast("Katalog belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman.");
          var empty = $("#gridEmpty");
          if (empty){ empty.hidden = false; empty.textContent = "Katalog belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman."; }
        });
    }

    /* ============ animasi scroll-reveal ============ */
    var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if (en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); } });
    }, {threshold:.1, rootMargin:"0px 0px -8% 0px"}) : null;
    document.querySelectorAll(".rv").forEach(function(el){ if (io) io.observe(el); else el.classList.add("in"); });
    /* jaring pengaman per halaman: hanya elemen di halaman yang sedang aktif
       yang boleh ditampilkan — halaman lain menunggu giliran halamannya dibuka,
       jadi animasi reveal tidak lagi jalan semua sekaligus dalam satu scroll */
    function safetyReveal(){
      /* hanya elemen yang benar-benar sudah terlihat di layar — versi lama
         memakai innerHeight + 80 sehingga konten di bawah lipatan ikut
         terbuka sebelum pengunjung scroll ke sana, lalu reveal-nya tidak
         terlihat lagi saat di-scroll */
      document.querySelectorAll(".page.active .rv:not(.in)").forEach(function(el){
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("in");
      });
    }
    setTimeout(safetyReveal, 1200);

    /* ============ hero zoom: jalan saat foto hero benar-benar sudah
       dimuat (bukan saat halaman dibuka) — kalau tidak, zoom habis
       sebelum fotonya muncul di koneksi pelan. */
    (function heroZoom(){
      var bg = document.querySelector(".hero-bg");
      var img = bg ? bg.querySelector("img") : null;
      if (!bg || !img) return;
      var done = false;
      function start(){ if (done) return; done = true; bg.classList.add("zoom"); }
      if (img.complete && img.naturalWidth) start();
      else {
        img.addEventListener("load", start);
        img.addEventListener("error", start);
        setTimeout(start, 1500); /* pengaman: tetap zoom walau event load terlewat */
      }
    })();

    /* ============ parallax + pinned horizontal scroll ============
       Keduanya digerakkan satu rAF dari event scroll, hanya transform
       yang diubah (compositor-only). Mati total saat gerak dikurangi. */
    var plxEls = document.querySelectorAll("[data-plx]");
    var hsWrap = $("#hsWrap"), hsTrack = $("#hsTrack"), hsBar = $("#hsBar"), hsCount = $("#hsCount");
    var hsPanels = hsTrack ? hsTrack.children.length : 0;
    function updatePlx(){
      var vh = window.innerHeight;
      plxEls.forEach(function(el){
        var host = el.closest ? (el.closest("[data-plx-host]") || el.parentElement) : el.parentElement;
        if (!host) return;
        var r = host.getBoundingClientRect();
        if (r.height === 0 || r.bottom < -120 || r.top > vh + 120){ return; }
        var prog = (r.top + r.height / 2 - vh / 2) / vh; /* ±0.5 di sekitar tengah layar */
        var sp = parseFloat(el.getAttribute("data-plx")) || 24;
        el.style.transform = "translate3d(0," + (prog * sp).toFixed(1) + "px,0)";
      });
    }
    function updateHScroll(){
      if (!hsWrap || !hsTrack || !hsWrap.clientHeight) return;
      var total = hsWrap.offsetHeight - window.innerHeight;
      if (total <= 0) return;
      var rect = hsWrap.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, -rect.top / total));
      var vp = hsTrack.parentElement;
      var maxShift = Math.max(0, hsTrack.scrollWidth - vp.clientWidth);
      hsTrack.style.transform = "translate3d(" + (-maxShift * p).toFixed(1) + "px,0,0)";
      if (hsBar) hsBar.style.transform = "scaleX(" + p + ")";
      if (hsCount && hsPanels) hsCount.textContent = (Math.round(p * (hsPanels - 1)) + 1) + " / " + hsPanels;
    }
    /* Tinggi wrap mengikuti kebutuhan geser: 100vh + 1,2x jarak geser
       horizontal (lantai 150vh), jadi tidak ada scroll mati setelah
       galeri selesai. Tanpa gerak, CSS yang mengatur (height:auto). */
    function sizeHsWrap(){
      if (!hsWrap || !hsTrack) return;
      if (reduceMQ.matches){ hsWrap.style.height = ""; return; }
      var vp = hsTrack.parentElement;
      var maxShift = Math.max(0, hsTrack.scrollWidth - vp.clientWidth);
      hsWrap.style.height = Math.max(window.innerHeight * 1.5, window.innerHeight + maxShift * 1.2) + "px";
    }
    function updateFx(){
      if (reduceMQ.matches) return;
      updatePlx(); updateHScroll();
    }
    var fxTick = false;
    function onFxScroll(){
      if (fxTick) return; fxTick = true;
      requestAnimationFrame(function(){ fxTick = false; updateFx(); });
    }
    window.addEventListener("scroll", onFxScroll, {passive:true});
    window.addEventListener("resize", onFxScroll);
    setTimeout(updateFx, 350);

    /* ============ header: bayangan, progres scroll, menu seluler, nav aktif ============ */
    var ticking = false;
    window.addEventListener("scroll", function(){
      if (ticking) return; ticking = true;
      requestAnimationFrame(function(){
        ticking = false;
        var y = window.scrollY || 0;
        $("#siteHeader").classList.toggle("scrolled", y > 8);
        var h = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = h > 0 ? Math.min(1, y / h) : 0;
        $("#progress").style.transform = "scaleX(" + ratio + ")";
      });
    }, {passive:true});
    var menuBtn = $("#menuBtn"), mnav = $("#mnav");
    menuBtn.addEventListener("click", function(){
      var open = mnav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    mnav.querySelectorAll("a").forEach(function(a){
      a.addEventListener("click", function(){ mnav.classList.remove("open"); menuBtn.setAttribute("aria-expanded","false"); });
    });
    /* penanda menu aktif diatur oleh router halaman di bawah (bukan scroll),
       karena sekarang tiap seksi adalah halaman terpisah */

    /* ============ init multi-page ============
       Setiap menu adalah dokumen HTML sendiri. Penanda menu aktif
       dihitung dari body[data-page]; transisi dua fase dipertahankan:
       browser modern memakai View Transitions API otomatis
       (@view-transition navigation:auto di CSS), browser lain
       memakai fade-out manual di bawah sebelum pindah halaman. */
    var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : {matches:false};
    /* Tanpa gerak: pin galeri dilepas CSS, jadi teks petunjuk disesuaikan
       dan penghitung (yang macet di "1 / 5") disembunyikan. */
    if (reduceMQ.matches){
      var hsHint = document.querySelector(".hs-hint");
      if (hsHint) hsHint.textContent = "Geser galeri ke samping.";
      var hsC = document.getElementById("hsCount");
      if (hsC) hsC.style.display = "none";
    }
    (function markNav(){
      var page = document.body.getAttribute("data-page") || "beranda";
      var map = {"/":"beranda","/pages/tentang.html":"tentang","/pages/lini-bisnis.html":"lini","/pages/produk.html":"produk","/pages/artikel.html":"artikel","/pages/kemitraan.html":"kemitraan","/pages/kontak.html":"kontak","/index.html":"beranda"};
      document.querySelectorAll("nav.links a, .mnav a").forEach(function(a){
        var active = map[a.getAttribute("href")] === page;
        a.classList.toggle("act", active);
        if (active) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      var pg = document.querySelector(".page");
      if (pg){ pg.classList.remove("enter"); void pg.offsetWidth; pg.classList.add("enter"); }
    })();
    document.addEventListener("click", function(e){
      var a = e.target.closest ? e.target.closest("a[data-nav]") : null;
      if (!a) return;
      var url = a.getAttribute("href");
      if (!url || url.charAt(0) !== "/" || url === location.pathname) return;
      if (reduceMQ.matches || document.startViewTransition) return; /* VT otomatis / tanpa gerak */
      e.preventDefault();
      var pg = document.querySelector(".page");
      if (pg) pg.classList.add("leaving");
      setTimeout(function(){ location.href = url; }, 250);
    });
    /* ============ statistik: angka naik sekali saat terlihat ============
       Hanya angka asli (2 lini bisnis, jumlah produk). Tanpa gerak,
       langsung tulis angka akhir. */
    (function countStats(){
      var els = document.querySelectorAll("[data-count]");
      if (!els.length) return;
      if (reduceMQ.matches){
        els.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
        return;
      }
      if (!("IntersectionObserver" in window)) return;
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var el = en.target; cio.unobserve(el);
          var target = parseInt(el.getAttribute("data-count"), 10) || 0;
          var start = null;
          (function tick(ts) {
            if (start === null) start = ts;
            var p = Math.min(1, (ts - start) / 1200);
            el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(tick);
          })(performance.now());
        });
      }, { threshold: 0.5 });
      els.forEach(function (el) { cio.observe(el); });
    })();
    loadData();
    sizeHsWrap();
    window.addEventListener("resize", sizeHsWrap);
    setTimeout(sizeHsWrap, 460);
    setTimeout(safetyReveal, 80);
    setTimeout(safetyReveal, 420);
    setTimeout(updateFx, 90);
    setTimeout(updateFx, 460);
  })();
  