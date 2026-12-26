/* =====================================================================
 * MILLE DCMS — BACKEND REST API (Google Apps Script)
 * ---------------------------------------------------------------------
 * Pola: gas-pro-api (JSON murni, POST text/plain) + gas-scale-turbo2
 * (DB di memori, cache 2 lapis berversi, batch, _sesudah, lock pendek)
 * + gas-rahasia-script-properties (semua rahasia di Script Properties).
 *
 * Kontrak: POST text/plain { action, token, payload }
 *   → { ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, sesudah? }
 * Logika bisnis ada di Logika.gs (salinan shared/logika.js).
 * ===================================================================== */
var APP_VERSION = '2.0.0';
var TZ = 'Asia/Jakarta';

/* ---------------- Script Properties: baca sekali, tulis sekali ---------------- */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }

/* ---------------- Skema otomatis (v2.0.0) ----------------
 * Sekali per versi: menambah tab & kolom yang belum ada (tidak pernah menghapus atau menimpa data).
 * Sama dengan menjalankan sinkronSkema() manual, hanya untuk yang kurang. */
function pastikanSkema_() {
  if (prop_('SKEMA_VERSI') === APP_VERSION || !prop_('SPREADSHEET_ID')) return;
  var l = LockService.getScriptLock();
  try { l.waitLock(30000); } catch (e) { return; }
  try {
    _PROP = null; if (prop_('SKEMA_VERSI') === APP_VERSION) return;
    pasangEnv_();
    var r = sinkronSkema_(ss_(), true);
    PROPS.setProperty('SKEMA_VERSI', APP_VERSION); _PROP = null;
    bersihkanCache();
    console.log('Skema v' + APP_VERSION + ': tab baru ' + (r.tabBaru.join(', ') || '-') + ', kolom baru ' + r.kolomBaru);
  } catch (err) { console.error('pastikanSkema_: ' + (err.stack || err)); }
  finally { l.releaseLock(); }
}

/* ---------------- Pintu masuk ---------------- */
function doPost(e) {
  pastikanSkema_();                                                      // v2.0.0: tab/kolom baru dibuat otomatis setelah kode diperbarui
  if (e && e.parameter && e.parameter.tg) return telegramWebhook_(e);   // v1.3.0: bot Telegram (Integrasi.gs)
  if (e && e.parameter && e.parameter.wa) return waWebhook_(e);         // v1.6.0: WA masuk dari Fonnte (Integrasi.gs)
  var t0 = Date.now(), req;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  var res;
  try {
    if (req.action === 'batch') {                       // maks. 10 aksi BACA dalam 1 eksekusi
      var calls = (req.payload && req.payload.calls) || [];
      res = { ok: true, data: calls.slice(0, 10).map(function (c) {
        var a = aksi_(c.action);
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
      }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = jalankan_(req);
      if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
    }
  } catch (err) {
    console.error('doPost ' + (req && req.action) + ': ' + (err.stack || err));
    res = { ok: false, error: { code: 'SERVER', message: 'Terjadi kesalahan di server. Coba lagi.' } };
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });          // ping ringan dari frontend
  return json_({ ok: true, data: { app: 'Mille DCMS API', versi: APP_VERSION } });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function aksi_(nama) { pasangEnv_(); return CC.A[nama]; }

/* ---------------- Cache respons per pengguna (L2) ---------------- */
var CACHE_AKSI = { 'auth.boot': 1, 'dash.data': 1, 'pasien.list': 1, 'pasien.get': 1, 'jadwal.list': 1, 'rm.list': 1, 'master.list': 1, 'tim.list': 1, 'audit.list': 1, 'klinik.get': 1,
  'kasir.list': 1, 'kasir.notif': 1, 'metode.list': 1, 'wa.data': 1, 'inv.list': 1, 'resep.list': 1, 'lap.data': 1,
  'bdh.ringkas': 1, 'bdh.fee': 1, 'bdh.gaji': 1, 'bdh.pengeluaran': 1, 'bdh.pemasukan': 1, 'bdh.aturan': 1, 'ai.status': 1 };
function jalankan_(req) {
  pasangEnv_();
  var a = CC.A[req.action], p = req.payload || {}, kunci = null, sesi = {};
  if (a && !a.tulis && CACHE_AKSI[req.action] && !p._fresh) {
    var uid = 'publik';
    if (!a.publik) { var u = CC.verifikasiToken(req.token, sesi); if (!u) return CC.handle(req); uid = u.u; }
    kunci = 'r_' + versi_('data') + '_' + uid + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunci);
    if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
  }
  if (p._fresh) { delete p._fresh; }
  var res = CC.handle(req);
  if (kunci && res.ok) { var s = {}; Object.keys(res).forEach(function (k) { if (k !== 'tokenBaru') s[k] = res[k]; }); CacheX.put(kunci, s, 300); }
  if (Object.keys(_PEND).length || Object.keys(_PROP_UBAH).length) kunciDanFlush_();     // aksi tanpa kunci yang mencatat sesuatu
  return res;
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }

/* Tulis + baca dalam satu eksekusi (turbo2 §3.10) */
function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksi_(c[0]);
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* ---------------- CacheX: nilai besar dipecah + versi cache ---------------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};
var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual setelah mengedit langsung di Google Sheets. */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('✅ Cache dibersihkan. Data Sheets terbaru akan dipakai.'); }

