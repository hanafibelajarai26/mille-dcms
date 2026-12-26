/* Uji revisi v1.9.0: AI WA/Telegram menjawab sesuai konteks (tanpa mengulang template reservasi),
 * pemasukan lain di Bendahara, Laporan hanya tampilan dengan laba sama seperti Bendahara, nota pengeluaran di Bendahara.
 * Jalankan: node tests/uji-v190.js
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
function kode(r) { return r && r.error && r.error.code; }
function segar() { require('vm').runInContext('_DB={};_PEND={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', S.ctx); Object.keys(S.cache).forEach(k => delete S.cache[k]); }
let nWa = 0;
function wa(nomor, teks) { segar(); S.hitung.eksekusi++; return S.ctx.doPost({ parameter: { wa: S.props.FONNTE_WEBHOOK_SECRET }, postData: { contents: JSON.stringify({ device: '6281200000000', sender: nomor, message: teks, name: 'Pasien', inboxid: 'W' + (++nWa), timestamp: String(1765000000 + nWa) }) } }).getContent(); }
let AI = {};
const terakhir = () => TERKIRIM[TERKIRIM.length - 1] && TERKIRIM[TERKIRIM.length - 1].message;
const TEMPLATE = /Permintaan reservasi sudah kami catat/;

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: 'S1' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T);
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Sinta', jabatan: 'Bendahara', wa: '081311113335' }, akun: { username: 'sinta', peran: 'bendahara', sandi: 'Bendahara123' } }, T);
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
const TB = S.post('auth.login', { username: 'sinta', password: 'Bendahara123' }).data.token;
const hariIni = S.post('auth.boot', {}, T).data.hari_ini, bulan = hariIni.slice(0, 7);
const besok = (() => { const d = new Date(hariIni + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
const lusa = (() => { const d = new Date(hariIni + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 2); return d.toISOString().slice(0, 10); })();
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
cek('versi logika = versi backend', require('fs').readFileSync(__dirname + '/../backend/Kode.gs', 'utf8').includes("APP_VERSION = '" + ctxL.CC.VERSI + "'"));
cek('tab Pemasukan_Lain dibuat setup', !!S.sheets.Pemasukan_Lain && S.sheets.Pemasukan_Lain.data[0].join() === 'id,tanggal,kategori,nominal,keterangan,dicatat_oleh');

console.log('\n# 1. AI WA menjawab sesuai konteks, template reservasi tidak diulang');
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
S.props.FONNTE_TOKEN = 'TOKENFONNTE123';
FAKE['api.fonnte.com/send'] = (url, o) => { TERKIRIM.push(o.payload); return { code: 200, body: { status: true } }; };
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(AI) }] } }] } }; };
ok(S.post('integrasi.waAi', { webhookBaru: true, mode: 'ai', hari: [0, 1, 2, 3, 4, 5, 6] }, T), 'WA mode AI selalu');
const NO = '6281536373738', RES = { nama: 'Budi', kontak: '081536373738', tanggal: besok, keluhan: 'sakit gigi' };
AI = { balas: 'x', niat: 'reservasi', reservasi: RES };
wa(NO, 'Mau reservasi besok, nama Budi, nomor ini, sakit gigi');
cek('reservasi lengkap → konfirmasi dikirim sekali', TEMPLATE.test(terakhir()) && S.sheets.Reservasi_WA.data.length === 2);
// model menyalin data reservasi dari riwayat padahal pasien tanya alamat (penyebab bug v1.8.0)
AI = { balas: 'Alamat klinik kami di Jl. Melati No. 5 ya Kak 😊', niat: 'info', reservasi: RES };
let n0 = TERKIRIM.length;
wa(NO, 'Alamat klinik kak');
cek('pertanyaan alamat dijawab AI, bukan template reservasi', TERKIRIM.length === n0 + 1 && /Jl\. Melati/.test(terakhir()) && !TEMPLATE.test(terakhir()), terakhir());
wa(NO, 'Alamat klinik dimana ya kak?');
cek('pesan berikutnya tetap dijawab AI (tidak terulang)', /Jl\. Melati/.test(terakhir()) && !TEMPLATE.test(terakhir()));
cek('reservasi tidak bertambah / tidak dicatat ulang', S.sheets.Reservasi_WA.data.length === 2);
const kontak = () => { segar(); return S.post('inbox.chat', { nomor: NO }, TA).data.kontak; };
cek('draf reservasi tidak diisi ulang dari salinan', !kontak().draf);
cek('prompt memisahkan PESAN TERBARU PASIEN', /PESAN TERBARU PASIEN[^\n]*\n(Alamat klinik dimana ya kak\?)/.test(PROMPT), PROMPT.split('PESAN TERBARU')[1]);
cek('pesan terbaru tidak ikut di riwayat (tidak dobel)', !/RIWAYAT PERCAKAPAN[\s\S]*PASIEN: Alamat klinik dimana ya kak\?[\s\S]*PESAN TERBARU/.test(PROMPT));
cek('prompt memuat reservasi yang sudah tercatat + statusnya', /RESERVASI YANG SUDAH TERCATAT[\s\S]*Budi, tanggal [\d-]+, keluhan sakit gigi → status: Menunggu konfirmasi staf/.test(PROMPT));
cek('aturan: jawab pesan terbaru, jangan mengulang, reservasi hanya dari pesan terbaru', /Jawab langsung isi PESAN TERBARU/.test(PROMPT) && /Jangan mengulang kalimat/.test(PROMPT) && /Jangan menyalin data dari riwayat/.test(PROMPT));
cek('aturan keamanan tetap ada', /Jawab HANYA dari DATA KLINIK/.test(PROMPT) && /IGD/.test(PROMPT));
// pasien mengganti tanggal → reservasi diperbarui + konfirmasi baru
AI = { balas: 'x', niat: 'reservasi', reservasi: Object.assign({}, RES, { tanggal: lusa }) };
wa(NO, 'Kak, ganti jadi lusa ya');
cek('ganti tanggal → konfirmasi baru dengan tanggal baru, tetap 1 reservasi', TEMPLATE.test(terakhir()) && S.sheets.Reservasi_WA.data.length === 2 && S.sheets.Reservasi_WA.data[1][S.sheets.Reservasi_WA.data[0].indexOf('tanggal')] === lusa);
// setelah staf mengonfirmasi, salinan data lama tidak membuat reservasi baru
const iSt = S.sheets.Reservasi_WA.data[0].indexOf('status'); S.sheets.Reservasi_WA.data[1][iSt] = 'Dikonfirmasi'; segar();
AI = { balas: 'Sama-sama Kak, sampai jumpa 😊', niat: 'lain', reservasi: Object.assign({}, RES, { tanggal: lusa }) };
wa(NO, 'Makasih kak');
cek('setelah dikonfirmasi: ucapan terima kasih dijawab AI, tidak ada reservasi ganda', /sampai jumpa/.test(terakhir()) && S.sheets.Reservasi_WA.data.length === 2);
// reservasi kedua yang memang baru tetap tercatat
AI = { balas: 'x', niat: 'reservasi', reservasi: { nama: 'Ani', kontak: '081536373738', tanggal: besok, keluhan: 'scaling' } };
wa(NO, 'Sekalian daftar untuk anak saya Ani, besok, scaling');
cek('reservasi baru yang berbeda tetap dicatat + dikonfirmasi', TEMPLATE.test(terakhir()) && /Ani/.test(terakhir()) && S.sheets.Reservasi_WA.data.length === 3);
// percakapan biasa: jawaban AI berbeda-beda sesuai pertanyaan
AI = { balas: 'Kami buka Senin–Sabtu 09.00–21.00 Kak', niat: 'info', reservasi: {} };
wa('6281299990777', 'Buka jam berapa?');
cek('chat lain: jawaban AI sesuai pertanyaan', /Senin–Sabtu/.test(terakhir()));

console.log('\n# 2. Pemasukan lain (hanya di Bendahara)');
for (const [nm, tk] of [['admin', TA], ['dokter', TD]]) cek(nm + ' ditolak membuka/mencatat pemasukan lain', ['bdh.pemasukan', 'bdh.pemasukanSimpan', 'bdh.pemasukanHapus'].every(a => kode(S.post(a, {}, tk)) === 'FORBIDDEN'));
cek('nominal 0 ditolak', kode(S.post('bdh.pemasukanSimpan', { data: { tanggal: hariIni, kategori: 'Sewa', nominal: 0 } }, TB)) === 'VALIDATION');
cek('kategori kosong ditolak', kode(S.post('bdh.pemasukanSimpan', { data: { tanggal: hariIni, kategori: ' ', nominal: 1000 } }, TB)) === 'VALIDATION');
const m1 = ok(S.post('bdh.pemasukanSimpan', { data: { tanggal: hariIni, kategori: 'Penjualan produk', nominal: 300000, keterangan: 'Sikat gigi' } }, TB), 'catat pemasukan "Penjualan produk"');
const m2 = ok(S.post('bdh.pemasukanSimpan', { data: { tanggal: hariIni, kategori: 'Sewa ruang seminar', nominal: 1000000 } }, TB), 'catat pemasukan kategori kustom');
ok(S.post('bdh.pemasukanSimpan', { data: { id: m2.id, tanggal: hariIni, kategori: 'Sewa ruang seminar', nominal: 1200000 } }, T), 'owner mengubah pemasukan');
const m3 = ok(S.post('bdh.pemasukanSimpan', { data: { tanggal: hariIni, kategori: 'Lainnya', nominal: 50000 } }, TB), 'catat pemasukan lain');
ok(S.post('bdh.pemasukanHapus', { id: m3.id }, TB), 'hapus pemasukan');
const pm = S.post('bdh.pemasukan', { periode: bulan }, TB).data;
cek('daftar & total pemasukan lain (hapus tidak dihitung)', pm.items.length === 2 && pm.total === 1500000, pm);
cek('kategori kustom muncul sebagai pilihan', pm.kategori.includes('Sewa ruang seminar') && pm.kategori.includes('Penjualan produk'));

console.log('\n# 3. Ringkasan Bendahara & Laporan memakai angka yang sama');
const hb = S.sheets.Pembayaran.data[0], baris = (o) => hb.map(c => o[c] !== undefined ? o[c] : '');
S.sheets.Pembayaran.data.push(baris({ id: 'BYR-U1', ref_id: 'TAG-X', tanggal: hariIni, nominal: 2000000, metode: 'Tunai', jenis: 'Pelunasan' }));
segar();
ok(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: 'Listrik', nominal: 400000 } }, TB), 'catat pengeluaran di Bendahara');
const gj = S.post('bdh.gaji', { periode: bulan }, TB).data.pegawai.find(p => p.nama === 'Dewi');
ok(S.post('bdh.gajiSimpan', { periode: bulan, pegawai_id: gj.pegawai_id, nominal: 900000 }, TB), 'catat gaji staf');
const rk = S.post('bdh.ringkas', { periode: bulan }, TB).data;
cek('Bendahara: pemasukan lain & total pemasukan', rk.pemasukan_lain === 1500000 && rk.total_pemasukan === rk.pendapatan + 1500000 && rk.pemasukan_lain_kategori['Penjualan produk'] === 300000, rk);
cek('Bendahara: laba = pasien + lain − pengeluaran − gaji − jasa', rk.laba === rk.pendapatan + rk.pemasukan_lain - rk.pengeluaran - rk.gaji_pegawai - rk.sharing_dokter);
const awal = bulan + '-01';
const lp = S.post('lap.data', { dari: awal, sampai: hariIni }, T).data;
cek('Laporan: pemasukan lain, gaji staf, jasa dokter ikut ringkasan', lp.ringkas.pemasukan_lain === 1500000 && lp.ringkas.gaji_pegawai === 900000 && lp.ringkas.jasa_dokter === 0, lp.ringkas);
cek('Laporan: laba bersih sama dengan Bendahara (bulan berjalan)', lp.ringkas.laba === rk.laba, [lp.ringkas.laba, rk.laba]);
cek('Laporan: daftar pemasukan lain (hanya tampilan)', lp.pemasukan_lain.length === 2 && lp.pemasukan_lain.some(x => x.kategori === 'Penjualan produk' && x.nominal === 300000));
cek('Laporan: grafik 12 bulan memuat pemasukan lain & gaji', lp.bulanan[lp.bulanan.length - 1].pemasukan >= 2000000 + 1500000 && lp.bulanan[lp.bulanan.length - 1].pengeluaran >= 400000 + 900000);
const la = S.post('lap.data', {}, TA).data;
cek('Laporan admin: tanpa pemasukan lain, gaji, laba', la.ringkas.pemasukan_lain === null && la.ringkas.gaji_pegawai === null && la.ringkas.laba === null && la.pemasukan_lain.length === 0);
const h3 = require('fs').readFileSync(__dirname + '/../docs/js/halaman3.js', 'utf8');
cek('Laporan tidak lagi punya tombol/formulir catat pengeluaran', !/formPengeluaran\(|keu\.pengeluaran|data-ubah-pg|data-hapus-pg|data-pg-baru/.test(h3));
// v2.0.0: Laporan dan Bendahara satu menu "Keuangan"; Bendahara tampil sebagai tab di atas Laporan.
const mnU = S.post('auth.boot', {}, T).data.menu;
cek('Laporan & Bendahara satu menu (Bendahara jadi tab)', (mnU.find(m => m.id === 'bendahara') || {}).induk === 'laporan', mnU);

console.log('\n# 4. Nota pengeluaran di Bendahara');
const up = S.post('berkas.unggah', { jenis: 'nota', ref_id: '', nama: 'nota.jpg', mime: 'image/jpeg', data: 'AAAA' }, TB);
cek('bendahara bisa mengunggah nota', up.ok, up.error);
cek('bendahara tidak bisa mengunggah berkas jenis lain', kode(S.post('berkas.unggah', { jenis: 'pasien', ref_id: 'x', nama: 'a.jpg', mime: 'image/jpeg', data: 'AAAA' }, TB)) === 'FORBIDDEN');
const k1 = ok(S.post('bdh.pengeluaranSimpan', { data: { tanggal: hariIni, kategori: 'Bahan', nominal: 150000, nota: up.data && up.data.id } }, TB), 'pengeluaran dengan nota');
let it = S.post('bdh.pengeluaran', { periode: bulan }, TB).data.items.find(x => x.id === k1.id);
cek('nota tersimpan & tampil di daftar', it && it.nota === (up.data && up.data.id));
ok(S.post('bdh.pengeluaranSimpan', { data: { id: k1.id, tanggal: hariIni, kategori: 'Bahan', nominal: 175000 } }, TB), 'ubah pengeluaran tanpa nota baru');
it = S.post('bdh.pengeluaran', { periode: bulan }, TB).data.items.find(x => x.id === k1.id);
cek('nota lama tidak terhapus saat diubah', it.nota === (up.data && up.data.id) && it.nominal === 175000);
const amb = S.post('berkas.ambil', { id: up.data && up.data.id }, TB);
cek('bendahara bisa membuka nota pengeluaran', amb.ok, amb.error);
cek('bendahara tidak bisa membuka berkas lain', kode(S.post('berkas.ambil', { id: 'BERKAS-LAIN' }, TB)) === 'FORBIDDEN');
cek('bendahara tetap tidak bisa menulis modul umum', kode(S.post('jadwal.status', { id: 'x', status: 'Hadir' }, TB)) === 'FORBIDDEN');

console.log('\n# 5. Inbox WA: tombol Ambil alih');
const ib = require('fs').readFileSync(__dirname + '/../docs/js/inbox.js', 'utf8'), css = require('fs').readFileSync(__dirname + '/../docs/css/app.css', 'utf8');
cek('tombol Ambil alih memakai gaya menonjol', /ib-ambil/.test(ib) && /\.btn\.ib-ambil\s*\{[^}]*background:\s*#E8590C/.test(css));
cek('ada tombol Ambil alih kedua di banner AI', /data-ambil>/.test(ib) && /'#ibMode, \[data-ambil\]'/.test(ib));

console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
