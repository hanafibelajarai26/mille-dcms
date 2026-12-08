/* SALINAN OTOMATIS dari shared/logika.js — JANGAN DIEDIT. Jalankan: node tools/build.js */
/* =====================================================================
 * MILLE DCMS — LOGIKA BISNIS MURNI (sumber tunggal)
 * ---------------------------------------------------------------------
 * Berkas ini disalin oleh tools/build.js ke:
 *   backend/Logika.gs   (dijalankan di Google Apps Script)
 *   docs/js/logika.js   (dijalankan di peramban untuk Mode Demo)
 * JANGAN mengedit salinannya. Edit berkas ini lalu jalankan build.
 *
 * Logika hanya memakai CC.env (adaptor) sehingga identik di server,
 * mode demo, dan uji Node (pola gas-scale-turbo2 §3.11).
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) ? CC : {};

(function (CC) {
  'use strict';

  CC.VERSI = '1.0.0';
  CC.A = {};             // registry aksi: { roles, tulis, publik, tanpaKunci, fn(ctx, p) }

  /* ---------------- KONSTANTA ---------------- */
  var PERAN = ['owner', 'dokter', 'perawat', 'admin'];
  var SEMUA = PERAN;
  var LABEL_PERAN = { owner: 'Owner', dokter: 'Dokter Gigi', perawat: 'Perawat Gigi', admin: 'Admin/Resepsionis' };
  var STATUS_JADWAL = ['Terjadwal', 'Hadir', 'Sedang Tindakan', 'Menunggu Kasir', 'Selesai', 'Batal'];
  var SESI_JAM = 12;

  /* Skema database. Header baris 1 tiap tab = nama kolom di bawah ini.
     Tab Fase 2–4 ikut dibuat agar skema lengkap sejak awal. */
  CC.SKEMA = {
    Pengaturan: ['id', 'nilai', 'keterangan'],
    Pengguna: ['id', 'nama', 'peran', 'username', 'hash', 'salt', 'aktif', 'wajib_ganti', 'ref_tipe', 'ref_id', 'login_terakhir', 'dibuat'],
    Preferensi_Pengguna: ['id', 'sidebar', 'lipat', 'tema', 'diubah'],
    Dokter: ['id', 'nama', 'gelar', 'spesialisasi', 'sip', 'wa', 'foto', 'jadwal_praktik', 'warna', 'status', 'pengguna_id', 'dibuat', 'diubah'],
    Pegawai: ['id', 'nama', 'jabatan', 'wa', 'foto', 'tgl_gabung', 'status', 'pengguna_id', 'dibuat', 'diubah'],
    Pasien: ['id', 'no_rm', 'nama', 'no_rm_lama', 'pasien_lama', 'nik', 'tgl_lahir', 'jk', 'wa', 'alamat', 'alergi', 'tgl_daftar', 'optout_wa', 'dibuat_oleh', 'diubah'],
    Rekam_Medis: ['id', 'pasien_id', 'jenis', 'tgl_tindakan', 'tgl_input', 'dokter_id', 'dokter_nama_tertulis', 'keluhan', 'diagnosa', 'tindakan', 'tindakan_kode', 'gigi', 'catatan', 'sumber', 'lampiran', 'jadwal_id', 'diinput_oleh', 'diubah'],
    Jadwal: ['id', 'pasien_id', 'dokter_id', 'tanggal', 'jam', 'durasi', 'jenis', 'tindakan_id', 'status', 'no_antrean', 'catatan', 'dibuat_oleh', 'diubah'],
    Master_Kategori: ['id', 'nama', 'warna', 'urutan', 'aktif', 'diubah'],
    Master_Tindakan: ['id', 'nama', 'kategori_id', 'tarif', 'durasi', 'bahan', 'aktif', 'diubah_oleh', 'diubah'],
    Master_Paket_Ortho: ['id', 'nama', 'harga', 'dp', 'tenor', 'interval_kontrol', 'aktif', 'diubah'],
    Master_Lain: ['id', 'grup', 'nama', 'urutan', 'aktif'],
    Rencana_Perawatan: ['id', 'pasien_id', 'paket_id', 'jenis', 'total', 'dp', 'tenor', 'nominal_cicilan', 'tgl_mulai', 'interval_kontrol', 'status', 'dibuat'],
    Tagihan: ['id', 'pasien_id', 'ref_id', 'rincian', 'subtotal', 'diskon', 'total', 'status', 'dibuat'],
    Cicilan: ['id', 'paket_id', 'ke', 'jatuh_tempo', 'nominal', 'tgl_bayar', 'metode', 'status', 'hari_telat'],
    Pembayaran: ['id', 'ref_id', 'tanggal', 'nominal', 'metode', 'bukti', 'no_kwitansi'],
    Inventaris: ['id', 'nama', 'kategori', 'stok', 'stok_min', 'satuan', 'kedaluwarsa', 'supplier'],
    Mutasi_Stok: ['id', 'tanggal', 'barang_id', 'arah', 'jumlah', 'referensi', 'keterangan'],
    Pengeluaran: ['id', 'tanggal', 'kategori', 'nominal', 'keterangan', 'nota'],
    Log_WA: ['id', 'waktu', 'pasien_id', 'jenis', 'mode', 'status'],
    Template_WA: ['id', 'jenis', 'isi'],
    Audit_Log: ['id', 'waktu', 'pengguna', 'aksi', 'sheet', 'data_id', 'ringkas']
  };
  /* Kolom yang wajib berformat teks (nol di depan / tanggal bulan-saja tidak berubah) */
  CC.KOLOM_TEKS = 'semua';

  /* Menu aplikasi + hak akses (PRD §3). fase > 1 = modul tahap berikutnya. */
  CC.MENU = [
    { id: 'dashboard', label: 'Overview', ikon: 'layout-dashboard', roles: SEMUA },
    { id: 'jadwal', label: 'Jadwal', ikon: 'calendar', roles: SEMUA },
    { id: 'pasien', label: 'Pasien', ikon: 'users', roles: SEMUA },
    { id: 'rekam', label: 'Rekam Medis', ikon: 'file-heart', roles: ['owner', 'dokter', 'perawat'] },
    { id: 'kasir', label: 'Kasir', ikon: 'receipt', roles: ['owner', 'admin'], fase: 2 },
    { id: 'cicilan', label: 'Cicilan', ikon: 'credit-card', roles: ['owner', 'admin'], fase: 2 },
    { id: 'wa', label: 'WhatsApp', ikon: 'message-circle', roles: ['owner', 'admin'], fase: 3 },
    { id: 'inventaris', label: 'Inventaris', ikon: 'package', roles: SEMUA, fase: 3 },
    { id: 'laporan', label: 'Laporan', ikon: 'chart-column', roles: ['owner', 'admin'], fase: 4 },
    { id: 'master', label: 'Master Data', ikon: 'database', roles: ['owner'], grup: 'pengaturan' },
    { id: 'tim', label: 'Tim Klinik', ikon: 'user-cog', roles: ['owner', 'admin'], grup: 'pengaturan' },
    { id: 'klinik', label: 'Profil Klinik', ikon: 'building-2', roles: ['owner'], grup: 'pengaturan' },
    { id: 'akun', label: 'Akun Saya', ikon: 'circle-user', roles: SEMUA, grup: 'akun' }
  ];
  CC.BAWAH = {
    owner: ['dashboard', 'jadwal', 'pasien', 'kasir'],
    admin: ['dashboard', 'jadwal', 'pasien', 'kasir'],
    dokter: ['dashboard', 'jadwal', 'pasien', 'rekam'],
    perawat: ['dashboard', 'jadwal', 'pasien', 'rekam']
  };

  /* ---------------- UTILITAS ---------------- */
  function env() { if (!CC.env) throw new Error('CC.env belum dipasang.'); return CC.env; }
  function db() { return env().db; }
  function galat(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
  CC.galat = galat;
  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function num(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; }
  function ya(v) { return v === true || v === 1 || v === '1' || v === 'Ya' || v === 'ya' || v === 'TRUE' || v === 'true'; }
  function json(v, def) { if (v && typeof v === 'object') return v; try { return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function id(prefix) { return prefix + '-' + env().uuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }
  function kecil(s) { return str(s).toLowerCase(); }
  function pilih(o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; }); return r; }
  function aktif(r) { return r.aktif === '' || r.aktif === undefined ? true : ya(r.aktif); }
  function bolehPeran(u, roles) { return roles.indexOf(u.r) >= 0; }
  function wajibPeran(u, roles, pesan) { if (!bolehPeran(u, roles)) throw galat('FORBIDDEN', pesan || 'Peran Anda tidak memiliki akses untuk aksi ini.'); }
  function audit(ctx, aksi, sheet, dataId, ringkas) {
    db().insert('Audit_Log', [{ id: id('LOG'), waktu: env().nowStr(), pengguna: ctx.u ? ctx.u.n + ' (' + ctx.u.r + ')' : '-', aksi: aksi, sheet: sheet, data_id: dataId || '', ringkas: str(ringkas).slice(0, 300) }]);
  }
  CC.util = { str: str, num: num, ya: ya, json: json, kecil: kecil };

  /* Nomor WA → format 62xxx. Kembalikan '' bila kosong, null bila tidak valid. */
  function normWA(v) {
    var s = str(v).replace(/[\s\-().]/g, '');
    if (!s) return '';
    if (s.charAt(0) === '+') s = s.slice(1);
    if (s.indexOf('08') === 0) s = '62' + s.slice(1);
    else if (s.charAt(0) === '8') s = '62' + s;
    if (!/^62[1-9]\d{7,12}$/.test(s)) return null;
    return s;
  }
  CC.normWA = normWA;
  function validTanggal(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00').getTime()); }
  function validBulan(s) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(s); }
  function validJam(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function menit(jam) { var p = str(jam).split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
  function tambahHari(tgl, n) { var d = new Date(tgl + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function bulanKe(tgl, n) { var y = +tgl.slice(0, 4), m = +tgl.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
  CC.waktu = { tambahHari: tambahHari, bulanKe: bulanKe, menit: menit };

  /* ---------------- PENGATURAN & KLINIK ---------------- */
  var DEFAULT_SET = {
    nama_klinik: 'Mille Dental Care', tagline: 'Senyum sehat, perawatan tenang', logo: '', warna_aksen: '#1F5A73',
    alamat: '', telepon: '', email: '', jam_operasional: 'Senin–Sabtu 09.00–21.00', mode_wa: 'semi', ambang_stok: '60',
    poli: 'Poli Umum, Poli Ortho'
  };
  CC.DEFAULT_SET = DEFAULT_SET;
  function pengaturan() {
    var o = {}; Object.keys(DEFAULT_SET).forEach(function (k) { o[k] = DEFAULT_SET[k]; });
    db().all('Pengaturan').forEach(function (r) { if (r.id) o[r.id] = str(r.nilai); });
    return o;
  }
  function setPengaturan(kv) {
    var ada = {}; db().all('Pengaturan').forEach(function (r) { ada[r.id] = 1; });
    var baru = [];
    Object.keys(kv).forEach(function (k) {
      if (ada[k]) db().update('Pengaturan', k, { nilai: kv[k] }); else baru.push({ id: k, nilai: kv[k], keterangan: '' });
    });
    if (baru.length) db().insert('Pengaturan', baru);
  }
  function klinikPublik(s) {
    return { nama: s.nama_klinik, tagline: s.tagline, logo: s.logo, warna: s.warna_aksen, alamat: s.alamat, telepon: s.telepon, email: s.email, jam: s.jam_operasional, poli: str(s.poli).split(',').map(str).filter(String) };
  }

  /* ---------------- SESI (token HMAC via adaptor) ---------------- */
  CC.verifikasiToken = function (token, sesi) {
    if (!token) return null;
    var p = env().verifyToken(token);
    if (!p || !p.u) return null;
    var now = env().now().getTime();
    if (!p.x || p.x < now) return null;
    var rev = num(env().prop('REV_' + p.u));
    if (rev && p.i < rev) return null;                                  // sesi dicabut (sandi diganti / akun nonaktif)
    if (sesi && now - p.i > (SESI_JAM * 3600e3) / 2) {                  // sliding session
      sesi.tokenBaru = buatToken({ id: p.u, peran: p.r, nama: p.n, ref_id: p.f });
    }
    return p;
  };
  function buatToken(u) {
    var now = env().now().getTime();
    return env().signToken({ u: u.id, r: u.peran, n: u.nama, f: u.ref_id || '', i: now, x: now + SESI_JAM * 3600e3 });
  }
  function cabutSesi(uid) { env().setProp('REV_' + uid, String(env().now().getTime() + 1)); }

  /* ---------------- PINTU MASUK ---------------- */
  CC.handle = function (req) {
    var a = CC.A[req.action], ctx = {}, res;
    if (!a) return { ok: false, error: { code: 'VALIDATION', message: 'Aksi tidak dikenal: ' + str(req.action) } };
    var p = req.payload || {};
    if (!a.publik) {
      var u = CC.verifikasiToken(req.token, ctx);
      if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk lagi.' } };
      ctx.u = u;
      if (a.roles && !bolehPeran(u, a.roles)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Peran Anda tidak memiliki akses untuk aksi ini.' } };
    }
    try {
      var data = (a.tulis && !a.tanpaKunci) ? env().lock(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
      res = { ok: true, data: data };
    } catch (e) {
      res = { ok: false, error: { code: e.code || 'SERVER', message: e.message || String(e), fields: e.fields || null } };
      if (!e.code && env().log) env().log('GALAT ' + req.action + ': ' + (e.stack || e));
    }
    if (ctx.tokenBaru) res.tokenBaru = ctx.tokenBaru;
    return res;
  };
  function aksi(nama, def) { CC.A[nama] = def; }

  /* =====================================================================
   * AUTENTIKASI
   * ===================================================================== */
  aksi('auth.login', {
    publik: true, tulis: true, fn: function (ctx, p) {
      var username = kecil(p.username), sandi = str(p.password);
      if (!username || !sandi) throw galat('VALIDATION', 'Username dan sandi wajib diisi.');
      var kunciGagal = 'gagal_' + username, gagal = num(env().cacheGet(kunciGagal));
      if (gagal >= 5) throw galat('RATE_LIMIT', 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.');
      var u = null, darurat = false;
      var emUser = kecil(env().prop('EMERGENCY_USER'));
      if (emUser && username === emUser) {
        if (env().samaAman(env().hashPass(sandi, env().prop('EMERGENCY_SALT')), env().prop('EMERGENCY_PASS_HASH'))) {
          u = { id: '__darurat', nama: 'Akses Darurat', peran: 'owner', ref_id: '' }; darurat = true;
        }
      } else {
        var row = db().all('Pengguna').filter(function (r) { return kecil(r.username) === username; })[0];
        if (row && aktif(row) && env().samaAman(env().hashPass(sandi, row.salt), row.hash)) u = row;
        else if (row && !aktif(row) && env().samaAman(env().hashPass(sandi, row.salt), row.hash)) {
          throw galat('FORBIDDEN', 'Akun ini sudah dinonaktifkan. Hubungi Owner klinik.');
        }
      }
      if (!u) {
        env().cachePut(kunciGagal, String(gagal + 1), 900);
        throw galat('AUTH_FAILED', 'Username atau sandi salah.' + (gagal >= 2 ? ' Sisa percobaan: ' + (4 - gagal) + '.' : ''));
      }
      env().cachePut(kunciGagal, '0', 1);
      if (!darurat) db().update('Pengguna', u.id, { login_terakhir: env().nowStr() });
      ctx.u = { u: u.id, r: u.peran, n: u.nama };
      audit(ctx, 'LOGIN', 'Pengguna', u.id, darurat ? 'akses darurat' : '');
      return { token: buatToken(u), me: { id: u.id, nama: u.nama, peran: u.peran, wajib_ganti: ya(u.wajib_ganti) } };
    }
  });

  aksi('auth.logout', {
    tulis: true, fn: function (ctx) { cabutSesi(ctx.u.u); return { keluar: true }; }
  });

  aksi('auth.gantiSandi', {
    tulis: true, fn: function (ctx, p) {
      if (ctx.u.u === '__darurat') throw galat('VALIDATION', 'Sandi akses darurat diganti lewat fungsi resetAksesDarurat() di editor Apps Script.');
      var row = db().get('Pengguna', ctx.u.u);
      if (!row) throw galat('NOT_FOUND', 'Akun tidak ditemukan.');
      if (!env().samaAman(env().hashPass(str(p.lama), row.salt), row.hash)) throw galat('VALIDATION', 'Sandi lama salah.', { lama: 'Sandi lama salah' });
      cekSandiKuat(p.baru);
      var salt = env().uuid();
      db().update('Pengguna', row.id, { hash: env().hashPass(str(p.baru), salt), salt: salt, wajib_ganti: '' });
      cabutSesi(row.id);
      audit(ctx, 'GANTI_SANDI', 'Pengguna', row.id, '');
      var baru = { id: row.id, peran: row.peran, nama: row.nama, ref_id: row.ref_id };
      // token baru diterbitkan sedikit setelah waktu cabut
      var now = env().now().getTime() + 2;
      return { token: env().signToken({ u: baru.id, r: baru.peran, n: baru.nama, f: baru.ref_id || '', i: now, x: now + SESI_JAM * 3600e3 }) };
    }
  });
  function cekSandiKuat(s) {
    s = str(s);
    if (s.length < 8 || !/\d/.test(s) || !/[A-Za-z]/.test(s)) throw galat('VALIDATION', 'Sandi baru minimal 8 karakter dan memuat huruf serta angka.', { baru: 'Minimal 8 karakter, huruf + angka' });
  }

  /* Satu panggilan untuk seluruh kerangka aplikasi (turbo2 §4.3) */
  aksi('auth.boot', {
    fn: function (ctx) {
      var u = ctx.u, s = pengaturan();
      var akun = u.u === '__darurat' ? { id: '__darurat', nama: 'Akses Darurat', peran: 'owner', wajib_ganti: '' } : db().get('Pengguna', u.u);
      if (!akun || !aktif(akun)) throw galat('AUTH_REQUIRED', 'Akun tidak aktif. Silakan hubungi Owner.');
      var foto = '', refTipe = str(akun.ref_tipe), refId = str(akun.ref_id);
      if (refTipe === 'dokter' && refId) { var d = db().get('Dokter', refId); if (d) foto = d.foto; }
      if (refTipe === 'pegawai' && refId) { var g = db().get('Pegawai', refId); if (g) foto = g.foto; }
      var pref = db().get('Preferensi_Pengguna', u.u) || {};
      var today = env().today();
      var jadwalHariIni = db().all('Jadwal').filter(function (j) { return j.tanggal === today && j.status !== 'Batal' && (u.r !== 'dokter' || j.dokter_id === refId); });
      return {
        me: { id: akun.id, nama: akun.nama, peran: akun.peran, label_peran: LABEL_PERAN[akun.peran], ref_tipe: refTipe, ref_id: refId, foto: foto, wajib_ganti: ya(akun.wajib_ganti), darurat: u.u === '__darurat' },
        menu: CC.MENU.filter(function (m) { return m.roles.indexOf(u.r) >= 0; }).map(function (m) { return pilih(m, ['id', 'label', 'ikon', 'fase', 'grup']); }),
        bawah: CC.BAWAH[u.r] || CC.BAWAH.admin,
        klinik: klinikPublik(s),
        pref: { sidebar: str(pref.sidebar) || 'penuh', lipat: json(pref.lipat, {}), tema: str(pref.tema) || 'terang' },
        master: masterRingkas(),
        bertugas: timBertugas(today),
        badge: { jadwal: jadwalHariIni.filter(function (j) { return j.status !== 'Selesai'; }).length },
        hari_ini: today
      };
    }
  });

  function masterRingkas() {
    var kat = db().all('Master_Kategori').filter(aktif).sort(function (a, b) { return num(a.urutan) - num(b.urutan); });
    var katMap = {}; kat.forEach(function (k) { katMap[k.id] = k; });
    return {
      kategori: kat.map(function (k) { return pilih(k, ['id', 'nama', 'warna']); }),
      tindakan: db().all('Master_Tindakan').filter(aktif).map(function (t) { return { id: t.id, nama: t.nama, kategori_id: t.kategori_id, tarif: num(t.tarif), durasi: num(t.durasi) || 30 }; }),
      paket: db().all('Master_Paket_Ortho').filter(aktif).map(function (k) { return { id: k.id, nama: k.nama, harga: num(k.harga), dp: num(k.dp), tenor: num(k.tenor), interval_kontrol: num(k.interval_kontrol) }; }),
      dokter: db().all('Dokter').filter(function (d) { return d.status === 'Aktif'; }).map(function (d) { return { id: d.id, nama: d.nama, gelar: d.gelar, spesialisasi: d.spesialisasi, foto: d.foto, warna: d.warna || '#4E7A93' }; }),
      lain: db().all('Master_Lain').filter(aktif).sort(function (a, b) { return num(a.urutan) - num(b.urutan); }).reduce(function (o, r) { (o[r.grup] = o[r.grup] || []).push(r.nama); return o; }, {})
    };
  }
  var HARI = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'];
  function timBertugas(today) {
    var hari = HARI[new Date(today + 'T00:00:00Z').getUTCDay()];
    var dok = db().all('Dokter').filter(function (d) { return d.status === 'Aktif'; }).map(function (d) {
      var jp = json(d.jadwal_praktik, {}); return { nama: namaDokter(d), info: jp[hari] ? 'Praktik ' + jp[hari] : 'Tidak praktik hari ini', foto: d.foto, praktik: !!jp[hari], tipe: 'dokter' };
    });
    var peg = db().all('Pegawai').filter(function (g) { return g.status === 'Aktif'; }).map(function (g) { return { nama: g.nama, info: g.jabatan, foto: g.foto, praktik: true, tipe: 'pegawai' }; });
    return dok.sort(function (a, b) { return b.praktik - a.praktik; }).concat(peg).slice(0, 12);
  }
  function namaDokter(d) { return d ? (str(d.gelar) ? str(d.gelar) + ' ' : '') + str(d.nama) : ''; }
  CC.namaDokter = namaDokter;

  aksi('pref.simpan', {
    tulis: true, fn: function (ctx, p) {
      if (ctx.u.u === '__darurat') return { ok: true };
      var data = { sidebar: ['penuh', 'ikon', 'sembunyi'].indexOf(p.sidebar) >= 0 ? p.sidebar : 'penuh', lipat: JSON.stringify(p.lipat || {}), tema: p.tema === 'gelap' ? 'gelap' : 'terang', diubah: env().nowStr() };
      if (db().get('Preferensi_Pengguna', ctx.u.u)) db().update('Preferensi_Pengguna', ctx.u.u, data);
      else { data.id = ctx.u.u; db().insert('Preferensi_Pengguna', [data]); }
      return { ok: true };
    }
  });

  /* =====================================================================
   * DASHBOARD
   * ===================================================================== */
  aksi('dash.data', {
    fn: function (ctx) {
      var u = ctx.u, today = env().today(), kemarin = tambahHari(today, -1), bln = today.slice(0, 7), blnLalu = bulanKe(today, -1);
      var pasien = db().all('Pasien'), jadwal = db().all('Jadwal'), rm = db().all('Rekam_Medis');
      var milikSaya = function (j) { return u.r !== 'dokter' || j.dokter_id === u.f; };
      var jHari = jadwal.filter(function (j) { return j.tanggal === today && j.status !== 'Batal' && milikSaya(j); });
      var jKemarin = jadwal.filter(function (j) { return j.tanggal === kemarin && j.status !== 'Batal' && milikSaya(j); });
      var pMap = {}; pasien.forEach(function (x) { pMap[x.id] = x; });
      var dMap = {}; db().all('Dokter').forEach(function (d) { dMap[d.id] = d; });
      var baruBln = pasien.filter(function (x) { return str(x.tgl_daftar).slice(0, 7) === bln; }).length;
      var baruLalu = pasien.filter(function (x) { return str(x.tgl_daftar).slice(0, 7) === blnLalu; }).length;
      // tren kunjungan 6 bulan (rekam medis jenis Baru)
      var tren = []; for (var i = 5; i >= 0; i--) tren.push({ bulan: bulanKe(today, -i), kunjungan: 0, pasien_baru: 0 });
      var idxB = {}; tren.forEach(function (t, k) { idxB[t.bulan] = k; });
      var tMap = {}; db().all('Master_Tindakan').forEach(function (t) { tMap[t.id] = t; });
      var kMap = {}; db().all('Master_Kategori').forEach(function (k) { kMap[k.id] = k; });
      var komposisi = {}, peringkat = {};
      rm.forEach(function (r) {
        if (r.jenis !== 'Baru') return;
        if (u.r === 'dokter' && r.dokter_id !== u.f) return;
        var b = str(r.tgl_tindakan).slice(0, 7);
        if (idxB[b] === undefined) return;
        tren[idxB[b]].kunjungan++;
        str(r.tindakan_kode).split(',').map(str).filter(String).forEach(function (kode) {
          var t = tMap[kode]; if (!t) return;
          var k = kMap[t.kategori_id] || { id: '-', nama: 'Lainnya', warna: '#B8CAD6' };
          komposisi[k.id] = komposisi[k.id] || { nama: k.nama, warna: k.warna || '#4E7A93', jumlah: 0 }; komposisi[k.id].jumlah++;
          peringkat[t.id] = peringkat[t.id] || { nama: t.nama, jumlah: 0, nilai: 0 }; peringkat[t.id].jumlah++; peringkat[t.id].nilai += num(t.tarif);
        });
      });
      pasien.forEach(function (x) { var b = str(x.tgl_daftar).slice(0, 7); if (idxB[b] !== undefined) tren[idxB[b]].pasien_baru++; });
      var status = {}; STATUS_JADWAL.forEach(function (s) { status[s] = 0; }); jHari.forEach(function (j) { status[j.status] = (status[j.status] || 0) + 1; });
      return {
        hari: today,
        stat: {
          total_pasien: pasien.length, pasien_baru_bulan: baruBln, pasien_baru_bulan_lalu: baruLalu,
          kunjungan_hari_ini: jHari.length, kunjungan_kemarin: jKemarin.length,
          selesai_hari_ini: status['Selesai'] || 0,
          cicilan_jatuh_tempo: null, stok_kritis: null          // Fase 2 & 3
        },
        status: status,
        antrean: jHari.sort(function (a, b) { return menit(a.jam) - menit(b.jam); }).slice(0, 8).map(function (j) { return ringkasJadwal(j, pMap, dMap); }),
        tren: tren,
        komposisi: Object.keys(komposisi).map(function (k) { return komposisi[k]; }).sort(function (a, b) { return b.jumlah - a.jumlah; }),
        peringkat: Object.keys(peringkat).map(function (k) { return peringkat[k]; }).sort(function (a, b) { return b.nilai - a.nilai; }).slice(0, 6)
      };
    }
  });

  /* =====================================================================
   * PASIEN
   * ===================================================================== */
  function umur(tgl, today) {
    if (!validTanggal(str(tgl))) return null;
    var a = +today.slice(0, 4) - +tgl.slice(0, 4);
    if (today.slice(5) < tgl.slice(5)) a--;
    return a;
  }
  function ringkasPasien(x, today, kunjungan) {
    return { id: x.id, no_rm: x.no_rm, nama: x.nama, no_rm_lama: x.no_rm_lama, pasien_lama: ya(x.pasien_lama), jk: x.jk, tgl_lahir: x.tgl_lahir, umur: umur(x.tgl_lahir, today), wa: x.wa, alergi: x.alergi, kunjungan_terakhir: kunjungan || '' };
  }

  aksi('pasien.list', {
    fn: function (ctx, p) {
      var q = kecil(p.q), per = Math.min(num(p.per) || 30, 100), hal = Math.max(num(p.hal) || 1, 1), today = env().today();
      var list = db().all('Pasien');
      if (p.filter === 'lama') list = list.filter(function (x) { return ya(x.pasien_lama); });
      if (p.filter === 'alergi') list = list.filter(function (x) { return str(x.alergi); });
      if (q) {
        var qWa = q.replace(/\D/g, '');
        list = list.filter(function (x) {
          return kecil(x.nama).indexOf(q) >= 0 || kecil(x.no_rm).indexOf(q) >= 0 || kecil(x.no_rm_lama).indexOf(q) >= 0 ||
            (qWa.length >= 4 && (str(x.wa).indexOf(qWa) >= 0 || str(x.nik).indexOf(qWa) >= 0 || str(x.wa).indexOf('62' + qWa.replace(/^0/, '')) >= 0));
        });
      }
      var akhir = {};
      db().all('Rekam_Medis').forEach(function (r) { var t = str(r.tgl_tindakan); if (t > (akhir[r.pasien_id] || '')) akhir[r.pasien_id] = t; });
      list.sort(function (a, b) {
        if (q) { var sa = kecil(a.nama).indexOf(q) === 0 ? 0 : 1, sb = kecil(b.nama).indexOf(q) === 0 ? 0 : 1; if (sa !== sb) return sa - sb; }
        return str(b.tgl_daftar).localeCompare(str(a.tgl_daftar)) || kecil(a.nama).localeCompare(kecil(b.nama));
      });
      var total = list.length;
      return { total: total, hal: hal, per: per, items: list.slice((hal - 1) * per, hal * per).map(function (x) { return ringkasPasien(x, today, akhir[x.id]); }) };
    }
  });

  /* Pencarian cepat (autocomplete): maks 8 hasil */
  aksi('pasien.cari', {
    fn: function (ctx, p) {
      var q = kecil(p.q); if (q.length < 2) return [];
      var qWa = q.replace(/\D/g, ''), today = env().today();
      return db().all('Pasien').filter(function (x) {
        return kecil(x.nama).indexOf(q) >= 0 || kecil(x.no_rm).indexOf(q) >= 0 || kecil(x.no_rm_lama).indexOf(q) >= 0 || (qWa.length >= 4 && str(x.wa).indexOf(qWa.replace(/^0/, '')) >= 0);
      }).sort(function (a, b) { return (kecil(a.nama).indexOf(q) === 0 ? 0 : 1) - (kecil(b.nama).indexOf(q) === 0 ? 0 : 1); })
        .slice(0, 8).map(function (x) { return ringkasPasien(x, today); });
    }
  });

  aksi('pasien.get', {
    fn: function (ctx, p) {
      var x = db().get('Pasien', str(p.id)); if (!x) throw galat('NOT_FOUND', 'Pasien tidak ditemukan.');
      var u = ctx.u, today = env().today();
      var dMap = {}; db().all('Dokter').forEach(function (d) { dMap[d.id] = d; });
      var pMap = {}; pMap[x.id] = x;
      var jadwal = db().all('Jadwal').filter(function (j) { return j.pasien_id === x.id; })
        .sort(function (a, b) { return (b.tanggal + b.jam).localeCompare(a.tanggal + a.jam); })
        .map(function (j) { return ringkasJadwal(j, pMap, dMap); });
      var bolehRM = u.r !== 'admin';
      var riwayat = [];
      if (bolehRM) {
        riwayat = db().all('Rekam_Medis').filter(function (r) { return r.pasien_id === x.id; }).map(function (r) { return ringkasRM(r, dMap, u); })
          .sort(function (a, b) { return urutTgl(b.tgl_tindakan).localeCompare(urutTgl(a.tgl_tindakan)) || str(b.tgl_input).localeCompare(str(a.tgl_input)); });
      }
      var data = pilih(x, CC.SKEMA.Pasien); data.pasien_lama = ya(x.pasien_lama); data.optout_wa = ya(x.optout_wa); data.umur = umur(x.tgl_lahir, today);
      if (u.r === 'admin') delete data.nik;
      return {
        pasien: data,
        jadwal_mendatang: jadwal.filter(function (j) { return j.tanggal >= today && j.status !== 'Batal' && j.status !== 'Selesai'; }).reverse(),
        jadwal_lalu: jadwal.filter(function (j) { return j.tanggal < today || j.status === 'Selesai' || j.status === 'Batal'; }).slice(0, 20),
        riwayat: riwayat,
        ringkas_saja: !bolehRM,
        jumlah: { baru: riwayat.filter(function (r) { return r.jenis === 'Baru'; }).length, lama: riwayat.filter(function (r) { return r.jenis === 'Riwayat Lama'; }).length }
      };
    }
  });
  function urutTgl(t) { t = str(t); return t.length === 7 ? t + '-00' : t; }

  aksi('pasien.simpan', {
    roles: ['owner', 'admin', 'dokter'], tulis: true, fn: function (ctx, p) {
      var d = p.data || p, galatF = {};
      var nama = str(d.nama); if (!nama) galatF.nama = 'Nama wajib diisi';
      var wa = normWA(d.wa); if (wa === null) galatF.wa = 'Format WhatsApp tidak valid (contoh 6281234567890)';
      var nik = str(d.nik).replace(/\D/g, ''); if (nik && nik.length !== 16) galatF.nik = 'NIK harus 16 digit';
      var tgl = str(d.tgl_lahir); if (tgl && !validTanggal(tgl)) galatF.tgl_lahir = 'Tanggal tidak valid';
      if (tgl && tgl > env().today()) galatF.tgl_lahir = 'Tanggal lahir tidak boleh di masa depan';
      if (Object.keys(galatF).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', galatF);
      var semua = db().all('Pasien'), lamaId = str(d.id);
      if (!p.abaikanDuplikat) {
        var dup = semua.filter(function (x) { return x.id !== lamaId && ((nik && str(x.nik) === nik) || (wa && str(x.wa) === wa && kecil(x.nama) === kecil(nama))); })[0];
        if (dup) throw galat('DUPLIKAT', 'Pasien serupa sudah terdaftar: ' + dup.nama + ' (' + dup.no_rm + ').', { duplikat: dup.id });
        if (nik) { /* sudah dicek */ }
      }
      var row = {
        nama: nama, no_rm_lama: str(d.no_rm_lama), pasien_lama: ya(d.pasien_lama) ? 'Ya' : '', nik: nik, tgl_lahir: tgl,
        jk: ['L', 'P'].indexOf(d.jk) >= 0 ? d.jk : '', wa: wa || '', alamat: str(d.alamat), alergi: str(d.alergi), optout_wa: ya(d.optout_wa) ? 'Ya' : '', diubah: env().nowStr()
      };
      if (lamaId) {
        if (!db().get('Pasien', lamaId)) throw galat('NOT_FOUND', 'Pasien tidak ditemukan.');
        if (ctx.u.r === 'admin' || ctx.u.r === 'dokter') { /* boleh ubah data dasar */ }
        db().update('Pasien', lamaId, row);
        audit(ctx, 'UBAH', 'Pasien', lamaId, nama);
        return { id: lamaId };
      }
      var maks = 0; semua.forEach(function (x) { var n = num(str(x.no_rm).replace(/\D/g, '')); if (n > maks) maks = n; });
      row.id = id('PSN'); row.no_rm = 'RM-' + ('00000' + (maks + 1)).slice(-6); row.tgl_daftar = env().today(); row.dibuat_oleh = ctx.u.n;
      db().insert('Pasien', [row]);
      audit(ctx, 'TAMBAH', 'Pasien', row.id, nama + ' ' + row.no_rm);
      return { id: row.id, no_rm: row.no_rm };
    }
  });

  /* =====================================================================
   * REKAM MEDIS (baru + riwayat lama) — PRD F4 & F4a
   * ===================================================================== */
  function ringkasRM(r, dMap, u) {
    var d = dMap[r.dokter_id];
    var milik = u && (u.r === 'owner' && r.jenis === 'Riwayat Lama' || (u.r === 'dokter' && (r.dokter_id === u.f || r.jenis === 'Riwayat Lama')));
    return {
      id: r.id, pasien_id: r.pasien_id, jenis: r.jenis, tgl_tindakan: r.tgl_tindakan, tgl_input: r.tgl_input,
      dokter_id: r.dokter_id, dokter: d ? namaDokter(d) : str(r.dokter_nama_tertulis), dokter_foto: d ? d.foto : '', dokter_warna: d ? d.warna : '',
      dokter_nama_tertulis: r.dokter_nama_tertulis, keluhan: r.keluhan, diagnosa: r.diagnosa, tindakan: r.tindakan, tindakan_kode: str(r.tindakan_kode).split(',').filter(String),
      gigi: r.gigi, catatan: r.catatan, sumber: r.sumber, lampiran: json(r.lampiran, []), diinput_oleh: r.diinput_oleh, bisa_ubah: !!milik
    };
  }

  aksi('rm.simpan', {
    roles: ['owner', 'dokter', 'perawat', 'admin'], tulis: true, fn: function (ctx, p) {
      var d = p.data || p, u = ctx.u, jenis = d.jenis === 'Riwayat Lama' ? 'Riwayat Lama' : 'Baru', f = {};
      // hak akses PRD §3
      if (jenis === 'Baru') wajibPeran(u, ['dokter'], 'Hanya dokter yang dapat menambah rekam medis baru.');
      if (jenis === 'Riwayat Lama' && u.r === 'admin' && !(d.hanya_scan)) throw galat('FORBIDDEN', 'Admin hanya dapat mengunggah scan kartu lama.');
      var pasien = db().get('Pasien', str(d.pasien_id)); if (!pasien) throw galat('NOT_FOUND', 'Pasien tidak ditemukan.');
      var today = env().today(), tgl = str(d.tgl_tindakan) || (jenis === 'Baru' ? today : '');
      if (jenis === 'Baru' && !validTanggal(tgl)) f.tgl_tindakan = 'Tanggal tidak valid';
      if (jenis === 'Riwayat Lama') {
        if (!validTanggal(tgl) && !validBulan(tgl)) f.tgl_tindakan = 'Isi tanggal (YYYY-MM-DD) atau bulan-tahun (YYYY-MM)';
        else if (urutTgl(tgl) > today) f.tgl_tindakan = 'Riwayat lama tidak boleh bertanggal di masa depan';
        if (!str(d.sumber)) f.sumber = 'Pilih sumber data';
      }
      var dokterId = str(d.dokter_id);
      if (jenis === 'Baru') { dokterId = u.f || dokterId; if (!dokterId) f.dokter_id = 'Akun dokter belum terhubung ke data dokter'; }
      if (dokterId && !db().get('Dokter', dokterId)) f.dokter_id = 'Dokter tidak dikenal';
      var kode = (Array.isArray(d.tindakan_kode) ? d.tindakan_kode : str(d.tindakan_kode).split(',')).map(str).filter(String);
      var tMap = {}; db().all('Master_Tindakan').forEach(function (t) { tMap[t.id] = t; });
      kode.forEach(function (k) { if (!tMap[k]) f.tindakan_kode = 'Ada tindakan yang tidak dikenal'; });
      var tindakanTeks = str(d.tindakan) || kode.map(function (k) { return tMap[k] ? tMap[k].nama : ''; }).filter(String).join(', ');
      if (!d.hanya_scan && !tindakanTeks && !str(d.diagnosa)) f.diagnosa = 'Isi diagnosa atau tindakan';
      var gigi = str(d.gigi).split(/[,\s]+/).filter(String);
      gigi.forEach(function (g) { if (!/^[1-8][1-8]$/.test(g)) f.gigi = 'Nomor gigi memakai notasi FDI (11–48, 51–85)'; });
      if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
      var lampiran = (Array.isArray(d.lampiran) ? d.lampiran : json(d.lampiran, [])).slice(0, 20).map(function (l) { return pilih(l, ['id', 'nama', 'mime', 'jenis']); });
      var row = {
        pasien_id: pasien.id, jenis: jenis, tgl_tindakan: tgl, dokter_id: dokterId, dokter_nama_tertulis: dokterId ? '' : str(d.dokter_nama_tertulis),
        keluhan: str(d.keluhan), diagnosa: str(d.diagnosa), tindakan: tindakanTeks, tindakan_kode: kode.join(','), gigi: gigi.join(','),
        catatan: str(d.catatan), sumber: jenis === 'Baru' ? 'Sistem' : str(d.sumber), lampiran: JSON.stringify(lampiran), diubah: env().nowStr()
      };
      var lamaId = str(d.id);
      if (lamaId) {
        var lama = db().get('Rekam_Medis', lamaId); if (!lama) throw galat('NOT_FOUND', 'Catatan tidak ditemukan.');
        if (lama.jenis === 'Riwayat Lama') wajibPeran(u, ['owner', 'dokter'], 'Riwayat lama hanya bisa diubah Owner dan dokter.');
        else if (!(u.r === 'dokter' && lama.dokter_id === u.f)) {
          if (u.r === 'perawat') { row = { catatan: row.catatan, lampiran: row.lampiran, diubah: row.diubah }; }   // perawat: data pendukung saja
          else throw galat('FORBIDDEN', 'Rekam medis hanya bisa diubah dokter yang menanganinya.');
        }
        row.jenis = lama.jenis === 'Riwayat Lama' ? 'Riwayat Lama' : row.jenis || lama.jenis;
        db().update('Rekam_Medis', lamaId, row);
        audit(ctx, 'UBAH', 'Rekam_Medis', lamaId, pasien.nama + ' • ' + lama.jenis);
        return { id: lamaId };
      }
      row.id = id('RM'); row.tgl_input = env().nowStr(); row.diinput_oleh = u.n; row.jadwal_id = str(d.jadwal_id);
      db().insert('Rekam_Medis', [row]);
      // Catatan baru dari antrean: pindahkan kartu ke "Menunggu Kasir"
      if (jenis === 'Baru' && row.jadwal_id) {
        var j = db().get('Jadwal', row.jadwal_id);
        if (j && j.pasien_id === pasien.id && (j.status === 'Sedang Tindakan' || j.status === 'Hadir')) db().update('Jadwal', j.id, { status: 'Menunggu Kasir', diubah: env().nowStr() });
      }
      // Riwayat lama TIDAK memotong stok & TIDAK membuat tagihan (PRD F4a). Potong stok rekam medis baru → Fase 3.
      audit(ctx, 'TAMBAH', 'Rekam_Medis', row.id, pasien.nama + ' • ' + jenis + ' • ' + tgl);
      return { id: row.id };
    }
  });

  aksi('rm.list', {
    roles: ['owner', 'dokter', 'perawat'], fn: function (ctx, p) {
      var q = kecil(p.q), per = Math.min(num(p.per) || 30, 100), hal = Math.max(num(p.hal) || 1, 1), u = ctx.u;
      var dMap = {}; db().all('Dokter').forEach(function (d) { dMap[d.id] = d; });
      var pMap = {}; db().all('Pasien').forEach(function (x) { pMap[x.id] = x; });
      var list = db().all('Rekam_Medis').filter(function (r) {
        if (p.jenis && r.jenis !== p.jenis) return false;
        if (p.dokter_id && r.dokter_id !== p.dokter_id) return false;
        if (p.saya && u.r === 'dokter' && r.dokter_id !== u.f) return false;
        if (q) { var x = pMap[r.pasien_id] || {}; var teks = kecil([x.nama, x.no_rm, r.diagnosa, r.tindakan, r.gigi, r.catatan].join(' ')); if (teks.indexOf(q) < 0) return false; }
        return true;
      }).sort(function (a, b) { return (str(b.tgl) + str(b.tgl_input)).localeCompare(str(a.tgl) + str(a.tgl_input)); });
      return {
        total: list.length, hal: hal, per: per,
        items: list.slice((hal - 1) * per, hal * per).map(function (r) { var o = ringkasRM(r, dMap, u); var x = pMap[r.pasien_id] || {}; o.pasien = x.nama || '(terhapus)'; o.no_rm = x.no_rm || ''; o.alergi = x.alergi || ''; return o; })
      };
    }
  });

  /* Impor massal riwayat lama. simpan=false → pratinjau saja. */
  aksi('rm.impor', {
    roles: ['owner', 'dokter', 'perawat'], tulis: true, fn: function (ctx, p) {
      var rows = (p.rows || []).slice(0, 500), simpan = !!p.simpan, today = env().today();
      var pasien = db().all('Pasien');
      var byLama = {}, byWa = {}, byRm = {};
      pasien.forEach(function (x) { if (x.no_rm_lama) byLama[kecil(x.no_rm_lama)] = x; if (x.wa) byWa[x.wa] = x; byRm[kecil(x.no_rm)] = x; });
      var dokter = db().all('Dokter'), dByNama = {};
      dokter.forEach(function (d) { dByNama[kecil(d.nama)] = d; dByNama[kecil(namaDokter(d))] = d; });
      var hasil = [], baru = [];
      rows.forEach(function (r, i) {
        var o = { baris: i + 2, ok: true, pesan: '' };
        var x = byLama[kecil(r.no_rm_lama)] || byRm[kecil(r.no_rm)] || (normWA(r.wa) ? byWa[normWA(r.wa)] : null);
        var tgl = str(r.tgl_tindakan).replace(/\//g, '-');
        if (/^\d{2}-\d{2}-\d{4}$/.test(tgl)) tgl = tgl.slice(6) + '-' + tgl.slice(3, 5) + '-' + tgl.slice(0, 2);
        if (/^\d{2}-\d{4}$/.test(tgl)) tgl = tgl.slice(3) + '-' + tgl.slice(0, 2);
        if (!x) { o.ok = false; o.pesan = 'Pasien tidak cocok (cek No. RM Lama / WA)'; }
        else if (!validTanggal(tgl) && !validBulan(tgl)) { o.ok = false; o.pesan = 'Tanggal tidak valid'; }
        else if (urutTgl(tgl) > today) { o.ok = false; o.pesan = 'Tanggal di masa depan'; }
        else if (!str(r.diagnosa) && !str(r.tindakan)) { o.ok = false; o.pesan = 'Diagnosa/tindakan kosong'; }
        else {
          var g = str(r.gigi).split(/[,\s]+/).filter(String);
          if (g.some(function (v) { return !/^[1-8][1-8]$/.test(v); })) { o.ok = false; o.pesan = 'Nomor gigi tidak valid'; }
        }
        if (x) o.pasien = x.nama + ' (' + x.no_rm + ')';
        if (o.ok) {
          var d = dByNama[kecil(r.dokter)];
          baru.push({
            id: id('RM'), pasien_id: x.id, jenis: 'Riwayat Lama', tgl_tindakan: tgl, tgl_input: env().nowStr(), dokter_id: d ? d.id : '', dokter_nama_tertulis: d ? '' : str(r.dokter),
            keluhan: '', diagnosa: str(r.diagnosa), tindakan: str(r.tindakan), tindakan_kode: '', gigi: str(r.gigi).split(/[,\s]+/).filter(String).join(','),
            catatan: str(r.catatan), sumber: str(r.sumber) || 'Excel', lampiran: '[]', jadwal_id: '', diinput_oleh: ctx.u.n + ' (impor)', diubah: env().nowStr()
          });
        }
        hasil.push(o);
      });
      if (simpan && baru.length) { db().insert('Rekam_Medis', baru); audit(ctx, 'IMPOR', 'Rekam_Medis', '', baru.length + ' riwayat lama'); }
      return { total: rows.length, valid: baru.length, gagal: hasil.filter(function (h) { return !h.ok; }).length, tersimpan: simpan ? baru.length : 0, hasil: hasil };
    }
  });

  /* =====================================================================
   * BERKAS (Drive) — unggah tidak memakai lock (bukan tulis Sheets)
   * ===================================================================== */
  var JENIS_BERKAS = {
    pasien: ['owner', 'dokter', 'perawat'], riwayat_lama: ['owner', 'dokter', 'perawat', 'admin'],
    logo: ['owner'], dokter: ['owner', 'dokter'], pegawai: ['owner', 'perawat', 'admin']
  };
  aksi('berkas.unggah', {
    tulis: true, tanpaKunci: true, fn: function (ctx, p) {
      var jenis = str(p.jenis), roles = JENIS_BERKAS[jenis];
      if (!roles) throw galat('VALIDATION', 'Jenis berkas tidak dikenal.');
      wajibPeran(ctx.u, roles);
      var mime = str(p.mime), data = str(p.data);
      if (!/^(image\/(png|jpeg|webp|svg\+xml)|application\/pdf)$/.test(mime)) throw galat('VALIDATION', 'Format berkas harus JPG, PNG, WEBP, SVG, atau PDF.');
      if (data.length > 7 * 1024 * 1024) throw galat('VALIDATION', 'Berkas terlalu besar (maks. ±5 MB).');
      var ref = str(p.ref_id), label = '';
      if (jenis === 'pasien' || jenis === 'riwayat_lama') { var x = db().get('Pasien', ref); if (!x) throw galat('NOT_FOUND', 'Pasien tidak ditemukan.'); label = x.id + '_' + x.nama; }
      var publik = jenis === 'logo' || jenis === 'dokter' || jenis === 'pegawai';
      var f = env().drive.unggah({ jenis: jenis, folder: label, nama: str(p.nama) || ('berkas_' + env().today()), mime: mime, data: data, publik: publik });
      return { id: f.id, nama: f.nama, mime: mime, url: publik ? f.url : '', jenis: jenis };
    }
  });
  aksi('berkas.ambil', {
    roles: ['owner', 'dokter', 'perawat', 'admin'], fn: function (ctx, p) {
      return env().drive.ambil(str(p.id));   // adaptor memastikan berkas berada di folder MDCMS
    }
  });

  /* =====================================================================
   * JADWAL & ANTREAN — PRD F3
   * ===================================================================== */
  function ringkasJadwal(j, pMap, dMap) {
    var x = pMap[j.pasien_id] || {}, d = dMap[j.dokter_id] || {};
    return {
      id: j.id, pasien_id: j.pasien_id, pasien: x.nama || '(pasien terhapus)', no_rm: x.no_rm || '', wa: x.wa || '', alergi: x.alergi || '',
      dokter_id: j.dokter_id, dokter: namaDokter(d), dokter_foto: d.foto || '', dokter_warna: d.warna || '#4E7A93',
      tanggal: j.tanggal, jam: j.jam, durasi: num(j.durasi) || 30, jenis: j.jenis, tindakan_id: j.tindakan_id, status: j.status, no_antrean: num(j.no_antrean), catatan: j.catatan
    };
  }
  aksi('jadwal.list', {
    fn: function (ctx, p) {
      var u = ctx.u, dari = str(p.tgl || p.dari) || env().today(), sampai = str(p.sampai) || dari;
      var pMap = {}; db().all('Pasien').forEach(function (x) { pMap[x.id] = x; });
      var dMap = {}; db().all('Dokter').forEach(function (d) { dMap[d.id] = d; });
      var items = db().all('Jadwal').filter(function (j) {
        if (j.tanggal < dari || j.tanggal > sampai) return false;
        if (u.r === 'dokter' && j.dokter_id !== u.f) return false;
        if (p.dokter_id && j.dokter_id !== p.dokter_id) return false;
        return true;
      }).sort(function (a, b) { return (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam) || num(a.no_antrean) - num(b.no_antrean); })
        .map(function (j) { return ringkasJadwal(j, pMap, dMap); });
      var hitung = {}; STATUS_JADWAL.forEach(function (s) { hitung[s] = 0; }); items.forEach(function (j) { hitung[j.status]++; });
      return { dari: dari, sampai: sampai, items: items, hitung: hitung };
    }
  });

  aksi('jadwal.simpan', {
    roles: ['owner', 'admin'], tulis: true, fn: function (ctx, p) {
      var d = p.data || p, f = {};
      var pasien = db().get('Pasien', str(d.pasien_id)); if (!pasien) f.pasien_id = 'Pilih pasien';
      var dok = db().get('Dokter', str(d.dokter_id)); if (!dok || dok.status !== 'Aktif') f.dokter_id = 'Pilih dokter aktif';
      var tgl = str(d.tanggal), jam = str(d.jam), durasi = num(d.durasi) || 30;
      if (!validTanggal(tgl)) f.tanggal = 'Tanggal tidak valid';
      if (!validJam(jam)) f.jam = 'Jam tidak valid (HH:MM)';
      if (durasi < 5 || durasi > 480) f.durasi = 'Durasi 5–480 menit';
      if (!str(d.jenis)) f.jenis = 'Pilih jenis kunjungan';
      var lamaId = str(d.id);
      if (!lamaId && validTanggal(tgl) && tgl < env().today()) f.tanggal = 'Tidak bisa membuat jadwal di tanggal lampau';
      if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
      // Cegah double booking: dokter sama, rentang waktu beririsan
      var mulai = menit(jam), selesai = mulai + durasi;
      var semua = db().all('Jadwal');
      var bentrok = semua.filter(function (j) {
        if (j.id === lamaId || j.dokter_id !== dok.id || j.tanggal !== tgl || j.status === 'Batal' || j.status === 'Selesai') return false;
        var m = menit(j.jam), s = m + (num(j.durasi) || 30);
        return mulai < s && m < selesai;
      })[0];
      if (bentrok) {
        var px = db().get('Pasien', bentrok.pasien_id) || {};
        throw galat('BENTROK', namaDokter(dok) + ' sudah ada jadwal ' + bentrok.jam + ' (' + (px.nama || '-') + ') di jam tersebut.', { jam: 'Bentrok dengan jadwal ' + bentrok.jam });
      }
      var bentrokPasien = semua.filter(function (j) { return j.id !== lamaId && j.pasien_id === pasien.id && j.tanggal === tgl && j.jam === jam && j.status !== 'Batal'; })[0];
      if (bentrokPasien) throw galat('BENTROK', 'Pasien ini sudah punya jadwal di jam yang sama.', { jam: 'Pasien sudah terjadwal' });
      var row = { pasien_id: pasien.id, dokter_id: dok.id, tanggal: tgl, jam: jam, durasi: durasi, jenis: str(d.jenis), tindakan_id: str(d.tindakan_id), catatan: str(d.catatan), diubah: env().nowStr() };
      if (lamaId) {
        var lama = db().get('Jadwal', lamaId); if (!lama) throw galat('NOT_FOUND', 'Jadwal tidak ditemukan.');
        if (lama.tanggal !== tgl) row.no_antrean = nomorAntrean(semua, tgl);
        db().update('Jadwal', lamaId, row);
        audit(ctx, 'UBAH', 'Jadwal', lamaId, pasien.nama + ' ' + tgl + ' ' + jam);
        return { id: lamaId };
      }
      row.id = id('JDW'); row.status = 'Terjadwal'; row.no_antrean = nomorAntrean(semua, tgl); row.dibuat_oleh = ctx.u.n;
      db().insert('Jadwal', [row]);
      audit(ctx, 'TAMBAH', 'Jadwal', row.id, pasien.nama + ' ' + tgl + ' ' + jam + ' ' + namaDokter(dok));
      return { id: row.id, no_antrean: row.no_antrean };
    }
  });
  function nomorAntrean(semua, tgl) { var m = 0; semua.forEach(function (j) { if (j.tanggal === tgl && num(j.no_antrean) > m) m = num(j.no_antrean); }); return m + 1; }

  aksi('jadwal.status', {
    tulis: true, fn: function (ctx, p) {
      var u = ctx.u, j = db().get('Jadwal', str(p.id)), s = str(p.status);
      if (!j) throw galat('NOT_FOUND', 'Jadwal tidak ditemukan.');
      if (STATUS_JADWAL.indexOf(s) < 0) throw galat('VALIDATION', 'Status tidak dikenal.');
      if (u.r === 'dokter' && j.dokter_id !== u.f) throw galat('FORBIDDEN', 'Dokter hanya dapat mengubah status jadwal sendiri.');
      if (s === 'Batal' && ['owner', 'admin'].indexOf(u.r) < 0) throw galat('FORBIDDEN', 'Pembatalan dilakukan oleh Admin/Owner.');
      db().update('Jadwal', j.id, { status: s, diubah: env().nowStr() });
      audit(ctx, 'STATUS', 'Jadwal', j.id, j.status + ' → ' + s);
      return { id: j.id, status: s };
    }
  });

  /* =====================================================================
   * MASTER DATA — PRD F11
   * ===================================================================== */
  var TAB_MASTER = { tindakan: 'Master_Tindakan', kategori: 'Master_Kategori', paket: 'Master_Paket_Ortho', lain: 'Master_Lain' };
  CC.GRUP_LAIN = {
    jenis_kunjungan: 'Jenis Kunjungan', sumber_data: 'Sumber Data Riwayat Lama', metode_bayar: 'Metode Pembayaran',
    kategori_pengeluaran: 'Kategori Pengeluaran', satuan: 'Satuan Barang', kategori_inventaris: 'Kategori Inventaris', jabatan: 'Jabatan Pegawai'
  };
  function pemakaianMaster() {
    var pakai = {};
    db().all('Rekam_Medis').forEach(function (r) { str(r.tindakan_kode).split(',').forEach(function (k) { if (k) pakai[k] = 1; }); pakai['lain:sumber_data:' + kecil(r.sumber)] = 1; });
    db().all('Jadwal').forEach(function (j) { if (j.tindakan_id) pakai[j.tindakan_id] = 1; pakai['lain:jenis_kunjungan:' + kecil(j.jenis)] = 1; });
    db().all('Master_Tindakan').forEach(function (t) { if (t.kategori_id) pakai[t.kategori_id] = 1; });
    db().all('Rencana_Perawatan').forEach(function (r) { if (r.paket_id) pakai[r.paket_id] = 1; });
    db().all('Pegawai').forEach(function (g) { pakai['lain:jabatan:' + kecil(g.jabatan)] = 1; });
    return pakai;
  }
  function dipakai(pakai, tabel, r) { return tabel === 'lain' ? !!pakai['lain:' + r.grup + ':' + kecil(r.nama)] : !!pakai[r.id]; }

  aksi('master.list', {
    fn: function () {
      var pakai = pemakaianMaster(), o = {};
      Object.keys(TAB_MASTER).forEach(function (t) {
        o[t] = db().all(TAB_MASTER[t]).map(function (r) { var x = pilih(r, CC.SKEMA[TAB_MASTER[t]]); x.aktif = aktif(r); x.dipakai = dipakai(pakai, t, r); return x; });
      });
      o.kategori.sort(function (a, b) { return num(a.urutan) - num(b.urutan); });
      o.lain.sort(function (a, b) { return a.grup.localeCompare(b.grup) || num(a.urutan) - num(b.urutan); });
      o.grup_lain = CC.GRUP_LAIN;
      return o;
    }
  });

  aksi('master.simpan', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tabel = str(p.tabel), tab = TAB_MASTER[tabel], d = p.data || {}, f = {};
      if (!tab) throw galat('VALIDATION', 'Tabel master tidak dikenal.');
      var nama = str(d.nama); if (!nama) f.nama = 'Nama wajib diisi';
      var semua = db().all(tab), lamaId = str(d.id);
      var kembar = semua.filter(function (r) {
        if (r.id === lamaId || kecil(r.nama) !== kecil(nama)) return false;
        if (tabel === 'tindakan') return r.kategori_id === str(d.kategori_id);
        if (tabel === 'lain') return r.grup === str(d.grup);
        return true;
      })[0];
      if (kembar) f.nama = 'Nama sudah ada' + (tabel === 'tindakan' ? ' di kategori ini' : '');
      var row = { nama: nama };
      if (tabel === 'tindakan') {
        if (!db().get('Master_Kategori', str(d.kategori_id))) f.kategori_id = 'Pilih kategori';
        if (num(d.tarif) < 0) f.tarif = 'Tarif tidak boleh negatif';
        if (num(d.durasi) < 0) f.durasi = 'Durasi tidak boleh negatif';
        row.kategori_id = str(d.kategori_id); row.tarif = num(d.tarif); row.durasi = num(d.durasi) || 30; row.bahan = typeof d.bahan === 'object' ? JSON.stringify(d.bahan) : str(d.bahan);
        row.diubah_oleh = ctx.u.n;
      } else if (tabel === 'kategori') {
        row.warna = /^#[0-9a-fA-F]{6}$/.test(str(d.warna)) ? str(d.warna) : '#4E7A93'; row.urutan = num(d.urutan) || semua.length + 1;
      } else if (tabel === 'paket') {
        ['harga', 'dp', 'tenor', 'interval_kontrol'].forEach(function (k) { if (num(d[k]) < 0) f[k] = 'Tidak boleh negatif'; row[k] = num(d[k]); });
        if (row.dp > row.harga) f.dp = 'DP melebihi harga total';
        if (!row.tenor) f.tenor = 'Tenor minimal 1 bulan';
      } else if (tabel === 'lain') {
        if (!CC.GRUP_LAIN[str(d.grup)]) f.grup = 'Grup tidak dikenal';
        row.grup = str(d.grup); row.urutan = num(d.urutan) || semua.filter(function (r) { return r.grup === row.grup; }).length + 1;
      }
      if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
      row.diubah = env().nowStr();
      var peringatan = '';
      if (lamaId) {
        var lama = db().get(tab, lamaId); if (!lama) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
        if (tabel === 'lain') delete row.diubah;
        if (tabel === 'paket' && db().all('Rencana_Perawatan').some(function (r) { return r.paket_id === lamaId && r.status === 'Berjalan'; })) peringatan = 'Paket ini dipakai cicilan yang masih berjalan. Perubahan hanya berlaku untuk paket baru.';
        db().update(tab, lamaId, row);
        audit(ctx, 'UBAH', tab, lamaId, nama + (tabel === 'tindakan' ? ' tarif ' + row.tarif : ''));
        return { id: lamaId, peringatan: peringatan };
      }
      row.id = id({ tindakan: 'TDK', kategori: 'KAT', paket: 'PKT', lain: 'LST' }[tabel]); row.aktif = 'Ya';
      if (tabel === 'lain') delete row.diubah;
      db().insert(tab, [row]);
      audit(ctx, 'TAMBAH', tab, row.id, nama);
      return { id: row.id };
    }
  });

  aksi('master.status', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tab = TAB_MASTER[str(p.tabel)]; if (!tab) throw galat('VALIDATION', 'Tabel master tidak dikenal.');
      var r = db().get(tab, str(p.id)); if (!r) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
      db().update(tab, r.id, { aktif: p.aktif ? 'Ya' : 'Tidak' });
      audit(ctx, p.aktif ? 'AKTIFKAN' : 'NONAKTIFKAN', tab, r.id, r.nama);
      return { id: r.id, aktif: !!p.aktif };
    }
  });

  aksi('master.hapus', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tabel = str(p.tabel), tab = TAB_MASTER[tabel]; if (!tab) throw galat('VALIDATION', 'Tabel master tidak dikenal.');
      var r = db().get(tab, str(p.id)); if (!r) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
      if (dipakai(pemakaianMaster(), tabel, r)) {
        db().update(tab, r.id, { aktif: 'Tidak' });
        audit(ctx, 'NONAKTIFKAN', tab, r.id, r.nama + ' (sudah dipakai, tidak dihapus)');
        return { hasil: 'nonaktif', pesan: '"' + r.nama + '" sudah pernah dipakai, jadi dinonaktifkan (riwayat tetap utuh).' };
      }
      db().remove(tab, r.id);
      audit(ctx, 'HAPUS', tab, r.id, r.nama);
      return { hasil: 'permanen', pesan: '"' + r.nama + '" dihapus permanen.' };
    }
  });

  /* =====================================================================
   * TIM KLINIK: DOKTER & PEGAWAI — PRD F13
   * ===================================================================== */
  function akunUntuk(pid) { var a = pid ? db().get('Pengguna', pid) : null; return a ? { id: a.id, username: a.username, peran: a.peran, aktif: aktif(a), wajib_ganti: ya(a.wajib_ganti), login_terakhir: a.login_terakhir } : null; }
  aksi('tim.list', {
    fn: function (ctx) {
      var u = ctx.u, owner = u.r === 'owner';
      var dok = db().all('Dokter').filter(function (d) { return owner || d.status === 'Aktif' || d.id === u.f; }).map(function (d) {
        var o = pilih(d, CC.SKEMA.Dokter); o.jadwal_praktik = json(d.jadwal_praktik, {}); o.nama_lengkap = namaDokter(d); o.akun = owner ? akunUntuk(d.pengguna_id) : null; if (!owner) { delete o.pengguna_id; } return o;
      });
      var peg = (owner || u.r === 'admin' || u.r === 'perawat') ? db().all('Pegawai').filter(function (g) { return owner || g.status === 'Aktif'; }).map(function (g) {
        var o = pilih(g, CC.SKEMA.Pegawai); o.akun = owner ? akunUntuk(g.pengguna_id) : null; if (!owner) delete o.pengguna_id; return o;
      }) : [];
      var akunLepas = owner ? db().all('Pengguna').filter(function (a) { return !a.ref_id; }).map(function (a) { var o = akunUntuk(a.id); o.nama = a.nama; return o; }) : [];
      return { dokter: dok, pegawai: peg, akun_lain: akunLepas, bisa_kelola: owner };
    }
  });

  function buatAkun(ctx, akun, nama, refTipe, refId) {
    var username = kecil(akun.username).replace(/\s+/g, '');
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw galat('VALIDATION', 'Username 3–30 karakter (huruf kecil, angka, titik, minus).', { username: 'Format username tidak valid' });
    if (db().all('Pengguna').some(function (a) { return kecil(a.username) === username; }) || username === kecil(env().prop('EMERGENCY_USER'))) throw galat('VALIDATION', 'Username sudah dipakai.', { username: 'Sudah dipakai' });
    var peran = PERAN.indexOf(akun.peran) >= 0 ? akun.peran : (refTipe === 'dokter' ? 'dokter' : 'admin');
    cekSandiKuat(akun.sandi);
    var salt = env().uuid(), pid = id('USR');
    db().insert('Pengguna', [{ id: pid, nama: nama, peran: peran, username: username, hash: env().hashPass(str(akun.sandi), salt), salt: salt, aktif: 'Ya', wajib_ganti: 'Ya', ref_tipe: refTipe, ref_id: refId, login_terakhir: '', dibuat: env().nowStr() }]);
    audit(ctx, 'TAMBAH_AKUN', 'Pengguna', pid, username + ' (' + peran + ')');
    return pid;
  }

  aksi('tim.simpan', {
    tulis: true, fn: function (ctx, p) {
      var u = ctx.u, tipe = p.tipe === 'dokter' ? 'dokter' : 'pegawai', tab = tipe === 'dokter' ? 'Dokter' : 'Pegawai', d = p.data || {}, f = {};
      var lamaId = str(d.id), owner = u.r === 'owner';
      if (!owner) {   // ubah profil sendiri saja (PRD §3)
        var milik = lamaId && lamaId === u.f && ((tipe === 'dokter' && u.r === 'dokter') || (tipe === 'pegawai' && (u.r === 'perawat' || u.r === 'admin')));
        if (!milik) throw galat('FORBIDDEN', 'Anda hanya dapat mengubah profil sendiri.');
      }
      var nama = str(d.nama); if (!nama) f.nama = 'Nama wajib diisi';
      var wa = normWA(d.wa); if (wa === null) f.wa = 'Format WhatsApp tidak valid';
      if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
      var row;
      if (tipe === 'dokter') {
        var jp = d.jadwal_praktik && typeof d.jadwal_praktik === 'object' ? d.jadwal_praktik : json(d.jadwal_praktik, {});
        var jpBersih = {}; HARI.forEach(function (h) { if (str(jp[h])) jpBersih[h] = str(jp[h]).slice(0, 40); });
        row = { nama: nama, gelar: str(d.gelar) || 'drg.', spesialisasi: str(d.spesialisasi), sip: str(d.sip), wa: wa || '', foto: str(d.foto), jadwal_praktik: JSON.stringify(jpBersih), warna: /^#[0-9a-fA-F]{6}$/.test(str(d.warna)) ? d.warna : '#4E7A93', diubah: env().nowStr() };
        if (!owner) row = pilih(row, ['wa', 'foto', 'spesialisasi', 'jadwal_praktik', 'diubah']);
      } else {
        row = { nama: nama, jabatan: str(d.jabatan) || 'Lainnya', wa: wa || '', foto: str(d.foto), tgl_gabung: validTanggal(str(d.tgl_gabung)) ? d.tgl_gabung : '', diubah: env().nowStr() };
        if (!owner) row = pilih(row, ['wa', 'foto', 'diubah']);
      }
      if (lamaId) {
        var lama = db().get(tab, lamaId); if (!lama) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
        db().update(tab, lamaId, row);
        if (owner && lama.pengguna_id && row.nama) db().update('Pengguna', lama.pengguna_id, { nama: (tipe === 'dokter' ? row.gelar + ' ' : '') + row.nama });
        if (owner && !lama.pengguna_id && p.akun && p.akun.username) {
          var pid0 = buatAkun(ctx, p.akun, (tipe === 'dokter' ? row.gelar + ' ' : '') + nama, tipe, lamaId);
          db().update(tab, lamaId, { pengguna_id: pid0 });
        }
        audit(ctx, 'UBAH', tab, lamaId, nama);
        return { id: lamaId };
      }
      if (!owner) throw galat('FORBIDDEN', 'Hanya Owner yang dapat menambah anggota tim.');
      row.id = id(tipe === 'dokter' ? 'DOK' : 'PEG'); row.status = 'Aktif'; row.dibuat = env().nowStr(); row.pengguna_id = '';
      if (p.akun && p.akun.username) row.pengguna_id = buatAkun(ctx, p.akun, (tipe === 'dokter' ? row.gelar + ' ' : '') + nama, tipe, row.id);
      db().insert(tab, [row]);
      audit(ctx, 'TAMBAH', tab, row.id, nama);
      return { id: row.id };
    }
  });

  function punyaRiwayat(tipe, r) {
    if (tipe === 'dokter') {
      if (db().all('Rekam_Medis').some(function (x) { return x.dokter_id === r.id; })) return true;
      if (db().all('Jadwal').some(function (x) { return x.dokter_id === r.id; })) return true;
    }
    if (r.pengguna_id) {
      var a = db().get('Pengguna', r.pengguna_id);
      if (a && a.login_terakhir) return true;
      var nm = a ? kecil(a.nama) : '';
      if (nm && db().all('Audit_Log').some(function (l) { return kecil(l.pengguna).indexOf(nm + ' (') === 0; })) return true;
    }
    return false;
  }
  aksi('tim.hapus', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tipe = p.tipe === 'dokter' ? 'dokter' : 'pegawai', tab = tipe === 'dokter' ? 'Dokter' : 'Pegawai';
      var r = db().get(tab, str(p.id)); if (!r) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
      if (kecil(p.konfirmasi) !== kecil(r.nama)) throw galat('VALIDATION', 'Ketik nama persis untuk konfirmasi.', { konfirmasi: 'Nama tidak cocok' });
      if (tipe === 'dokter') {
        var today = env().today();
        var mendatang = db().all('Jadwal').filter(function (j) { return j.dokter_id === r.id && j.tanggal >= today && (j.status === 'Terjadwal' || j.status === 'Hadir'); });
        if (mendatang.length) throw galat('KONFLIK', namaDokter(r) + ' masih punya ' + mendatang.length + ' jadwal mendatang. Pindahkan atau batalkan dulu.', { jadwal: mendatang.length });
      }
      var akun = r.pengguna_id ? db().get('Pengguna', r.pengguna_id) : null;
      if (punyaRiwayat(tipe, r)) {
        db().update(tab, r.id, { status: 'Diarsipkan', diubah: env().nowStr() });
        if (akun) { db().update('Pengguna', akun.id, { aktif: 'Tidak' }); cabutSesi(akun.id); }
        audit(ctx, 'ARSIPKAN', tab, r.id, r.nama);
        return { hasil: 'arsip', pesan: r.nama + ' sudah punya riwayat, jadi diarsipkan. Namanya tetap tampil di data lama dan akun login dinonaktifkan.' };
      }
      db().remove(tab, r.id);
      if (akun) { db().remove('Pengguna', akun.id); cabutSesi(akun.id); }
      audit(ctx, 'HAPUS', tab, r.id, r.nama);
      return { hasil: 'permanen', pesan: r.nama + ' dihapus permanen.' };
    }
  });

  aksi('tim.pulihkan', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tab = p.tipe === 'dokter' ? 'Dokter' : 'Pegawai', r = db().get(tab, str(p.id)); if (!r) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
      db().update(tab, r.id, { status: 'Aktif', diubah: env().nowStr() });
      if (r.pengguna_id && db().get('Pengguna', r.pengguna_id)) db().update('Pengguna', r.pengguna_id, { aktif: 'Ya' });
      audit(ctx, 'PULIHKAN', tab, r.id, r.nama);
      return { id: r.id };
    }
  });
  aksi('tim.nonaktif', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var tab = p.tipe === 'dokter' ? 'Dokter' : 'Pegawai', r = db().get(tab, str(p.id)); if (!r) throw galat('NOT_FOUND', 'Data tidak ditemukan.');
      var status = p.aktif ? 'Aktif' : 'Nonaktif';
      db().update(tab, r.id, { status: status, diubah: env().nowStr() });
      if (r.pengguna_id && db().get('Pengguna', r.pengguna_id)) { db().update('Pengguna', r.pengguna_id, { aktif: p.aktif ? 'Ya' : 'Tidak' }); if (!p.aktif) cabutSesi(r.pengguna_id); }
      audit(ctx, status.toUpperCase(), tab, r.id, r.nama);
      return { id: r.id, status: status };
    }
  });

  aksi('akun.reset', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var a = db().get('Pengguna', str(p.id)); if (!a) throw galat('NOT_FOUND', 'Akun tidak ditemukan.');
      var sandi = env().sandiAcak(10), salt = env().uuid();
      db().update('Pengguna', a.id, { hash: env().hashPass(sandi, salt), salt: salt, wajib_ganti: 'Ya', aktif: 'Ya' });
      cabutSesi(a.id);
      audit(ctx, 'RESET_SANDI', 'Pengguna', a.id, a.username);
      return { username: a.username, sandi_sementara: sandi };
    }
  });
  aksi('akun.simpan', {        // akun tanpa dokter/pegawai (mis. Owner kedua)
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var nama = str(p.nama); if (!nama) throw galat('VALIDATION', 'Nama wajib diisi.', { nama: 'Wajib' });
      return { id: buatAkun(ctx, { username: p.username, peran: p.peran, sandi: p.sandi }, nama, '', '') };
    }
  });
  aksi('akun.status', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var a = db().get('Pengguna', str(p.id)); if (!a) throw galat('NOT_FOUND', 'Akun tidak ditemukan.');
      if (a.id === ctx.u.u) throw galat('VALIDATION', 'Tidak bisa menonaktifkan akun sendiri.');
      if (!p.aktif && a.peran === 'owner' && db().all('Pengguna').filter(function (x) { return x.peran === 'owner' && aktif(x); }).length <= 1) throw galat('VALIDATION', 'Minimal harus ada satu Owner aktif.');
      db().update('Pengguna', a.id, { aktif: p.aktif ? 'Ya' : 'Tidak' });
      if (!p.aktif) cabutSesi(a.id);
      audit(ctx, p.aktif ? 'AKTIFKAN_AKUN' : 'NONAKTIFKAN_AKUN', 'Pengguna', a.id, a.username);
      return { id: a.id };
    }
  });

  /* =====================================================================
   * PROFIL KLINIK, PENGATURAN, AUDIT — PRD F10 & F12
   * ===================================================================== */
  aksi('klinik.get', {
    roles: ['owner'], fn: function () {
      var s = pengaturan();
      return { pengaturan: s, wa_token_ada: !!env().prop('FONNTE_TOKEN'), wa_token_samar: env().samarkan(env().prop('FONNTE_TOKEN')) };
    }
  });
  aksi('klinik.simpan', {
    roles: ['owner'], tulis: true, fn: function (ctx, p) {
      var d = p.data || {}, f = {}, kv = {};
      if ('nama_klinik' in d) { if (!str(d.nama_klinik)) f.nama_klinik = 'Nama klinik wajib diisi'; kv.nama_klinik = str(d.nama_klinik).slice(0, 60); }
      if ('warna_aksen' in d) { if (!/^#[0-9a-fA-F]{6}$/.test(str(d.warna_aksen))) f.warna_aksen = 'Warna tidak valid'; kv.warna_aksen = str(d.warna_aksen); }
      if ('email' in d && str(d.email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(d.email))) f.email = 'Email tidak valid';
      if ('mode_wa' in d && ['semi', 'otomatis'].indexOf(d.mode_wa) < 0) f.mode_wa = 'Mode tidak dikenal';
      if ('ambang_stok' in d && num(d.ambang_stok) < 0) f.ambang_stok = 'Tidak boleh negatif';
      if (Object.keys(f).length) throw galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
      ['tagline', 'logo', 'alamat', 'telepon', 'email', 'jam_operasional', 'mode_wa', 'ambang_stok', 'poli'].forEach(function (k) { if (k in d) kv[k] = str(d[k]).slice(0, 300); });
      setPengaturan(kv);
      audit(ctx, 'UBAH', 'Pengaturan', '', Object.keys(kv).join(', '));
      return { ok: true };
    }
  });
  aksi('audit.list', {
    roles: ['owner'], fn: function (ctx, p) {
      var q = kecil(p.q), per = 50, hal = Math.max(num(p.hal) || 1, 1);
      var list = db().all('Audit_Log').filter(function (l) { return !q || kecil([l.pengguna, l.aksi, l.sheet, l.ringkas].join(' ')).indexOf(q) >= 0; }).reverse();
      return { total: list.length, hal: hal, items: list.slice((hal - 1) * per, hal * per) };
    }
  });

  /* Modul Fase 2–4: penanda agar frontend menampilkan status rencana */
  aksi('modul.status', { fn: function () { return { fase_aktif: 1, berikutnya: ['Kasir & Tagihan', 'Cicilan', 'Kwitansi PDF ber-QR', 'Pengingat WhatsApp', 'Inventaris', 'Laporan & ekspor'] }; } });

  /* =====================================================================
   * DATA AWAL (dipakai setup GAS & mode demo)
   * ===================================================================== */
  CC.dataAwal = function () {
    var kat = [
      ['KAT-UMUM', 'Umum', '#4E7A93'], ['KAT-ORTHO', 'Ortho', '#2F5DA8'], ['KAT-KONS', 'Konservasi', '#3E8E6E'],
      ['KAT-BEDAH', 'Bedah', '#D9825B'], ['KAT-PERIO', 'Periodonsia', '#5FAE8F'], ['KAT-ESTETIK', 'Estetik', '#E9B949']
    ].map(function (k, i) { return { id: k[0], nama: k[1], warna: k[2], urutan: i + 1, aktif: 'Ya', diubah: '' }; });
    var tdk = [
      ['TDK-KONSUL', 'Konsultasi & pemeriksaan', 'KAT-UMUM', 100000, 15], ['TDK-SCALING', 'Scaling & polishing', 'KAT-PERIO', 350000, 45],
      ['TDK-TAMBAL', 'Tambal komposit', 'KAT-KONS', 400000, 45], ['TDK-PSA', 'Perawatan saluran akar', 'KAT-KONS', 1200000, 60],
      ['TDK-CABUT', 'Cabut gigi', 'KAT-BEDAH', 300000, 30], ['TDK-ODONTEK', 'Odontektomi (gigi bungsu)', 'KAT-BEDAH', 2500000, 90],
      ['TDK-BEHEL', 'Pemasangan behel', 'KAT-ORTHO', 1500000, 90], ['TDK-KONTROL', 'Kontrol behel', 'KAT-ORTHO', 250000, 30],
      ['TDK-BLEACH', 'Bleaching', 'KAT-ESTETIK', 2000000, 60], ['TDK-VENEER', 'Veneer komposit (per gigi)', 'KAT-ESTETIK', 750000, 45]
    ].map(function (t) { return { id: t[0], nama: t[1], kategori_id: t[2], tarif: t[3], durasi: t[4], bahan: '', aktif: 'Ya', diubah_oleh: 'setup', diubah: '' }; });
    var paket = [
      ['PKT-METAL', 'Behel Metal', 6000000, 1500000, 12, 4], ['PKT-ESTETIK', 'Behel Estetik (keramik)', 9000000, 2500000, 12, 4], ['PKT-ALIGNER', 'Clear Aligner', 25000000, 7500000, 18, 6]
    ].map(function (k) { return { id: k[0], nama: k[1], harga: k[2], dp: k[3], tenor: k[4], interval_kontrol: k[5], aktif: 'Ya', diubah: '' }; });
    var lain = [], n = 0;
    var tambahLain = function (grup, arr) { arr.forEach(function (nm, i) { lain.push({ id: 'LST-' + (++n), grup: grup, nama: nm, urutan: i + 1, aktif: 'Ya' }); }); };
    tambahLain('jenis_kunjungan', ['Konsultasi', 'Kontrol', 'Tindakan', 'Scaling', 'Ortho', 'Cabut']);
    tambahLain('sumber_data', ['Kartu kertas', 'Buku register', 'Sistem lama', 'Excel']);
    tambahLain('metode_bayar', ['Tunai', 'Transfer', 'QRIS']);
    tambahLain('kategori_pengeluaran', ['Bahan', 'Operasional', 'Gaji']);
    tambahLain('satuan', ['pcs', 'box', 'botol', 'tube', 'pak']);
    tambahLain('kategori_inventaris', ['Alat', 'Bahan habis pakai']);
    tambahLain('jabatan', ['Perawat', 'Admin', 'Resepsionis', 'Kasir', 'Lainnya']);
    var set = Object.keys(DEFAULT_SET).map(function (k) { return { id: k, nilai: DEFAULT_SET[k], keterangan: '' }; });
    var tpl = [
      ['h1', 'Halo {nama}, mengingatkan jadwal Anda di {nama_klinik} besok {tanggal} pukul {jam} dengan {dokter}. Balas YA untuk konfirmasi.'],
      ['kontrol', 'Halo {nama}, sudah waktunya kontrol rutin di {nama_klinik}. Silakan balas pesan ini untuk memilih jadwal.'],
      ['cicilan_h3', 'Halo {nama}, cicilan perawatan Rp{nominal} jatuh tempo {tanggal}. Terima kasih – {nama_klinik}'],
      ['cicilan_h0', 'Halo {nama}, hari ini jatuh tempo cicilan Rp{nominal}. Abaikan jika sudah membayar. – {nama_klinik}'],
      ['tunggakan', 'Halo {nama}, kami menginformasikan cicilan Rp{nominal} belum kami terima. Hubungi kami bila ada kendala. – {nama_klinik}']
    ].map(function (t) { return { id: 'TPL-' + t[0], jenis: t[0], isi: t[1] }; });
    return { Master_Kategori: kat, Master_Tindakan: tdk, Master_Paket_Ortho: paket, Master_Lain: lain, Pengaturan: set, Template_WA: tpl };
  };

})(CC);