/* ---------------- Mesin DB: tabel di memori + unit-of-work + L1 write-through ---------------- */
var _SS = null, _DB = {}, _PEND = {};
function ss_() { if (!_SS) _SS = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); return _SS; }
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw new Error('Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment().'); return sh; }
function keString_(v) {
  if (v instanceof Date) { var jam = Utilities.formatDate(v, TZ, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, TZ, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm'); }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) { var o = {}, kosong = true; head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '') kosong = false; } }); if (kosong) o.__kosong = true; return o; });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}
function indeks_(t) { var d = muatTabel_(t); if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (r.id && !r.__kosong) d.idx[r.id] = i; }); d.idxN = d.rows.length; } return d.idx; }
function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;      // anti formula injection
  if (typeof v === 'string' && v.length > 49000) v = v.slice(0, 49000);
  return v;
}
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[id]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  insert: function (t, rows) { var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }; rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); }); },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.');
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
  },
  remove: function (t, id) {                 // kosongkan baris (indeks = nomor baris tetap stabil)
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) return;
    var kosong = { __kosong: true }; d.head.forEach(function (h) { if (h) kosong[h] = ''; });
    if (i >= d.n0) { var p0 = _PEND[t]; p0.tambah.splice(p0.tambah.indexOf(d.rows[i]), 1); d.rows.splice(i, 1); d.idx = null; return; }
    d.rows[i] = kosong; d.idx = null;
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }; p.ubah[i] = 1;
  }
};
function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? sel_(r[c]) : ''; }); };
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 500);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      d.n0 = d.rows.length;
    }
    if (p.tambah.length || idx.length) ubahTab.push(t);
  });
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });
  }
  _PEND = {};
  flushProp_();
}

/* ---------------- Lock pendek (hanya untuk tulis) ---------------- */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PROP = null; var r = fn(); flush_(); return r; }
  catch (e) { _PEND = {}; _DB = {}; _PROP_UBAH = {}; throw e; }
  finally { l.releaseLock(); }
}
function galat_(code, message) { var e = new Error(message); e.code = code; return e; }

