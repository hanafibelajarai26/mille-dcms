/* =====================================================================
 * MILLE DCMS — SETUP, SINKRON SKEMA, MIGRASI, PEMELIHARAAN
 * Jalankan dari editor Apps Script (pilih fungsi → Run).
 * Semua fungsi di sini IDEMPOTEN: aman dijalankan berulang.
 * ===================================================================== */

/**
 * 1) JALANKAN PERTAMA KALI. Membuat folder Drive, spreadsheet database,
 *    semua tab + header, data master awal, akun Owner pertama, dan rahasia
 *    sesi. Bila sudah pernah dijalankan, hanya melengkapi yang kurang.
 */
function setupAppEnvironment() {
  var APP = 'MDCMS_Klinik';
  Logger.log('🚀 Memulai setup Mille DCMS...');
  // --- Folder Drive (PRD §4.2)
  var root = null;
  try { if (prop_('DRIVE_ROOT_FOLDER_ID')) root = DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')); } catch (e) { root = null; }
  if (!root) root = DriveApp.createFolder(APP);
  var sub = {
    FOLDER_PASIEN: 'Pasien', FOLDER_KWITANSI: 'Kwitansi', FOLDER_BUKTI_BAYAR: 'Bukti_Bayar', FOLDER_NOTA: 'Nota_Pengeluaran',
    FOLDER_BACKUP: 'Backup', FOLDER_BRANDING: 'Branding', FOLDER_FOTO_DOKTER: 'Foto_Dokter', FOLDER_FOTO_PEGAWAI: 'Foto_Pegawai'
  };
  var props = { DRIVE_ROOT_FOLDER_ID: root.getId() };
  Object.keys(sub).forEach(function (k) { props[k] = folderAnak_(root, sub[k]).getId(); });

  // --- Spreadsheet database
  var ss = null;
  try { if (prop_('SPREADSHEET_ID')) ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create('🗃️ Database — Mille DCMS');
    DriveApp.getFileById(ss.getId()).moveTo(root);
  }
  ss.setSpreadsheetTimeZone(TZ);
  props.SPREADSHEET_ID = ss.getId();
  PROPS.setProperties(props); _PROP = null; _SS = ss;

  var hasil = sinkronSkema_(ss);
  PROPS.setProperty('SKEMA_VERSI', APP_VERSION); _PROP = null;
  setupRahasia_();
  isiDataAwal_();
  var owner = buatOwnerPertama_();
  bersihkanCache();

  Logger.log('✅ Setup selesai.');
  Logger.log('   Spreadsheet : ' + ss.getUrl());
  Logger.log('   Folder Drive: ' + root.getUrl());
  Logger.log('   Tab dibuat  : ' + (hasil.tabBaru.join(', ') || '-') + ' | kolom ditambah: ' + hasil.kolomBaru);
  if (owner) {
    Logger.log('🔐 AKUN OWNER PERTAMA (catat sekarang — sandi hanya tampil sekali):');
    Logger.log('   Username : ' + owner.username);
    Logger.log('   Sandi    : ' + owner.sandi + '   (wajib diganti saat login pertama)');
  }
  Logger.log('➡️ Langkah berikut: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

/** Membuat tab yang belum ada & menambah kolom yang kurang (berbasis nama header). */
/** Revisi 2: jabatan Resepsionis & Kasir digabung menjadi Admin (aman diulang). */
function gabungJabatanAdmin_(ss) {
  var lama = /^(resepsionis|kasir|admin\/resepsionis)$/i;
  var peg = ss.getSheetByName('Pegawai');
  if (peg && peg.getLastRow() > 1) {
    var h = peg.getRange(1, 1, 1, peg.getLastColumn()).getValues()[0].map(String), c = h.indexOf('jabatan');
    if (c >= 0) {
      var rng = peg.getRange(2, c + 1, peg.getLastRow() - 1, 1), v = rng.getValues(), ubah = false;
      v.forEach(function (r) { if (lama.test(String(r[0]))) { r[0] = 'Admin'; ubah = true; } });
      if (ubah) rng.setValues(v);
    }
  }
  var ml = ss.getSheetByName('Master_Lain');
  if (ml && ml.getLastRow() > 1) {
    var hh = ml.getRange(1, 1, 1, ml.getLastColumn()).getValues()[0].map(String), g = hh.indexOf('grup'), n = hh.indexOf('nama'), a = hh.indexOf('aktif');
    if (g >= 0 && n >= 0 && a >= 0) {
      var all = ml.getRange(2, 1, ml.getLastRow() - 1, hh.length).getValues(), ub = false;
      all.forEach(function (r) { if (r[g] === 'jabatan' && lama.test(String(r[n])) && String(r[a]) !== 'Tidak') { r[a] = 'Tidak'; ub = true; } });
      if (ub) ml.getRange(2, 1, all.length, hh.length).setValues(all);
    }
  }
}

/* hanyaKurang = true: lewati tab yang sudah lengkap (dipakai pembaruan otomatis, cepat). */
function sinkronSkema_(ss, hanyaKurang) {
  var tabBaru = [], kolomBaru = 0;
  Object.keys(CC.SKEMA).forEach(function (nama) {
    var head = CC.SKEMA[nama], sh = ss.getSheetByName(nama);
    if (!sh) { sh = ss.insertSheet(nama); tabBaru.push(nama); }
    var lastCol = sh.getLastColumn();
    var ada = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    var kurang = head.filter(function (h) { return ada.indexOf(h) < 0; });
    if (kurang.length) { sh.getRange(1, ada.length + 1, 1, kurang.length).setValues([kurang]); kolomBaru += kurang.length; }
    if (hanyaKurang && !kurang.length) return;
    var total = ada.length + kurang.length;
    // Semua sel berformat teks: nol di depan (WA/NIK/No RM) & tanggal "YYYY-MM" tidak diubah Sheets
    sh.getRange(1, 1, sh.getMaxRows(), total).setNumberFormat('@');
    sh.getRange(1, 1, 1, total).setFontWeight('bold').setBackground('#1F5A73').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  });
  gabungJabatanAdmin_(ss);
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  return { tabBaru: tabBaru, kolomBaru: kolomBaru };
}

/** Sinkron skema saja (pakai setelah memperbarui kode ke versi baru). */
function sinkronSkema() { var r = sinkronSkema_(ss_()); PROPS.setProperty('SKEMA_VERSI', APP_VERSION); _PROP = null; bersihkanCache(); Logger.log('✅ Skema sinkron. Tab baru: ' + (r.tabBaru.join(', ') || '-') + ', kolom baru: ' + r.kolomBaru); }

/** Data master awal: upsert berdasarkan id, tidak menimpa data yang sudah ada. */
function isiDataAwal_() {
  pasangEnv_(); _DB = {};
  var awal = CC.dataAwal();
  Object.keys(awal).forEach(function (t) {
    var ada = {}; DB.all(t).forEach(function (r) { ada[r.id] = 1; });
    var baru = awal[t].filter(function (r) { return !ada[r.id]; });
    if (baru.length) DB.insert(t, baru);
  });
  flush_();
}

function setupRahasia_() {
  secret_();
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(16), salt = Utilities.getUuid();
    PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) }); _PROP = null;
    Logger.log('🔐 AKSES DARURAT (simpan di tempat aman — hanya tampil sekali):');
    Logger.log('   Username : darurat');
    Logger.log('   Sandi    : ' + sandi);
  }
}

