/* =====================================================================
 * MILLE DCMS — MODE DEMO (adaptor peramban untuk logika yang sama)
 * Dimuat HANYA bila config.js belum berisi URL Apps Script.
 * Data contoh tersimpan di localStorage peramban ini saja (fiktif).
 * Logika bisnis = js/logika.js (identik dengan backend/Logika.gs).
 * ===================================================================== */
(function (W) {
  'use strict';
  var KUNCI = 'mdcms_demo_v1', KFILE = 'mdcms_demo_berkas';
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
    var acak = (function () { var x = 7; return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; })();
    var pilih = function (a) { return a[Math.floor(acak() * a.length)]; };
    var today = hariIni(), now = sekarang();
    var hari = function (n) { return CC.waktu.tambahHari(today, n); };
    var dok = [
      { id: 'DOK-ANDI', nama: 'Andi Pratama', gelar: 'drg.', spesialisasi: 'Ortodonti', sip: '503/SIP-DG/2021', wa: '6281234500001', warna: '#2F5DA8', jadwal_praktik: JSON.stringify({ sen: '09:00-15:00', rab: '09:00-15:00', jum: '13:00-20:00', sab: '09:00-14:00' }), pengguna_id: 'USR-ANDI' },
      { id: 'DOK-SARI', nama: 'Sari Wulandari', gelar: 'drg.', spesialisasi: 'Dokter gigi umum', sip: '503/SIP-DG/2019', wa: '6281234500002', warna: '#3E8E6E', jadwal_praktik: JSON.stringify({ sen: '15:00-21:00', sel: '09:00-17:00', kam: '09:00-17:00', sab: '14:00-20:00' }), pengguna_id: 'USR-SARI' },
      { id: 'DOK-BAYU', nama: 'Bayu Nugroho', gelar: 'drg.', spesialisasi: 'Bedah mulut', sip: '503/SIP-DG/2023', wa: '6281234500003', warna: '#D9825B', jadwal_praktik: JSON.stringify({ sel: '16:00-21:00', kam: '16:00-21:00' }), pengguna_id: '' }
    ].map(function (d) { d.foto = ''; d.status = 'Aktif'; d.dibuat = now; d.diubah = now; return d; });
    var peg = [
      { id: 'PEG-RINA', nama: 'Rina Kartika', jabatan: 'Perawat', wa: '6281311110001', pengguna_id: 'USR-RINA' },
      { id: 'PEG-DEWI', nama: 'Dewi Lestari', jabatan: 'Resepsionis', wa: '6281311110002', pengguna_id: 'USR-DEWI' },
      { id: 'PEG-FAJAR', nama: 'Fajar Hidayat', jabatan: 'Kasir', wa: '6281311110003', pengguna_id: '' }
    ].map(function (g) { g.foto = ''; g.tgl_gabung = '2024-02-01'; g.status = 'Aktif'; g.dibuat = now; g.diubah = now; return g; });
    var user = function (id, nama, peran, username, refTipe, refId) { var salt = uuid(); return { id: id, nama: nama, peran: peran, username: username, salt: salt, hash: hashPass(SANDI[username], salt), aktif: 'Ya', wajib_ganti: '', ref_tipe: refTipe, ref_id: refId, login_terakhir: '', dibuat: now }; };
    S.t.Dokter = dok; S.t.Pegawai = peg;
    S.t.Pengguna = [user('USR-OWNER', 'Hj. Mila Rahmawati', 'owner', 'owner', '', ''), user('USR-ANDI', 'drg. Andi Pratama', 'dokter', 'drg.andi', 'dokter', 'DOK-ANDI'), user('USR-SARI', 'drg. Sari Wulandari', 'dokter', 'drg.sari', 'dokter', 'DOK-SARI'), user('USR-RINA', 'Rina Kartika', 'perawat', 'rina', 'pegawai', 'PEG-RINA'), user('USR-DEWI', 'Dewi Lestari', 'admin', 'dewi', 'pegawai', 'PEG-DEWI')];
    var depan = ['Siti', 'Budi', 'Ayu', 'Rizky', 'Nur', 'Dimas', 'Putri', 'Agus', 'Lina', 'Hendra', 'Maya', 'Yoga', 'Intan', 'Rahmat', 'Wulan', 'Fikri', 'Sinta', 'Bagus', 'Tari', 'Ilham', 'Citra', 'Eko', 'Nadia', 'Galih'];
    var belakang = ['Aminah', 'Santoso', 'Lestari', 'Saputra', 'Hasanah', 'Prasetyo', 'Rahayu', 'Setiawan', 'Marlina', 'Gunawan', 'Anggraini', 'Pratama', 'Permata', 'Hidayat', 'Sari', 'Ramadhan', 'Wijaya', 'Kurniawan'];
    var pasien = [];
    for (var i = 0; i < 64; i++) {
      var lama = i % 5 === 0, tglD = i < 50 ? CC.waktu.tambahHari(today, -Math.floor(acak() * 200) - 5) : CC.waktu.tambahHari(today, -Math.floor(acak() * 25));
      pasien.push({ id: 'PSN-D' + (1000 + i), no_rm: 'RM-' + ('00000' + (i + 1)).slice(-6), nama: pilih(depan) + ' ' + pilih(belakang), no_rm_lama: lama ? 'K-' + (300 + i * 7) : '', pasien_lama: lama ? 'Ya' : '', nik: '', tgl_lahir: (1965 + Math.floor(acak() * 50)) + '-' + ('0' + (1 + Math.floor(acak() * 12))).slice(-2) + '-' + ('0' + (1 + Math.floor(acak() * 27))).slice(-2), jk: acak() < .55 ? 'P' : 'L', wa: '62812' + String(30000000 + Math.floor(acak() * 6e7)), alamat: 'Jl. ' + pilih(['Merdeka', 'Sudirman', 'Diponegoro', 'Ahmad Yani', 'Gatot Subroto']) + ' No. ' + (1 + Math.floor(acak() * 120)) + ', Bandung', alergi: i % 9 === 0 ? pilih(['Penisilin', 'Lateks', 'Lidokain', 'Asma']) : '', tgl_daftar: tglD, optout_wa: i % 17 === 0 ? 'Ya' : '', dibuat_oleh: 'Dewi Lestari', diubah: now });
    }
    S.t.Pasien = pasien;
    // jadwal hari ini & besok
    var status = ['Selesai', 'Selesai', 'Menunggu Kasir', 'Sedang Tindakan', 'Hadir', 'Hadir', 'Terjadwal', 'Terjadwal', 'Terjadwal', 'Terjadwal', 'Terjadwal', 'Terjadwal'];
    var jamH = ['09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:30', '19:30'];
    var jenis = ['Ortho', 'Scaling', 'Kontrol', 'Tindakan', 'Cabut', 'Konsultasi'];
    var tPer = { Ortho: 'TDK-KONTROL', Scaling: 'TDK-SCALING', Kontrol: 'TDK-KONSUL', Tindakan: 'TDK-TAMBAL', Cabut: 'TDK-CABUT', Konsultasi: 'TDK-KONSUL' };
    var jadwal = [];
    jamH.forEach(function (jm, k) { var jn = jenis[k % jenis.length]; jadwal.push({ id: 'JDW-H' + k, pasien_id: pasien[k * 3 + 1].id, dokter_id: k % 3 === 2 ? 'DOK-SARI' : (k % 4 === 3 ? 'DOK-BAYU' : 'DOK-ANDI'), tanggal: today, jam: jm, durasi: 30, jenis: jn, tindakan_id: tPer[jn], status: status[k], no_antrean: k + 1, catatan: jn === 'Ortho' ? 'Kontrol #' + (3 + k) + ' — ganti karet' : '', dibuat_oleh: 'Dewi Lestari', diubah: now }); });
    for (var b = 0; b < 6; b++) { var jn2 = pilih(jenis); jadwal.push({ id: 'JDW-B' + b, pasien_id: pasien[40 + b].id, dokter_id: b % 2 ? 'DOK-SARI' : 'DOK-ANDI', tanggal: hari(1), jam: jamH[b + 2], durasi: 30, jenis: jn2, tindakan_id: tPer[jn2], status: 'Terjadwal', no_antrean: b + 1, catatan: '', dibuat_oleh: 'Dewi Lestari', diubah: now }); }
    S.t.Jadwal = jadwal;
    // rekam medis 6 bulan + riwayat lama
    var rm = [], tdk = S.t.Master_Tindakan, diag = { 'TDK-KONSUL': 'Pemeriksaan rutin', 'TDK-SCALING': 'Kalkulus supragingiva', 'TDK-TAMBAL': 'Karies media', 'TDK-PSA': 'Pulpitis ireversibel', 'TDK-CABUT': 'Gangren radiks', 'TDK-ODONTEK': 'Impaksi M3', 'TDK-BEHEL': 'Maloklusi kelas I', 'TDK-KONTROL': 'Kontrol ortodonti', 'TDK-BLEACH': 'Diskolorasi', 'TDK-VENEER': 'Diastema' };
    var gigiAcak = function () { return String(pilih([1, 2, 3, 4])) + String(1 + Math.floor(acak() * 8)); };
    for (var r = 0; r < 180; r++) {
      var t = tdk[Math.floor(Math.pow(acak(), 1.6) * tdk.length)], d = pilih(['DOK-ANDI', 'DOK-SARI', 'DOK-BAYU']), tg = CC.waktu.tambahHari(today, -Math.floor(acak() * 175) - 1);
      rm.push({ id: 'RM-D' + r, pasien_id: pasien[Math.floor(acak() * pasien.length)].id, jenis: 'Baru', tgl_tindakan: tg, tgl_input: tg + ' 1' + Math.floor(acak() * 9) + ':00:00', dokter_id: d, dokter_nama_tertulis: '', keluhan: pilih(['Gigi ngilu', 'Gusi berdarah', 'Kontrol rutin', 'Gigi berlubang', 'Sakit saat mengunyah']), diagnosa: diag[t.id], tindakan: t.nama, tindakan_kode: t.id, gigi: gigiAcak(), catatan: '', sumber: 'Sistem', lampiran: '[]', jadwal_id: '', diinput_oleh: d === 'DOK-ANDI' ? 'drg. Andi Pratama' : 'drg. Sari Wulandari', diubah: tg });
    }
    pasien.filter(function (x) { return x.pasien_lama; }).forEach(function (x, k) {
      rm.push({ id: 'RM-L' + k, pasien_id: x.id, jenis: 'Riwayat Lama', tgl_tindakan: (2018 + k % 5) + '-' + ('0' + (1 + k % 12)).slice(-2), tgl_input: now, dokter_id: k % 2 ? 'DOK-SARI' : '', dokter_nama_tertulis: k % 2 ? '' : 'drg. Hartono (purna praktik)', keluhan: '', diagnosa: pilih(['Pulpitis', 'Karies profunda', 'Gingivitis']), tindakan: pilih(['Perawatan saluran akar', 'Tambal amalgam', 'Scaling']), tindakan_kode: '', gigi: gigiAcak(), catatan: 'Disalin dari kartu kertas', sumber: 'Kartu kertas', lampiran: '[]', jadwal_id: '', diinput_oleh: 'Rina Kartika', diubah: now });
    });
    S.t.Rekam_Medis = rm;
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
