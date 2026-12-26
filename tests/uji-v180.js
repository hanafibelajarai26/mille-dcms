/* Uji revisi v1.8.0: gaya bahasa AI, Telegram tanya-jawab untuk tim, tunggu staf 5 menit (WA Campuran),
 * instruksi tambahan AI, modul Bendahara (peran baru). Jalankan: node tests/uji-v180.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
let FAKE = {}, PROMPT = '', PROMPTS = [], TERKIRIM = [], TG = [];
function fetchPalsu(url, o) {
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }
function kode(r) { return r && r.error && r.error.code; }
function segar() { require('vm').runInContext('_DB={};_PEND={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', S.ctx); Object.keys(S.cache).forEach(k => delete S.cache[k]); }
let nWa = 0, nUpd = 0;
function wa(nomor, teks) { segar(); S.hitung.eksekusi++; return S.ctx.doPost({ parameter: { wa: S.props.FONNTE_WEBHOOK_SECRET }, postData: { contents: JSON.stringify({ device: '6281200000000', sender: nomor, message: teks, name: 'Pasien', inboxid: 'W' + (++nWa), timestamp: String(1765000000 + nWa) }) } }).getContent(); }
function tg(chat, teks) { segar(); return S.telegram({ update_id: ++nUpd, message: { chat: { id: chat, type: 'private' }, from: { first_name: 'Tim' }, text: teks } }, S.props.TELEGRAM_WEBHOOK_SECRET); }
function tunggu() { segar(); return S.jalankan('cekTungguWA_'); }
const kirimTG = (n) => TG.slice(n).filter(x => x.m === 'sendMessage');
let AI_JAWAB = { balas: 'Halo Kak dari AI', niat: 'info', reservasi: {} };
function pesanWA(nomor) { segar(); return S.post('inbox.chat', { nomor }, TA).data.pesan; }
/** mundurkan waktu pesan masuk nomor ini (menit) supaya batas 5 menit bisa diuji tanpa menunggu */
function mundur(nomor, menit) {
  const d = S.sheets.Percakapan_WA.data, h = d[0], iW = h.indexOf('waktu'), iN = h.indexOf('nomor');
  d.slice(1).forEach(r => { if (r[iN] === nomor) { const t = new Date(new Date(String(r[iW]).replace(' ', 'T') + 'Z').getTime() - menit * 60e3); r[iW] = t.toISOString().slice(0, 19).replace('T', ' '); } });
  segar();
}

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: 'S1' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
const adm = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T).data;
const bdh = ok(S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Sinta', jabatan: 'Bendahara', wa: '081311113335' }, akun: { username: 'sinta', peran: 'bendahara', sandi: 'Bendahara123' } }, T), 'owner membuat akun peran Bendahara');
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Rina', jabatan: 'Perawat', wa: '081311113334' }, akun: { username: 'rina', peran: 'perawat', sandi: 'Perawat123' } }, T);
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
const TP = S.post('auth.login', { username: 'rina', password: 'Perawat123' }).data.token;
const lb = S.post('auth.login', { username: 'sinta', password: 'Bendahara123' });
const TB = lb.data && lb.data.token;
cek('bendahara bisa login', !!TB, lb.error);
const hariIni = S.post('auth.boot', {}, T).data.hari_ini, bulan = hariIni.slice(0, 7);
const bulanLalu = (() => { const d = new Date(bulan + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();

console.log('\n# 1. Peran Bendahara & akses modul');
cek('tab Gaji_Bayar dibuat setup', !!S.sheets.Gaji_Bayar && S.sheets.Gaji_Bayar.data[0][0] === 'id');
const menuB = S.post('auth.boot', {}, TB).data.menu.map(m => m.id);
cek('menu Bendahara tampil untuk bendahara', menuB.includes('bendahara'), menuB);
cek('bendahara tidak melihat Kasir/Laporan/Rekam Medis/Integrasi', !['kasir', 'laporan', 'rekam', 'integrasi', 'inbox'].some(x => menuB.includes(x)), menuB);
cek('label peran Bendahara', S.post('auth.boot', {}, TB).data.me.label_peran === 'Bendahara');
cek('owner melihat menu Bendahara', S.post('auth.boot', {}, T).data.menu.some(m => m.id === 'bendahara'));
cek('admin, dokter, perawat tidak melihat menu Bendahara', [TA, TD, TP].every(tk => !S.post('auth.boot', {}, tk).data.menu.some(m => m.id === 'bendahara')));
for (const [nm, tk] of [['admin', TA], ['dokter', TD], ['perawat', TP]]) {
  cek(nm + ' ditolak membuka data bendahara (server)', ['bdh.ringkas', 'bdh.fee', 'bdh.gaji', 'bdh.pengeluaran', 'bdh.aturan'].every(a => kode(S.post(a, {}, tk)) === 'FORBIDDEN'));
  cek(nm + ' ditolak menulis data bendahara (server)', ['bdh.aturanSimpan', 'bdh.gajiSimpan', 'bdh.bayarFee', 'bdh.pengeluaranSimpan', 'bdh.gajiBatal'].every(a => kode(S.post(a, {}, tk)) === 'FORBIDDEN'));
}
cek('bendahara ditolak membuka Kasir', kode(S.post('kasir.list', {}, TB)) === 'FORBIDDEN');
cek('tanpa login ditolak', !S.post('bdh.ringkas', {}).ok);
cek('menu bawah HP bendahara memuat Bendahara', JSON.stringify(S.post('auth.boot', {}, TB).data.bawah) === JSON.stringify(['dashboard', 'bendahara', 'jadwal', 'pasien']));
cek('bendahara hanya bisa melihat modul umum (ubah status jadwal ditolak)', kode(S.post('jadwal.status', { id: 'x', status: 'Hadir' }, TB)) === 'FORBIDDEN' && S.post('pasien.list', {}, TB).ok);
cek('bendahara tetap bisa ganti sandi & simpan preferensi', S.post('pref.simpan', { tema: 'gelap' }, TB).ok);

console.log('\n# 2. Aturan jasa dokter');
const at = ok(S.post('bdh.aturan', {}, TB), 'bendahara membuka aturan jasa');
cek('persen bawaan 40%', at.default === 40);
const tA = 'TDK-TAMBAL', tB = (at.tindakan.find(t => t.id !== tA && t.id !== 'TDK-KONSUL') || {}).id;
cek('daftar tindakan dari Master Data', at.tindakan.length > 2 && !!tB && at.tindakan.some(t => t.id === tA));
cek('persen > 100 ditolak', kode(S.post('bdh.aturanSimpan', { default: 40, tindakan: [{ id: tB, persen: 150, lab: 0 }] }, TB)) === 'VALIDATION');
cek('persen bawaan negatif ditolak', kode(S.post('bdh.aturanSimpan', { default: -1, tindakan: [] }, TB)) === 'VALIDATION');
let r = ok(S.post('bdh.aturanSimpan', { default: 40, tindakan: [{ id: tB, persen: 60, lab: 50000 }, { id: tA, persen: null, lab: 0 }] }, TB), 'simpan: tindakan B 60% + biaya lab 50.000');
cek('hanya tindakan yang diubah disimpan sebagai khusus', r.khusus === 1);
const at2 = S.post('bdh.aturan', {}, T).data;
cek('owner melihat aturan yang sama', at2.tindakan.find(t => t.id === tB).persen === 60 && at2.tindakan.find(t => t.id === tB).lab === 50000 && at2.tindakan.find(t => t.id === tA).persen === null);

console.log('\n# 3. Jasa dokter (sharing fee)');
const ps = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081299990001' } }, TA).data;
const rm1 = ok(S.post('rm.simpan', { data: { pasien_id: ps.id, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: [tA, tB], rincian_tindakan: [{ id: tA, harga: 100000 }, { id: tB, harga: 300000 }] } }, TD), 'dokter mengisi RM (tagihan 400.000)');
const fee = ok(S.post('bdh.fee', { periode: bulan }, TB), 'bendahara membuka jasa dokter');
let o = fee.dokter.find(x => x.dokter_id === dok.id);
cek('jasa = 100.000×40% + (300.000−50.000)×60% = 190.000', o && o.fee === 190000, o);
cek('tarif kotor 400.000, biaya lab 50.000, 2 baris rincian', o && o.kotor === 400000 && o.lab === 50000 && o.baris.length === 2);
cek('rincian per tindakan memuat persen', o && o.baris.find(b => b.kode === tB).persen === 60 && o.baris.find(b => b.kode === tA).persen === 40);
cek('bulan lain tidak ikut', !S.post('bdh.fee', { periode: bulanLalu }, TB).data.dokter.length);
// tagihan dibatalkan tidak dihitung
const iSt = S.sheets.Tagihan.data[0].indexOf('status');
const rm2 = S.post('rm.simpan', { data: { pasien_id: ps.id, jenis: 'Baru', diagnosa: 'X', tindakan_kode: [tA], rincian_tindakan: [{ id: tA, harga: 500000 }] } }, TD).data;
S.sheets.Tagihan.data.forEach(row => { if (row[0] === rm2.tagihan_id) row[iSt] = 'Batal'; }); segar();
cek('tagihan Batal tidak dihitung', S.post('bdh.fee', { periode: bulan }, TB).data.dokter.find(x => x.dokter_id === dok.id).fee === 190000);
r = ok(S.post('bdh.bayarFee', { periode: bulan, dokter_id: dok.id }, TB), 'tandai jasa dokter dibayar');
cek('nominal dibayar dikunci = hitungan server', r.nominal === 190000);
cek('tidak bisa dibayar dua kali', kode(S.post('bdh.bayarFee', { periode: bulan, dokter_id: dok.id }, TB)) === 'VALIDATION');
o = S.post('bdh.fee', { periode: bulan }, TB).data.dokter.find(x => x.dokter_id === dok.id);
cek('status dokter: dibayar', o.dibayar && !!o.bayar_id);
cek('dokter tanpa tindakan tidak bisa dibayar', kode(S.post('bdh.bayarFee', { periode: bulanLalu, dokter_id: dok.id }, TB)) === 'VALIDATION');
ok(S.post('bdh.gajiBatal', { id: o.bayar_id }, TB), 'catatan bayar bisa dibatalkan');
cek('setelah dibatalkan bisa dicatat ulang', S.post('bdh.bayarFee', { periode: bulan, dokter_id: dok.id }, T).ok);

console.log('\n# 4. Gaji staf');
let gj = ok(S.post('bdh.gaji', { periode: bulan }, TB), 'daftar gaji pegawai');
cek('pegawai aktif tampil (admin, perawat, bendahara)', ['Dewi', 'Rina', 'Sinta'].every(n => gj.pegawai.some(p => p.nama === n)), gj.pegawai);
const pDewi = gj.pegawai.find(p => p.nama === 'Dewi');
ok(S.post('bdh.gajiSimpan', { periode: bulan, pegawai_id: pDewi.pegawai_id, nominal: 3500000, catatan: 'pokok' }, TB), 'catat gaji Dewi 3.500.000');
ok(S.post('bdh.gajiSimpan', { periode: bulan, pegawai_id: pDewi.pegawai_id, nominal: 3600000, catatan: 'pokok + lembur' }, TB), 'ubah gaji Dewi jadi 3.600.000');
gj = S.post('bdh.gaji', { periode: bulan }, TB).data;
cek('ubah gaji tidak membuat baris dobel', S.sheets.Gaji_Bayar.data.filter(x => x[3] === pDewi.pegawai_id).length === 1 && gj.pegawai.find(p => p.nama === 'Dewi').nominal === 3600000);
cek('pegawai tidak dikenal ditolak', kode(S.post('bdh.gajiSimpan', { periode: bulan, pegawai_id: 'PGW-X', nominal: 1 }, TB)) === 'NOT_FOUND');

console.log('\n# 5. Pengeluaran');
cek('nominal 0 ditolak', kode(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: 'Sewa', nominal: 0 } }, TB)) === 'VALIDATION');
cek('kategori kosong ditolak', kode(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: '', nominal: 1000 } }, TB)) === 'VALIDATION');
const k1 = ok(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: 'Sewa', nominal: 2000000, keterangan: 'Sewa ruko' } }, TB), 'catat pengeluaran kategori baru "Sewa"');
const k2 = ok(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: 'Listrik', nominal: 500000 } }, TB), 'catat pengeluaran Listrik');
ok(S.post('bdh.pengeluaranSimpan', { data: { id: k2.id, tanggal: hariIni, kategori: 'Listrik', nominal: 450000 } }, TB), 'ubah pengeluaran');
ok(S.post('bdh.pengeluaranHapus', { id: k1.id }, TB), 'hapus pengeluaran');
let kl = S.post('bdh.pengeluaran', { periode: bulan }, TB).data;
cek('daftar & total pengeluaran sesuai (hapus = tidak dihitung)', kl.items.length === 1 && kl.total === 450000, kl);
cek('kategori kustom muncul sebagai pilihan', kl.kategori.includes('Sewa') && kl.kategori.includes('Listrik'));