function buatOwnerPertama_() {
  pasangEnv_(); _DB = {};
  if (DB.all('Pengguna').some(function (u) { return u.peran === 'owner'; })) return null;
  var sandi = sandiAcak_(12), salt = Utilities.getUuid();
  DB.insert('Pengguna', [{ id: 'USR-OWNER', nama: 'Owner Klinik', peran: 'owner', username: 'owner', hash: hashPass_(sandi, salt), salt: salt, aktif: 'Ya', wajib_ganti: 'Ya', ref_tipe: '', ref_id: '', login_terakhir: '', dibuat: CC.env.nowStr() }]);
  flush_();
  return { username: 'owner', sandi: sandi };
}

/* ---------------- Pemeliharaan keamanan ---------------- */
/** Membuat sandi akses darurat baru (lihat Log setelah dijalankan). */
function resetAksesDarurat() {
  var p = sandiAcak_(16), salt = Utilities.getUuid();
  PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt), REV___darurat: String(Date.now()) });
  Logger.log('🔐 Akses darurat baru: darurat / ' + p);
}
/** Mengakhiri SEMUA sesi login yang aktif (misal saat perangkat hilang). */
function rotasiSecretSesi() { PROPS.setProperty('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua pengguna harus login ulang.'); }
/** Reset sandi Owner bila lupa (sandi baru tampil di Log). */
function resetSandiOwner() {
  pasangEnv_(); _DB = {};
  var o = DB.all('Pengguna').filter(function (u) { return u.peran === 'owner'; })[0];
  if (!o) { Logger.log('Tidak ada akun owner. Jalankan setupAppEnvironment().'); return; }
  var s = sandiAcak_(12), salt = Utilities.getUuid();
  DB.update('Pengguna', o.id, { hash: hashPass_(s, salt), salt: salt, wajib_ganti: 'Ya', aktif: 'Ya' }); flush_();
  PROPS.setProperty('REV_' + o.id, String(Date.now()));
  Logger.log('🔐 Sandi owner (' + o.username + ') direset: ' + s);
}
/**
 * Simpan token gateway WhatsApp (Fonnte) untuk Fase 3. Isi nilai di bawah,
 * jalankan sekali, LALU HAPUS kembali nilainya dari kode.
 */
