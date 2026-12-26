/* Uji revisi v1.7.0: mode bot Telegram (perintah / chat AI / campuran) + mode WhatsApp
 * (notifikasi / AI selalu / campuran), percakapan Telegram di Inbox, di simulator GAS.
 * Jalankan: node tests/uji-v170.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
let FAKE = {}, PROMPT = '', TERKIRIM = [], TG = [];
function fetchPalsu(url, o) {
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }
function segar() { require('vm').runInContext('_DB={};_PEND={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', S.ctx); }
let nUpd = 0, nWa = 0;
function tg(chat, teks, extra) { segar(); return S.telegram({ update_id: ++nUpd, message: Object.assign({ chat: { id: chat, type: 'private' }, from: { first_name: 'Sari', last_name: 'Pasien' }, text: teks }, extra || {}) }, S.props.TELEGRAM_WEBHOOK_SECRET); }
function wa(nomor, teks) { segar(); S.hitung.eksekusi++; return S.ctx.doPost({ parameter: { wa: S.props.FONNTE_WEBHOOK_SECRET }, postData: { contents: JSON.stringify({ device: '6281200000000', sender: nomor, message: teks, name: 'Pasien', inboxid: 'W' + (++nWa), timestamp: String(1765000000 + nWa) }) } }).getContent(); }
let AI_JAWAB = null, AI_GAGAL = false;
const kirimTG = (sejak) => TG.slice(sejak).filter(x => x.m === 'sendMessage');

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: 'S1' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
ok(S.post('klinik.simpan', { data: { alamat: 'Jl. Melati No. 5, Bandung', shift_1: '00:00-12:00', shift_2: '12:00-23:59' } }, T), 'profil klinik + shift mencakup jam sekarang');
S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081299990001' } }, TA);
const besok = new Date(Date.parse(S.post('auth.boot', {}, T).data.hari_ini + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
const snapshot = () => JSON.stringify(['Pasien', 'Rekam_Medis', 'Tagihan', 'Jadwal', 'Pembayaran'].map(t => S.sheets[t] ? S.sheets[t].data : null));
// AI, Fonnte, Telegram tiruan
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
S.props.FONNTE_TOKEN = 'TOKENFONNTE123';
FAKE['api.fonnte.com/send'] = (url, o) => { TERKIRIM.push(o.payload); return { code: 200, body: { status: true } }; };
FAKE[':generateContent'] = (url, o) => {
  PROMPT = JSON.parse(o.payload).contents[0].parts[0].text;
  if (AI_GAGAL) return { code: 500, body: { error: { message: 'down' } } };
  return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(AI_JAWAB) }] } }] } };
};
FAKE['api.telegram.org/bot'] = (u, o) => {
  const m = u.split('/').pop(), b = o.payload ? JSON.parse(o.payload) : {};
  TG.push({ m, b });
  if (m === 'getMe') return { code: 200, body: { ok: true, result: { username: 'MilleDentalBot' } } };
  return { code: 200, body: { ok: true, result: { message_id: 1 } } };
};
ok(S.post('integrasi.simpanRahasia', { kunci: 'TELEGRAM_BOT_TOKEN', nilai: '123456789:AAEhRahasiaBotTelegramPanjang_abcdefghij' }, T), 'token bot disimpan');
ok(S.post('integrasi.tgPasang', { url: 'https://script.google.com/macros/s/AKfycbTEST/exec' }, T), 'webhook Telegram dipasang');
ok(S.post('integrasi.waAi', { webhookBaru: true, hari: [0, 1, 2, 3, 4, 5, 6] }, T), 'webhook WA dibuat, semua hari kerja');
const cmd = TG.find(x => x.m === 'setMyCommands');
cek('perintah /chatid didaftarkan ke bot', cmd && cmd.b.commands.some(c => c.command === 'chatid'));

console.log('\n# 1. Bawaan setelah upgrade');
let st = S.post('integrasi.status', {}, T).data;
cek('mode bot Telegram bawaan = perintah', st.telegram.mode === 'perintah');
cek('mode WA bawaan = notifikasi (asisten belum dinyalakan, sama seperti v1.6.0)', st.wa.ai.mode === 'notifikasi' && st.wa.ai.aktif === false);
let n = TG.length;
tg(777001, 'halo, mau tanya jam buka');
cek('mode perintah: chat asing hanya dibalas Chat ID', kirimTG(n).length === 1 && /777001/.test(kirimTG(n)[0].b.text) && /Integrasi/.test(kirimTG(n)[0].b.text));
cek('mode perintah: chat asing tidak masuk Inbox', !S.sheets.Kontak_WA || S.sheets.Kontak_WA.data.length === 1);

console.log('\n# 2. Pengaturan mode');
cek('admin tidak boleh mengubah mode bot', S.post('integrasi.tgMode', { mode: 'ai' }, TA).error.code === 'FORBIDDEN');
cek('mode bot tidak dikenal ditolak', !S.post('integrasi.tgMode', { mode: 'bebas' }, T).ok);
cek('mode WA tidak dikenal ditolak', !S.post('integrasi.waAi', { mode: 'bebas' }, T).ok);
let r = ok(S.post('integrasi.tgMode', { mode: 'ai' }, T), 'owner memilih mode Chat dengan AI');
cek('label mode dikembalikan', r && r.label === 'Chat dengan AI');
cek('status Telegram memuat mode & shift', S.post('integrasi.status', {}, T).data.telegram.mode === 'ai' && S.post('integrasi.status', {}, T).data.telegram.shift.dalam === true);

console.log('\n# 3. Telegram mode Chat dengan AI (di dalam jam shift pun AI membalas)');
const awal = snapshot();
AI_JAWAB = { balas: 'Halo Kak, klinik buka *Senin–Sabtu* pukul 09.00–21.00. <b>x</b> & y', niat: 'info', reservasi: {} };
n = TG.length; PROMPT = '';
tg(777001, '/start');
let kirim = kirimTG(n);
cek('pasien /start dibalas AI lewat bot', kirim.length === 1 && String(kirim[0].b.chat_id) === '777001' && /Senin/.test(kirim[0].b.text), kirim);
cek('format *tebal* jadi <b> dan HTML dari AI di-escape', kirim[0] && /<b>Senin–Sabtu<\/b>/.test(kirim[0].b.text) && /&lt;b&gt;x&lt;\/b&gt; &amp; y/.test(kirim[0].b.text) && kirim[0].b.parse_mode === 'HTML');
cek('prompt menyebut Telegram & meminta nomor HP', /Telegram/.test(PROMPT) && /nomor HP tidak terlihat/.test(PROMPT) && !/nomor ini/.test(PROMPT));
cek('tidak ada WA Fonnte terkirim untuk chat Telegram', TERKIRIM.length === 0);
let L = S.post('inbox.list', {}, TA).data;
let kt = L.kontak.find(k => k.nomor === 'tg:777001');
cek('chat Telegram muncul di Inbox dengan kanal telegram', kt && kt.kanal === 'telegram' && kt.nama === 'Sari Pasien', L.kontak);
let C = S.post('inbox.chat', { nomor: 'tg:777001' }, TA).data;
cek('pesan masuk & balasan AI tercatat (Terkirim)', C.pesan.length === 2 && C.pesan.some(p => p.arah === 'Masuk') && C.pesan.some(p => p.oleh === 'AI' && p.status === 'Terkirim'), C.pesan);
cek('kontak Telegram tidak dicocokkan ke pasien lewat nomor', !kt.pasien);

console.log('\n# 4. Reservasi lewat Telegram');
AI_JAWAB = { balas: 'Baik Kak.', niat: 'reservasi', reservasi: { nama: 'Sari Pasien', kontak: '081377778888', tanggal: besok, keluhan: 'gigi berlubang' } };
n = TG.length;
tg(777001, 'mau reservasi besok, Sari Pasien, 081377778888, gigi berlubang');
const resv = (S.sheets.Reservasi_WA.data.slice(1).map(x => ({ nomor: x[2], status: x[7] }))).filter(x => x.nomor === 'tg:777001');
cek('reservasi tercatat "Menunggu konfirmasi staf" untuk kontak Telegram', resv.length === 1 && resv[0].status === 'Menunggu konfirmasi staf', resv);
cek('teks konfirmasi reservasi dikirim lewat bot', kirimTG(n).some(x => /Menunggu konfirmasi|konfirmasi/i.test(x.b.text)));
cek('AI tidak mengubah pasien/RM/tagihan/jadwal', snapshot() === awal);

console.log('\n# 5. Ambil alih & balasan staf lewat bot');
ok(S.post('inbox.mode', { nomor: 'tg:777001', mode: 'Staf' }, TA), 'admin mengambil alih chat Telegram');
n = TG.length; PROMPT = '';
tg(777001, 'kak masih di sana?');
cek('setelah diambil alih, AI diam', !PROMPT && !kirimTG(n).some(x => String(x.b.chat_id) === '777001'));
n = TG.length;
r = ok(S.post('inbox.balas', { nomor: 'tg:777001', pesan: 'Halo Kak *Sari*, jadwal sudah kami catat.' }, TA), 'staf membalas dari Inbox');
kirim = kirimTG(n);
cek('balasan staf dikirim lewat bot ke chat yang benar', kirim.length === 1 && String(kirim[0].b.chat_id) === '777001' && /<b>Sari<\/b>/.test(kirim[0].b.text) && r.terkirim === true, kirim);
cek('balasan staf tercatat Terkirim', S.post('inbox.chat', { nomor: 'tg:777001' }, TA).data.pesan.some(p => p.oleh === 'Dewi' && p.status === 'Terkirim'));
cek('balasan staf ke Telegram tidak memakai Fonnte', TERKIRIM.length === 0);
FAKE['api.telegram.org/bot'] = (u, o) => { const m = u.split('/').pop(); TG.push({ m, b: JSON.parse(o.payload || '{}') }); return m === 'sendMessage' ? { code: 403, body: { ok: false, description: 'Forbidden: bot was blocked by the user' } } : { code: 200, body: { ok: true, result: {} } }; };
r = ok(S.post('inbox.balas', { nomor: 'tg:777001', pesan: 'tes' }, TA), 'balasan saat pasien memblokir bot tetap tercatat');
cek('galat Telegram dilaporkan ke staf', r && r.terkirim === false && /blocked/.test(r.galat));
FAKE['api.telegram.org/bot'] = (u, o) => { const m = u.split('/').pop(); TG.push({ m, b: JSON.parse(o.payload || '{}') }); return { code: 200, body: { ok: true, result: { message_id: 1 } } }; };
ok(S.post('inbox.mode', { nomor: 'tg:777001', mode: 'AI' }, TA), 'dikembalikan ke AI');
cek('id kontak Telegram palsu ditolak', S.post('inbox.chat', { nomor: 'tg:abc' }, TA).error.code === 'NOT_FOUND');
const tok = S.props.TELEGRAM_BOT_TOKEN; delete S.props.TELEGRAM_BOT_TOKEN;
cek('tanpa token bot, balas ke Telegram ditolak dengan pesan jelas', /Telegram/.test((S.post('inbox.balas', { nomor: 'tg:777001', pesan: 'x' }, TA).error || {}).message));
S.props.TELEGRAM_BOT_TOKEN = tok;

console.log('\n# 6. Telegram mode Campuran');
ok(S.post('integrasi.tgMode', { mode: 'campuran' }, T), 'mode campuran');
n = TG.length; PROMPT = '';
tg(777002, 'halo');
cek('campuran di jam shift: AI diam, pesan masuk Inbox "Diteruskan ke staf"', !PROMPT && !kirimTG(n).some(x => String(x.b.chat_id) === '777002') && S.post('inbox.chat', { nomor: 'tg:777002' }, TA).data.pesan[0].status === 'Diteruskan ke staf');
ok(S.post('integrasi.waAi', { hari: [] }, T), 'tanpa hari kerja → selalu di luar shift');
AI_JAWAB = { balas: 'Halo Kak, ada yang bisa dibantu?', niat: 'sapa', reservasi: {} };
n = TG.length;
tg(777002, 'halo lagi');
cek('campuran di luar shift: AI membalas lewat bot', kirimTG(n).some(x => String(x.b.chat_id) === '777002' && /dibantu/.test(x.b.text)));
AI_GAGAL = true; n = TG.length;
tg(777003, 'tolong');
tg(777003, 'tolong lagi');
const cad = kirimTG(n).filter(x => String(x.b.chat_id) === '777003');
cek('AI gagal → 1 balasan cadangan saja & ditandai perlu staf', cad.length === 1 && S.post('inbox.list', {}, TA).data.kontak.find(k => k.nomor === 'tg:777003').perlu_staf);
AI_GAGAL = false;
ok(S.post('integrasi.waAi', { hari: [0, 1, 2, 3, 4, 5, 6] }, T), 'hari kerja dikembalikan');

console.log('\n# 7. Chat tim terdaftar & keamanan');
const akunDok = S.post('integrasi.status', {}, T).data.google.akun.find(a => a.peran === 'dokter');
ok(S.post('integrasi.tgChat', { chat_id: '555001', pengguna_id: akunDok.id }, T), 'chat dokter didaftarkan');
ok(S.post('integrasi.tgMode', { mode: 'ai' }, T), 'mode chat AI');
n = TG.length; PROMPT = '';
tg(555001, '/start');
cek('chat tim terdaftar tetap dapat menu isi data (bukan AI pasien)', kirimTG(n).length === 1 && /Isi data klinik/.test(kirimTG(n)[0].b.text) && !PROMPT);
cek('chat tim tidak masuk Inbox', !S.post('inbox.list', {}, TA).data.kontak.some(k => k.nomor === 'tg:555001'));
n = TG.length;
tg(777009, '/chatid');
cek('/chatid selalu membalas Chat ID (untuk mendaftarkan staf baru)', kirimTG(n).length === 1 && /777009/.test(kirimTG(n)[0].b.text));
cek('/chatid tidak masuk Inbox', !S.post('inbox.list', {}, TA).data.kontak.some(k => k.nomor === 'tg:777009'));
n = TG.length;
segar(); S.telegram({ update_id: ++nUpd, message: { chat: { id: -100123, type: 'group' }, from: { first_name: 'X' }, text: 'halo grup' } }, S.props.TELEGRAM_WEBHOOK_SECRET);
cek('pesan grup diabaikan', kirimTG(n).length === 0 && !S.post('inbox.list', {}, TA).data.kontak.some(k => k.nomor === 'tg:-100123'));
n = TG.length;
segar(); S.telegram({ update_id: ++nUpd, message: { chat: { id: 777010, type: 'private' }, text: 'halo' } }, 'rahasia-salah');
cek('rahasia webhook Telegram salah diabaikan', TG.length === n);
cek('dokter tidak bisa membaca inbox Telegram', S.post('inbox.chat', { nomor: 'tg:777001' }, TD).error.code === 'FORBIDDEN');

console.log('\n# 8. Mode WhatsApp');
AI_JAWAB = { balas: 'Halo Kak dari AI', niat: 'sapa', reservasi: {} };
r = ok(S.post('integrasi.waAi', { mode: 'ai' }, T), 'mode WA: chat dengan AI (selalu)');
cek('status WA mode ai & aktif', r.mode === 'ai' && r.aktif === true);
let n0 = TERKIRIM.length;
wa('6281299990001', 'halo, jam buka?');
cek('mode AI selalu: AI membalas WA walau di jam shift', TERKIRIM.length === n0 + 1 && /dari AI/.test(TERKIRIM[TERKIRIM.length - 1].message));
ok(S.post('integrasi.waAi', { mode: 'campuran' }, T), 'mode WA: campuran');
n0 = TERKIRIM.length;
wa('6281299990002', 'halo');
cek('mode campuran: di jam shift AI diam (perilaku v1.6.0)', TERKIRIM.length === n0);
r = ok(S.post('integrasi.waAi', { mode: 'notifikasi' }, T), 'mode WA: notifikasi saja');
cek('notifikasi saja = asisten nonaktif', r.mode === 'notifikasi' && r.aktif === false);
ok(S.post('integrasi.waAi', { hari: [] }, T), 'di luar shift');
n0 = TERKIRIM.length;
wa('6281299990003', 'halo');
cek('notifikasi saja: di luar shift pun AI diam, pesan tetap di Inbox', TERKIRIM.length === n0 && S.post('inbox.chat', { nomor: '6281299990003' }, TA).data.pesan.length === 1);
r = ok(S.post('integrasi.waAi', { aktif: true }, T), 'kompatibel: aktif:true dari notifikasi');
cek('aktif:true → campuran', r.mode === 'campuran');
const rowMode = S.sheets.Pengaturan.data.find(x => x[0] === 'wa_mode');
rowMode[1] = ''; Object.keys(S.cache).forEach(k => delete S.cache[k]);
cek('data lama (wa_mode kosong, wa_ai_aktif Ya) terbaca campuran', S.post('integrasi.status', {}, T).data.wa.ai.mode === 'campuran');
const rowAktif = S.sheets.Pengaturan.data.find(x => x[0] === 'wa_ai_aktif');
rowAktif[1] = ''; Object.keys(S.cache).forEach(k => delete S.cache[k]);
cek('data lama (wa_ai_aktif kosong) terbaca notifikasi', S.post('integrasi.status', {}, T).data.wa.ai.mode === 'notifikasi');
cek('inbox.list memuat mode WA & Telegram', (L = S.post('inbox.list', {}, TA).data.status) && L.wa_mode === 'notifikasi' && L.tg_mode === 'ai');

console.log('\n# 9. Demo & versi');
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
const CCx = ctxL.CC;
cek('versi logika ≥ 1.7.0', /^(1\.([7-9]|\d{2})|[2-9]\.\d+)\./.test(CCx.VERSI));
cek('idKontak menerima tg:<angka> & menormalkan nomor WA', CCx.idKontak('tg:777001') === 'tg:777001' && CCx.idKontak('tg:-100') === 'tg:-100' && CCx.idKontak('0812-3456-7890') === '6281234567890' && CCx.idKontak('tg:abc') === '');
cek('kanalDari', CCx.kanalDari('tg:1') === 'telegram' && CCx.kanalDari('628123') === 'wa');
const fs = require('fs'), path = require('path');
const kode = ['backend/Integrasi.gs', 'backend/Logika.gs', 'docs/js/integrasi.js', 'docs/js/inbox.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
cek('tidak ada token/kunci tertulis di kode', !/AAEhRahasia|AIzaKunci|TOKENFONNTE/.test(kode));
cek('semua berkas logika identik dengan sumber', fs.readFileSync(path.join(__dirname, '../backend/Logika.gs'), 'utf8').indexOf(fs.readFileSync(path.join(__dirname, '../shared/logika.js'), 'utf8').slice(200, 2000)) >= 0);

console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