console.log('\n# 6. Ringkasan pendapatan');
const hb = S.sheets.Pembayaran.data[0], baris = (o) => hb.map(c => o[c] !== undefined ? o[c] : '');
S.sheets.Pembayaran.data.push(baris({ id: 'BYR-T1', ref_id: rm1.tagihan_id, tanggal: hariIni, nominal: 500000, metode: 'Tunai', jenis: 'Pelunasan' }));
S.sheets.Pembayaran.data.push(baris({ id: 'BYR-T2', ref_id: rm1.tagihan_id, tanggal: hariIni, nominal: 250000, metode: 'QRIS', jenis: 'Cicilan' }));
S.sheets.Pembayaran.data.push(baris({ id: 'BYR-T3', ref_id: rm1.tagihan_id, tanggal: hariIni, nominal: 999999, metode: 'Tunai', jenis: 'Batal' }));
S.sheets.Pembayaran.data.push(baris({ id: 'BYR-T4', ref_id: rm1.tagihan_id, tanggal: bulanLalu + '-15', nominal: 777777, metode: 'Tunai', jenis: 'Pelunasan' }));
segar();
const rk = ok(S.post('bdh.ringkas', { periode: bulan }, TB), 'ringkasan bulan ini');
cek('pendapatan = pembayaran bulan ini tanpa yang Batal (750.000)', rk.pendapatan === 750000, rk);
cek('pendapatan per metode', rk.pendapatan_metode.Tunai === 500000 && rk.pendapatan_metode.QRIS === 250000);
cek('pengeluaran, gaji staf, jasa dokter', rk.pengeluaran === 450000 && rk.gaji_pegawai === 3600000 && rk.sharing_dokter === 190000, rk);
cek('laba = 750.000 − 450.000 − 3.600.000 − 190.000', rk.laba === 750000 - 450000 - 3600000 - 190000);
cek('owner melihat ringkasan yang sama', S.post('bdh.ringkas', { periode: bulan }, T).data.laba === rk.laba);
cek('periode tidak valid → bulan ini', S.post('bdh.ringkas', { periode: 'x' }, TB).data.periode === bulan);