function simpanTokenFonnte() {
  var token = '';   // ← tempel token di sini, jalankan, lalu kosongkan lagi
  if (!token) { Logger.log('Isi variabel token terlebih dahulu.'); return; }
  PROPS.setProperty('FONNTE_TOKEN', token);
  Logger.log('✅ Token tersimpan: ' + samarkan_(token) + '. Sekarang kosongkan lagi variabel token di kode.');
}

/** Pasang pemicu: hangatkan cache tiap 5 menit + backup harian 01.00. */
function pasangPemicu() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['pemicuHangat', 'backupHarian'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pemicuHangat').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('backupHarian').timeBased().atHour(1).everyDays(1).inTimezone(TZ).create();
  Logger.log('✅ Pemicu terpasang: pemicuHangat (5 menit: cache + antrean WhatsApp otomatis) & backupHarian (01.00 WIB).');
}
/** Backup harian: salinan spreadsheet ke folder Backup, simpan 14 terakhir. */
function backupHarian() {
  var folder = DriveApp.getFolderById(prop_('FOLDER_BACKUP'));
  DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy('Backup MDCMS ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), folder);
  var files = [], it = folder.getFiles(); while (it.hasNext()) files.push(it.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }).slice(14).forEach(function (f) { f.setTrashed(true); });
}

/* =====================================================================
 * MIGRASI DATA PASIEN DARI SPREADSHEET LAMA (gas-migrasi-database)
 * - Spreadsheet lama hanya DIBACA.
 * - Cocok berdasarkan nama header (alias di bawah), bukan posisi kolom.
 * - Upsert idempoten: kunci No. RM Lama → WA → NIK. Aman diulang (delta sync).
 * - Selalu jalankan pindaiMigrasiPasien() (dry-run) dulu.
 * ===================================================================== */
