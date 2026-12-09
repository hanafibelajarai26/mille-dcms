/* Uji menu Integrasi v1.3.0 di simulator GAS: Login Google, WhatsApp/Fonnte + notifikasi,
 * Penyedia AI (setup-ai-api) + Isi dengan AI, bot Telegram. Layanan luar ditiru (UrlFetchApp).
 * Jalankan: node tests/uji-integrasi.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [], panggilan = [];
let FAKE = {};                       // pengendali respons palsu per host
function fetchPalsu(url, o) {
  panggilan.push({ url, o });
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }
const semuaSheet = () => JSON.stringify(Object.values(S.sheets).map(s => s.data));

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
cek('tab Pengaturan_AI dibuat setup', !!S.sheets.Pengaturan_AI);
cek('kolom email di Pengguna', S.sheets.Pengguna.data[0].indexOf('email') >= 0);
cek('setup mengisi template WA baru (jadwal_baru, bayar)', S.sheets.Template_WA.data.some(r => r[1] === 'jadwal_baru') && S.sheets.Template_WA.data.some(r => r[1] === 'bayar'));
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: '09:00-15:00' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
const adm = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T).data;
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const tim = S.post('tim.list', {}, T).data;
const semuaAkun = S.post('integrasi.status', {}, T).data.google.akun;
const akunDok = semuaAkun.find(a => a.username === 'drg.andi'), akunAdm = semuaAkun.find(a => a.username === 'dewi');
const ps = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081299990001', jk: 'L' } }, TA).data;
S.post('pasien.simpan', { data: { nama: 'Budi Hartono', wa: '081299990002', jk: 'L' } }, TA);
cek('data awal siap', !!(dok && adm && akunDok && ps && ps.no_rm), { dok, adm, ps });

console.log('\n# Hak akses');
let r = S.post('integrasi.status', {}, TA);
cek('Admin tidak bisa membuka Integrasi', !r.ok && r.error.code === 'FORBIDDEN');
r = S.post('ai.list', {}, TD);
cek('Dokter tidak bisa mengatur AI', !r.ok && r.error.code === 'FORBIDDEN');
r = S.post('integrasi.simpanRahasia', { kunci: 'SESSION_SECRET', nilai: 'x' }, T);
cek('Kunci di luar allowlist ditolak', !r.ok);

console.log('\n# 1. Login Google');
r = S.post('auth.google', { credential: 'a.b.c' });
cek('Login Google belum aktif → pesan jelas', !r.ok && /belum diaktifkan/.test(r.error.message));
r = S.post('integrasi.simpanRahasia', { kunci: 'GOOGLE_CLIENT_ID', nilai: 'salah-format' }, T);
cek('Client ID salah format ditolak', !r.ok && r.error.fields && r.error.fields.nilai);
const CID = '1234567890-abcdefg.apps.googleusercontent.com';
ok(S.post('integrasi.simpanRahasia', { kunci: 'GOOGLE_CLIENT_ID', nilai: CID }, T), 'Client ID disimpan');
cek('Client ID di Script Properties, bukan sheet', S.props.GOOGLE_CLIENT_ID === CID && semuaSheet().indexOf(CID) < 0);
cek('auth.googleConfig (publik) memberi Client ID', S.post('auth.googleConfig', {}).data.client_id === CID);
ok(S.post('integrasi.akunEmail', { id: akunDok.id, email: 'Andi.Dokter@Gmail.com' }, T), 'email Google dipasang ke akun dokter');
r = S.post('integrasi.akunEmail', { id: akunAdm.id, email: 'andi.dokter@gmail.com' }, T);
cek('email kembar ditolak', !r.ok && r.error.fields.email);
r = S.post('integrasi.akunEmail', { id: akunAdm.id, email: 'bukan-email' }, T);
cek('email tidak valid ditolak', !r.ok);
let tokeninfo = { aud: CID, iss: 'https://accounts.google.com', email: 'andi.dokter@gmail.com', email_verified: 'true', exp: String(Math.floor(Date.now() / 1000) + 3000) };
FAKE['oauth2.googleapis.com/tokeninfo'] = () => ({ code: 200, body: tokeninfo });
r = S.post('auth.google', { credential: 'xx.yy.zz' });
const lg = ok(r, 'login Google email terdaftar berhasil');
cek('login Google → akun dokter, tanpa wajib ganti sandi', lg && lg.me.peran === 'dokter' && lg.me.wajib_ganti === false && S.post('auth.boot', {}, lg.token).ok);
tokeninfo = Object.assign({}, tokeninfo, { aud: 'lain.apps.googleusercontent.com' });
r = S.post('auth.google', { credential: 'xx.yy.zz' });
cek('token untuk Client ID lain ditolak', !r.ok && /Client ID/.test(r.error.message));
tokeninfo = Object.assign({}, tokeninfo, { aud: CID, email: 'orang.lain@gmail.com' });
r = S.post('auth.google', { credential: 'xx.yy.zz' });
cek('email belum terdaftar ditolak dengan arahan', !r.ok && r.error.code === 'AUTH_FAILED' && /belum terdaftar/.test(r.error.message));
tokeninfo = Object.assign({}, tokeninfo, { email: 'andi.dokter@gmail.com', email_verified: 'false' });
cek('email belum terverifikasi ditolak', !S.post('auth.google', { credential: 'xx.yy.zz' }).ok);
FAKE['oauth2.googleapis.com/tokeninfo'] = () => ({ code: 400, body: { error: 'invalid_token' } });
cek('token palsu ditolak', !S.post('auth.google', { credential: 'xx.yy.zz' }).ok);
cek('login username + sandi tetap jalan (cadangan)', S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).ok);

console.log('\n# 2. WhatsApp (Fonnte) & notifikasi');
const TOKEN_F = 'FonnteRahasia12345';
r = S.post('integrasi.simpanRahasia', { kunci: 'FONNTE_TOKEN', nilai: TOKEN_F }, T);
const sf = ok(r, 'token Fonnte disimpan');
cek('balasan hanya tersamar', sf && sf.samar !== TOKEN_F && JSON.stringify(r).indexOf(TOKEN_F) < 0);
cek('token tidak ada di sheet mana pun (termasuk audit)', semuaSheet().indexOf(TOKEN_F) < 0);
const st = S.post('integrasi.status', {}, T).data;
cek('status: token ada & tersamar', st.wa.token_ada && st.wa.token_samar.indexOf('••') > 0 && JSON.stringify(st).indexOf(TOKEN_F) < 0);
FAKE['api.fonnte.com/device'] = (u, o) => (o.headers.Authorization === TOKEN_F ? { code: 200, body: { device: '6281200000000', device_status: 'connect', quota: '78', package: 'Reguler', expired: '1 Jan 2027', status: true } } : { code: 200, body: { status: false, reason: 'token invalid' } });
FAKE['api.fonnte.com/send'] = () => ({ code: 200, body: { status: true, detail: 'success' } });
r = S.post('integrasi.ujiWA', { kirim_ke: '0812 1111 2222' }, T);
const uw = ok(r, 'uji koneksi Fonnte + kirim pesan tes');
cek('hasil uji berisi status perangkat & terkirim', uw && uw.status === 'connect' && uw.terkirim === true);
r = S.post('integrasi.waNotif', { mode: 'otomatis', notif: { aktif: { h1: true, kontrol: true, cicilan_h3: false, cicilan_h0: true, tunggakan: true, jadwal_baru: true, bayar: true }, hari_jadwal: 2, hari_cicilan: 3, kirim_harian: true, jam_kirim: 0 } }, T);
cek('jam kirim di luar 06–20 ditolak', !r.ok && r.error.fields.jam_kirim);
r = S.post('integrasi.waNotif', { mode: 'otomatis', notif: { aktif: { h1: true, kontrol: true, cicilan_h3: false, cicilan_h0: true, tunggakan: true, jadwal_baru: true, bayar: true }, hari_jadwal: 2, hari_cicilan: 3, kirim_harian: true, jam_kirim: 6 } }, T);
const nw = ok(r, 'pengaturan notifikasi + mode otomatis disimpan');
cek('nilai notifikasi tersimpan', nw && nw.mode === 'otomatis' && nw.notif.hari_jadwal === 2 && nw.notif.aktif.cicilan_h3 === false && nw.notif.aktif.bayar === true);
// jadwal baru → konfirmasi otomatis
const tglLusa = new Date(Date.now() + 2 * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
const jd = S.post('jadwal.simpan', { data: { pasien_id: ps.id, dokter_id: dok.id, tanggal: tglLusa, jam: '10:00', jenis: 'Konsultasi' } }, TA).data;
let logWA = S.post('wa.data', {}, TA).data;
cek('jadwal baru → pesan konfirmasi masuk antrean otomatis', S.sheets.Log_WA.data.some(rw => rw[3] === 'jadwal_baru' && rw[5] === 'Antri' && /Budi/.test(rw[7])));
cek('pengingat jadwal memakai H-2 sesuai pengaturan', logWA.antrean.some(k => k.jenis === 'h1' && k.tanggal === tglLusa));
S.post('jadwal.simpan', { data: { id: jd.id, pasien_id: ps.id, dokter_id: dok.id, tanggal: tglLusa, jam: '11:00', jenis: 'Konsultasi' } }, TA);
cek('ubah jadwal tidak mengirim konfirmasi lagi', S.sheets.Log_WA.data.filter(rw => rw[3] === 'jadwal_baru').length === 1);
// pembayaran → terima kasih + kwitansi
const rmB = S.post('rm.simpan', { data: { pasien_id: ps.id, jenis: 'Baru', keluhan: 'ngilu', diagnosa: 'Karies', tindakan_kode: ['TDK-TAMBAL'], gigi: '36' } }, TD).data;
const byr = S.post('kasir.bayar', { tagihan_id: rmB.tagihan_id, metode: 'Tunai' }, TA).data;
cek('pembayaran → pesan terima kasih berisi no. kwitansi', !!byr && S.sheets.Log_WA.data.some(rw => rw[3] === 'bayar' && rw[7].indexOf(byr.no_kwitansi) >= 0));
// event nonaktif → tidak dikirim
S.post('integrasi.waNotif', { notif: { aktif: { h1: true, kontrol: true, cicilan_h3: false, cicilan_h0: true, tunggakan: true, jadwal_baru: false, bayar: false }, hari_jadwal: 1, hari_cicilan: 3, kirim_harian: true, jam_kirim: 6 } }, T);
const n0 = S.sheets.Log_WA.data.length;
S.post('jadwal.simpan', { data: { pasien_id: ps.id, dokter_id: dok.id, tanggal: tglLusa, jam: '13:00', jenis: 'Kontrol' } }, TA);
cek('notifikasi dimatikan → tidak masuk antrean', S.sheets.Log_WA.data.length === n0);
// mode semi → tidak ada kirim otomatis
const cKiriman = panggilan.length;
let nHarian = S.jalankan('notifHarianWA_');
cek('antrean harian otomatis berjalan sekali sehari', typeof nHarian === 'number' && S.jalankan('notifHarianWA_') === 'sudah', nHarian);
S.jalankan('kirimAntreanWA_');
cek('antrean dikirim lewat Fonnte (pemicu)', panggilan.slice(cKiriman).some(p => /fonnte\.com\/send/.test(p.url)) && !S.sheets.Log_WA.data.some(rw => rw[5] === 'Antri'));
r = S.post('integrasi.simpanRahasia', { kunci: 'FONNTE_TOKEN', nilai: '__HAPUS__' }, T);
cek('token Fonnte bisa dihapus', r.ok && !S.props.FONNTE_TOKEN);
r = S.post('integrasi.waNotif', { mode: 'otomatis' }, T);
cek('mode otomatis tanpa token → peringatan', r.ok && /token Fonnte/.test(r.data.peringatan));
S.post('integrasi.waNotif', { mode: 'semi' }, T);

console.log('\n# 3a. Penyedia AI');
const ai = ok(S.post('ai.list', {}, T), 'ai.list mengisi 4 penyedia bawaan');
cek('urutan Gemini, Groq, OpenRouter, Mistral', ai && ai.map(p => p.preset).join() === 'gemini,groq,openrouter,mistral', ai);
cek('ai.list aman diulang (tidak dobel)', S.post('ai.list', {}, T).data.length === 4);
cek('AI belum aktif (belum ada kunci)', S.post('ai.status', {}, TD).data.aktif === false);
const KG = 'AIzaKunciGeminiRahasia123456', KQ = 'gsk_KunciGroqRahasia987654';
r = S.post('ai.kunci', { id: ai[0].id, nilai: 'ada spasi' }, T);
cek('kunci berspasi ditolak', !r.ok);
r = S.post('ai.kunci', { id: ai[0].id, nilai: KG }, T);
cek('kunci Gemini tersimpan, balasan tersamar', r.ok && r.data.samar !== KG && JSON.stringify(r).indexOf(KG) < 0 && S.props['AI_KEY_' + ai[0].id] === KG);
ok(S.post('ai.kunci', { id: ai[1].id, nilai: KQ }, T), 'kunci Groq tersimpan');
cek('kunci tidak ada di sheet/log', semuaSheet().indexOf(KG) < 0 && semuaSheet().indexOf(KQ) < 0);
cek('ai.list tidak membocorkan kunci', JSON.stringify(S.post('ai.list', {}, T)).indexOf(KG) < 0);
cek('ai.status aktif setelah kunci diisi', S.post('ai.status', {}, TA).data.aktif === true);
FAKE['generativelanguage.googleapis.com/v1beta/models?'] = (u, o) => ({ code: 200, body: { models: [
  { name: 'models/gemini-3.8-flash', displayName: 'Gemini 3.8 Flash', supportedGenerationMethods: ['generateContent'] },
  { name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent'] },
  { name: 'models/gemini-3.8-flash-tts', supportedGenerationMethods: ['generateContent'] }] } });
r = S.post('ai.model', { id: ai[0].id, muat: true, segar: true }, T);
const md = ok(r, 'ai.model memuat daftar model Gemini');
cek('embedding/TTS dibuang; kunci lewat header bukan URL', md && md.langsung.length === 1 && !panggilan.some(p => /key=/.test(p.url)));
let geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] } });
FAKE[':generateContent'] = (u, o) => geminiJawab(u, o);
ok(S.post('ai.uji', { id: ai[0].id }, T), 'uji Gemini ✓');
ok(S.post('ai.simpan', { id: ai[0].id, hanyaModel: true, model: 'gemini-3.8-flash' }, T), 'ganti model lewat dropdown');
cek('model baru langsung terbaca', S.post('ai.list', {}, T).data[0].model === 'gemini-3.8-flash');
cek('ID model tidak valid ditolak', !S.post('ai.simpan', { id: ai[0].id, hanyaModel: true, model: 'model berspasi!' }, T).ok);

console.log('\n# 3b. Isi dengan AI (formulir)');
const jawabanRM = { jenis: 'rm', pasien: { no_rm: ps.no_rm, nama: 'Budi Santoso' }, rm: { tgl_tindakan: '', keluhan: 'Gigi belakang kiri bawah ngilu', objektif: 'Karies 36, perkusi (-)', diagnosa: 'Karies dentin 36', tindakan_kode: ['TDK-TAMBAL', 'TDK-NGAWUR'], tindakan: '', gigi: ['36', '99'], catatan: 'Kontrol 1 minggu' }, pasien_baru: {}, ringkas: 'Tumpatan gigi 36' };
geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify(jawabanRM) + '\n```' }] } }] } });
r = S.post('ai.isi', { jenis: 'rm', teks: 'Budi ngilu gigi 36, karies dentin, tambal komposit' }, TD);
const isi = ok(r, 'ai.isi rekam medis');
cek('kode tindakan & gigi disaring ke yang valid', isi && isi.rm.tindakan_kode.join() === 'TDK-TAMBAL' && isi.rm.gigi.join() === '36' && isi.rm.diagnosa === 'Karies dentin 36');
cek('ai.isi tidak menyimpan apa pun (hanya saran)', S.sheets.Rekam_Medis.data.length === 2);
// failover: Gemini kuota habis → Groq
geminiJawab = () => ({ code: 429, body: { error: { message: 'Resource exhausted: quota' } } });
FAKE['api.groq.com/openai/v1/chat/completions'] = () => ({ code: 200, body: { choices: [{ message: { content: JSON.stringify({ jenis: 'pasien', pasien_baru: { nama: 'Siti Aminah', tgl_lahir: '1990-03-12', jk: 'P', wa: '0812 3456 7890', nik: '123', alamat: 'Jl. Melati 5', alergi: 'Penisilin' } }) } }] } });
r = S.post('ai.isi', { jenis: 'pasien', teks: 'Siti Aminah lahir 12-3-1990 WA 0812 3456 7890' }, TA);
const isiP = ok(r, 'failover Gemini (kuota) → Groq');
cek('pasien: WA dinormalkan, NIK tidak valid dikosongkan', isiP && isiP.penyedia === 'Groq' && isiP.pasien_baru.wa === '6281234567890' && isiP.pasien_baru.nik === '');
cek('Gemini dijeda 10 menit setelah kuota habis', !!S.cache['aicool_' + ai[0].id]);
FAKE['api.groq.com/openai/v1/chat/completions'] = () => ({ code: 500, body: { error: { message: 'down' } } });
r = S.post('ai.isi', { jenis: 'pasien', teks: 'x' }, TA);
cek('semua penyedia gagal → pesan isi manual', !r.ok && r.error.code === 'AI_GAGAL' && /manual/.test(r.error.message));
S.cache['aicool_' + ai[0].id] = undefined; delete S.cache['aicool_' + ai[0].id];

console.log('\n# 3c. Bot Telegram');
const TBOT = '123456789:AAEhRahasiaBotTelegramPanjang_abcdefghij';
cek('token bot salah format ditolak', !S.post('integrasi.simpanRahasia', { kunci: 'TELEGRAM_BOT_TOKEN', nilai: 'asal' }, T).ok);
ok(S.post('integrasi.simpanRahasia', { kunci: 'TELEGRAM_BOT_TOKEN', nilai: TBOT }, T), 'token bot disimpan');
const tgKirim = [];
FAKE['api.telegram.org/bot'] = (u, o) => {
  const m = u.split('/').pop(), b = o.payload ? JSON.parse(o.payload) : {};
  tgKirim.push({ m, b });
  if (m === 'getMe') return { code: 200, body: { ok: true, result: { username: 'MilleDentalBot', first_name: 'Mille' } } };
  if (m === 'getWebhookInfo') return { code: 200, body: { ok: true, result: { url: 'https://script.google.com/macros/s/X/exec?tg=' + S.props.TELEGRAM_WEBHOOK_SECRET, pending_update_count: 0 } } };
  return { code: 200, body: { ok: true, result: { message_id: 1 } } };
};
cek('URL webhook salah ditolak', !S.post('integrasi.tgPasang', { url: 'https://contoh.com/hook' }, T).ok);
r = S.post('integrasi.tgPasang', { url: 'https://script.google.com/macros/s/AKfycbTEST/exec' }, T);
const tp = ok(r, 'webhook dipasang');
const sw = tgKirim.find(x => x.m === 'setWebhook');
cek('webhook memakai rahasia acak di URL & membuang update lama', sw && /\?tg=\w{40}$/.test(sw.b.url) && sw.b.drop_pending_updates === true && S.props.TELEGRAM_WEBHOOK_SECRET && tp.bot === 'MilleDentalBot');
cek('tgInfo: webhook aktif', S.post('integrasi.tgInfo', {}, T).data.webhook === true);
const RS = S.props.TELEGRAM_WEBHOOK_SECRET;
let n = tgKirim.length;
let out = S.telegram({ update_id: 1, message: { chat: { id: 555001, type: 'private' }, text: 'halo' } }, 'rahasia-salah');
cek('webhook dengan rahasia salah diabaikan', tgKirim.length === n && out === 'ok');
S.telegram({ update_id: 2, message: { chat: { id: 555001, type: 'private' }, text: '/start' } }, RS);
const balasAsing = tgKirim.slice(n).find(x => x.m === 'sendMessage');
cek('chat belum terdaftar → dibalas Chat ID, tanpa akses data', balasAsing && /555001/.test(balasAsing.b.text) && /Integrasi/.test(balasAsing.b.text));
cek('chat ID salah format ditolak', !S.post('integrasi.tgChat', { chat_id: 'abc', pengguna_id: akunDok.id }, T).ok);
ok(S.post('integrasi.tgChat', { chat_id: '555001', pengguna_id: akunDok.id }, T), 'chat dokter didaftarkan');
cek('chat kembar ditolak', !S.post('integrasi.tgChat', { chat_id: '555001', pengguna_id: akunAdm.id }, T).ok);
ok(S.post('integrasi.tgUji', { chat_id: '555001' }, T), 'pesan tes ke chat terdaftar');
// catatan dokter → AI → konfirmasi
geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(Object.assign({}, jawabanRM, { pasien: { no_rm: ps.no_rm, nama: '' } })) }] } }] } });
n = tgKirim.length;
const rmSebelum = S.sheets.Rekam_Medis.data.length;
S.telegram({ update_id: 10, message: { chat: { id: 555001, type: 'private' }, text: ps.no_rm + ' ngilu 36, karies dentin, tambal' } }, RS);
const konf = tgKirim.slice(n).find(x => x.m === 'sendMessage' && x.b.reply_markup);
cek('bot membalas ringkasan + tombol Simpan/Batal', konf && /Rekam Medis Baru/.test(konf.b.text) && /Budi Santoso/.test(konf.b.text) && konf.b.reply_markup.inline_keyboard[0][0].callback_data.indexOf('ok:') === 0, konf);
cek('belum tersimpan sebelum konfirmasi', S.sheets.Rekam_Medis.data.length === rmSebelum);
S.telegram({ update_id: 10, message: { chat: { id: 555001, type: 'private' }, text: 'dobel' } }, RS);
cek('update dobel (update_id sama) diabaikan', tgKirim.filter(x => x.m === 'sendMessage' && x.b.reply_markup).length === 1);
const cb = konf.b.reply_markup.inline_keyboard[0][0].callback_data;
S.telegram({ update_id: 11, callback_query: { id: 'q1', data: cb, message: { message_id: 7, text: 'ringkas', chat: { id: 999999 } } } }, RS);
cek('tombol dari chat lain ditolak', S.sheets.Rekam_Medis.data.length === rmSebelum);
S.telegram({ update_id: 12, callback_query: { id: 'q2', data: cb, message: { message_id: 7, text: 'ringkas', chat: { id: 555001 } } } }, RS);
const rmBaru = S.sheets.Rekam_Medis.data[S.sheets.Rekam_Medis.data.length - 1], hRM = S.sheets.Rekam_Medis.data[0];
cek('✅ Simpan → RM Baru tersimpan atas nama dokter', S.sheets.Rekam_Medis.data.length === rmSebelum + 1 && rmBaru[hRM.indexOf('jenis')] === 'Baru' && rmBaru[hRM.indexOf('dokter_id')] === dok.id && rmBaru[hRM.indexOf('tindakan_kode')] === 'TDK-TAMBAL');
cek('tagihan kasir ikut terbit (logika sama dengan aplikasi)', !!rmBaru[hRM.indexOf('tagihan_id')]);
S.telegram({ update_id: 13, callback_query: { id: 'q3', data: cb, message: { message_id: 7, text: 'ringkas', chat: { id: 555001 } } } }, RS);
cek('tombol ditekan dua kali tidak menyimpan dobel', S.sheets.Rekam_Medis.data.length === rmSebelum + 1);
// pasien ambigu → minta No. RM
geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify({ jenis: 'rm', pasien: { nama: 'Budi' }, rm: { diagnosa: 'Gingivitis' } }) }] } }] } });
n = tgKirim.length;
S.telegram({ update_id: 14, message: { chat: { id: 555001, type: 'private' }, text: 'Budi gingivitis' } }, RS);
const amb = tgKirim.slice(n).find(x => x.m === 'sendMessage');
cek('nama pasien ambigu → bot minta No. RM', amb && /2 pasien/.test(amb.b.text) && !amb.b.reply_markup);
// admin daftarkan pasien baru lewat bot
ok(S.post('integrasi.tgChat', { chat_id: '555002', pengguna_id: akunAdm.id }, T), 'chat admin didaftarkan');
geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify({ jenis: 'pasien', pasien_baru: { nama: 'Rahma Putri', jk: 'P', wa: '085711112222', tgl_lahir: '2001-05-05' } }) }] } }] } });
n = tgKirim.length;
S.telegram({ update_id: 15, message: { chat: { id: 555002, type: 'private' }, text: 'pasien baru Rahma Putri' } }, RS);
const kp = tgKirim.slice(n).find(x => x.m === 'sendMessage' && x.b.reply_markup);
cek('pasien baru → ringkasan + tombol', kp && /Pasien Baru/.test(kp.b.text));
const nPs = S.sheets.Pasien.data.length;
S.telegram({ update_id: 16, callback_query: { id: 'q4', data: kp.b.reply_markup.inline_keyboard[0][0].callback_data, message: { message_id: 8, text: 'x', chat: { id: 555002 } } } }, RS);
cek('pasien baru tersimpan dengan No. RM', S.sheets.Pasien.data.length === nPs + 1 && tgKirim.some(x => x.m === 'editMessageText' && /No\. RM RM-/.test(x.b.text)));
n = tgKirim.length;
geminiJawab = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(jawabanRM) }] } }] } });
S.telegram({ update_id: 17, message: { chat: { id: 555002, type: 'private' }, text: 'rm budi' } }, RS);
cek('akun admin tidak bisa mengisi rekam medis lewat bot', tgKirim.slice(n).some(x => x.m === 'sendMessage' && /hanya dapat mendaftarkan pasien/.test(x.b.text)));
ok(S.post('integrasi.tgChat', { hapus: '555002' }, T), 'chat dihapus');
n = tgKirim.length;
S.telegram({ update_id: 18, message: { chat: { id: 555002, type: 'private' }, text: 'pasien baru X' } }, RS);
cek('chat yang dihapus tidak bisa mengisi data lagi', tgKirim.slice(n).some(x => /Chat ID Anda/.test(x.b.text || '')));
r = S.post('integrasi.simpanRahasia', { kunci: 'TELEGRAM_BOT_TOKEN', nilai: '__HAPUS__' }, T);
cek('hapus token bot ikut mencabut rahasia webhook', r.ok && !S.props.TELEGRAM_BOT_TOKEN && !S.props.TELEGRAM_WEBHOOK_SECRET);

console.log('\n# Keamanan menyeluruh');
const sheetAkhir = semuaSheet();
cek('tidak ada token/kunci di spreadsheet', [TOKEN_F, KG, KQ, TBOT, RS].every(x => sheetAkhir.indexOf(x) < 0));
const st2 = JSON.stringify(S.post('integrasi.status', {}, T));
cek('integrasi.status tanpa rahasia', [KG, KQ, TBOT, RS].every(x => st2.indexOf(x) < 0));
cek('audit mencatat perubahan integrasi tanpa nilai', S.sheets.Audit_Log.data.some(rw => rw[3] === 'INTEGRASI' && rw[5] === 'FONNTE_TOKEN'));

console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
