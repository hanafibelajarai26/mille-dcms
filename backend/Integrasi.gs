/* =====================================================================
 * MILLE DCMS — Integrasi.gs (v1.3.0, + v1.6.0 webhook WA masuk, v1.7.0 chat pasien Telegram, v1.8.0 tanya AI tim + tunggu staf WA)
 * ---------------------------------------------------------------------
 * Bagian server dari menu Integrasi:
 *  1. Login Google  — verifikasi ID token Google Identity Services.
 *  2. WhatsApp      — uji token Fonnte, kirim pesan tes, antrean harian otomatis.
 *  3. Telegram      — webhook bot: catatan/foto → AI → konfirmasi → simpan.
 * Semua kunci/token hanya di Script Properties (gas-rahasia-script-properties):
 *   GOOGLE_CLIENT_ID, FONNTE_TOKEN, FONNTE_WEBHOOK_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, AI_KEY_<id>.
 * Aturan data tetap di Logika.gs (aksi integrasi.*, auth.google, rm.simpan, pasien.simpan).
 * ===================================================================== */

/* ---------------- Registry aksi server-only ---------------- */
function daftarAksiIntegrasi_() {
  CC._integrasi = true;
  aiDaftarAksi_();
  var O = ['owner'];
  CC.A['integrasi.ujiWA'] = { roles: O, fn: apiUjiWA_ };
  CC.A['integrasi.tgPasang'] = { roles: O, fn: apiTgPasang_ };
  CC.A['integrasi.tgInfo'] = { roles: O, fn: apiTgInfo_ };
  CC.A['integrasi.tgUji'] = { roles: O, fn: apiTgUji_ };
  // v1.6.0: balasan staf Inbox WA langsung dikirim lewat Fonnte (pencatatan tetap di Logika.gs)
  var asli = CC.A['inbox.balas'];
  if (asli && !asli._server) CC.A['inbox.balas'] = { roles: asli.roles, tulis: true, tanpaKunci: true, _server: true, _asli: asli.fn, fn: apiInboxBalas_ };
}

/* ---------------- Rahasia: hanya kunci yang diizinkan ---------------- */
var RAHASIA_BOLEH = /^(GOOGLE_CLIENT_ID|FONNTE_TOKEN|FONNTE_WEBHOOK_SECRET|TELEGRAM_BOT_TOKEN|TELEGRAM_WEBHOOK_SECRET|TELEGRAM_BOT_NAMA|AI_KEY_AI-\d{3,}|AIU_AI-\d{3,})$/;
/** Tulis/hapus langsung ke Script Properties (bukan lewat setProp_ yang menolak nama rahasia). Nilai kosong = hapus. */
function setRahasia_(k, v) {
  if (!RAHASIA_BOLEH.test(k)) throw new Error('Kunci rahasia tidak diizinkan: ' + k);
  if (!_PROP) _PROP = PROPS.getProperties();
  if (v === '' || v === null || v === undefined) { PROPS.deleteProperty(k); delete _PROP[k]; delete _PROP_UBAH[k]; }
  else { PROPS.setProperty(k, String(v)); _PROP[k] = String(v); delete _PROP_UBAH[k]; }
}

/* ======================================================================
 * 1. LOGIN GOOGLE — verifikasi ID token (JWT) lewat endpoint tokeninfo Google
 * ==================================================================== */
function verifikasiGoogle_(credential, clientId) {
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(String(credential || ''))) throw galat_('AUTH_FAILED', 'Data login Google tidak valid. Coba lagi.');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw galat_('AUTH_FAILED', 'Login Google ditolak atau kedaluwarsa. Coba lagi.');
  var t = JSON.parse(r.getContentText());
  if (t.aud !== clientId) throw galat_('AUTH_FAILED', 'Login Google berasal dari aplikasi lain (Client ID tidak cocok).');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw galat_('AUTH_FAILED', 'Penerbit token Google tidak dikenal.');
  if (String(t.email_verified) !== 'true') throw galat_('AUTH_FAILED', 'Email Google belum terverifikasi.');
  if (Number(t.exp) * 1000 < Date.now()) throw galat_('AUTH_FAILED', 'Login Google kedaluwarsa. Coba lagi.');
  return { email: String(t.email || '').toLowerCase(), nama: t.name || '' };
}

/* ======================================================================
 * 2. WHATSAPP (FONNTE)
 * ==================================================================== */