var MIGRASI_ID_LAMA = '';        // ← tempel ID / URL spreadsheet lama di sini
var MIGRASI_TAB_LAMA = 'Pasien'; // ← nama tab pasien di spreadsheet lama
var ALIAS_PASIEN = {
  nama: ['nama', 'nama pasien', 'nama lengkap'],
  no_rm_lama: ['no rm', 'no. rm', 'no rm lama', 'nomor rm', 'no_rm', 'rm'],
  nik: ['nik', 'no ktp'],
  tgl_lahir: ['tgl lahir', 'tanggal lahir', 'tgl_lahir', 'lahir'],
  jk: ['jk', 'jenis kelamin', 'l/p', 'gender'],
  wa: ['wa', 'no wa', 'no. wa', 'whatsapp', 'no hp', 'no. hp', 'hp', 'telepon', 'telp'],
  alamat: ['alamat'],
  alergi: ['alergi', 'riwayat alergi', 'kondisi medis', 'alergi/kondisi medis']
};
function pindaiMigrasiPasien() { Logger.log('🔎 DRY-RUN: ' + JSON.stringify(migrasiPasien_(MIGRASI_ID_LAMA, MIGRASI_TAB_LAMA, true))); }
function jalankanMigrasiPasien() { Logger.log('✅ MIGRASI: ' + JSON.stringify(migrasiPasien_(MIGRASI_ID_LAMA, MIGRASI_TAB_LAMA, false))); }

