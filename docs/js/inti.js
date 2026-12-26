/* =====================================================================
 * MILLE DCMS — INTI FRONTEND
 * Utilitas, klien API (POST text/plain), lapisan data SWR + batch + prefetch,
 * sesi, router instan, dan komponen UI (toast, bottom sheet, konfirmasi).
 * Pola: gas-scale-turbo2 §4.
 * ===================================================================== */
(function (W) {
  'use strict';
  var CFG = W.CONFIG || {};
  var D = document;

  /* ---------------- Utilitas ---------------- */
  function $(s, el) { return (el || D).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || D).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ik(n, cls) { return '<svg class="ikon ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var F = {
    rp: function (n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); },
    rpK: function (n) { n = Number(n) || 0; return n >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'm' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(n); },
    tgl: function (s) { s = String(s || ''); if (/^\d{4}-\d{2}$/.test(s)) return BLN_P[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '-'; return +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); },
    tglPendek: function (s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] : s; },
    hariPanjang: function (s) { var d = new Date(s + 'T00:00:00'); return HARI_P[d.getDay()] + ', ' + d.getDate() + ' ' + BLN_P[d.getMonth()] + ' ' + d.getFullYear(); },
    bulan: function (s) { return BLN[+String(s).slice(5, 7) - 1]; },
    inisial: function (n) { return String(n || '?').replace(/^(drg\.|dr\.|sr\.|hj\.|h\.)\s*/i, '').replace(/[^A-Za-z\s]/g, '').split(/\s+/).filter(Boolean).map(function (x) { return x.charAt(0); }).slice(0, 2).join('').toUpperCase(); },
    wa: function (w) { w = String(w || ''); return w ? '+' + w.slice(0, 2) + ' ' + w.slice(2, 5) + '-' + w.slice(5, 9) + '-' + w.slice(9) : '-'; },
    hariIni: function () { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()); },
    jamKini: function () { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); },
    tambahHari: function (t, n) { var d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  };
  function avatar(foto, nama, cls) { return '<span class="av ' + (cls || '') + '">' + (foto ? '<img src="' + esc(foto) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : esc(F.inisial(nama))) + '</span>'; }
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }

  /* ---------------- Progres ---------------- */
  var Muat = {
    n: 0, el: null,
    mulai: function () { if (!this.el) this.el = $('#muat'); if (!this.el) return; if (this.n++ === 0) { this.el.className = ''; void this.el.offsetWidth; this.el.className = 'jalan'; } },
    selesai: function () { if (!this.el) return; this.n = Math.max(0, this.n - 1); if (!this.n) this.el.className = 'selesai'; }
  };

  /* ---------------- Klien API ---------------- */
  var BACA = {};
  function aksiBaca(s) { s.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
  aksiBaca('auth.boot dash.data pasien.list pasien.cari pasien.get rm.list jadwal.list master.list tim.list klinik.get audit.list berkas.ambil modul.status kasir.notif resep.list');
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);

  var API = {
    token: '', putus: false, lastMs: 0,
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch' && !o.tanpaSegar) Data.setelahTulis(o.sesudah, res.sesudah);   // tanpaSegar: tulisan yang tidak mengubah data layar (preferensi, log WA)
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
      var jalan;
      if (CFG.DEMO) jalan = W.Demo.kirim(JSON.parse(JSON.stringify(req)));
      else {
        var ctrl = W.AbortController ? new AbortController() : null;
        var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
        jalan = fetch(CFG.GAS_API_URL, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },        // simple request: TANPA preflight CORS
          body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
        }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
          .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } },
            function (e) { clearTimeout(batas); throw e; });
      }
      return jalan.then(function (res) {
        if (self.putus) { self.putus = false; if (W.Shell && Shell.statusJaringan) Shell.statusJaringan(true); }
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true; if (W.Shell && Shell.statusJaringan) Shell.statusJaringan(false);
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
      });
    },
    hangatkan: function (lingkup) {
      if (CFG.DEMO || !CFG.GAS_API_URL) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };

  /* ---------------- Lapisan data: SWR + dedupe + epoch + batcher + prefetch ---------------- */
  var Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e) e.u = Date.now();
      /* v2.0.0: pindah menu setelah menyimpan juga seketika. Data sebelum simpan tampil dulu, versi baru
         (biasanya sudah diambil di latar oleh setelahTulis) menggantikannya diam-diam. Hanya muatUlang()
         di halaman yang baru saja menulis yang menunggu data terbaru. */
      if (e && !o.paksa && !(e.tulis && Router.tunggu)) {
        if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true).catch(function () { });
        return Promise.resolve(e.d);
      }
      return this._jaringan(a, p, k, false, o.paksa);
    },
    punya: function (a, p) { var e = this.c[this.kunci(a, p)]; return !!(e && !e.tulis); },
    _jaringan: function (a, p, k, latar, segarkan) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pp = segarkan ? Object.assign({ _fresh: true }, p || {}) : p;
      var pr = this._antre(a, pp, latar).then(function (d) {
        if (self.inflight[k] === pr) delete self.inflight[k];
        if (ep !== self.epoch) return self.inflight[k] || (latar ? d : self._jaringan(a, p, k, latar));     // ada simpan di tengah jalan: pakai data terbaru
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h, u: lama ? lama.u : 0 };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { if (self.inflight[k] === pr) delete self.inflight[k]; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; this.inflight = {}; var c = this.c, self = this, ep = this.epoch;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data), u: Date.now() }; });
      /* v2.0.0: data yang baru-baru ini dibuka diambil ulang di latar dalam SATU batch → menu berikutnya sudah segar */
      clearTimeout(this._tSegar);
      this._tSegar = setTimeout(function () {
        if (!Sesi.me || ep !== self.epoch) return;
        Object.keys(self.c).filter(function (k) { var e = self.c[k]; return e.tulis && e.u && Date.now() - e.u < 1200000 && !/^(auth\.|berkas\.|pasien\.cari|kwitansi\.)/.test(k) && !self.inflight[k]; })
          .sort(function (a, b) { return self.c[b].u - self.c[a].u; }).slice(0, 8)
          .forEach(function (k) { var i = k.indexOf('|'); self._jaringan(k.slice(0, i), JSON.parse(k.slice(i + 1)), k, true).catch(function () { }); });
      }, 350);
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.dipakai = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true).catch(function () { }); }); };
      if (segera) f(); else if (W.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).filter(function (k) { return k.indexOf('berkas.') !== 0; }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  function Q(a, p, o) { return Data.ambil(a, p, o); }
  function T(a, p, o) { return API.panggil(a, p, o); }

  /* ---------------- Sesi ---------------- */
  var KS = 'mdcms_sesi';
  var Sesi = {
    uid: '', me: null, boot: null,
    muat: function () { try { var s = JSON.parse(localStorage.getItem(KS) || 'null'); if (s && s.token) { API.token = s.token; this.me = s.me; this.uid = s.me.id; return true; } } catch (e) { } return false; },
    simpan: function (token, me) { API.token = token; this.me = me; this.uid = me.id; try { localStorage.setItem(KS, JSON.stringify({ token: token, me: me })); } catch (e) { } },
    simpanToken: function (t) { API.token = t; if (this.me) this.simpan(t, this.me); },
    terapkanBoot: function (b) { this.boot = b; this.me = b.me; try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); localStorage.setItem('mdcms_klinik', JSON.stringify(b.klinik)); } catch (e) { } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    hapus: function () { Data.hapusSemua(); try { localStorage.removeItem(KS); sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } API.token = ''; this.me = null; this.boot = null; this.uid = ''; W.HST = {}; },
    berakhir: function (pesan) { if (!this.me) return; this.hapus(); if (W.Shell) Shell.keLogin(pesan || 'Sesi berakhir. Silakan masuk lagi.'); },
    punya: function (peran) { return this.me && (Array.isArray(peran) ? peran.indexOf(this.me.peran) >= 0 : this.me.peran === peran); }
  };

  /* ---------------- Router instan ---------------- */
  var Halaman = {}, LAMA = { cicilan: 'kasir' };          // v2.0.0: alamat menu lama → penggantinya
  W.HST = {};
  var Router = {
    seq: 0, saatIni: null, el: null, tunggu: false,
    daftar: function (id, def) { Halaman[id] = def; },
    urai: function () {
      var h = (location.hash || '').replace(/^#\/?/, ''), q = {}, bagian = h.split('?');
      (bagian[1] || '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); } });
      var seg = bagian[0].split('/').filter(Boolean);
      return { id: seg[0] || 'dashboard', param: seg.slice(1), q: q };
    },
    ke: function (h) { if (location.hash === h) this.tampilkan(); else location.hash = h; },
    tampilkan: function (diam, tunggu) {
      var self = this, r = this.urai(), def;
      if (LAMA[r.id]) { history.replaceState(null, '', '#/' + LAMA[r.id]); r = this.urai(); }
      def = Halaman[r.id];
      var menu = (Sesi.boot && Sesi.boot.menu) || [];
      var izin = menu.some(function (m) { return m.id === r.id; }) || def && def.bebas;
      if (!def || !izin) { r = { id: 'dashboard', param: [], q: {} }; def = Halaman.dashboard; if (location.hash && location.hash !== '#/dashboard') history.replaceState(null, '', '#/dashboard'); }
      var seq = ++this.seq, isi = $('#isi'); if (!isi) return;
      this.saatIni = r; this.tunggu = !!tunggu; this.tertunda = false; Data.dipakai = {};
      if (W.Shell) Shell.tandaiMenu(r.id, def);
      var wadah = D.createElement('div'); wadah.className = 'isi-hal';
      var pend = [], ctx = {
        el: wadah, q: r.q, param: r.param, id: r.id, diam: !!diam,
        basi: function () { return seq !== self.seq; },
        on: function (evt, sel, fn) { wadah.addEventListener(evt, function (e) { var t = e.target.closest(sel); if (t && wadah.contains(t)) fn(e, t); }); },
        nanti: function (fn) { pend.push(fn); },
        hst: function () { return (W.HST[r.id] = W.HST[r.id] || {}); }
      };
      var tSkel = null;
      if (!diam) tSkel = setTimeout(function () { if (seq === self.seq && def.kerangka !== false) isi.innerHTML = '<div class="isi-hal">' + kerangka(def.kerangka) + '</div>'; }, 90);
      else { var lama = isi.firstElementChild; if (lama) lama.classList.add('redup'); }
      var gulir = W.scrollY;
      Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        clearTimeout(tSkel);
        if (seq !== self.seq) return;
        self.tunggu = false;
        var tabI = W.Shell && Shell.tabInduk ? Shell.tabInduk(r.id) : ''; if (tabI) wadah.insertAdjacentHTML('afterbegin', tabI);
        if (diam) wadah.style.animation = 'none';
        isi.innerHTML = ''; isi.appendChild(wadah);
        if (diam) W.scrollTo(0, gulir); else W.scrollTo(0, 0);
        pend.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
        if (W.Shell) Shell.setFab(def.fab ? def.fab(ctx) : null);
        D.title = (def.judul ? (typeof def.judul === 'function' ? def.judul(ctx) : def.judul) + ' · ' : '') + ((Sesi.boot && Sesi.boot.klinik.nama) || 'Mille DCMS');
      }).catch(function (er) {
        clearTimeout(tSkel);
        if (seq !== self.seq) return;
        isi.innerHTML = '<div class="isi-hal"><div class="kartu kosong"><div class="bulat">' + ik(er.code === 'JARINGAN' ? 'wifi-off' : 'circle-alert', 'b') + '</div><b>' + esc(er.message || 'Gagal memuat halaman.') + '</b><button class="btn" id="cobaLagi">' + ik('refresh-cw') + 'Coba Lagi</button></div></div>';
        $('#cobaLagi').onclick = function () { self.tampilkan(); };
        console.error(er);
      });
    },
    segarkanDiam: debounce(function () {
      if (!Sesi.me) return;
      var a = D.activeElement, ketik = a && a.closest && a.closest('#isi') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'search';
      if (UI.adaSheet() || ketik) { Router.tertunda = true; if (ketik) a.addEventListener('blur', function () { setTimeout(function () { if (Router.tertunda) Router.segarkanDiam(); }, 200); }, { once: true }); return; }   // jangan mengganggu yang sedang mengisi
      Router.tampilkan(true);
    }, 120),
    muatUlang: function () { this.tampilkan(true, true); }
  };
  function kerangka(jenis) {
    var b = function (h, w) { return '<div class="sk" style="height:' + h + 'px;' + (w ? 'width:' + w : '') + '"></div>'; };
    if (jenis === 'dash') return '<div class="tumpuk">' + b(36, '60%') + '<div class="stats">' + b(110) + b(110) + b(110) + b(110) + '</div>' + b(220) + b(260) + '</div>';
    return '<div class="tumpuk">' + b(36, '45%') + b(44) + b(76) + b(76) + b(76) + b(76) + '</div>';
  }

  /* ---------------- UI: toast, sheet, konfirmasi, form ---------------- */
  var UI = {
    toast: function (pesan, tipe, aksi) {
      var w = $('#toast'); if (!w) return;
      var t = D.createElement('div'); t.className = 'toast ' + (tipe || 'ok'); t.setAttribute('role', 'status');
      t.innerHTML = ik(tipe === 'galat' ? 'circle-alert' : tipe === 'info' ? 'info' : 'circle-check') + '<span class="grow">' + esc(pesan) + '</span>' + (aksi ? '<button class="btn">' + esc(aksi.label) + '</button>' : '');
      if (aksi) t.querySelector('button').onclick = function () { t.remove(); aksi.fn(); };
      w.appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, aksi ? 6000 : 3200);
    },
    galat: function (er) { UI.toast((er && er.message) || 'Terjadi kesalahan.', 'galat'); },
    tumpukan: [],
    adaSheet: function () { return this.tumpukan.length > 0; },
    /* o: { judul, isi (html), tombol: [{label, kelas, aksi:'simpan'|'tutup'|fn, ikon}], lebar, saatBuka(el, api), draf:'kunci' } */
    sheet: function (o) {
      var lapis = D.createElement('div'); lapis.className = 'lapis';
      lapis.innerHTML = '<div class="sheet ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul) + '"><div class="sheet-head"><h2>' + esc(o.judul) + '</h2><button class="ib" data-tutup aria-label="Tutup">' + ik('x') + '</button></div><div class="sheet-body">' + (o.isi || '') + '</div>' + (o.tombol && o.tombol.length ? '<div class="sheet-foot">' + o.tombol.map(function (b, i) { return '<button class="btn ' + (b.kelas || '') + '" data-b="' + i + '">' + (b.ikon ? ik(b.ikon) : '') + esc(b.label) + '</button>'; }).join('') + '</div>' : '') + '</div>';
      D.body.appendChild(lapis);
      var self = this, body = lapis.querySelector('.sheet-body'), tertutup = false;
      var api = {
        el: lapis, body: body,
        tutup: function (simpanDraf) {
          if (tertutup) return; tertutup = true;
          if (o.draf && !simpanDraf) { try { sessionStorage.removeItem('draf_' + o.draf); } catch (e) { } }
          lapis.classList.remove('buka'); var ti = self.tumpukan.indexOf(api); if (ti >= 0) self.tumpukan.splice(ti, 1); setTimeout(function () { lapis.remove(); }, 220);
          if (!self.tumpukan.length) { D.body.style.overflow = ''; if (Router.tertunda) Router.segarkanDiam(); }
          if (o.saatTutup) o.saatTutup();
        },
        tombol: function (i) { return lapis.querySelector('[data-b="' + i + '"]'); }
      };
      lapis.addEventListener('click', function (e) {
        if (e.target === lapis || e.target.closest('[data-tutup]')) { api.tutup(true); return; }
        var b = e.target.closest('[data-b]'); if (!b) return;
        var def = o.tombol[+b.getAttribute('data-b')];
        if (def.aksi === 'tutup') api.tutup(); else if (typeof def.aksi === 'function') def.aksi(api, b);
      });
      lapis.addEventListener('keydown', function (e) { if (e.key === 'Escape') api.tutup(true); });
      // draf: isian tersimpan sementara bila koneksi putus / sheet tertutup tidak sengaja
      if (o.draf) {
        try { var dr = JSON.parse(sessionStorage.getItem('draf_' + o.draf) || 'null'); if (dr) { isiForm(body, dr); setTimeout(function () { UI.toast('Draf isian sebelumnya dipulihkan.', 'info'); }, 300); } } catch (e) { }
        body.addEventListener('input', debounce(function () { try { sessionStorage.setItem('draf_' + o.draf, JSON.stringify(ambilForm(body))); } catch (e) { } }, 400));
      }
      this.tumpukan.push(api); D.body.style.overflow = 'hidden';
      requestAnimationFrame(function () { lapis.classList.add('buka'); });
      if (o.saatBuka) o.saatBuka(body, api);
      var f = body.querySelector('[autofocus]'); if (f && matchMedia('(min-width: 900px)').matches) setTimeout(function () { f.focus(); }, 250);
      return api;
    },
    /* Konfirmasi; o.ketik = teks yang harus diketik (hapus 2 langkah) */
    konfirmasi: function (o) {
      return new Promise(function (ok) {
        var selesai = false;
        var s = UI.sheet({
          judul: o.judul || 'Konfirmasi',
          isi: '<div class="tumpuk">' + (o.pesan ? '<p style="margin:0">' + o.pesan + '</p>' : '') + (o.ketik ? '<div class="field"><label for="ketikK">Ketik <b>' + esc(o.ketik) + '</b> untuk melanjutkan</label><input class="in" id="ketikK" autocomplete="off" autofocus></div>' : '') + '</div>',
          tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: o.ok || 'Ya, lanjutkan', kelas: o.bahaya ? 'bahaya' : '', aksi: function (api) { selesai = true; var v = o.ketik ? $('#ketikK', api.body).value : true; api.tutup(); ok(v); } }],
          saatBuka: function (b, api) {
            if (o.ketik) { var btn = api.tombol(1); btn.disabled = true; $('#ketikK', b).addEventListener('input', function (e) { btn.disabled = e.target.value.trim().toLowerCase() !== o.ketik.trim().toLowerCase(); }); }
          },
          saatTutup: function () { if (!selesai) ok(false); }
        });
      });
    },
    /* Jalankan aksi tulis dari tombol: status memuat, galat per kolom */
    kirim: function (btn, form, fn) {
      if (btn) btn.classList.add('memuat');
      if (form) bersihGalat(form);
      return Promise.resolve().then(fn).then(function (r) { if (btn) btn.classList.remove('memuat'); return r; }, function (er) {
        if (btn) btn.classList.remove('memuat');
        if (form && er.fields) tampilGalat(form, er.fields);
        UI.galat(er);
        throw er;
      });
    }
  };
  function ambilForm(el) {
    var o = {};
    $$('[name]', el).forEach(function (i) {
      if (i.type === 'checkbox') o[i.name] = i.checked;
      else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; }
      else if (i.type !== 'file') o[i.name] = i.value.trim();
    });
    return o;
  }
  function isiForm(el, o) {
    Object.keys(o || {}).forEach(function (k) { $$('[name="' + k + '"]', el).forEach(function (i) { if (i.type === 'checkbox') i.checked = !!o[k]; else if (i.type === 'radio') i.checked = i.value === o[k]; else if (i.type !== 'file' && o[k] != null) i.value = o[k]; }); });
  }
  function bersihGalat(form) { $$('.field.error', form).forEach(function (f) { f.classList.remove('error'); var s = $('.salah', f); if (s) s.remove(); }); }
  function tampilGalat(form, fields) {
    var pertama = null;
    Object.keys(fields).forEach(function (k) {
      var i = $('[name="' + k + '"]', form) || $('[data-f="' + k + '"]', form); if (!i) return;
      var f = i.closest('.field'); if (!f) return;
      f.classList.add('error'); var s = D.createElement('div'); s.className = 'salah'; s.textContent = fields[k]; f.appendChild(s);
      if (!pertama) pertama = f;
    });
    if (pertama) pertama.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------------- Gambar: kompres & potong di peramban (PRD §6) ---------------- */
  function bacaBerkas(file) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = gagal; r.readAsDataURL(file); }); }
  function kompres(file, o) {
    o = o || {};
    if (!/^image\/(jpeg|png|webp)/.test(file.type)) {
      if (file.size > 5 * 1024 * 1024) return Promise.reject(new ApiError('VALIDATION', 'Berkas maksimal 5 MB.'));
      return bacaBerkas(file).then(function (u) { return { mime: file.type, data: u.split(',')[1], url: u, nama: file.name }; });
    }
    return bacaBerkas(file).then(function (u) {
      return new Promise(function (ok, gagal) {
        var img = new Image();
        img.onload = function () {
          var maks = o.maks || 1600, sw = img.width, sh = img.height, sx = 0, sy = 0;
          if (o.kotak) { var s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
          var sk = Math.min(1, maks / Math.max(sw, sh)), c = D.createElement('canvas');
          c.width = Math.round(sw * sk); c.height = Math.round(sh * sk);
          var g = c.getContext('2d');
          if (o.bulat) { g.beginPath(); g.arc(c.width / 2, c.height / 2, c.width / 2, 0, Math.PI * 2); g.clip(); }
          g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
          var mime = o.png || o.bulat ? 'image/png' : 'image/jpeg', q = o.kualitas || .82, url = c.toDataURL(mime, q);
          while (mime === 'image/jpeg' && url.length > (o.batasKB || 700) * 1370 && q > .4) { q -= .1; url = c.toDataURL(mime, q); }
          ok({ mime: mime, data: url.split(',')[1], url: url, nama: (file.name || 'foto').replace(/\.\w+$/, '') + (mime === 'image/png' ? '.png' : '.jpg') });
        };
        img.onerror = function () { gagal(new ApiError('VALIDATION', 'Gambar tidak dapat dibaca.')); };
        img.src = u;
      });
    });
  }
  function pilihBerkas(o) {
    return new Promise(function (ok) {
      var i = D.createElement('input'); i.type = 'file'; i.accept = o.accept || 'image/*'; if (o.kamera) i.setAttribute('capture', 'environment'); if (o.banyak) i.multiple = true;
      i.onchange = function () { ok(Array.prototype.slice.call(i.files || [])); }; i.click();
    });
  }

  /* v1.4.0: cegah isian otomatis peramban (mis. username "owner") masuk ke kolom pencarian pasien.
     Nilai yang muncul tanpa ketikan/tempel pengguna dikembalikan ke nilai awal kolom. */
  var SEL_CARI = 'input[type=search], input[data-cari], #acP';
  function kolomCari(el) { return !!(el && el.matches && el.matches(SEL_CARI)); }
  function baruDiketik(el) { return el._ketik && Date.now() - el._ketik < 1500; }
  ['keydown', 'paste', 'cut', 'drop', 'compositionstart', 'compositionupdate'].forEach(function (ev) {
    D.addEventListener(ev, function (e) { if (kolomCari(e.target)) e.target._ketik = Date.now(); }, true);
  });
  D.addEventListener('input', function (e) {
    var el = e.target; if (!kolomCari(el) || !el.value || baruDiketik(el)) return;
    if (e.inputType && e.inputType !== 'insertReplacementText') return;            // ketikan / dikte yang sah
    el.value = el.defaultValue || ''; e.stopImmediatePropagation();
  }, true);
  D.addEventListener('animationstart', function (e) {                             // :-webkit-autofill (lihat app.css)
    var el = e.target; if (e.animationName !== 'mdIsiOtomatis' || !kolomCari(el) || baruDiketik(el)) return;
    setTimeout(function () { el.value = el.defaultValue || ''; }, 0);
  }, true);

  W.MD = { $: $, $$: $$, esc: esc, ik: ik, F: F, avatar: avatar, debounce: debounce, jeda: jeda, hashData: hashData, ambilForm: ambilForm, isiForm: isiForm, tampilGalat: tampilGalat, kompres: kompres, pilihBerkas: pilihBerkas, ApiError: ApiError };
  W.API = API; W.Data = Data; W.Q = Q; W.T = T; W.Sesi = Sesi; W.Router = Router; W.Halaman = Halaman; W.UI = UI; W.Muat = Muat; W.aksiBaca = aksiBaca;
})(window);