console.log('\n# 7. Gaya bahasa & instruksi tambahan');
cek('admin tidak boleh mengubah gaya bahasa', kode(S.post('integrasi.gaya', { gaya: 'hangat' }, TA)) === 'FORBIDDEN');
cek('gaya tidak dikenal ditolak', kode(S.post('integrasi.gaya', { gaya: 'galak' }, T)) === 'VALIDATION');
cek('instruksi > 1000 karakter ditolak', kode(S.post('integrasi.gaya', { gaya: 'hangat', instruksi: 'x'.repeat(1001) }, T)) === 'VALIDATION');
cek('bawaan: gaya sopan', S.post('integrasi.status', {}, T).data.wa.ai.gaya === 'sopan');
r = ok(S.post('integrasi.gaya', { gaya: 'hangat', instruksi: 'Parkir motor gratis di depan klinik.' }, T), 'owner memilih Santai & hangat + instruksi');
cek('label gaya', r.label === 'Santai & hangat');
const stAi = S.post('integrasi.status', {}, T).data.wa.ai;
cek('status memuat gaya & instruksi', stAi.gaya === 'hangat' && /Parkir motor/.test(stAi.instruksi) && stAi.gaya_pilihan.formal === 'Formal');
// AI & Fonnte tiruan
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
S.props.FONNTE_TOKEN = 'TOKENFONNTE123';
FAKE['api.fonnte.com/send'] = (url, o) => { TERKIRIM.push(o.payload); return { code: 200, body: { status: true } }; };
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; PROMPTS.push(PROMPT); return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(AI_JAWAB) }] } }] } }; };
ok(S.post('integrasi.waAi', { webhookBaru: true, mode: 'ai', hari: [0, 1, 2, 3, 4, 5, 6] }, T), 'WA mode AI selalu');
PROMPT = '';
wa('6281299990101', 'Halo, jam buka?');
cek('prompt WA memakai gaya santai & hangat', /santai dan hangat/.test(PROMPT) && !/sopan, dan luwes/.test(PROMPT));
cek('prompt WA memuat instruksi tambahan klinik', /INSTRUKSI TAMBAHAN DARI KLINIK[\s\S]*Parkir motor gratis/.test(PROMPT));
cek('aturan keamanan tetap ada di prompt', /Jawab HANYA dari DATA KLINIK/.test(PROMPT) && /IGD/.test(PROMPT) && /TIDAK punya akses ke rekam medis/.test(PROMPT));
ok(S.post('integrasi.gaya', { gaya: 'formal', instruksi: '' }, T), 'ganti ke Formal tanpa instruksi');
PROMPT = '';
wa('6281299990101', 'Terima kasih');
cek('prompt WA memakai gaya formal, tanpa blok instruksi', /formal dan resmi/.test(PROMPT) && !/INSTRUKSI TAMBAHAN/.test(PROMPT));
ok(S.post('integrasi.gaya', { gaya: 'hangat', instruksi: 'Sebut promo scaling Rp 150.000.' }, T), 'kembali ke Santai & hangat');
PROMPT = '';
ok(S.post('ai.tanya', { pesan: 'Cara catat pengeluaran?' }, TA), 'Tanya AI di aplikasi');
cek('instruksi tambahan juga dipakai Tanya AI', /INSTRUKSI TAMBAHAN DARI KLINIK[\s\S]*promo scaling/.test(PROMPT));
cek('bendahara bisa memakai Tanya AI di aplikasi', S.post('ai.tanya', { pesan: 'Cara mencatat gaji?' }, TB).ok && /peran Bendahara/.test(PROMPT));

