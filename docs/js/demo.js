/* =====================================================================
 * MILLE DCMS — MODE DEMO (adaptor peramban untuk logika yang sama)
 * Dimuat HANYA bila config.js belum berisi URL Apps Script.
 * Data contoh tersimpan di localStorage peramban ini saja (fiktif).
 * Logika bisnis = js/logika.js (identik dengan backend/Logika.gs).
 * ===================================================================== */
(function (W) {
  'use strict';
  var KUNCI = 'mdcms_demo_v2', KFILE = 'mdcms_demo_berkas';
  var SANDI = { owner: 'Owner123', 'drg.andi': 'Dokter123', 'drg.sari': 'Dokter123', rina: 'Perawat123', dewi: 'Admin1234' };
  var S = null, idx = {}, cache = {}, berkas = {};

  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function hashPass(p, salt) { var h = String(p); for (var i = 0; i < 50; i++) h = hash(h + salt + i) + hash(salt + h); return h; }
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(16) + Math.random().toString(16).slice(2)); }
  function hariIni() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()); }
  function sekarang() { var d = new Date(); return hariIni() + ' ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d); }
  function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(S)); } catch (e) { console.warn('Penyimpanan demo penuh', e); } }
  function tabel(t) { if (!S.t[t]) S.t[t] = []; return S.t[t]; }
  function index(t) { if (!idx[t] || idx[t].n !== tabel(t).length) { var m = {}; tabel(t).forEach(function (r, i) { if (r.id) m[r.id] = i; }); idx[t] = { m: m, n: tabel(t).length }; } return idx[t].m; }

  var db = {
    all: function (t) { return tabel(t); },
    get: function (t, id) { var i = index(t)[id]; return i === undefined ? null : tabel(t)[i]; },
    insert: function (t, rows) { rows.forEach(function (r) { tabel(t).push(r); }); },
    update: function (t, id, patch) { var r = db.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); },
    remove: function (t, id) { var i = index(t)[id]; if (i !== undefined) { tabel(t).splice(i, 1); idx[t] = null; } }
  };
  var env = {
    demo: true, db: db,
    now: function () { return new Date(); }, today: hariIni, nowStr: sekarang, uuid: uuid,
    hashPass: hashPass, samaAman: function (a, b) { return String(a) === String(b) && !!a; },
    sandiAcak: function (n) { var h = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < (n || 10) - 2; i++) s += h[Math.floor(Math.random() * h.length)]; return s + Math.floor(10 + Math.random() * 89); },
    samarkan: function (v) { v = String(v || ''); return v ? v.slice(0, 4) + '••••••' + v.slice(-3) : ''; },
    signToken: function (p) { var b = b64(JSON.stringify(p)); return b + '.' + hash(b + S.p.SESSION_SECRET); },
    verifyToken: function (t) { try { var x = String(t).split('.'); if (x.length !== 2 || hash(x[0] + S.p.SESSION_SECRET) !== x[1]) return null; return JSON.parse(unb64(x[0])); } catch (e) { return null; } },
    prop: function (k) { return S.p[k] || ''; }, setProp: function (k, v) { S.p[k] = String(v); },
    cacheGet: function (k) { var e = cache[k]; return e && e.x > Date.now() ? e.v : null; },
    cachePut: function (k, v, ttl) { cache[k] = { v: String(v), x: Date.now() + (ttl || 600) * 1000 }; },
    lock: function (fn) { var cadangan = JSON.stringify(S); try { var r = fn(); simpan(); return r; } catch (e) { S = JSON.parse(cadangan); idx = {}; throw e; } },
    drive: {
      unggah: function (o) {
        var id = 'DEMO-' + uuid().slice(0, 8), url = 'data:' + o.mime + ';base64,' + o.data;
        berkas[id] = { nama: o.nama, mime: o.mime, data: o.data };
        try { var simpanan = JSON.parse(localStorage.getItem(KFILE) || '{}'); if (o.data.length < 400000) { simpanan[id] = berkas[id]; localStorage.setItem(KFILE, JSON.stringify(simpanan)); } } catch (e) { }
        return { id: id, nama: o.nama, url: o.publik ? url : '' };
      },
      ambil: function (id) {
        var f = berkas[id]; if (!f) { try { f = JSON.parse(localStorage.getItem(KFILE) || '{}')[id]; } catch (e) { } }
        if (!f) { var e = new Error('Berkas contoh tidak tersedia di mode demo.'); e.code = 'NOT_FOUND'; throw e; }
        return f;
      }
    },
    log: function (s) { console.warn(s); }
  };

  /* ---------------- Data contoh ---------------- */
  function seed() {
    S = { t: {}, p: { SESSION_SECRET: uuid() + uuid(), EMERGENCY_USER: 'darurat', EMERGENCY_SALT: 'x', EMERGENCY_PASS_HASH: hashPass('Darurat123', 'x') }, versi: 1 };
    CC.env = env;
    var awal = CC.dataAwal(); Object.keys(awal).forEach(function (t) { S.t[t] = awal[t]; });
    var today = hariIni(), now = sekarang();
    var contoh = CC.dataContoh(today, now);
    Object.keys(contoh).forEach(function (t) { if (t !== 'bahan') S.t[t] = contoh[t]; });
    S.t.Master_Tindakan.forEach(function (t) { if (contoh.bahan[t.id]) t.bahan = contoh.bahan[t.id]; });
    var hubung = { 'DOK-ANDI': 'USR-ANDI', 'DOK-SARI': 'USR-SARI', 'PEG-RINA': 'USR-RINA', 'PEG-DEWI': 'USR-DEWI' };
    S.t.Dokter.concat(S.t.Pegawai).forEach(function (x) { if (hubung[x.id]) x.pengguna_id = hubung[x.id]; });
    var user = function (id, nama, peran, username, refTipe, refId) { var salt = uuid(); return { id: id, nama: nama, peran: peran, username: username, salt: salt, hash: hashPass(SANDI[username], salt), aktif: 'Ya', wajib_ganti: '', ref_tipe: refTipe, ref_id: refId, login_terakhir: '', dibuat: now }; };
    S.t.Pengguna = [user('USR-OWNER', 'Hj. Mila Rahmawati', 'owner', 'owner', '', ''), user('USR-ANDI', 'drg. Andi Pratama', 'dokter', 'drg.andi', 'dokter', 'DOK-ANDI'), user('USR-SARI', 'drg. Sari Wulandari', 'dokter', 'drg.sari', 'dokter', 'DOK-SARI'), user('USR-RINA', 'Rina Kartika', 'perawat', 'rina', 'pegawai', 'PEG-RINA'), user('USR-DEWI', 'Dewi Lestari', 'admin', 'dewi', 'pegawai', 'PEG-DEWI')];
    S.t.Audit_Log = [{ id: 'LOG-0', waktu: now, pengguna: 'sistem', aksi: 'SETUP', sheet: '-', data_id: '', ringkas: 'Data contoh mode demo dibuat' }];
    simpan();
  }

  var Demo = {
    pasang: function () {
      try { S = JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { S = null; }
      CC.env = env;
      if (!S || !S.t || !S.t.Pengguna) seed();
      Object.keys(CC.SKEMA).forEach(function (t) { tabel(t); });
    },
    sandi: function (u) { return SANDI[u] || ''; },
    reset: function () { localStorage.removeItem(KUNCI); localStorage.removeItem(KFILE); seed(); },
    /* Meniru doPost: batch, _sesudah, ms & v; latensi buatan 80–160 ms */
    kirim: function (req) {
      var t0 = Date.now();
      return new Promise(function (ok) {
        setTimeout(function () {
          var res, jalan = function (r) { return CC.handle(r); };
          if (req.action === 'batch') {
            res = { ok: true, data: ((req.payload && req.payload.calls) || []).slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return jalan({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
          } else {
            var ses = req.payload && req.payload._sesudah; if (ses) delete req.payload._sesudah;
            if (req.payload) delete req.payload._fresh;
            res = jalan(req);
            if (res.ok && ses) { var tok = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = ses.slice(0, 6).map(function (c) { return jalan({ action: c[0], token: tok, payload: c[1] || {} }); }); }
          }
          res.ms = Date.now() - t0; res.v = CC.VERSI;
          ok(JSON.parse(JSON.stringify(res)));
        }, 80 + Math.random() * 80);
      });
    }
  };
  W.Demo = Demo;
})(window);
