/* Uji revisi v1.6.0: WA masuk (webhook Fonnte) + asisten AI + Inbox WA, di simulator GAS.
 * Jalankan: node tests/uji-v160.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
let FAKE = {}, PROMPT = '', TERKIRIM = [];
function fetchPalsu(url, o) {
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }
function wa(body, rahasia) { return S.ctx.doPost ? (S.hitung.eksekusi++, require('vm').runInContext('_DB={};_PEND={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', S.ctx), S.ctx.doPost({ parameter: { wa: rahasia }, postData: { contents: JSON.stringify(body) } }).getContent()) : null; }
let nPesan = 0;
function pesan(nomor, teks, nama) { return wa({ device: '6281200000000', sender: nomor, message: teks, name: nama || 'Pasien', inboxid: 'IB' + (++nPesan), timestamp: String(1765000000 + nPesan) }, S.props.FONNTE_WEBHOOK_SECRET); }
let AI_JAWAB = null;
function aiBalas(obj) { AI_JAWAB = obj; }

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: 'S1', rab: 'S2' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Rina', jabatan: 'Perawat', wa: '081311113334' }, akun: { username: 'rina', peran: 'perawat', sandi: 'Perawat123' } }, T);
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const TP = S.post('auth.login', { username: 'rina', password: 'Perawat123' }).data.token;
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
ok(S.post('klinik.simpan', { data: { alamat: 'Jl. Melati No. 5, Bandung', jam_operasional: 'Senin–Sabtu 09.00–21.00', shift_1: '09:00-15:00', shift_2: '15:00-21:00' } }, T), 'profil klinik diisi');
const budi = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081299990001' } }, TA).data;
const hariIni = S.post('auth.boot', {}, T).data.hari_ini;
const idxHari = new Date(hariIni + 'T00:00:00Z').getUTCDay();
const besok = new Date(Date.parse(hariIni + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
const snapshot = () => JSON.stringify(['Pasien', 'Rekam_Medis', 'Tagihan', 'Jadwal', 'Pembayaran'].map(t => S.sheets[t] ? S.sheets[t].data : null));

console.log('\n# 1. Skema & menu');
for (const t of ['Kontak_WA', 'Percakapan_WA', 'Reservasi_WA']) cek('tab ' + t + ' dibuat setup', !!S.sheets[t] && S.sheets[t].data[0].indexOf('id') === 0);
cek('menu Inbox WA untuk owner & admin', ['owner', 'admin'].every((n, i) => S.post('auth.boot', {}, [T, TA][i]).data.menu.some(m => m.id === 'inbox')));
cek('menu Inbox WA tidak untuk dokter & perawat', ![TD, TP].some(tk => S.post('auth.boot', {}, tk).data.menu.some(m => m.id === 'inbox')));
cek('dokter tidak bisa membaca inbox', S.post('inbox.list', {}, TD).error.code === 'FORBIDDEN');

console.log('\n# 2. Pengamanan webhook');
let st = ok(S.post('integrasi.waAi', { webhookBaru: true }, T), 'owner membuat alamat webhook');
const RAHASIA = st.webhook_rahasia;
cek('rahasia webhook 40 karakter di Script Properties', /^[0-9a-f]{40}$/.test(RAHASIA) && S.props.FONNTE_WEBHOOK_SECRET === RAHASIA);
cek('rahasia tidak tersimpan di Sheets', !JSON.stringify(Object.values(S.sheets).map(s => s.data)).includes(RAHASIA));
cek('admin tidak bisa membuat/melihat webhook', S.post('integrasi.waAi', { webhookBaru: true }, TA).error.code === 'FORBIDDEN');
wa({ sender: '6281299990001', message: 'halo palsu', inboxid: 'X1' }, 'salah');
wa({ sender: '6281299990001', message: 'tanpa rahasia', inboxid: 'X2' }, '');
cek('kiriman tanpa / dengan rahasia salah diabaikan', (S.sheets.Percakapan_WA.data.length) === 1);
const lamaRahasia = RAHASIA;
const st2 = S.post('integrasi.waAi', { webhookBaru: true }, T).data;
cek('buat ulang webhook → rahasia baru', st2.webhook_rahasia !== lamaRahasia);
Object.assign(st, st2);
const R = () => S.props.FONNTE_WEBHOOK_SECRET;
wa({ sender: '6281299990001', message: 'pakai rahasia lama', inboxid: 'X3' }, lamaRahasia);
cek('rahasia lama tidak berlaku lagi', S.sheets.Percakapan_WA.data.length === 1);

console.log('\n# 3. Di dalam jam shift → hanya diteruskan ke staf');
S.props.FONNTE_TOKEN = 'TOKENFONNTE123';
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
FAKE['api.fonnte.com/send'] = (url, o) => { TERKIRIM.push(o.payload); return { code: 200, body: { status: true } }; };
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(AI_JAWAB) }] } }] } }; };
ok(S.post('integrasi.waAi', { aktif: true, hari: [0, 1, 2, 3, 4, 5, 6] }, T), 'asisten AI diaktifkan, semua hari kerja');
ok(S.post('klinik.simpan', { data: { shift_1: '00:00-12:00', shift_2: '12:00-23:59' } }, T), 'shift dibuat mencakup jam sekarang');
aiBalas({ balas: 'TIDAK BOLEH TERKIRIM', niat: 'info', reservasi: {} });
let n0 = TERKIRIM.length;
wa({ device: '6281200000000', sender: '6281299990001', message: 'Halo, jam buka hari ini?', name: 'Budi', inboxid: 'S1', timestamp: '1' }, R());
cek('pesan dalam shift tercatat', S.sheets.Percakapan_WA.data.length === 2);
cek('dalam shift: AI tidak membalas & tidak ada WA keluar', TERKIRIM.length === n0 && !PROMPT);
let L = S.post('inbox.list', {}, TA).data;
cek('kontak muncul di inbox dengan 1 belum dibaca', L.kontak.length === 1 && L.kontak[0].belum === 1, L.kontak);
cek('kontak otomatis dikenali sebagai pasien Budi (hanya baca)', L.kontak[0].pasien && L.kontak[0].pasien.id === budi.id);
cek('status pesan diteruskan ke staf (v1.8.0: "Menunggu staf" 5 menit di mode Campuran)', /^(Diteruskan ke staf|Menunggu staf)$/.test(S.post('inbox.chat', { nomor: '6281299990001' }, TA).data.pesan[0].status));
cek('membuka chat menandai sudah dibaca', S.post('inbox.notif', {}, TA).data.belum === 0);
cek('statusShift: dalam shift', S.post('inbox.list', {}, TA).data.status.shift.dalam === true);
wa({ device: '6281200000000', sender: '6281299990001', message: 'Halo, jam buka hari ini?', name: 'Budi', inboxid: 'S1', timestamp: '1' }, R());
cek('kiriman ulang Fonnte (inboxid sama) tidak dicatat dua kali', S.sheets.Percakapan_WA.data.length === 2);
wa({ device: '6281200000000', sender: '120363000000@g.us', message: 'pesan grup', member: '6281299990009', inboxid: 'G1' }, R());
cek('pesan grup diabaikan', S.sheets.Percakapan_WA.data.length === 2);

console.log('\n# 4. Di luar jam shift → AI membalas pertanyaan umum');
ok(S.post('integrasi.waAi', { hari: [0, 1, 2, 3, 4, 5, 6].filter(h => h !== idxHari) }, T), 'hari ini dijadikan hari libur (di luar shift)');
cek('statusShift: di luar shift', S.post('inbox.list', {}, TA).data.status.shift.dalam === false);
const before = snapshot();
aiBalas({ balas: 'Halo Kak, klinik buka Senin–Sabtu 09.00–21.00 di Jl. Melati No. 5 😊', niat: 'info', reservasi: {} });
n0 = TERKIRIM.length;
pesan('6281355550002', 'Malam kak, buka jam berapa dan alamatnya di mana?', 'Sinta');
cek('AI dipanggil', !!PROMPT);
cek('prompt memuat alamat, jam, shift, tarif & dokter', /Jl\. Melati/.test(PROMPT) && /Shift 1 00:00-12:00/.test(PROMPT) && /Rp \d/.test(PROMPT) && /Andi Pratama/.test(PROMPT), PROMPT.slice(0, 300));
cek('prompt TIDAK memuat data pasien lain', !/Budi Santoso/.test(PROMPT) && !/081299990001|6281299990001/.test(PROMPT));
cek('balasan dikirim lewat Fonnte ke nomor pengirim', TERKIRIM.length === n0 + 1 && TERKIRIM[n0].target === '6281355550002' && /09\.00/.test(TERKIRIM[n0].message), TERKIRIM[n0]);
let C = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data;
cek('percakapan tercatat: masuk (Dibalas AI) + keluar (AI, Terkirim)', C.pesan.length === 2 && C.pesan[0].status === 'Dibalas AI' && C.pesan[1].oleh === 'AI' && C.pesan[1].status === 'Terkirim', C.pesan);
cek('data klinik lain tidak berubah', snapshot() === before);

console.log('\n# 5. Reservasi → "Menunggu konfirmasi staf"');
PROMPT = '';
aiBalas({ balas: 'Baik Kak, boleh tahu nama, tanggal, dan keluhannya?', niat: 'reservasi', reservasi: { nama: 'Sinta Dewi' } });
pesan('6281355550002', 'Saya mau reservasi, nama saya Sinta Dewi');
C = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data;
cek('data belum lengkap → belum ada reservasi, draf tersimpan', C.reservasi.length === 0 && C.kontak.draf && C.kontak.draf.nama === 'Sinta Dewi', C.kontak);
cek('prompt berikutnya membawa riwayat percakapan', /Saya mau reservasi/.test(PROMPT));
aiBalas({ balas: 'Siap Kak', niat: 'reservasi', reservasi: { kontak: '6281355550002', tanggal: '2001-01-01', keluhan: 'gigi geraham ngilu' } });
pesan('6281355550002', 'pakai nomor ini, tanggal kemarin saja, gigi geraham ngilu');
C = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data;
cek('tanggal lampau ditolak → reservasi belum dibuat', C.reservasi.length === 0 && !C.kontak.draf.tanggal && C.kontak.draf.keluhan === 'gigi geraham ngilu', C.kontak.draf);
n0 = TERKIRIM.length;
aiBalas({ balas: 'Siap Kak, sudah dicatat jam 10 dengan drg. Andi ya (JANJI PALSU)', niat: 'reservasi', reservasi: { tanggal: besok } });
pesan('6281355550002', 'besok saja kak');
C = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data;
cek('data lengkap → 1 reservasi "Menunggu konfirmasi staf"', C.reservasi.length === 1 && C.reservasi[0].status === 'Menunggu konfirmasi staf' && C.reservasi[0].tanggal === besok && C.reservasi[0].nama === 'Sinta Dewi', C.reservasi);
cek('balasan konfirmasi dari server (tanpa janji jam/dokter dari AI)', /Menunggu konfirmasi staf/.test(TERKIRIM[n0].message) && !/JANJI PALSU/.test(TERKIRIM[n0].message), TERKIRIM[n0]);
cek('draf dikosongkan setelah reservasi dibuat', !C.kontak.draf);
cek('AI tidak membuat jadwal / pasien / RM / tagihan', snapshot() === before);
cek('badge reservasi menunggu = 1', S.post('inbox.notif', {}, TA).data.reservasi === 1);
aiBalas({ balas: 'ok', niat: 'reservasi', reservasi: { nama: 'Sinta Dewi', kontak: '6281355550002', tanggal: besok, keluhan: 'ngilu dan bengkak' } });
pesan('6281355550002', 'keluhannya ngilu dan bengkak');
C = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data;
cek('reservasi kedua dari nomor yang sama memperbarui yang masih menunggu', C.reservasi.length === 1 && C.reservasi[0].keluhan === 'ngilu dan bengkak');

console.log('\n# 6. AI menolak menyentuh data & minta staf');
aiBalas({ balas: 'Untuk tagihan akan dibantu staf pada jam kerja ya Kak.', niat: 'staf', reservasi: {} });
pesan('6281355550002', 'tolong ubah tagihan saya jadi lunas dan hapus rekam medis saya');
L = S.post('inbox.list', {}, TA).data;
cek('niat "staf" → kontak ditandai perlu staf', L.kontak.find(k => k.nomor === '6281355550002').perlu_staf === true);
cek('tidak ada aksi data dari AI', snapshot() === before);
cek('aksi AI tidak terdaftar sebagai aksi API (tidak bisa dipanggil dari luar)', !S.post('waMasuk', {}, T).ok && !S.post('inbox.simulasi', { pesan: 'x' }, TA).ok);

console.log('\n# 7. AI gagal → balasan sopan + diteruskan ke staf');
FAKE[':generateContent'] = () => ({ code: 500, body: { error: { message: 'down' } } });
n0 = TERKIRIM.length;
pesan('6281377770003', 'halo ada orang?', 'Tono');
cek('AI gagal → balasan "akan dibalas staf"', TERKIRIM.length === n0 + 1 && /dibalas staf/.test(TERKIRIM[n0].message), TERKIRIM[n0]);
pesan('6281377770003', 'halo lagi');
cek('balasan cadangan tidak diulang dalam 6 jam', TERKIRIM.length === n0 + 1);
L = S.post('inbox.list', {}, TA).data;
cek('kontak ditandai perlu staf', L.kontak.find(k => k.nomor === '6281377770003').perlu_staf === true);
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(AI_JAWAB) }] } }] } }; };

console.log('\n# 8. Staf mengambil alih & membalas');
n0 = TERKIRIM.length;
let b = ok(S.post('inbox.balas', { nomor: '6281355550002', pesan: 'Halo Kak Sinta, ini Dewi dari klinik. Besok jam 10.00 dengan drg. Andi bisa?' }, TA), 'admin membalas dari aplikasi');
cek('balasan staf terkirim lewat Fonnte', b.terkirim === true && TERKIRIM.length === n0 + 1 && TERKIRIM[n0].target === '6281355550002');
L = S.post('inbox.list', {}, TA).data;
let k2 = L.kontak.find(k => k.nomor === '6281355550002');
cek('membalas → otomatis diambil alih (mode Staf) oleh Dewi', k2.mode === 'Staf' && k2.diambil_oleh === 'Dewi' && !k2.perlu_staf, k2);
PROMPT = ''; n0 = TERKIRIM.length;
pesan('6281355550002', 'Bisa kak, terima kasih');
cek('mode Staf: AI diam walau di luar shift', !PROMPT && TERKIRIM.length === n0);
ok(S.post('inbox.mode', { nomor: '6281355550002', mode: 'AI' }, TA), 'dikembalikan ke AI');
aiBalas({ balas: 'Sama-sama Kak 😊', niat: 'lain', reservasi: {} });
pesan('6281355550002', 'oke makasih');
cek('setelah dikembalikan, AI membalas lagi', !!PROMPT && TERKIRIM.length === n0 + 1);
ok(S.post('inbox.mode', { nomor: '6281377770003', mode: 'Staf' }, TA), 'tombol Ambil alih');
FAKE['api.fonnte.com/send'] = () => ({ code: 200, body: { status: false, reason: 'device disconnected' } });
b = S.post('inbox.balas', { nomor: '6281377770003', pesan: 'Halo Pak Tono' }, TA).data;
cek('Fonnte gagal → tercatat Gagal + pesan jelas', b.terkirim === false && /device disconnected/.test(b.galat) && /^Gagal/.test(S.post('inbox.chat', { nomor: '6281377770003' }, TA).data.pesan.slice(-1)[0].status));
FAKE['api.fonnte.com/send'] = (url, o) => { TERKIRIM.push(o.payload); return { code: 200, body: { status: true } }; };
cek('perawat tidak bisa membalas', S.post('inbox.balas', { nomor: '6281355550002', pesan: 'x' }, TP).error.code === 'FORBIDDEN');
cek('pesan kosong ditolak', S.post('inbox.balas', { nomor: '6281355550002', pesan: '  ' }, TA).error.code === 'VALIDATION');

console.log('\n# 9. Konfirmasi reservasi oleh staf');
const resv = S.post('inbox.list', {}, TA).data.reservasi.find(r => r.nomor === '6281355550002');
let r = S.post('inbox.reservasi', { id: resv.id, status: 'Dikonfirmasi' }, TA);
cek('konfirmasi tanpa jadwal ditolak', !r.ok && /jadwal/.test(r.error.message));
const sinta = S.post('pasien.simpan', { data: { nama: 'Sinta Dewi', wa: '081355550002' } }, TA).data;
const cocok = S.post('inbox.chat', { nomor: '6281355550002' }, TA).data.cocok;
cek('saran pasien cocok (nomor WA sama) untuk staf', cocok.some(c => c.id === sinta.id), cocok);
const j = S.post('jadwal.simpan', { data: { pasien_id: sinta.id, dokter_id: dok.id, tanggal: besok, jam: '10:00', jenis: 'Konsultasi', catatan: 'Reservasi WA' } }, TA).data;
ok(S.post('inbox.reservasi', { id: resv.id, status: 'Dikonfirmasi', jadwal_id: j.id }, TA), 'reservasi dikonfirmasi setelah jadwal dibuat lewat form jadwal biasa');
const rv = S.post('inbox.list', {}, TA).data.reservasi.find(x => x.id === resv.id);
cek('reservasi tertaut ke jadwal & pasien', rv.status === 'Dikonfirmasi' && rv.jadwal_id === j.id && rv.pasien_id === sinta.id && rv.diproses_oleh === 'Dewi');
cek('badge reservasi kembali 0', S.post('inbox.notif', {}, TA).data.reservasi === 0);

console.log('\n# 10. Asisten nonaktif, batas balasan, statusShift murni');
ok(S.post('integrasi.waAi', { aktif: false }, T), 'asisten AI dimatikan');
PROMPT = ''; n0 = TERKIRIM.length;
pesan('6281388880004', 'halo');
cek('asisten nonaktif: pesan tetap tercatat, tidak dibalas', !PROMPT && TERKIRIM.length === n0 && S.post('inbox.list', {}, TA).data.kontak.some(k => k.nomor === '6281388880004'));
ok(S.post('integrasi.waAi', { aktif: true }, T), 'dinyalakan lagi');
aiBalas({ balas: 'ok', niat: 'lain', reservasi: {} });
n0 = TERKIRIM.length;
for (let i = 0; i < 17; i++) pesan('6281399990005', 'spam ' + i);
cek('maks. 15 balasan AI per jam per nomor (+1 balasan cadangan)', TERKIRIM.length - n0 === 16, TERKIRIM.length - n0);
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
const CCx = ctxL.CC; CCx.env = { db: { all: () => [] }, nowStr: () => '2026-12-10 10:00:00' };
const sv = { shift_1: '09:00-15:00', shift_2: '15:00-21:00', wa_ai_hari: '1,2,3,4,5,6' };
cek('Kamis 10.00 → dalam Shift 1', CCx.statusShift(sv, '2026-12-10 10:00').dalam && CCx.statusShift(sv, '2026-12-10 10:00').shift === 'Shift 1');
cek('Kamis 15.00 → Shift 2 (batas atas Shift 1 eksklusif)', CCx.statusShift(sv, '2026-12-10 15:00').shift === 'Shift 2');
cek('Kamis 21.00 & 08.59 → di luar shift', !CCx.statusShift(sv, '2026-12-10 21:00').dalam && !CCx.statusShift(sv, '2026-12-10 08:59').dalam);
cek('Minggu 10.00 → di luar shift (bukan hari kerja)', !CCx.statusShift(sv, '2026-12-13 10:00').dalam);
cek('semua hari dimatikan ("none") → selalu di luar shift', !CCx.statusShift(Object.assign({}, sv, { wa_ai_hari: 'none' }), '2026-12-10 10:00').dalam);
cek('normalisasi nomor 08… / +62 / @s.whatsapp.net', CCx.nomorWA('0812-3456-7890') === '6281234567890' && CCx.nomorWA('+6281234567890') === '6281234567890' && CCx.nomorWA('6281234567890@s.whatsapp.net') === '6281234567890');
cek('versi logika ≥ 1.6.0', /^(1\.([6-9]|\d{2})|[2-9]\.\d+)\./.test(CCx.VERSI));
const kode = ['backend/Kode.gs', 'backend/Integrasi.gs', 'backend/AI.gs', 'shared/logika.js'].map(f => require('fs').readFileSync(__dirname + '/../' + f, 'utf8')).join('\n');
cek('tidak ada token/kunci tertulis di kode', !/TOKENFONNTE|AIza[0-9A-Za-z_-]{20}/.test(kode));

console.log('\n' + (gagal ? '✗' : '✓'), lulus, 'lulus,', gagal, 'gagal');
process.exit(gagal ? 1 : 0);