console.log('\n# 8. WA Campuran: AI membalas bila staf diam 5 menit di jam shift');
ok(S.post('integrasi.waAi', { mode: 'campuran' }, T), 'WA mode Campuran');
ok(S.post('klinik.simpan', { data: { shift_1: '00:00-12:00', shift_2: '12:00-23:59' } }, T), 'shift mencakup jam sekarang');
let n0 = TERKIRIM.length; PROMPT = '';
wa('6281299990201', 'Kak, mau tanya biaya scaling');
let p = pesanWA('6281299990201');
cek('di jam shift: pesan berstatus "Menunggu staf", AI belum membalas', p.length === 1 && p[0].status === 'Menunggu staf' && TERKIRIM.length === n0 && !PROMPT, p);
cek('belum 5 menit: pemicu tidak membalas', tunggu() === 0 && TERKIRIM.length === n0);
mundur('6281299990201', 6);
cek('lewat 5 menit tanpa balasan staf: pemicu menjawab 1 chat', tunggu() === 1);
cek('AI membalas lewat Fonnte', TERKIRIM.length === n0 + 1 && TERKIRIM[TERKIRIM.length - 1].target === '6281299990201' && !!PROMPT);
p = pesanWA('6281299990201');
cek('pesan pasien → Dibalas AI, balasan AI tercatat Terkirim', p.some(x => x.arah === 'Masuk' && x.status === 'Dibalas AI') && p.some(x => x.oleh === 'AI' && x.status === 'Terkirim'), p);
cek('pemicu berikutnya tidak membalas dua kali', tunggu() === 0 && TERKIRIM.length === n0 + 1);
// staf membalas sebelum 5 menit
wa('6281299990202', 'Halo, bisa reservasi?');
n0 = TERKIRIM.length;
ok(S.post('inbox.balas', { nomor: '6281299990202', pesan: 'Bisa Kak, untuk kapan?' }, TA), 'staf membalas dalam 5 menit');
mundur('6281299990202', 6);
n0 = TERKIRIM.length;
cek('staf sudah membalas → AI tidak ikut membalas', tunggu() === 0 && TERKIRIM.length === n0);
cek('pesan tidak lagi menunggu', !pesanWA('6281299990202').some(x => x.status === 'Menunggu staf'));
// diambil alih tanpa membalas
wa('6281299990203', 'Halo');
ok(S.post('inbox.mode', { nomor: '6281299990203', mode: 'Staf' }, TA), 'staf menekan Ambil alih');
mundur('6281299990203', 6);
cek('diambil alih → AI tetap diam', tunggu() === 0 && TERKIRIM.length === n0);
// beberapa pesan beruntun → satu balasan AI
wa('6281299990204', 'Halo');
wa('6281299990204', 'Kak?');
mundur('6281299990204', 6);
cek('dua pesan beruntun → AI membalas sekali', tunggu() === 1 && TERKIRIM.length === n0 + 1);
cek('pesan pertama ditandai diteruskan, pesan terakhir dibalas AI', (() => { const q = pesanWA('6281299990204').filter(x => x.arah === 'Masuk'); return q.some(x => x.status === 'Diteruskan ke staf') && q.some(x => x.status === 'Dibalas AI'); })());
// mode lain tidak menunggu
ok(S.post('integrasi.waAi', { mode: 'notifikasi' }, T), 'mode Notifikasi saja');
wa('6281299990205', 'Halo');
mundur('6281299990205', 6);
n0 = TERKIRIM.length;
cek('notifikasi saja: tidak ada penantian & AI diam', pesanWA('6281299990205')[0].status === 'Diteruskan ke staf' && tunggu() === 0 && TERKIRIM.length === n0);
const kodeGs = require('fs').readFileSync(__dirname + '/../backend/Kode.gs', 'utf8');
cek('pemicu 5 menit (pemicuHangat) memanggil pengecekan', /function pemicuHangat\(\)[\s\S]*?cekTungguWA_\(\)/.test(kodeGs));