function migrasiPasien_(idOrUrl, tab, dryRun) {
  var m = String(idOrUrl).match(/\/d\/([A-Za-z0-9_-]{20,})/), id = m ? m[1] : String(idOrUrl).trim();
  if (!id) throw new Error('Isi MIGRASI_ID_LAMA dengan ID spreadsheet lama.');
  if (id === prop_('SPREADSHEET_ID')) throw new Error('Itu spreadsheet aplikasi baru. Masukkan ID spreadsheet LAMA.');
  var src = SpreadsheetApp.openById(id).getSheetByName(tab);
  if (!src) throw new Error('Tab "' + tab + '" tidak ada di spreadsheet lama.');
  var v = src.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).toLowerCase().trim(); });
  var kol = {}; Object.keys(ALIAS_PASIEN).forEach(function (k) { var i = -1; ALIAS_PASIEN[k].some(function (a) { i = h.indexOf(a); return i >= 0; }); kol[k] = i; });
  if (kol.nama < 0) throw new Error('Kolom nama tidak ditemukan. Header terbaca: ' + h.join(', '));
  pasangEnv_(); _DB = {};
  var ada = DB.all('Pasien'), byLama = {}, byWa = {}, byNik = {}, maks = 0;
  ada.forEach(function (x) { if (x.no_rm_lama) byLama[String(x.no_rm_lama).toLowerCase()] = x; if (x.wa) byWa[x.wa] = x; if (x.nik) byNik[x.nik] = x; var n = Number(String(x.no_rm).replace(/\D/g, '')) || 0; if (n > maks) maks = n; });
  var res = { tambah: 0, perbarui: 0, lewati: 0, wa_tidak_valid: 0 }, seen = {};
  var ambil = function (r, k) { var i = kol[k]; if (i < 0) return ''; var x = r[i]; return x instanceof Date ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x).trim(); };
  v.slice(1).forEach(function (r) {
    var nama = ambil(r, 'nama'); if (!nama) { res.lewati++; return; }
    var wa = CC.normWA(ambil(r, 'wa')); if (wa === null) { res.wa_tidak_valid++; wa = ''; }
    var rmLama = ambil(r, 'no_rm_lama'), nik = ambil(r, 'nik').replace(/\D/g, '');
    var kunci = rmLama ? 'rm:' + rmLama.toLowerCase() : wa ? 'wa:' + wa + nama.toLowerCase() : nik ? 'nik:' + nik : '';
    if (!kunci || seen[kunci]) { res.lewati++; return; } seen[kunci] = 1;
    var jk = ambil(r, 'jk').toUpperCase().charAt(0); jk = jk === 'L' || jk === 'P' ? jk : '';
    var target = (rmLama && byLama[rmLama.toLowerCase()]) || (nik && byNik[nik]) || (wa && byWa[wa] && byWa[wa].nama.toLowerCase() === nama.toLowerCase() ? byWa[wa] : null);
    if (target) {
      // kebijakan pembaruan terarah: hanya isi kolom yang masih kosong di app baru
      var patch = {}; ['nik', 'tgl_lahir', 'alamat', 'alergi', 'wa', 'jk'].forEach(function (k) { var nilai = k === 'wa' ? wa : k === 'jk' ? jk : ambil(r, k); if (nilai && !target[k]) patch[k] = nilai; });
      if (Object.keys(patch).length) { res.perbarui++; if (!dryRun) DB.update('Pasien', target.id, patch); } else res.lewati++;
    } else {
      res.tambah++;
      if (!dryRun) DB.insert('Pasien', [{ id: 'PSN-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(), no_rm: 'RM-' + ('00000' + (++maks)).slice(-6), nama: nama, no_rm_lama: rmLama, pasien_lama: 'Ya', nik: nik, tgl_lahir: ambil(r, 'tgl_lahir'), jk: jk, wa: wa, alamat: ambil(r, 'alamat'), alergi: ambil(r, 'alergi'), tgl_daftar: CC.env.today(), optout_wa: '', dibuat_oleh: 'migrasi', diubah: CC.env.nowStr() }]);
    }
  });
  if (!dryRun) { var l = LockService.getScriptLock(); l.waitLock(30000); try { flush_(); } finally { l.releaseLock(); } }
  return res;
}

/* =====================================================================
 * DATA CONTOH (dummy) — agar semua modul bisa langsung dicoba.
 * isiDataContoh(): tambahkan 3 dokter, 3 pegawai, 64 pasien, jadwal, rekam medis,
 *   tagihan & pembayaran 6 bulan (termasuk DP & pelunasan), obat & resep, inventaris, pengeluaran, log WA.
 *   Aman diulang (tidak menggandakan). Akun login TIDAK dibuat.
 * hapusDataContoh(): kosongkan kembali semua baris contoh (data asli tidak tersentuh).
 * ===================================================================== */
function isiDataContoh() {
  pasangEnv_();
  var hasil = kunci_(function () {
    if (DB.get('Pasien', 'PSN-D1000')) return 'sudah ada';
    var c = CC.dataContoh(CC.env.today(), CC.env.nowStr()), n = 0, maks = 0;
    DB.all('Pasien').forEach(function (x) { var k = Number(String(x.no_rm).replace(/\D/g, '')) || 0; if (k > maks) maks = k; });
    c.Pasien.forEach(function (x, i) { x.no_rm = 'RM-' + ('00000' + (maks + i + 1)).slice(-6); });   // No. RM lanjut dari data asli
    Object.keys(c).forEach(function (t) { if (t === 'bahan') return; DB.insert(t, c[t]); n += c[t].length; });
    Object.keys(c.bahan).forEach(function (id) { var t = DB.get('Master_Tindakan', id); if (t && !String(t.bahan || '')) DB.update('Master_Tindakan', id, { bahan: c.bahan[id] }); });
    return n + ' baris';
  });
  Logger.log(hasil === 'sudah ada' ? 'ℹ️ Data contoh sudah ada. Jalankan hapusDataContoh() dulu bila ingin mengulang.' : '✅ Data contoh ditambahkan: ' + hasil + '. Hapus kapan saja dengan hapusDataContoh().');
}
function hapusDataContoh() {
  pasangEnv_();
  var n = kunci_(function () {
    var c = CC.dataContoh(CC.env.today(), CC.env.nowStr()), jml = 0;
    Object.keys(c).forEach(function (t) { if (t === 'bahan') return; c[t].forEach(function (r) { if (DB.get(t, r.id)) { DB.remove(t, r.id); jml++; } }); });
    // baris turunan yang dibuat saat mencoba aplikasi dengan data contoh
    ['Tagihan', 'Pembayaran', 'Cicilan', 'Rencana_Perawatan', 'Jadwal', 'Rekam_Medis', 'Resep', 'Log_WA', 'Mutasi_Stok'].forEach(function (t) {
      DB.all(t).forEach(function (r) { if (/^PSN-D1\d{3}$/.test(String(r.pasien_id || ''))) { DB.remove(t, r.id); jml++; } });
    });
    return jml;
  });
  Logger.log('🧹 Data contoh dihapus: ' + n + ' baris.');
}