/* ---------------- Kriptografi & sesi (gas-rahasia-script-properties) ---------------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 12); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, String(salt)));
  return h;
}
function samaAman_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); PROPS.setProperty('SESSION_SECRET', s); _PROP = null; } return s; }
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function verifyToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
  } catch (e) { return null; }
}
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;

/* ---------------- Drive (berkas pasien privat, branding publik) ---------------- */
var FOLDER_JENIS = { pasien: 'FOLDER_PASIEN', riwayat_lama: 'FOLDER_PASIEN', logo: 'FOLDER_BRANDING', dokter: 'FOLDER_FOTO_DOKTER', pegawai: 'FOLDER_FOTO_PEGAWAI', bukti: 'FOLDER_BUKTI_BAYAR', nota: 'FOLDER_NOTA', qris: 'FOLDER_BRANDING' };
function folderAnak_(induk, nama) { var it = induk.getFoldersByName(nama); return it.hasNext() ? it.next() : induk.createFolder(nama); }
var DriveAdaptor = {
  unggah: function (o) {
    var induk = DriveApp.getFolderById(prop_(FOLDER_JENIS[o.jenis]));
    if (o.folder) induk = folderAnak_(induk, o.folder.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80));
    if (o.jenis === 'riwayat_lama') induk = folderAnak_(induk, 'Riwayat_Lama');
    var blob = Utilities.newBlob(Utilities.base64Decode(o.data), o.mime, String(o.nama).replace(/[\\/:*?"<>|]/g, '_').slice(0, 100));
    var f = induk.createFile(blob);
    if (o.publik) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { id: f.getId(), nama: f.getName(), url: 'https://lh3.googleusercontent.com/d/' + f.getId() };
  },
  ambil: function (id) {
    var f; try { f = DriveApp.getFileById(String(id)); } catch (e) { throw galat_('NOT_FOUND', 'Berkas tidak ditemukan.'); }
    if (!diDalamRoot_(f)) throw galat_('FORBIDDEN', 'Berkas di luar folder aplikasi.');
    var b = f.getBlob();
    if (b.getBytes().length > 8 * 1024 * 1024) throw galat_('VALIDATION', 'Berkas terlalu besar untuk ditampilkan. Buka dari Google Drive.');
    return { nama: f.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
  }
};
function diDalamRoot_(f) {
  var root = prop_('DRIVE_ROOT_FOLDER_ID'), antre = [], it = f.getParents();
  while (it.hasNext()) antre.push(it.next());
  for (var lv = 0; lv < 6 && antre.length; lv++) {
    var berikut = [];
    for (var i = 0; i < antre.length; i++) {
      if (antre[i].getId() === root) return true;
      var p = antre[i].getParents(); while (p.hasNext()) berikut.push(p.next());
    }
    antre = berikut;
  }
  return false;
}

/* ---------------- Adaptor lingkungan untuk logika murni ---------------- */
function pasangEnv_() {
  if (!CC._integrasi) daftarAksiIntegrasi_();                          // v1.3.0: aksi ai.* & integrasi.* (Integrasi.gs, AI.gs)
  if (CC.env && CC.env.server) return;
  CC.env = {
    server: true,
    db: DB,
    now: function () { return new Date(); },
    today: function () { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); },
    nowStr: function () { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); },
    uuid: function () { return Utilities.getUuid(); },
    hashPass: hashPass_, samaAman: samaAman_, sandiAcak: sandiAcak_, samarkan: samarkan_,
    signToken: signToken_, verifyToken: verifyToken_,
    prop: function (k) { return prop_(k); },
    setProp: function (k, v) { if (POLA_RAHASIA.test(k) && k.indexOf('REV_') !== 0) throw new Error('Properti rahasia hanya lewat fungsi khusus.'); setProp_(k, v); },
    setRahasia: setRahasia_, verifikasiGoogle: verifikasiGoogle_,
    cacheGet: function (k) { return CacheService.getScriptCache().get(k); },
    cachePut: function (k, v, ttl) { CacheService.getScriptCache().put(k, String(v), ttl || 600); },
    lock: kunci_,
    drive: DriveAdaptor,
    log: function (s) { console.error(s); }
  };
}

/* ---------------- Hangatkan cache (turbo2 §3.9) ---------------- */
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + String(lingkup).slice(0, 20);
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  pasangEnv_();
  ['Pengguna', 'Pengaturan', 'Dokter', 'Pegawai', 'Pasien', 'Jadwal', 'Rekam_Medis', 'Master_Kategori', 'Master_Tindakan', 'Metode_Bayar', 'Master_Lain', 'Preferensi_Pengguna',
   'Tagihan', 'Pembayaran', 'Rencana_Perawatan', 'Cicilan', 'Inventaris', 'Resep', 'Mutasi_Stok', 'Pengeluaran', 'Pemasukan_Lain', 'Gaji_Bayar', 'Pengaturan_AI', 'Log_WA', 'Template_WA', 'Kontak_WA', 'Percakapan_WA', 'Reservasi_WA']
    .forEach(function (t) { try { muatTabel_(t); } catch (e) { } });
  return 'ok';
}
/** Pemicu 5 menit (opsional, lihat pasangPemicu): menjaga cache tabel tetap terisi. */
function pemicuHangat() {
  try { notifHarianWA_(); } catch (e) { console.error('Notifikasi harian WA: ' + e); }
  try { kirimAntreanWA_(); } catch (e) { console.error('Antrean WA: ' + e); }
  try { cekTungguWA_(); } catch (e) { console.error('Tunggu staf WA: ' + e); }      // v1.8.0
  if (prop_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick');
}

/* ---------------- Antrean WhatsApp otomatis (gas-notifikasi-wa-crm) ----------------
 * Pesan berstatus "Antri" dikirim lewat Fonnte DI LUAR lock dan di luar jalur respons,
 * maks. 15 pesan per putaran dengan jeda 4–8 detik. Token hanya di Script Properties. */
function kirimAntreanWA_() {
  var token = prop_('FONNTE_TOKEN'); if (!token) return 'tanpa token';
  pasangEnv_();
  var antre = DB.all('Log_WA').filter(function (l) { return l.status === 'Antri'; }).slice(0, 15);
  if (!antre.length) return 'kosong';
  var hasil = {};
  antre.forEach(function (l, i) {
    if (i) Utilities.sleep(4000 + Math.floor(Math.random() * 4000));
    try {
      var res = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token }, payload: { target: String(l.tujuan), message: String(l.pesan), countryCode: '62' }, muteHttpExceptions: true });
      var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
      hasil[l.id] = res.getResponseCode() === 200 && j.status ? 'Terkirim' : 'Gagal';
    } catch (e) { hasil[l.id] = 'Gagal'; }
  });
  kunci_(function () { Object.keys(hasil).forEach(function (id) { if (DB.get('Log_WA', id)) DB.update('Log_WA', id, { status: hasil[id] }); }); });
  return Object.keys(hasil).length + ' diproses';
}