console.log('\n# 9. Telegram: tim klinik tanya jawab dengan AI');
FAKE['api.telegram.org/bot'] = (u, o) => {
  const m = u.split('/').pop(), b = o.payload ? JSON.parse(o.payload) : {};
  TG.push({ m, b });
  if (m === 'getMe') return { code: 200, body: { ok: true, result: { username: 'MilleDentalBot' } } };
  return { code: 200, body: { ok: true, result: { message_id: 1 } } };
};
ok(S.post('integrasi.simpanRahasia', { kunci: 'TELEGRAM_BOT_TOKEN', nilai: '123456789:AAEhRahasiaBotTelegramPanjang_abcdefghij' }, T), 'token bot disimpan');
ok(S.post('integrasi.tgPasang', { url: 'https://script.google.com/macros/s/AKfycbTEST/exec' }, T), 'webhook Telegram dipasang');
cek('perintah /tanya didaftarkan ke bot', TG.find(x => x.m === 'setMyCommands').b.commands.some(c => c.command === 'tanya'));
const akun = S.post('integrasi.status', {}, T).data.google.akun;
const idAkun = (peran) => akun.find(a => a.peran === peran).id;
ok(S.post('integrasi.tgChat', { chat_id: '600001', pengguna_id: idAkun('admin') }, T), 'chat admin didaftarkan');
ok(S.post('integrasi.tgChat', { chat_id: '600002', pengguna_id: idAkun('dokter') }, T), 'chat dokter didaftarkan');
ok(S.post('integrasi.tgChat', { chat_id: '600003', pengguna_id: idAkun('bendahara') }, T), 'chat bendahara didaftarkan');
ok(S.post('integrasi.tgChat', { chat_id: '600004', pengguna_id: idAkun('perawat') }, T), 'chat perawat didaftarkan');
AI_JAWAB = 'Buka menu Kasir lalu pilih tagihan.';
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; PROMPTS.push(PROMPT); return { code: 200, body: { candidates: [{ content: { parts: [{ text: typeof AI_JAWAB === 'string' ? AI_JAWAB : JSON.stringify(AI_JAWAB) }] } }] } }; };
let n = TG.length; PROMPT = '';
tg(600001, '/tanya cara membatalkan tagihan?');
let km = kirimTG(n);
cek('admin: /tanya dijawab AI lewat bot', km.length === 1 && String(km[0].b.chat_id) === '600001' && /menu Kasir/.test(km[0].b.text), km);
cek('prompt Tanya AI memakai peran admin & pertanyaannya', /Asisten Mille/.test(PROMPT) && /peran Admin/.test(PROMPT) && /membatalkan tagihan/.test(PROMPT));
n = TG.length; PROMPT = '';
tg(600003, '?cara catat gaji staf');
cek('bendahara: "?pertanyaan" dijawab AI', kirimTG(n).length === 1 && /peran Bendahara/.test(PROMPT));
// pertanyaan biasa tanpa /tanya: AI isi-data menilai "lain" → dijawab Tanya AI
let urut = 0;
FAKE[':generateContent'] = (url, o) => { urut++; PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; const t = /Ubah catatan/.test(PROMPT) ? JSON.stringify({ jenis: 'lain', pasien: {}, rm: {}, pasien_baru: {}, ringkas: '' }) : 'Jadwal hari ini ada di menu Jadwal.'; return { code: 200, body: { candidates: [{ content: { parts: [{ text: t }] } }] } }; };
n = TG.length; urut = 0;
tg(600002, 'jadwal saya hari ini ada berapa pasien?');
km = kirimTG(n);
cek('dokter: pertanyaan biasa dijawab AI (bukan pesan "belum dikenali")', km.length === 1 && /menu Jadwal/.test(km[0].b.text) && !/belum dikenali/.test(km[0].b.text) && urut === 2, km);
n = TG.length;
tg(600004, '/tanya');
cek('/tanya tanpa pertanyaan → petunjuk', kirimTG(n).length === 1 && /Tulis pertanyaannya/.test(kirimTG(n)[0].b.text));
n = TG.length;
tg(600009, '/tanya data keuangan');
cek('chat tidak terdaftar tidak bisa /tanya (mode perintah: hanya Chat ID)', kirimTG(n).length === 1 && /Chat ID/.test(kirimTG(n)[0].b.text) && !/⚠️|menu Kasir|menu Jadwal/.test(kirimTG(n)[0].b.text));
FAKE[':generateContent'] = () => ({ code: 500, body: { error: { message: 'kuota habis' } } });
n = TG.length;
tg(600001, '/tanya halo');
cek('AI gagal → pesan galat yang jelas', kirimTG(n).length === 1 && /⚠️/.test(kirimTG(n)[0].b.text));

console.log('\n# 10. Versi & keamanan kode');
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
cek('versi logika ≥ 1.8.0', /^(1\.(8|9|\d\d)|[2-9]\.\d+)\./.test(ctxL.CC.VERSI));
cek('menu Bendahara hanya owner & bendahara', JSON.stringify(ctxL.CC.MENU.find(m => m.id === 'bendahara').roles) === JSON.stringify(['owner', 'bendahara']));
const fs = require('fs'), path = require('path');
const kodeSemua = ['backend/Integrasi.gs', 'backend/Logika.gs', 'docs/js/bendahara.js', 'docs/js/integrasi.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
cek('tidak ada token/kunci tertulis di kode', !/AAEhRahasia|AIzaKunci|TOKENFONNTE/.test(kodeSemua));
cek('Logika.gs identik dengan sumber', fs.readFileSync(path.join(__dirname, '../backend/Logika.gs'), 'utf8').indexOf(fs.readFileSync(path.join(__dirname, '../shared/logika.js'), 'utf8').slice(200, 3000)) >= 0);

console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
