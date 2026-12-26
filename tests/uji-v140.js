/* Uji revisi v1.4.0 (11 poin) di simulator GAS.
 * Jalankan: node tests/uji-v140.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
let FAKE = {};
function fetchPalsu(url, o) {
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }
const kol = (tab, nama) => S.sheets[tab].data[0].indexOf(nama);
const baris = (tab, id) => S.sheets[tab].data.find(r => r[0] === id);

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890' }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
const dok2 = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Sari Wulan', gelar: 'drg.', wa: '081234567891' }, akun: { username: 'drg.sari', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const hariIni = S.post('auth.boot', {}, T).data.hari_ini;
const p1 = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081299990001', jk: 'L' } }, TA).data;
const p2 = S.post('pasien.simpan', { data: { nama: 'Citra Lestari', wa: '081299990002', jk: 'P' } }, TA).data;
const p3 = S.post('pasien.simpan', { data: { nama: 'Dodi Tanpa WA', jk: 'L' } }, TA).data;
cek('skema baru: Template_WA.nama & Metode_Bayar.bank', kol('Template_WA', 'nama') >= 0 && kol('Metode_Bayar', 'bank') >= 0);

console.log('\n# 1. Template WA kustom + AI');
let r = S.post('wa.templateSimpan', { nama: '', isi: 'pendek' }, TA);
cek('validasi nama & isi', !r.ok && r.error.fields.nama && r.error.fields.isi);
const tk = ok(S.post('wa.templateSimpan', { nama: 'Ulang tahun', isi: 'Selamat ulang tahun {nama}! Salam dari {nama_klinik}.' }, TA), 'admin menambah template kustom');
cek('nama kembar ditolak', !S.post('wa.templateSimpan', { nama: 'ulang tahun', isi: 'Isi lain yang cukup panjang' }, T).ok);
ok(S.post('wa.templateSimpan', { id: tk.id, nama: 'Ulang tahun pasien', isi: 'Selamat ulang tahun {nama}! Semoga sehat selalu. {nama_klinik}' }, T), 'owner mengubah template kustom');
let wd = S.post('wa.data', {}, TA).data;
cek('wa.data memisahkan template kustom', wd.kustom.length === 1 && wd.kustom[0].nama === 'Ulang tahun pasien' && !wd.template.some(t => t.jenis === 'kustom'));
cek('dokter tidak bisa membuat template', S.post('wa.templateSimpan', { nama: 'X', isi: 'Isi pesan cukup panjang' }, TD).error.code === 'FORBIDDEN');
cek('template bawaan tidak bisa dihapus', !S.post('wa.templateHapus', { id: 'TPL-h1' }, T).ok);
r = S.post('wa.catat', { pasien_id: p1.id, jenis: 'bebas', pesan: wd.kustom[0].isi }, TA);
cek('pesan bebas dari template: {nama} & {nama_klinik} terisi', r.ok && /Budi/.test(decodeURIComponent(r.data.url)) && decodeURIComponent(r.data.url).indexOf('{nama') < 0, r);
cek('ai.templateWA tanpa penyedia AI → pesan jelas', !S.post('ai.templateWA', { tujuan: 'promo scaling bulan ini' }, TA).ok);
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
FAKE[':generateContent'] = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify({ nama: 'Promo Scaling', isi: 'Halo {nama}, bulan ini ada promo scaling di {nama_klinik}!' }) }] } }] } });
r = S.post('ai.templateWA', { tujuan: 'promo scaling bulan ini', nada: 'ramah' }, TA);
cek('ai.templateWA menghasilkan nama & isi (tidak menyimpan)', r.ok && r.data.nama === 'Promo Scaling' && /promo scaling/.test(r.data.isi) && S.post('wa.data', {}, TA).data.kustom.length === 1, r);
cek('dokter tidak bisa memakai ai.templateWA', S.post('ai.templateWA', { tujuan: 'promo scaling' }, TD).error.code === 'FORBIDDEN');
ok(S.post('wa.templateHapus', { id: tk.id }, TA), 'hapus template kustom');
cek('template terhapus', S.post('wa.data', {}, TA).data.kustom.length === 0);

console.log('\n# 3 & 4. Status jadwal otomatis + notifikasi Kasir');
const j1 = S.post('jadwal.simpan', { data: { pasien_id: p1.id, dokter_id: dok.id, tanggal: hariIni, jam: '09:00', jenis: 'Tindakan', tindakan_id: 'TDK-TAMBAL' } }, TA).data;
const j2 = S.post('jadwal.simpan', { data: { pasien_id: p2.id, dokter_id: dok.id, tanggal: hariIni, jam: '10:00', jenis: 'Konsultasi' } }, TA).data;
const j3 = S.post('jadwal.simpan', { data: { pasien_id: p3.id, dokter_id: dok.id, tanggal: hariIni, jam: '11:00', jenis: 'Konsultasi' } }, TA).data;
cek('notif kasir awal kosong', S.post('kasir.notif', {}, TA).data.jumlah === 0);
cek('dokter tidak bisa membaca notif kasir', S.post('kasir.notif', {}, TD).error.code === 'FORBIDDEN');
// RM tanpa jadwal_id (dari profil pasien) → tetap mengaitkan jadwal hari ini & pindah ke Menunggu Kasir
S.post('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-TAMBAL', nama: 'Tambal komposit', kategori_id: 'KAT-KONS', tarif: 400000, perlu_dp: true, dp: 100000 } }, T);   // v2.0.0: DP hanya untuk perawatan bertanda
const rm1 = S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: ['TDK-TAMBAL'], gigi: '36' } }, TD).data;
cek('RM diisi dokter → jadwal Terjadwal pindah ke Menunggu Kasir', baris('Jadwal', j1.id)[kol('Jadwal', 'status')] === 'Menunggu Kasir');
cek('tagihan RM terhubung ke jadwal', baris('Tagihan', rm1.tagihan_id)[kol('Tagihan', 'jadwal_id')] === j1.id);
let nk = S.post('kasir.notif', {}, TA).data;
cek('notif kasir: 1 pasien menunggu', nk.jumlah === 1 && nk.menunggu[0].pasien === 'Budi Santoso', nk);
cek('badge kasir di boot admin', S.post('auth.boot', {}, TA).data.badge.kasir === 1);
cek('badge kasir tidak untuk dokter', !S.post('auth.boot', {}, TD).data.badge.kasir);
// RM tanpa biaya → langsung Selesai
const rmGratis = S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Baru', diagnosa: 'Kontrol', tindakan_kode: ['TDK-KONSUL'], rincian_tindakan: [{ id: 'TDK-KONSUL', harga: 0 }] } }, TD).data;
cek('RM tanpa biaya → jadwal langsung Selesai (tidak ada yang dibayar)', !rmGratis.tagihan_id && baris('Jadwal', j2.id)[kol('Jadwal', 'status')] === 'Selesai');
// RM dokter lain tidak memindahkan jadwal dokter ini
const TD2 = S.post('auth.login', { username: 'drg.sari', password: 'Dokter123' }).data.token;
S.post('rm.simpan', { data: { pasien_id: p3.id, jenis: 'Baru', diagnosa: 'Cek', tindakan_kode: ['TDK-TAMBAL'] } }, TD2);
cek('RM dokter lain tidak memindahkan jadwal dokter lain', baris('Jadwal', j3.id)[kol('Jadwal', 'status')] === 'Terjadwal');
// Kasir: daftar menunggu tidak lagi butuh tombol buat tagihan — tagihan otomatis tersedia
const kl = S.post('kasir.list', { status: 'aktif' }, TA).data;
cek('daftar Menunggu Kasir membawa tagihan dari RM', kl.menunggu.length === 1 && kl.menunggu[0].tagihan_id === rm1.tagihan_id);

console.log('\n# 5. Kwitansi + ucapan via WhatsApp setelah bayar');
cek('notif "bayar" aktif bawaan v1.4.0', S.post('integrasi.status', {}, T).data.wa.notif.aktif.bayar === true);
cek('metode.list memberi tahu mode kwitansi WA (semi)', S.post('metode.list', {}, TA).data.wa_kwitansi === 'semi');
r = S.post('kasir.bayar', { tagihan_id: rm1.tagihan_id, metode: 'Tunai', nominal: 100000, app_url: 'https://klinik.github.io/mille-dcms/' }, TA);
const by1 = ok(r, 'bayar sebagian');
cek('v2.0.0: DP dibayar → kunjungan Selesai', baris('Jadwal', j1.id)[kol('Jadwal', 'status')] === 'Selesai');
const teks1 = (by1.wa || {}).pesan || '';
cek('mode semi → pesan kwitansi siap kirim', by1.wa && by1.wa.mode === 'semi' && teks1.indexOf(by1.no_kwitansi) >= 0 && /Sisa pelunasan/.test(teks1) && /Tambal|tambal/i.test(teks1), by1.wa);
cek('tautan cek keaslian memakai URL aplikasi', teks1.indexOf('https://klinik.github.io/mille-dcms/#/cek-kwitansi?no=') >= 0);
cek('URL aplikasi disimpan di Pengaturan', S.sheets.Pengaturan.data.some(x => x[0] === 'app_url' && x[1] === 'https://klinik.github.io/mille-dcms/'));
cek('v2.0.0: belum ada log sebelum kasir menekan Kirim', !S.sheets.Log_WA.data.some(x => x[3] === 'bayar'));
const kr = ok(S.post('kasir.kirimWA', { id: by1.id, app_url: 'https://klinik.github.io/mille-dcms/' }, TA), 'kirim kwitansi lewat WhatsApp');
cek('tautan wa.me', /^https:\/\/wa\.me\/62/.test(kr.url));
cek('dicatat di Log WA (Semi)', S.sheets.Log_WA.data.some(x => x[3] === 'bayar' && x[4] === 'Semi' && x[7].indexOf(by1.no_kwitansi) >= 0));
const by2 = ok(S.post('kasir.bayar', { tagihan_id: rm1.tagihan_id, metode: 'Tunai' }, TA), 'pelunasan');
cek('lunas → jadwal pindah ke Selesai', baris('Jadwal', j1.id)[kol('Jadwal', 'status')] === 'Selesai');
cek('kwitansi pelunasan berstatus LUNAS', /Status: LUNAS/.test(by2.wa.pesan));
cek('notif kasir kembali 0', S.post('kasir.notif', {}, TA).data.jumlah === 0);
// pasien tanpa WA → alasan, tidak gagal
const rm3 = S.post('rm.simpan', { data: { pasien_id: p3.id, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: ['TDK-TAMBAL'] } }, TD).data;
cek('RM p3 → jadwal Menunggu Kasir', baris('Jadwal', j3.id)[kol('Jadwal', 'status')] === 'Menunggu Kasir');
const by3 = ok(S.post('kasir.bayar', { tagihan_id: rm3.tagihan_id, metode: 'Tunai' }, TA), 'bayar pasien tanpa WA tetap berhasil');
cek('pasien tanpa WA → nomor kosong, kwitansi tetap ada', by3.wa && !by3.wa.nomor && by3.kwitansi.no === by3.no_kwitansi);
// tagihan manual tanpa jadwal → melunasi kartu Menunggu Kasir pasien
const j4 = S.post('jadwal.simpan', { data: { pasien_id: p2.id, dokter_id: dok.id, tanggal: hariIni, jam: '13:00', jenis: 'Konsultasi' } }, TA).data;
S.post('jadwal.status', { id: j4.id, status: 'Menunggu Kasir' }, TA);
const tm = S.post('kasir.simpan', { data: { pasien_id: p2.id, rincian: [{ id: 'TDK-KONSUL', harga: 50000 }] } }, TA).data;
S.post('kasir.bayar', { tagihan_id: tm.id, metode: 'Tunai' }, TA);
cek('tagihan manual lunas → kartu Menunggu Kasir pasien selesai', baris('Jadwal', j4.id)[kol('Jadwal', 'status')] === 'Selesai');
// mode otomatis (Fonnte) + template "bayar" bawaan v1.3.0 yang belum diubah
const tb = S.sheets.Template_WA.data.find(x => x[1] === 'bayar');
tb[kol('Template_WA', 'isi')] = 'Terima kasih {nama}, pembayaran Rp{nominal} sudah kami terima (kwitansi {no_kwitansi}). Semoga lekas pulih. – {nama_klinik}';
S.jalankan('bersihkanCache');
S.post('integrasi.simpanRahasia', { kunci: 'FONNTE_TOKEN', nilai: 'TokenFonnteRahasia123' }, T);
S.post('wa.mode', { mode: 'otomatis' }, T);
const rm5 = S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: ['TDK-TAMBAL'] } }, TD).data;
const by5 = ok(S.post('kasir.bayar', { tagihan_id: rm5.tagihan_id, metode: 'Tunai' }, TA), 'bayar di mode otomatis');
cek('mode otomatis → kwitansi masuk antrean Fonnte', by5.wa && by5.wa.mode === 'otomatis' && by5.wa.antre && S.sheets.Log_WA.data.some(x => x[3] === 'bayar' && x[5] === 'Antri' && x[7].indexOf(by5.no_kwitansi) >= 0));
cek('template lama v1.3.0 otomatis diganti versi kwitansi', S.sheets.Log_WA.data.filter(x => x[3] === 'bayar').every(x => /KWITANSI/.test(x[7])));
// owner mematikan → tidak dikirim
S.post('integrasi.waNotif', { notif: { aktif: { h1: true, kontrol: true, pelunasan: true, jadwal_baru: false, bayar: false }, hari_jadwal: 1, hari_pelunasan: 14, kirim_harian: false, jam_kirim: 8 } }, T);
const rm6 = S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: ['TDK-TAMBAL'] } }, TD).data;
const by6 = S.post('kasir.bayar', { tagihan_id: rm6.tagihan_id, metode: 'Tunai' }, TA).data;
cek('setelah owner mematikan → kwitansi WA tidak dikirim', by6 && !by6.wa.antre && !S.sheets.Log_WA.data.some(x => x[7].indexOf(by6.no_kwitansi) >= 0));

console.log('\n# 6. Rencana tindakan dihapus dari form jadwal');
const j7 = S.post('jadwal.simpan', { data: { pasien_id: p2.id, dokter_id: dok.id, tanggal: hariIni, jam: '15:00', jenis: 'Konsultasi' } }, TA).data;
cek('jadwal baru tanpa rencana tindakan', j7 && baris('Jadwal', j7.id)[kol('Jadwal', 'tindakan_id')] === '');
ok(S.post('jadwal.simpan', { data: { id: j7.id, pasien_id: p2.id, dokter_id: dok.id, tanggal: hariIni, jam: '15:15', jenis: 'Konsultasi' } }, TA), 'ubah jadwal lama tanpa kolom rencana');   // v1.5.0: j1 sudah Selesai (terkunci)
cek('rencana tindakan lama tetap tersimpan', baris('Jadwal', j1.id)[kol('Jadwal', 'tindakan_id')] === 'TDK-TAMBAL');

console.log('\n# 7. Dokter hanya melihat data pasien');
r = S.post('pasien.simpan', { data: { id: p1.id, nama: 'Budi Diubah Dokter', wa: '081299990001' } }, TD);
cek('dokter mengubah data pasien → ditolak', !r.ok && r.error.code === 'FORBIDDEN');
cek('data pasien tidak berubah', baris('Pasien', p1.id)[kol('Pasien', 'nama')] === 'Budi Santoso');
cek('dokter tetap bisa melihat profil pasien', S.post('pasien.get', { id: p1.id }, TD).ok);
ok(S.post('pasien.simpan', { data: { id: p1.id, nama: 'Budi Santoso', wa: '081299990001', alergi: 'Penisilin' } }, TA), 'admin tetap bisa mengubah');

console.log('\n# 10. Logo bank pada nomor rekening');
let m = ok(S.post('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'Transfer BCA', nomor: '1234567890', atas_nama: 'Klinik' } }, T), 'tambah rekening BCA');
let daftar = S.post('metode.list', {}, TA).data;
cek('bank BCA terdeteksi dari nama', daftar.items.find(x => x.id === m.id).bank === 'bca');
cek('daftar bank + warna logo dikirim', daftar.bank.length > 20 && daftar.bank.every(b => /^#[0-9A-F]{6}$/i.test(b.w)));
m = ok(S.post('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'Rekening Klinik', nomor: '123456789012345' } }, T), 'rekening tanpa nama bank');
cek('bank BRI ditebak dari 15 digit', S.post('metode.list', {}, TA).data.items.find(x => x.id === m.id).bank === 'bri');
ok(S.post('metode.simpan', { data: { id: m.id, jenis: 'Transfer Bank', nama: 'Rekening Klinik', nomor: '123456789012345', bank: 'bsi' } }, T), 'pilih bank manual');
cek('pilihan manual dipakai', S.post('metode.list', {}, TA).data.items.find(x => x.id === m.id).bank === 'bsi');
ok(S.post('metode.simpan', { data: { jenis: 'Virtual Account', nama: 'VA Mandiri', nomor: '8888123', bank: 'tidak-ada' } }, T), 'VA dengan kode bank asal');
cek('kode bank tak dikenal → deteksi dari nama', S.post('metode.list', {}, TA).data.items.find(x => x.nama === 'VA Mandiri').bank === 'mandiri');
ok(S.post('metode.simpan', { data: { jenis: 'Lainnya', nama: 'EDC BCA', bank: 'bca' } }, T), 'metode non-bank');
cek('metode non-bank tidak menyimpan bank', S.post('metode.list', {}, TA).data.items.find(x => x.nama === 'EDC BCA').bank === '');
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
const db = ctxL.CC.deteksiBank;
cek('versi logika ≥ 1.4.0', ctxL.CC.VERSI >= '1.4.0');
cek('deteksi bank dari teks', db('Transfer BRI Syariah') === 'bsi' && db('blu by BCA Digital') === 'blu' && db('Bank Mandiri') === 'mandiri' && db('BNI 46') === 'bni' && db('CIMB Niaga') === 'cimb' && db('rekening') === '');
cek('tidak salah tebak dari kata biasa', db('fabrikasi') === '' && db('Abri') === '');

console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
