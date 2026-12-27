/* =====================================================================
 * MILLE DCMS — SHELL: login, boot 1 panggilan, sidebar 3 kondisi,
 * bottom navigation HP, header, tema, preferensi, prefetch niat.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document, CFG = W.CONFIG || {};
  var LBL_FASE = { 2: 'Fase 2', 3: 'Fase 3', 4: 'Fase 4' };

  var Shell = {
    sb: 'penuh', sbTerakhir: 'penuh', lipat: {}, tema: 'terang',

    /* ---------------- Mulai ---------------- */
    mulai: function () {
      CFG.DEMO = !CFG.GAS_API_URL || /^https?:\/\/script\.google\.com\/macros\/s\/X+\/exec/.test(CFG.GAS_API_URL) || CFG.DEMO === true;
      try { this.terapkanTema(localStorage.getItem('mdcms_tema') || 'terang'); } catch (e) { }
      if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(function () { });
      W.addEventListener('hashchange', function () { if (/^#\/cek-kwitansi/.test(location.hash) && W.cekKwitansiPublik) { W.cekKwitansiPublik(); return; } if (Sesi.me) Router.tampilkan(); else if ($('#cekHasil')) Shell.keLogin(); });
      W.addEventListener('online', function () { Shell.statusJaringan(true); });
      W.addEventListener('offline', function () { Shell.statusJaringan(false); });
      var self = this;
      (CFG.DEMO ? muatSkrip('./js/demo.js?v=' + (W.CC && CC.VERSI)) : Promise.resolve()).then(function () {
        if (CFG.DEMO && W.Demo) Demo.pasang();
        if (/^#\/cek-kwitansi/.test(location.hash) && W.cekKwitansiPublik) return W.cekKwitansiPublik();
        if (!Sesi.muat()) return self.keLogin();
        var bootLama = Sesi.bootTersimpan();
        if (bootLama) {                                                    // F5 tanpa menunggu server
          self.terapkanBoot(bootLama); Data.pulihkanSesi(); self.gambar(); Router.tampilkan();
          API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
            if (M.hashData(b) !== M.hashData(bootLama)) { self.terapkanBoot(b); self.gambarMenu(); }
          }).catch(function () { });
        } else {
          $('#app').innerHTML = '<div class="login-wrap"><div class="brand-besar"><div class="logo-kotak">' + ik('tooth', 'b') + '</div><div class="muted">Memuat…</div></div></div>';
          API.hangatkan('boot');
          API.panggil('auth.boot', {}).then(function (b) { self.terapkanBoot(b); self.gambar(); Router.tampilkan(); self.cekWajibGanti(); })
            .catch(function (er) { if (er.code !== 'AUTH_REQUIRED') self.keLogin(er.message); });
        }
      });
    },

    /* ---------------- Login ---------------- */
    keLogin: function (pesan) {
      var k = {}; try { k = JSON.parse(localStorage.getItem('mdcms_klinik') || '{}') || {}; } catch (e) { }
      var nama = k.nama || 'Mille Dental Care';
      D.title = 'Masuk · ' + nama;
      if (k.warna) this.terapkanAksen(k.warna);
      $('#app').innerHTML = '<div class="login-wrap"><form class="login" id="fLogin" novalidate>' +
        '<div class="brand-besar"><div class="logo-kotak">' + (k.logo ? '<img src="' + esc(k.logo) + '" alt="" referrerpolicy="no-referrer">' : ik('tooth', 'b')) + '</div>' +
        '<div><h1 class="h1" style="font-size:24px">' + esc(nama) + '</h1><div class="muted">' + esc(k.tagline || 'Senyum sehat, perawatan tenang') + '</div></div></div>' +
        (pesan ? '<div class="banner kuning">' + ik('info') + '<span>' + esc(pesan) + '</span></div>' : '') +
        '<div class="field"><label for="lgU">Username</label><input class="in" id="lgU" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="mis. drg.andi" required></div>' +
        '<div class="field"><label for="lgP">Sandi</label><div style="position:relative"><input class="in" id="lgP" name="password" type="password" autocomplete="current-password" placeholder="Masukkan sandi" required style="padding-right:52px"><button type="button" class="ib" id="lgLihat" style="position:absolute;right:2px;top:2px" aria-label="Tampilkan sandi">' + ik('eye') + '</button></div></div>' +
        '<button class="btn penuh" id="lgBtn">Masuk</button>' +
        '<div id="lgGoogle"></div>' +
        (CFG.DEMO ? '<div class="demo-akun"><b>Mode Demo</b> — data contoh di peramban ini saja (backend belum dihubungkan). Pilih akun:<br>' +
          [['owner', 'Owner'], ['drg.andi', 'Dokter'], ['rina', 'Perawat'], ['dewi', 'Admin']].map(function (a) { return '<button type="button" data-demo="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>' : '') +
        '<div class="muted kecil" style="text-align:center">Mille DCMS v' + esc(W.CC ? CC.VERSI : '') + '</div></form></div>';
      $('#lgLihat').onclick = function () { var p = $('#lgP'); p.type = p.type === 'password' ? 'text' : 'password'; this.innerHTML = ik(p.type === 'password' ? 'eye' : 'eye-off'); };
      $$('[data-demo]').forEach(function (b) { b.onclick = function () { $('#lgU').value = b.getAttribute('data-demo'); $('#lgP').value = W.Demo ? Demo.sandi(b.getAttribute('data-demo')) : ''; $('#lgBtn').click(); }; });
      var self = this;
      $('#fLogin').onsubmit = function (e) {
        e.preventDefault();
        var f = M.ambilForm(this); if (!f.username || !f.password) { UI.toast('Isi username dan sandi.', 'galat'); return; }
        var btn = $('#lgBtn'); btn.classList.add('memuat');
        self.masuk(f.username, f.password).then(function () { btn.classList.remove('memuat'); }, function (er) { btn.classList.remove('memuat'); UI.galat(er); });
      };
      if (W.LoginGoogle) LoginGoogle.pasang($('#lgGoogle'));           // v1.3.0: tombol Masuk dengan Google (bila Client ID diisi)
      API.hangatkan('login');                                              // bangunkan GAS saat user mengetik
      setTimeout(function () { var u = $('#lgU'); if (u && matchMedia('(min-width: 900px)').matches) u.focus(); }, 50);
    },
    /* Login → dashboard dalam 1 panggilan (turbo2 §4.3) */
    masuk: function (u, p) {
      var self = this; Data.hapusSemua();
      var tujuan = Router.urai().id, def = Halaman[tujuan] || Halaman.dashboard;
      var muat = (def.muat || function () { return []; })({}, []);
      return T('auth.login', { username: u, password: p }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var boot = res.sesudah && res.sesudah[0];
        var lanjut = function (b) { self.terapkanBoot(b); self.gambar(); Router.tampilkan(); self.cekWajibGanti(); };
        if (!boot || !boot.ok) return API.panggil('auth.boot', {}).then(lanjut);
        lanjut(boot.data);
      });
    },
    keluar: function () {
      var self = this;
      UI.konfirmasi({ judul: 'Keluar dari aplikasi?', pesan: 'Sesi di perangkat ini akan diakhiri.', ok: 'Log out' }).then(function (y) {
        if (!y) return;
        T('auth.logout', {}, { diam: true, tanpaSegar: true }).catch(function () { });
        Sesi.hapus(); self.keLogin();
      });
    },
    cekWajibGanti: function () {
      if (!Sesi.me || !Sesi.me.wajib_ganti || Sesi.me.darurat) return;
      var s = UI.sheet({
        judul: 'Ganti sandi awal',
        isi: '<form class="tumpuk" id="fWG"><div class="banner biru">' + ik('shield-check') + '<span>Demi keamanan data pasien, ganti sandi awal Anda sebelum melanjutkan.</span></div>' +
          '<div class="field"><label>Sandi saat ini</label><input class="in" type="password" name="lama" autocomplete="current-password"></div>' +
          '<div class="field"><label>Sandi baru</label><input class="in" type="password" name="baru" autocomplete="new-password"><div class="bantu">Minimal 8 karakter, berisi huruf dan angka.</div></div>' +
          '<div class="field"><label>Ulangi sandi baru</label><input class="in" type="password" name="ulang" autocomplete="new-password"></div></form>',
        tombol: [{ label: 'Nanti', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan sandi', ikon: 'key-round', aksi: function (api, b) {
          var f = M.ambilForm(api.body);
          if (f.baru !== f.ulang) { M.tampilGalat(api.body, { ulang: 'Sandi tidak sama' }); return; }
          UI.kirim(b, api.body, function () { return T('auth.gantiSandi', { lama: f.lama, baru: f.baru }); }).then(function (r) {
            Sesi.me.wajib_ganti = false; Sesi.simpan(r.token, Sesi.me); api.tutup(); UI.toast('Sandi berhasil diganti.');
          }).catch(function () { });
        } }]
      });
    },

    /* ---------------- Boot & tema ---------------- */
    terapkanBoot: function (b) {
      Sesi.terapkanBoot(b);
      this.sb = 'penuh'; this.sbTerakhir = 'penuh';   // Revisi 1: sidebar komputer selalu tampil penuh
      this.lipat = (b.pref && b.pref.lipat) || {};
      this.terapkanTema((b.pref && b.pref.tema) || 'terang');
      this.terapkanAksen(b.klinik.warna);
    },
    terapkanTema: function (t) { this.tema = t === 'gelap' ? 'gelap' : 'terang'; D.documentElement.setAttribute('data-tema', this.tema); try { localStorage.setItem('mdcms_tema', this.tema); } catch (e) { } var m = $('meta[name=theme-color]'); if (m) m.content = this.tema === 'gelap' ? '#1A2C2E' : '#3E5A5C'; },
    terapkanAksen: function (w) {
      if (!/^#[0-9a-fA-F]{6}$/.test(w || '')) return;
      var r = D.documentElement.style;
      if (w.toUpperCase() === '#1F5A73') { ['--primary', '--primary-hover', '--on-primary', '--tautan'].forEach(function (k) { r.removeProperty(k); }); return; }   // v2.1.0: warna bawaan mengikuti palet baru
      r.setProperty('--primary', w); r.setProperty('--on-primary', '#fff');
      var n = parseInt(w.slice(1), 16), gelap = function (x) { return Math.max(0, Math.round(x * .8)); };
      r.setProperty('--primary-hover', '#' + [n >> 16, (n >> 8) & 255, n & 255].map(gelap).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''));
    },
    simpanPref: M.debounce(function () { if (Sesi.me) T('pref.simpan', { sidebar: Shell.sb, lipat: Shell.lipat, tema: Shell.tema }, { diam: true, tanpaSegar: true }).catch(function () { }); }, 800),

    /* ---------------- Kerangka shell ---------------- */
    gambar: function () {
      $('#app').innerHTML =
        '<div class="app" data-sb="' + this.sb + '">' +
        '<aside class="sidebar" id="sb" aria-label="Menu utama"></aside><div class="tirai" id="tirai"></div>' +
        '<div class="main"><header class="topbar" id="topbar">' +
        '<button class="ib btn-menu-m" id="btnMenu" aria-label="Buka menu">' + ik('menu') + '</button>' +
        '<a class="brand-m" href="#/dashboard" id="brandM"></a>' +
        '<div class="sapa" id="sapa"></div>' +
        '<div class="ac" style="margin-left:auto"><label class="cari-pil" id="cariPil">' + ik('search') + '<input id="cariG" type="search" data-cari placeholder="Cari pasien, No. RM, WA…" autocomplete="off" aria-label="Cari pasien"></label><div class="ac-list hidden" id="cariHasil"></div></div>' +
        '<button class="ib btn-cari-m" id="btnCariM" aria-label="Cari">' + ik('search') + '</button>' +
        '<button class="ib" id="btnTema" aria-label="Ganti tema">' + ik(this.tema === 'gelap' ? 'sun' : 'moon') + '</button>' +
        '<button class="ib" id="btnNotif" aria-label="Notifikasi">' + ik('bell') + '<span class="titik hidden" id="titikNotif"></span></button>' +
        '</header><main id="isi" tabindex="-1"></main></div>' +
        '<nav class="bawahnav" id="bawahnav" aria-label="Navigasi bawah"></nav>' +
        '<button class="fab hidden" id="fab"></button>' +
        '<button class="fab-menu" id="fabMenu" aria-label="Tampilkan menu">' + ik('menu') + '</button></div>';
      this.gambarMenu();
      this.pasangEvent();
      this.prefetchPeran();
      this.pantau();
    },
    /* v1.4.0: notifikasi menu Kasir — badge + pemberitahuan saat ada pasien baru berstatus "Menunggu Kasir" */
    pantauKasir: function () {
      var self = this; this._cekKasir = null;
      if (!Sesi.boot || !Sesi.boot.menu.some(function (m) { return m.id === 'kasir'; })) return;
      var kenal = null;
      var cek = function () {
        Data._antre('kasir.notif', {}, true).then(function (r) {
          var baru = kenal ? r.menunggu.filter(function (m) { return !kenal[m.jadwal_id]; }) : [];
          kenal = {}; r.menunggu.forEach(function (m) { kenal[m.jadwal_id] = 1; });
          self.badgeKasir(r.jumlah);
          if (!baru.length) return;
          var nama = baru.map(function (m) { return m.pasien; }), diKasir = Router.saatIni && Router.saatIni.id === 'kasir';
          UI.toast((nama.length > 2 ? nama.slice(0, 2).join(', ') + ' +' + (nama.length - 2) : nama.join(' & ')) + ' menunggu di Kasir.', 'info', diKasir ? null : { label: 'Buka Kasir', fn: function () { Router.ke('#/kasir'); } });
          if (diKasir && !UI.adaSheet()) Router.muatUlang();
        }).catch(function () { });
      };
      this._cekKasir = cek;
    },
    /* v2.0.0: SATU denyut untuk semua pemantauan (kasir, pesan masuk, papan jadwal) → 1 batch per denyut.
       45 dtk saat dipakai, 2 menit saat layar didiamkan, berhenti saat tab tersembunyi. */
    pantau: function () {
      var self = this, terakhir = 0;
      this.pantauKasir(); if (W.InboxWA) InboxWA.pantau();
      var denyut = function (paksa) {
        if (D.hidden || !Sesi.me || !$('#sb')) return;
        var jeda = Date.now() - (W._gerak || 0) > 120000 ? 118000 : 43000;
        if (!paksa && Date.now() - terakhir < jeda) return;
        terakhir = Date.now();
        if (self._cekKasir) self._cekKasir();
        if (W.InboxWA && InboxWA.aktif) InboxWA.cek();
        if (Router.saatIni && Router.saatIni.id === 'jadwal') { var h = W.HST.jadwal || {}, p = { tgl: h.tgl || F.hariIni() }; Data._jaringan('jadwal.list', p, Data.kunci('jadwal.list', p), true).catch(function () { }); }
      };
      clearInterval(W._denyut); clearTimeout(W._awalDenyut);
      W._awalDenyut = setTimeout(function () { denyut(true); }, 3000);
      W._denyut = setInterval(denyut, 15000);
      this._denyutKini = denyut;
      if (!W._visDenyut) {
        W._visDenyut = true; W._gerak = Date.now();
        ['pointerdown', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) { D.addEventListener(ev, function () { W._gerak = Date.now(); }, { passive: true }); });
        D.addEventListener('visibilitychange', function () { if (!D.hidden && Shell._denyutKini) { W._gerak = Date.now(); Shell._denyutKini(true); } });
      }
    },
    /* v2.0.0: menu yang disatukan. Anak menu (induk) tampil sebagai tab di atas halaman induknya. */
    keluarga: function (id) {
      var menu = (Sesi.boot && Sesi.boot.menu) || [], me = menu.filter(function (m) { return m.id === id; })[0]; if (!me) return [];
      var pokok = me.induk && menu.some(function (m) { return m.id === me.induk; }) ? me.induk : id;
      return menu.filter(function (m) { return m.id === pokok || m.induk === pokok; });
    },
    pokok: function (id) { var k = this.keluarga(id); return k.length > 1 ? k.filter(function (m) { return !m.induk; })[0].id : id; },
    tabInduk: function (id) {
      var k = this.keluarga(id), LBL = { wa: 'Pengingat & Template', laporan: 'Laporan' }; if (k.length < 2) return '';
      return '<nav class="tab-induk" aria-label="Bagian halaman">' + k.map(function (m) { return '<a href="#/' + m.id + '" data-id="' + m.id + '" class="' + (m.id === id ? 'aktif' : '') + '">' + ik(m.ikon, 'k') + esc(LBL[m.id] || m.label) + (m.id === 'inbox' && W.InboxWA && InboxWA._n ? '<span class="jml-ib">' + InboxWA._n + '</span>' : '') + '</a>'; }).join('') + '</nav>';
    },
    badgeKasir: function (n) {
      if (Sesi.boot) { Sesi.boot.badge = Sesi.boot.badge || {}; Sesi.boot.badge.kasir = n; }
      $$('#sb .nav-a[data-id="kasir"], #bawahnav a[data-id="kasir"]').forEach(function (a) {
        var lama = $('.jml-kasir', a); if (lama) a.removeChild(lama);
        if (n > 0) a.insertAdjacentHTML('beforeend', jmlKasir({ badge: { kasir: n } }));
      });
      var t = $('#titikNotif'); if (t && n > 0) t.classList.remove('hidden');
    },
    gambarMenu: function () {
      var b = Sesi.boot, me = b.me, k = b.klinik, self = this;
      var logo = '<span class="logo-kotak k">' + (k.logo ? '<img src="' + esc(k.logo) + '" alt="" referrerpolicy="no-referrer">' : esc(F.inisial(k.nama))) + '</span>';
      var item = function (m) {
        var jml = m.id === 'jadwal' && b.badge && b.badge.jadwal ? '<span class="jml">' + b.badge.jadwal + '</span>' : m.id === 'kasir' ? jmlKasir(b) : '';
        return '<a class="nav-a" href="#/' + m.id + '" data-id="' + m.id + '" data-label="' + esc(m.label) + '">' + ik(m.ikon) + '<span class="sb-teks">' + esc(m.label) + '</span>' + (m.fase ? '<span class="fase">' + LBL_FASE[m.fase] + '</span>' : jml) + '</a>';
      };
      var tampak = function (m) { return self.pokok(m.id) === m.id; };
      var utama = b.menu.filter(function (m) { return !m.grup && tampak(m); }), atur = b.menu.filter(function (m) { return m.grup === 'pengaturan'; });
      var lipatan = function (id, judul, isi) {
        return '<div class="sb-grup"><span>' + judul + '</span><button data-lipat="' + id + '" aria-label="Buka/tutup ' + judul + '">' + ik(self.lipat[id] ? 'chevron-down' : 'chevron-up', 'k') + '</button></div><div class="lipat-isi ' + (self.lipat[id] ? 'tutup' : '') + '" style="max-height:600px" data-isi="' + id + '">' + isi + '</div>';
      };
      $('#sb').innerHTML =
        '<div class="sb-brand">' + logo + '<span class="nama trunc" title="' + esc(k.nama) + '">' + esc(k.nama) + '</span><button class="ib kecil" id="btnSb" title="Tutup menu" aria-label="Tutup menu">' + ik('x') + '</button></div>' +
        '<div class="sb-profil" id="sbProfil" title="Akun saya">' + M.avatar(me.foto, me.nama) + '<div class="sb-teks grow"><div class="tebal trunc">' + esc(me.nama) + '</div><div class="sub">' + esc(me.label_peran) + '</div></div></div>' +
        '<div class="sb-scroll">' + utama.map(item).join('') +
        (atur.length ? '<div class="sb-grup"><span>Pengaturan</span></div>' + atur.map(item).join('') : '') +
        lipatan('poli', 'Poli/Ruang', (k.poli || []).map(function (p) { return '<div class="tim-item">' + ik('hospital', 'k') + '<span class="sb-teks">' + esc(p) + '</span></div>'; }).join('')) +
        lipatan('tim', 'Tim Bertugas', (b.bertugas || []).map(function (t) { return '<div class="tim-item" title="' + esc(t.nama + ' — ' + t.info) + '">' + M.avatar(t.foto, t.nama, 'k') + '<div class="sb-teks grow" style="min-width:0"><div class="trunc tebal">' + esc(t.nama) + '</div><div class="sub trunc">' + esc(t.info) + '</div></div>' + (t.praktik ? '<span class="on"></span>' : '') + '</div>'; }).join('') || '<div class="tim-item sb-teks" style="opacity:.7">Belum ada data tim</div>') +
        '</div><div class="sb-bawah"><a class="nav-a" href="#" id="btnKeluar" data-label="Log out">' + ik('power') + '<span class="sb-teks">Log out</span></a></div>';
      $('#brandM').innerHTML = logo + '<span class="trunc">' + esc(k.nama) + '</span>';
      var jam = +F.jamKini().slice(0, 2), salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
      $('#sapa').innerHTML = '<div class="h1" style="font-size:22px;line-height:30px">' + salam + ', ' + esc(me.nama.split(' ').slice(0, 2).join(' ')) + '!</div><div class="muted kecil">' + esc(F.hariPanjang(b.hari_ini || F.hariIni())) + '</div>';
      // bottom nav
      var peta = {}; b.menu.forEach(function (m) { peta[m.id] = m; });
      var bawah = (b.bawah || []).filter(function (id) { return peta[id]; }).map(function (id) {
        var m = peta[id], lbl = { dashboard: 'Beranda' }[id] || m.label;
        var jml = id === 'jadwal' && b.badge && b.badge.jadwal ? '<span class="jml">' + b.badge.jadwal + '</span>' : id === 'kasir' ? jmlKasir(b) : '';
        return '<a href="#/' + id + '" data-id="' + id + '"><span class="pil">' + ik(m.ikon) + '</span>' + esc(lbl) + jml + '</a>';
      }).join('');
      $('#bawahnav').innerHTML = bawah + '<button id="btnLainnya" data-id="__lain"><span class="pil">' + ik('grid-2x2') + '</span>Lainnya</button>';
      if (Router.saatIni) this.tandaiMenu(Router.saatIni.id);
    },
    pasangEvent: function () {
      var self = this, app = $('.app');
      $('#btnMenu').onclick = function () { self.laci(true); };
      $('#tirai').onclick = function () { self.laci(false); };
      $('#fabMenu').onclick = function () { self.laci(true); };
      $('#sb').addEventListener('click', function (e) {
        if (e.target.closest('#btnSb')) { e.preventDefault(); self.laci(false); return; }
        if (e.target.closest('#btnKeluar')) { e.preventDefault(); self.keluar(); return; }
        if (e.target.closest('#sbProfil')) { Router.ke('#/akun'); return; }
        var l = e.target.closest('[data-lipat]');
        if (l) { var id = l.getAttribute('data-lipat'); self.lipat[id] = !self.lipat[id]; $('[data-isi="' + id + '"]').classList.toggle('tutup', self.lipat[id]); l.innerHTML = ik(self.lipat[id] ? 'chevron-down' : 'chevron-up', 'k'); self.simpanPref(); return; }
        if (e.target.closest('.nav-a')) self.laci(false);
      });
      // geser tutup laci (HP)
      var x0 = null; $('#sb').addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      $('#sb').addEventListener('touchend', function (e) { if (x0 != null && x0 - e.changedTouches[0].clientX > 60) self.laci(false); x0 = null; }, { passive: true });
      $('#btnTema').onclick = function () { self.terapkanTema(self.tema === 'gelap' ? 'terang' : 'gelap'); this.innerHTML = ik(self.tema === 'gelap' ? 'sun' : 'moon'); self.simpanPref(); Router.segarkanDiam(); };
      $('#btnNotif').onclick = function () { self.notifikasi(); };
      $('#btnLainnya').onclick = function () { self.lainnya(); };
      $('#btnCariM').onclick = function () {
        var p = $('#cariPil'); var buka = !p.classList.contains('cari-m');
        p.classList.toggle('cari-m', buka); p.style.display = buka ? 'flex' : ''; if (buka) $('#cariG').focus();
      };
      this.pasangCari();
      $('#fab').onclick = function () { if (self._fab) self._fab.aksi(); };
      if (!W._mdcmsKey) {
        W._mdcmsKey = true;
        D.addEventListener('keydown', function (e) {
          if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(D.activeElement.tagName) && $('#cariG')) { e.preventDefault(); $('#cariG').focus(); }
        });
        // prefetch niat: kursor / jari / fokus mendekati tautan menu
        var niat = {};
        ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
          D.addEventListener(ev, function (e) {
            var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.me) return;
            var bag = a.getAttribute('href').slice(2).split('?'), seg = bag[0].split('/'), id = seg[0], d = Halaman[id];
            var kunci = a.getAttribute('href');
            if (!d || !d.muat || Date.now() - (niat[kunci] || 0) < 30000) return;
            niat[kunci] = Date.now(); Data.prefetch(d.muat({}, seg.slice(1)), true);
          }, { passive: true });
        });
      }
    },
    pasangCari: function () {
      var inp = $('#cariG'), box = $('#cariHasil'), self = this, fokus = -1, hasil = [];
      var tutup = function () { box.classList.add('hidden'); fokus = -1; };
      var cari = M.debounce(function () {
        var q = inp.value.trim(); if (q.length < 2) { tutup(); return; }
        Q('pasien.cari', { q: q }, { ttl: 10000 }).then(function (r) {
          if (inp.value.trim() !== q) return; hasil = r;
          box.innerHTML = r.length ? r.map(function (p, i) { return '<button data-i="' + i + '">' + M.avatar('', p.nama, 'k') + '<div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(p.nama) + '</div><div class="muted kecil"><span class="mono">' + esc(p.no_rm) + '</span>' + (p.no_rm_lama ? ' · RM lama ' + esc(p.no_rm_lama) : '') + (p.wa ? ' · ' + esc(F.wa(p.wa)) : '') + '</div></div>' + (p.alergi ? '<span class="badge merah">Alergi</span>' : '') + '</button>'; }).join('') : '<div class="kosong kecil">Tidak ada pasien "' + esc(q) + '"</div>';
          box.classList.remove('hidden');
        }).catch(function () { });
      }, 220);
      inp.addEventListener('input', cari);
      inp.addEventListener('keydown', function (e) {
        var bs = $$('button', box);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fokus = Math.max(0, Math.min(bs.length - 1, fokus + (e.key === 'ArrowDown' ? 1 : -1))); bs.forEach(function (b, i) { b.classList.toggle('fokus', i === fokus); }); }
        if (e.key === 'Enter' && bs.length) { e.preventDefault(); (bs[Math.max(fokus, 0)]).click(); }
        if (e.key === 'Escape') { tutup(); inp.blur(); }
      });
      box.addEventListener('mousedown', function (e) { e.preventDefault(); });
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var p = hasil[+b.getAttribute('data-i')]; inp.value = ''; tutup(); var pil = $('#cariPil'); pil.classList.remove('cari-m'); pil.style.display = ''; Router.ke('#/pasien/' + p.id); });
      inp.addEventListener('blur', function () { setTimeout(tutup, 150); });
    },
    tandaiMenu: function (id) {
      id = this.pokok(id);
      $$('#sb .nav-a, #bawahnav a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-id') === id); });
      var diBawah = $$('#bawahnav a').some(function (a) { return a.getAttribute('data-id') === id; });
      var l = $('#btnLainnya'); if (l) l.classList.toggle('aktif', !diBawah);
    },
    setFab: function (f) {
      this._fab = f; var b = $('#fab'); if (!b) return;
      if (!f) { b.classList.add('hidden'); return; }
      b.classList.remove('hidden'); b.innerHTML = ik(f.ikon || 'plus', 'b'); b.setAttribute('aria-label', f.label); b.title = f.label;
    },
    laci: function (buka) {
      var desktop = matchMedia('(min-width: 900px)').matches;
      if (desktop && this.sb !== 'sembunyi') return;
      $('#sb').classList.toggle('buka', buka); $('#tirai').classList.toggle('buka', buka);
    },
    setSidebar: function (s) {
      this.sb = s; if (s !== 'sembunyi') this.sbTerakhir = s;
      var app = $('.app'); if (app) app.setAttribute('data-sb', s);
      $('#sb').classList.remove('buka'); $('#tirai').classList.remove('buka');
            this.simpanPref();
    },
    siklusSidebar: function () {
      if (!matchMedia('(min-width: 900px)').matches) { this.laci(false); return; }
      this.setSidebar({ penuh: 'ikon', ikon: 'sembunyi', sembunyi: 'penuh' }[this.sb]);
      if (this.sb === 'sembunyi') UI.toast('Menu disembunyikan. Tekan tombol menu di kiri bawah atau Ctrl+B untuk menampilkan.', 'info');
    },
    toggleSembunyi: function () {
      if (!matchMedia('(min-width: 900px)').matches) { this.laci(!$('#sb').classList.contains('buka')); return; }
      this.setSidebar(this.sb === 'sembunyi' ? (this.sbTerakhir || 'penuh') : 'sembunyi');
    },
    lainnya: function () {
      var b = Sesi.boot, self = this, bawah = b.bawah || [];
      var sisa = b.menu.filter(function (m) { return bawah.indexOf(m.id) < 0 && self.pokok(m.id) === m.id; });
      var s = UI.sheet({
        judul: 'Menu lainnya',
        isi: '<div class="list-sederhana">' + sisa.map(function (m) { return '<div><a href="#/' + m.id + '" class="baris grow" style="min-height:44px" data-tutup>' + ik(m.ikon) + '<span class="grow tebal">' + esc(m.label) + '</span>' + (m.fase ? '<span class="badge">' + LBL_FASE[m.fase] + '</span>' : ik('chevron-right', 'k')) + '</a></div>'; }).join('') +
          '<div><button class="baris grow btn teks" id="lnTema" style="justify-content:flex-start;padding:0">' + ik(self.tema === 'gelap' ? 'sun' : 'moon') + '<span class="grow" style="text-align:left">Tema ' + (self.tema === 'gelap' ? 'terang' : 'gelap') + '</span></button></div>' +
          '<div><button class="baris grow btn teks" id="lnKeluar" style="justify-content:flex-start;padding:0;color:var(--danger)">' + ik('power') + '<span>Log out</span></button></div></div>'
      });
      $('#lnTema', s.body).onclick = function () { s.tutup(); $('#btnTema').click(); };
      $('#lnKeluar', s.body).onclick = function () { s.tutup(); self.keluar(); };
    },
    notifikasi: function () {
      var b = Sesi.boot;
      Q('jadwal.list', { tgl: F.hariIni() }).then(function (r) {
        var belum = r.items.filter(function (j) { return j.status === 'Terjadwal'; }), kini = F.jamKini();
        var telat = belum.filter(function (j) { return j.jam < kini; });
        var kasir = r.items.filter(function (j) { return j.status === 'Menunggu Kasir'; });
        var baris = [];
        if (telat.length) baris.push(['triangle-alert', telat.length + ' pasien terlambat dari jam janji', '#/jadwal']);
        if (belum.length) baris.push(['calendar', belum.length + ' pasien belum hadir hari ini', '#/jadwal']);
        if (kasir.length) baris.push(['receipt', kasir.length + ' pasien menunggu kasir', b.menu.some(function (m) { return m.id === 'kasir'; }) ? '#/kasir' : '#/jadwal?status=Menunggu Kasir']);
        UI.sheet({ judul: 'Notifikasi', isi: baris.length ? '<div class="list-sederhana">' + baris.map(function (x) { return '<div><a class="baris grow" href="' + x[2] + '" data-tutup style="min-height:44px">' + ik(x[0]) + '<span class="grow">' + esc(x[1]) + '</span>' + ik('chevron-right', 'k') + '</a></div>'; }).join('') + '</div>' : '<div class="kosong"><div class="bulat">' + ik('bell', 'b') + '</div>Tidak ada notifikasi baru.</div>' });
      }).catch(UI.galat);
    },
    statusJaringan: function (ok) {
      var el = $('#offline');
      if (ok) { if (el) { el.remove(); UI.toast('Koneksi kembali tersambung.'); } return; }
      if (!el) { el = D.createElement('div'); el.id = 'offline'; el.className = 'offline banner kuning'; el.innerHTML = ik('wifi-off') + '<span>Koneksi terputus. Isian formulir tetap tersimpan.</span>'; D.body.appendChild(el); }
    },
    /* v2.0.0: seluruh menu milik peran diambil lebih dulu saat idle (2 gelombang) → klik menu pertama pun tidak menunggu */
    prefetchPeran: function () {
      var b = Sesi.boot, kumpul = function (ms) { return ms.reduce(function (a, m) { var d = Halaman[m.id]; return d && d.muat ? a.concat(d.muat({}, [])) : a; }, []); };
      var harian = b.menu.filter(function (m) { return !m.grup; }), atur = b.menu.filter(function (m) { return m.grup; });
      Data.prefetch(kumpul(harian));
      clearTimeout(W._pfLanjut); W._pfLanjut = setTimeout(function () { if (Sesi.me) Data.prefetch(kumpul(atur)); }, 6000);
    }
  };
  function jmlKasir(b) { var n = b.badge && b.badge.kasir; return n ? '<span class="jml jml-kasir" title="' + n + ' pasien menunggu kasir">' + n + '</span>' : ''; }
  function muatSkrip(src) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = gagal; D.head.appendChild(s); }); }

  W.Shell = Shell;
  D.addEventListener('DOMContentLoaded', function () { Shell.mulai(); });
})(window);