function fonnte_(jalur, payload) {
  var token = prop_('FONNTE_TOKEN'); if (!token) throw galat_('VALIDATION', 'Token Fonnte belum disimpan.');
  var r = UrlFetchApp.fetch('https://api.fonnte.com/' + jalur, { method: 'post', headers: { Authorization: token }, payload: payload || {}, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { }
  return { code: r.getResponseCode(), j: j };
}
/** Cek perangkat Fonnte (status, kuota, masa aktif); bila d.kirim_ke diisi, kirim pesan tes. */
function apiUjiWA_(ctx, d) {
  var r = fonnte_('device');
  if (r.code !== 200 || !r.j.status) throw galat_('VALIDATION', 'Fonnte menolak token: ' + (r.j.reason || ('HTTP ' + r.code)) + '. Salin ulang token perangkat dari dashboard Fonnte.');
  var hasil = { perangkat: r.j.device || '', nama: r.j.name || '', status: r.j.device_status || '', paket: r.j.package || '', kuota: r.j.quota || '', aktif_sampai: r.j.expired || '', terkirim: false };
  hasil.pesan = 'Token valid. Perangkat ' + (hasil.perangkat || '-') + ' ' + (hasil.status === 'connect' ? 'tersambung' : 'BELUM tersambung (scan QR di dashboard Fonnte)') + '.';
  if (d.kirim_ke) {
    var wa = CC.normWA(d.kirim_ke); if (!wa) throw galat_('VALIDATION', 'Nomor tujuan tes tidak valid (contoh 6281234567890).', { kirim_ke: 'Format 62xxx' });
    var nama = ''; DB.all('Pengaturan').forEach(function (x) { if (x.id === 'nama_klinik') nama = x.nilai; });
    var s = fonnte_('send', { target: wa, message: '✅ Tes koneksi WhatsApp dari ' + (nama || 'Mille DCMS') + ' berhasil.', countryCode: '62' });
    hasil.terkirim = s.code === 200 && !!s.j.status;
    hasil.pesan += hasil.terkirim ? ' Pesan tes dikirim ke ' + wa + '.' : ' Pesan tes gagal: ' + (s.j.reason || s.j.detail || ('HTTP ' + s.code)) + '.';
  }
  return hasil;
}
/** Dipanggil pemicuHangat (tiap 5 menit): sekali sehari pada jam yang diatur, antrekan pengingat. */
function notifHarianWA_() {
  pasangEnv_();
  var jam = Number(Utilities.formatDate(new Date(), TZ, 'H')), hari = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (prop_('WA_HARIAN_TGL') === hari) return 'sudah';
  var s = {}; DB.all('Pengaturan').forEach(function (x) { s[x.id] = x.nilai; });
  var nf = CC.notifWA(s);
  if (s.mode_wa !== 'otomatis' || !nf.kirim_harian || jam < nf.jam_kirim) return 'belum';
  var n = kunci_(function () { setProp_('WA_HARIAN_TGL', hari); return CC.antreHarianWA(); });
  console.log('Notifikasi harian WA: ' + n + ' pesan masuk antrean.');
  return n;
}

/* ======================================================================
 * 3. TELEGRAM — bot pengisi data dengan AI (hanya chat ID terdaftar)
 * ==================================================================== */
function tg_(metode, body) {
  var token = prop_('TELEGRAM_BOT_TOKEN'); if (!token) throw galat_('VALIDATION', 'Token bot Telegram belum disimpan.');
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + metode, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body || {}), muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { }
  if (!j.ok) { var e = galat_('VALIDATION', 'Telegram: ' + (j.description || ('HTTP ' + r.getResponseCode()))); e.tg = j; throw e; }
  return j.result;
}
function tgKirim_(chat, teks, tombol) {
  var b = { chat_id: chat, text: teks, parse_mode: 'HTML', disable_web_page_preview: true };
  if (tombol) b.reply_markup = { inline_keyboard: tombol };
  try { return tg_('sendMessage', b); } catch (e) { console.error('tgKirim: ' + e.message); return null; }
}
function h_(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

/** Pasang webhook ke URL /exec aplikasi (dikirim dari halaman Integrasi), dengan rahasia acak di URL. */
function apiTgPasang_(ctx, d) {
  var url = String(d.url || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw galat_('VALIDATION', 'URL Web App harus berbentuk https://script.google.com/macros/s/…/exec (isi GAS_API_URL di config.js).');
  var me = tg_('getMe', {});
  var rahasia = acak_(40, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789');
  tg_('setWebhook', { url: url + '?tg=' + rahasia, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true, max_connections: 5 });
  try { tg_('setMyCommands', { commands: [{ command: 'bantuan', description: 'Bantuan' }, { command: 'tanya', description: 'Tanya AI (tim klinik)' }, { command: 'chatid', description: 'Lihat Chat ID (untuk staf klinik)' }, { command: 'batal', description: 'Batalkan data yang belum disimpan' }] }); } catch (e) { }
  setRahasia_('TELEGRAM_WEBHOOK_SECRET', rahasia);
  setRahasia_('TELEGRAM_BOT_NAMA', me.username || '');
  return { bot: me.username || '', pesan: 'Bot @' + (me.username || '?') + ' tersambung. Kirim /start ke bot untuk melihat Chat ID Anda.' };
}
function apiTgInfo_() {
  var me = tg_('getMe', {}), w = tg_('getWebhookInfo', {});
  return { bot: me.username || '', nama: me.first_name || '', webhook: !!w.url && w.url.indexOf(prop_('TELEGRAM_WEBHOOK_SECRET') || '#') > 0,
    tertunda: w.pending_update_count || 0, galat: w.last_error_message || '', galat_waktu: w.last_error_date ? new Date(w.last_error_date * 1000).toISOString() : '' };
}
function apiTgUji_(ctx, d) {
  var chat = String(d.chat_id || '');
  if (!CC.tgAkun(chat)) throw galat_('VALIDATION', 'Chat ID ini belum terdaftar atau akunnya nonaktif.');
  tg_('sendMessage', { chat_id: chat, text: '✅ Bot Mille DCMS tersambung dengan akun Anda. Ketik /bantuan untuk contoh.' });
  return { pesan: 'Pesan tes terkirim ke chat ' + chat + '.' };
}

/** Pintu masuk webhook (doPost dengan ?tg=rahasia). Selalu balas 200 lewat HtmlService agar Telegram tidak mengulang. */
function telegramWebhook_(e) {
  var keluar = HtmlService.createHtmlOutput('ok');
  try {
    var rahasia = prop_('TELEGRAM_WEBHOOK_SECRET');
    if (!rahasia || !samaAman_(String(e.parameter.tg), rahasia)) return keluar;
    var u = JSON.parse(e.postData.contents), c = CacheService.getScriptCache();
    if (u.update_id != null) { if (c.get('tgu_' + u.update_id)) return keluar; c.put('tgu_' + u.update_id, '1', 21600); }
    pasangEnv_();
    if (u.callback_query) tgTombol_(u.callback_query);
    else if (u.message) tgPesan_(u.message);
  } catch (err) { console.error('Telegram: ' + (err.stack || err)); }
  return keluar;
}

var TG_BANTUAN = '<b>Isi data klinik lewat Telegram</b>\n' +
  'Kirim catatan bebas (atau foto catatan + keterangan). AI akan merapikannya, lalu Anda tekan <b>✅ Simpan</b>.\n\n' +
  '<b>Rekam medis</b> — sebut No. RM atau nama pasien:\n<i>RM-000012 Budi, keluhan gigi 36 ngilu minum dingin. Karies dentin 36. Tumpatan komposit.</i>\n\n' +
  '<b>Pasien baru</b>:\n<i>Pasien baru Siti Aminah, P, lahir 12-03-1990, WA 0812 3456 7890, alamat Jl. Melati 5, alergi penisilin.</i>\n\n' +
  'Akun dokter menyimpan Rekam Medis Baru (tagihan & stok ikut seperti di aplikasi). Owner/perawat menyimpan sebagai Riwayat Lama. /batal membatalkan data yang belum disimpan.\n\n<b>Tanya AI</b>: ketik <i>/tanya pertanyaan</i>, atau langsung tanyakan (mis. cara membatalkan tagihan).';

function tgPesan_(m) {
  var chat = m.chat && m.chat.id, teks = String(m.text || m.caption || '').trim();
  if (!chat || (m.chat.type && m.chat.type !== 'private')) return;
  var akun = CC.tgAkun(chat);
  if (/^\/(chatid|id)\b/i.test(teks)) { tgKirim_(chat, 'Chat ID Anda: <code>' + chat + '</code>' + (akun ? '' : '\nUntuk staf klinik: minta Owner mendaftarkan Chat ID ini di menu <b>Integrasi → Telegram</b>.')); return; }
  if (!akun && CC.tgMode() !== 'perintah') { tgPasien_(m, chat, teks); return; }      // v1.7.0: bot chat AI untuk pasien
  if (!akun) { tgKirim_(chat, 'Halo! Chat ID Anda: <code>' + chat + '</code>\nMinta Owner klinik mendaftarkan Chat ID ini di aplikasi: menu <b>Integrasi → Telegram</b>.'); return; }
  if (/^\/(start|bantuan|help)\b/i.test(teks)) { tgKirim_(chat, 'Halo, ' + h_(akun.nama) + '.\n\n' + TG_BANTUAN); return; }
  if (/^\/batal\b/i.test(teks)) { CacheService.getScriptCache().remove('tgakhir_' + chat); tgKirim_(chat, 'Data yang belum disimpan sudah dibatalkan.'); return; }
  var gambar = '', mime = 'image/jpeg';
  if (m.photo && m.photo.length) {
    try { var f = m.photo[m.photo.length - 1]; var info = tg_('getFile', { file_id: f.file_id });
      var b = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + prop_('TELEGRAM_BOT_TOKEN') + '/' + info.file_path, { muteHttpExceptions: true });
      if (b.getResponseCode() === 200) gambar = Utilities.base64Encode(b.getBlob().getBytes()); }
    catch (e) { tgKirim_(chat, 'Foto tidak dapat diambil. Coba kirim ulang.'); return; }
  }
  if (!teks && !gambar) { tgKirim_(chat, TG_BANTUAN); return; }
  if (/^\/tanya\b/i.test(teks) || /^\?/.test(teks)) { tgTanya_(chat, akun, teks.replace(/^(\/tanya\b|\?)\s*/i, '')); return; }   // v1.8.0
  try { tg_('sendChatAction', { chat_id: chat, action: 'typing' }); } catch (e) { }
  var h;
  try { h = aiIsiData_({ teks: teks, gambar: gambar, mime: mime, jenis: 'auto' }); }
  catch (e) { tgKirim_(chat, '⚠️ ' + h_(e.message)); return; }
  if (h.jenis !== 'pasien' && h.jenis !== 'rm') { tgTanya_(chat, akun, teks); return; }        // v1.8.0: bukan data → dijawab AI
  var siap = h.jenis === 'pasien' ? tgSiapPasien_(akun, h) : tgSiapRM_(akun, h);
  if (siap.galat) { tgKirim_(chat, siap.galat); return; }
  var kode = acak_(10), c = CacheService.getScriptCache();
  c.put('tgp_' + kode, JSON.stringify({ chat: String(chat), akun: akun.id, aksi: siap.aksi, data: siap.data }), 1800);
  c.put('tgakhir_' + chat, kode, 1800);
  tgKirim_(chat, siap.ringkas + '\n\n<i>AI: ' + h_(h.penyedia + ' · ' + h.model) + '. Periksa dulu, hasil AI bisa keliru.</i>',
    [[{ text: '✅ Simpan', callback_data: 'ok:' + kode }, { text: '✖️ Batal', callback_data: 'no:' + kode }]]);
}
function tgCariPasien_(q) {
  var semua = DB.all('Pasien'), rm = String(q.no_rm || '').toUpperCase().replace(/\s/g, ''), nama = String(q.nama || '').toLowerCase().trim();
  if (rm) {
    var digit = rm.replace(/\D/g, '');
    var x = semua.filter(function (p) { return String(p.no_rm).toUpperCase() === rm || (digit && String(p.no_rm).replace(/\D/g, '').replace(/^0+/, '') === digit.replace(/^0+/, '')) || String(p.no_rm_lama).toUpperCase() === rm; });
    if (x.length === 1) return { pasien: x[0] };
  }
  if (!nama) return { galat: 'Sebutkan No. RM atau nama pasien.' };
  var cocok = semua.filter(function (p) { return String(p.nama).toLowerCase() === nama; });
  if (cocok.length !== 1) cocok = semua.filter(function (p) { return String(p.nama).toLowerCase().indexOf(nama) >= 0; });
  if (cocok.length === 1) return { pasien: cocok[0] };
  if (!cocok.length) return { galat: 'Pasien "' + h_(q.nama) + '" tidak ditemukan. Sertakan No. RM, atau daftarkan dulu sebagai pasien baru.' };
  return { galat: 'Ada ' + cocok.length + ' pasien bernama mirip. Kirim ulang dengan No. RM:\n' + cocok.slice(0, 8).map(function (p) { return '• <code>' + h_(p.no_rm) + '</code> ' + h_(p.nama) + (p.tgl_lahir ? ' (' + h_(p.tgl_lahir) + ')' : ''); }).join('\n') };
}
function tgSiapRM_(akun, h) {
  if (['dokter', 'owner', 'perawat'].indexOf(akun.peran) < 0) return { galat: 'Akun Admin hanya dapat mendaftarkan pasien baru lewat bot.' };
  var c = tgCariPasien_(h.pasien); if (c.galat) return c;
  var p = c.pasien, r = h.rm, baru = akun.peran === 'dokter';
  if (!r.diagnosa && !r.tindakan && !r.tindakan_kode.length) return { galat: 'Catatan belum memuat diagnosa atau tindakan. Lengkapi lalu kirim ulang.' };
  var data = { pasien_id: p.id, jenis: baru ? 'Baru' : 'Riwayat Lama', tgl_tindakan: r.tgl_tindakan || aiHariIni_(), keluhan: r.keluhan, objektif: baru ? r.objektif : '',
    diagnosa: r.diagnosa, tindakan_kode: baru ? r.tindakan_kode : [], tindakan: baru ? r.tindakan : (r.tindakan || r.tindakan_nama.join(', ')), gigi: r.gigi.join(','),
    catatan: [r.catatan, baru ? '' : r.objektif ? 'Objektif: ' + r.objektif : ''].filter(String).join(' · '), sumber: baru ? '' : 'Telegram (AI)', lampiran: [] };
  if (baru && r.tgl_tindakan && r.tgl_tindakan !== aiHariIni_()) data.tgl_tindakan = r.tgl_tindakan;
  var baris = function (l, v) { return v ? '\n<b>' + l + ':</b> ' + h_(v) : ''; };
  return { aksi: 'rm.simpan', data: data, ringkas: '🦷 <b>' + (baru ? 'Rekam Medis Baru' : 'Riwayat Lama') + '</b>\n<b>Pasien:</b> ' + h_(p.nama) + ' (<code>' + h_(p.no_rm) + '</code>)' + (p.alergi ? '\n⚠️ <b>Alergi:</b> ' + h_(p.alergi) : '') +
    baris('Tanggal', data.tgl_tindakan) + baris('Keluhan', r.keluhan) + baris('Objektif', r.objektif) + baris('Diagnosa', r.diagnosa) +
    baris('Tindakan', (baru ? r.tindakan_nama.join(', ') : '') || r.tindakan || r.tindakan_nama.join(', ')) + baris('Gigi', r.gigi.join(', ')) + baris('Catatan', r.catatan) +
    (baru && r.tindakan_kode.length ? '\n<i>Tagihan kasir & potong stok dibuat otomatis sesuai master tarif.</i>' : '') };
}
function tgSiapPasien_(akun, h) {
  if (['owner', 'admin', 'dokter'].indexOf(akun.peran) < 0) return { galat: 'Akun Anda tidak dapat mendaftarkan pasien baru.' };
  var b = h.pasien_baru; if (!b.nama) return { galat: 'Nama pasien belum terbaca. Kirim ulang dengan nama lengkap.' };
  var baris = function (l, v) { return v ? '\n<b>' + l + ':</b> ' + h_(v) : ''; };
  return { aksi: 'pasien.simpan', data: b, ringkas: '🧑 <b>Pasien Baru</b>' + baris('Nama', b.nama) + baris('Jenis kelamin', b.jk === 'L' ? 'Laki-laki' : b.jk === 'P' ? 'Perempuan' : '') +
    baris('Tanggal lahir', b.tgl_lahir) + baris('WhatsApp', b.wa) + baris('NIK', b.nik) + baris('Alamat', b.alamat) + baris('Alergi', b.alergi) };
}
function tgTombol_(q) {
  var chat = q.message && q.message.chat && q.message.chat.id, data = String(q.data || ''), kode = data.slice(3), c = CacheService.getScriptCache();
  var jawab = function (t) { try { tg_('answerCallbackQuery', { callback_query_id: q.id, text: t || '' }); } catch (e) { } };
  var ubah = function (t) { try { tg_('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: t, parse_mode: 'HTML' }); } catch (e) { tgKirim_(chat, t); } };
  var raw = c.get('tgp_' + kode), x = raw ? JSON.parse(raw) : null;
  var akun = CC.tgAkun(chat);
  if (!x || !akun || x.chat !== String(chat) || x.akun !== akun.id) { jawab('Data sudah kedaluwarsa atau sudah diproses.'); return; }
  c.remove('tgp_' + kode);                                             // cegah simpan dobel
  var lama = (q.message.text || '').replace(/\n\n(AI|<i>AI).*$/s, '');
  if (data.indexOf('no:') === 0) { jawab('Dibatalkan'); ubah(h_(lama) + '\n\n✖️ <b>Dibatalkan</b>'); return; }
  var token = CC.buatTokenSistem(akun);
  var res = jalankan_({ action: x.aksi, token: token, payload: { data: x.data } });
  if (res.ok) {
    var info = x.aksi === 'pasien.simpan' ? 'No. RM ' + (res.data.no_rm || '-') : (res.data.tagihan_id ? 'tagihan ' + res.data.tagihan_id + ' menunggu di Kasir' : 'tersimpan');
    jawab('Tersimpan'); ubah(h_(lama) + '\n\n✅ <b>Tersimpan</b> — ' + h_(info) + ' (oleh ' + h_(akun.nama) + ')');
  } else {
    var e = res.error || {}, f = e.fields ? Object.keys(e.fields).map(function (k) { return k + ': ' + e.fields[k]; }).join('; ') : '';
    jawab('Gagal'); ubah(h_(lama) + '\n\n❌ <b>Gagal:</b> ' + h_(e.message || 'Kesalahan') + (f ? '\n' + h_(f) : '') + (e.code === 'DUPLIKAT' ? '\nPasien mungkin sudah terdaftar. Cek di aplikasi.' : ''));
  }
}

/* ======================================================================
 * 4. v1.6.0 — WHATSAPP MASUK (webhook Fonnte) + ASISTEN AI
 *    Alamat webhook: <URL Web App /exec>?wa=<FONNTE_WEBHOOK_SECRET>
 *    Fonnte tidak bisa mengirim header khusus, jadi rahasia diletakkan di URL
 *    (sama seperti webhook Telegram). Tanpa rahasia yang cocok → diabaikan.
 *    Aturan data ada di Logika.gs (CC.waMasuk / CC.waAiTerapkan / inbox.*).
 * ==================================================================== */
function waWebhook_(e) {
  var keluar = ContentService.createTextOutput(JSON.stringify({ status: true })).setMimeType(ContentService.MimeType.JSON);
  try {
    var rahasia = prop_('FONNTE_WEBHOOK_SECRET');
    if (!rahasia || !samaAman_(String(e.parameter.wa), rahasia)) return keluar;
    var d = {};
    try { d = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (x) { d = {}; }
    Object.keys(e.parameter || {}).forEach(function (k) { if (k !== 'wa' && d[k] === undefined) d[k] = e.parameter[k]; });   // Fonnte bisa juga mengirim form
    var pengirim = String(d.sender || ''), teks = String(d.message || d.text || '').trim();
    if (!pengirim || /@g\.us$/.test(pengirim) || (d.member && String(d.member) !== pengirim) || /status@broadcast/.test(pengirim)) return keluar;   // abaikan grup & status
    if (d.device && String(d.device) === pengirim) return keluar;
    if (!teks && (d.url || d.filename)) teks = '[Lampiran' + (d.filename ? ': ' + d.filename : '') + ']';
    if (!teks) return keluar;
    var c = CacheService.getScriptCache(), kunciUlang = 'wain_' + hashPendek_(String(d.inboxid || '') + '|' + pengirim + '|' + teks + '|' + String(d.timestamp || ''));
    if (c.get(kunciUlang)) return keluar;                                  // Fonnte mengirim ulang → jangan diproses dua kali
    c.put(kunciUlang, '1', 21600);
    pasangEnv_();
    var r = kunci_(function () { return CC.waMasuk({ nomor: pengirim, nama: d.name || d.pushname || '', pesan: teks }); });
    if (r.aksi === 'abaikan') return keluar;
    if (r.aksi === 'diam' || r.aksi === 'tunggu') { waNotifStaf_(r, teks); return keluar; }   // v1.8.0: tunggu = AI menjawab bila staf diam 5 menit
    var hasil = null;
    if (r.aksi === 'ai') { try { hasil = aiBalasWA_(r.nomor); } catch (x) { console.error('AI WA: ' + x.message); } }
    var out = kunci_(function () { return CC.waAiTerapkan(r.nomor, hasil, r); });
    if (out.kirim && out.pesan_id) {
      var s = { code: 0, j: {} };
      try { s = fonnte_('send', { target: r.nomor, message: out.teks, countryCode: '62' }); } catch (x) { s.j = { reason: x.message }; }
      var ok = s.code === 200 && !!s.j.status;
      kunci_(function () { CC.waTandaiKirim(out.pesan_id, ok, ok ? '' : (s.j.reason || s.j.detail || ('HTTP ' + s.code))); });
    }
    if (!hasil) waNotifStaf_(r, teks);
  } catch (err) { console.error('Webhook WA: ' + (err.stack || err)); }
  return keluar;
}
/* ===== v1.7.0: chat pasien lewat bot Telegram (mode "Chat dengan AI" / "Campuran") =====
 * Alurnya sama dengan WA: catat di Inbox (id kontak 'tg:<chat_id>') → AI dari Integrasi → balas lewat bot.
 * Bot hanya kurir; AI tidak pernah mengubah rekam medis/tagihan/data pasien. */
function tgPasien_(m, chat, teks) {
  var nama = [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' ') || (m.from && m.from.username) || '';
  if (/^\/start\b/i.test(teks)) teks = 'Halo';
  else if (/^\/(bantuan|help)\b/i.test(teks)) teks = 'Bantuan, apa saja yang bisa ditanyakan?';
  if (!teks && m.photo) teks = '[Foto]';
  if (!teks && (m.document || m.voice || m.sticker)) teks = '[Lampiran]';
  if (!teks) return;
  var r = kunci_(function () { return CC.waMasuk({ kanal: 'telegram', nomor: String(chat), nama: nama, pesan: teks }); });
  if (r.aksi === 'abaikan') return;
  if (r.aksi === 'diam') { waNotifStaf_(r, teks); return; }
  try { tg_('sendChatAction', { chat_id: chat, action: 'typing' }); } catch (e) { }
  var hasil = null;
  if (r.aksi === 'ai') { try { hasil = aiBalasWA_(r.nomor); } catch (x) { console.error('AI Telegram: ' + x.message); } }
  var out = kunci_(function () { return CC.waAiTerapkan(r.nomor, hasil, r); });
  if (out.kirim && out.pesan_id) {
    var k = tgKirimKontak_(r.nomor, out.teks);
    kunci_(function () { CC.waTandaiKirim(out.pesan_id, k.ok, k.ket); });
  }
  if (!hasil) waNotifStaf_(r, teks);
}
/** Teks gaya WhatsApp (*tebal*, _miring_) → HTML Telegram yang aman. */
function tgDariTeksWA_(t) {
  return h_(t).replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<b>$2</b>').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
}
function tgKirimKontak_(id, teks) {
  try { tg_('sendMessage', { chat_id: String(id).replace(/^tg:/, ''), text: tgDariTeksWA_(teks), parse_mode: 'HTML', disable_web_page_preview: true }); return { ok: true, ket: '' }; }
  catch (e) { return { ok: false, ket: e.message }; }
}

/** v1.8.0: tim klinik (owner, dokter, perawat, admin, bendahara) tanya jawab dengan AI lewat bot.
 *  Konteks sama dengan menu Tanya AI (sesuai peran, tanpa nama pasien). Maks. 20 pertanyaan / 10 menit / chat. */
function tgTanya_(chat, akun, pesan) {
  var p = String(pesan || '').trim();
  if (p.length < 2) { tgKirim_(chat, 'Tulis pertanyaannya, mis. <i>/tanya cara membatalkan tagihan?</i> Pertanyaan biasa tanpa /tanya juga bisa.'); return; }
  var c = CacheService.getScriptCache(), k = 'tgtanya_' + chat, n = +(c.get(k) || 0);
  if (n >= 20) { tgKirim_(chat, 'Terlalu banyak pertanyaan dalam 10 menit. Tunggu sebentar lalu coba lagi.'); return; }
  c.put(k, String(n + 1), 600);
  try { tg_('sendChatAction', { chat_id: chat, action: 'typing' }); } catch (e) { }
  var u = { r: akun.peran, n: akun.nama, u: String(akun.username || ''), f: akun.ref_id || '' }, h;
  try { h = aiJalankan_(CC.tanyaPrompt(u, aiTeks_(p, 1500), []), { json: false, maxToken: 1200 }); }
  catch (e) { tgKirim_(chat, '⚠️ ' + h_(e.message)); return; }
  var jawab = String(h.teks || '').trim() || 'AI tidak memberi jawaban. Coba ulangi pertanyaannya.';
  tgKirim_(chat, h_(aiPotong_(jawab, 3500)));
}

/** v1.8.0: dipanggil pemicuHangat (tiap 5 menit). Chat WA mode Campuran di jam shift yang 5 menit tidak dibalas staf → dijawab AI. */
function cekTungguWA_() {
  pasangEnv_();
  var daftar = kunci_(function () { return CC.waTungguCek(); }) || [];
  daftar.forEach(function (r) {
    var hasil = null;
    try { hasil = aiBalasWA_(r.nomor); } catch (x) { console.error('AI tunggu staf: ' + x.message); }
    var out = kunci_(function () { return CC.waAiTerapkan(r.nomor, hasil, r); });
    if (out.kirim && out.pesan_id) {
      var s = { code: 0, j: {} };
      try { s = fonnte_('send', { target: r.nomor, message: out.teks, countryCode: '62' }); } catch (x) { s.j = { reason: x.message }; }
      var ok = s.code === 200 && !!s.j.status;
      kunci_(function () { CC.waTandaiKirim(out.pesan_id, ok, ok ? '' : (s.j.reason || s.j.detail || ('HTTP ' + s.code))); });
    }
  });
  return daftar.length;
}

/** Beri tahu staf (Telegram, bila bot tersambung) — maks. 1x per nomor per 30 menit. */
function waNotifStaf_(r, teks) {
  try {
    if (!prop_('TELEGRAM_BOT_TOKEN') || !prop_('TELEGRAM_WEBHOOK_SECRET')) return;
    var c = CacheService.getScriptCache(), k = 'watg_' + r.nomor; if (c.get(k)) return; c.put(k, '1', 1800);
    var s = {}; DB.all('Pengaturan').forEach(function (x) { s[x.id] = x.nilai; });
    var chat = []; try { chat = JSON.parse(s.tg_chat || '[]'); } catch (e) { }
    chat.forEach(function (x) {
      var a = DB.get('Pengguna', x.pengguna_id);
      if (!a || ['owner', 'admin'].indexOf(a.peran) < 0 || (a.aktif !== '' && a.aktif !== undefined && !CC.util.ya(a.aktif))) return;
      var tg = r.kanal === 'telegram';
      tgKirim_(x.chat_id, '💬 <b>' + (tg ? 'Telegram' : 'WA') + ' masuk</b> dari ' + h_(r.nama || (tg ? 'pasien' : r.nomor)) + (tg ? '' : ' (' + h_(r.nomor) + ')') + '\n' + h_(String(teks).slice(0, 300)) + '\n\n<i>' + h_(r.alasan || '') + ' · balas lewat menu Inbox WA di aplikasi.</i>');
    });
  } catch (e) { console.error('Notif staf WA: ' + e); }
}
/** Balasan staf dari Inbox WA: catat (di dalam kunci) lalu kirim Fonnte di LUAR kunci. */
function apiInboxBalas_(ctx, d) {
  var r = kunci_(function () { return CC.A['inbox.balas']._asli(ctx, d); });
  var m = DB.get('Percakapan_WA', r.id), s = { code: 0, j: {} };
  if (r.kanal === 'telegram') {                                             // v1.7.0: kontak Telegram dibalas lewat bot
    var k = tgKirimKontak_(r.nomor, String(m ? m.pesan : d.pesan));
    kunci_(function () { CC.waTandaiKirim(r.id, k.ok, k.ket); });
    r.terkirim = k.ok; if (!k.ok) r.galat = 'Pesan tercatat, tetapi bot Telegram gagal mengirim: ' + k.ket;
    return r;
  }
  try { s = fonnte_('send', { target: r.nomor, message: String(m ? m.pesan : d.pesan), countryCode: '62' }); } catch (x) { s.j = { reason: x.message }; }
  var ok = s.code === 200 && !!s.j.status, ket = ok ? '' : (s.j.reason || s.j.detail || ('HTTP ' + s.code));
  kunci_(function () { CC.waTandaiKirim(r.id, ok, ket); });
  r.terkirim = ok; if (!ok) r.galat = 'Pesan tercatat, tetapi Fonnte gagal mengirim: ' + ket;
  return r;
}
