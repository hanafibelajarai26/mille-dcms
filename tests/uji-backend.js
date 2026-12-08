/* Uji backend di simulator GAS: fungsi, RBAC, aturan PRD, dan anggaran baca/tulis Sheets.
 * Jalankan: node tests/uji-backend.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
const S = buatSimulator({ diam: true, log: s => log.push(s) });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }

console.log('\n# Setup');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
const sandiDarurat = (log.join('\n').match(/Username : darurat\n\s+Sandi\s+: (\S+)/) || [])[1];
cek('setup membuat semua tab', ['Pasien', 'Rekam_Medis', 'Jadwal', 'Dokter', 'Pegawai', 'Audit_Log', 'Tagihan', 'Cicilan'].every(t => S.sheets[t]));
cek('sandi owner tampil di log', !!sandiOwner);
cek('rahasia di Script Properties', !!S.props.SESSION_SECRET && !!S.props.EMERGENCY_PASS_HASH);
cek('tidak ada rahasia di sheet Pengaturan', !JSON.stringify(S.sheets.Pengaturan.data).match(/SESSION|EMERGENCY/));
S.jalankan('setupAppEnvironment');
cek('setup idempoten (master tidak dobel)', S.sheets.Master_Kategori.data.length === 7, S.sheets.Master_Kategori.data.length);
cek('setup idempoten (owner tidak dobel)', S.sheets.Pengguna.data.filter(r => r[2] === 'owner').length === 1);

console.log('\n# Autentikasi');
let r = S.post('auth.login', { username: 'owner', password: 'salah' });
cek('login salah ditolak', !r.ok && r.error.code === 'AUTH_FAILED');
r = S.post('auth.login', { username: 'owner', password: sandiOwner, _sesudah: [['auth.boot', {}], ['dash.data', {}]] });
const login = ok(r, 'login owner + boot + dashboard dalam 1 panggilan');
cek('_sesudah berisi boot & dashboard', r.sesudah && r.sesudah.length === 2 && r.sesudah[0].ok && r.sesudah[1].ok, r.sesudah);
cek('wajib ganti sandi', login.me.wajib_ganti === true);
let T = login.token;
r = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'pendek' }, T);
cek('sandi lemah ditolak', !r.ok && r.error.fields && r.error.fields.baru);
r = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T);
const tokBaru = ok(r, 'ganti sandi').token;
cek('token lama dicabut setelah ganti sandi', S.post('auth.boot', {}, T).error.code === 'AUTH_REQUIRED');
T = tokBaru;
cek('token baru berlaku', S.post('auth.boot', {}, T).ok);
r = S.post('auth.boot', {}, 'palsu.token');
cek('token palsu ditolak', !r.ok && r.error.code === 'AUTH_REQUIRED');
const darurat = S.post('auth.login', { username: 'darurat', password: sandiDarurat });
cek('akses darurat berfungsi', darurat.ok && darurat.data.me.peran === 'owner', darurat.error);

console.log('\n# Tim klinik & akun');
r = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', spesialisasi: 'Ortodonti', wa: '081234567890', warna: '#2F5DA8', jadwal_praktik: { sen: '09:00-15:00', rab: '09:00-15:00' } }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T);
const dokA = ok(r, 'tambah dokter + akun login').id;
r = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Sari Wulan', gelar: 'drg.', wa: '6281300000001' } }, T);
const dokB = ok(r, 'tambah dokter kedua').id;
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Rina', jabatan: 'Perawat', wa: '081311112222' }, akun: { username: 'rina', peran: 'perawat', sandi: 'Perawat123' } }, T);
ok(r, 'tambah perawat + akun');
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Resepsionis', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
const pegDewi = ok(r, 'tambah admin + akun').id;
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'X', wa: '0812' } }, T);
cek('WA tidak valid ditolak', !r.ok && r.error.fields.wa);
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dup', wa: '' }, akun: { username: 'rina', sandi: 'Abcdefg12' } }, T);
cek('username kembar ditolak', !r.ok && r.error.fields && r.error.fields.username);

const lDok = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }); const TD = lDok.data.token;
const lPer = S.post('auth.login', { username: 'rina', password: 'Perawat123' }); const TP = lPer.data.token;
const lAdm = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }); const TA = lAdm.data.token;
cek('login dokter/perawat/admin', lDok.ok && lPer.ok && lAdm.ok);
const bootDok = S.post('auth.boot', {}, TD).data;
cek('menu dokter tanpa Kasir & Master', !bootDok.menu.some(m => m.id === 'kasir' || m.id === 'master'));
cek('bottom nav dokter memuat Rekam Medis', bootDok.bawah.indexOf('rekam') >= 0);
const bootAdm = S.post('auth.boot', {}, TA).data;
cek('menu admin tanpa Rekam Medis', !bootAdm.menu.some(m => m.id === 'rekam'));
cek('dokter tidak bisa tambah dokter', S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Z' } }, TD).error.code === 'FORBIDDEN');
cek('dokter bisa ubah profil sendiri', S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama', wa: '081299998888' } }, TD).ok);

console.log('\n# Pasien');
r = S.post('pasien.simpan', { data: { nama: 'Siti Aminah', wa: '0812-3456-7001', jk: 'P', tgl_lahir: '1995-04-12', alergi: 'Penisilin', nik: '3201010101950001' } }, TA);
const p1 = ok(r, 'admin daftar pasien');
cek('No. RM otomatis', p1.no_rm === 'RM-000001', p1);
r = S.post('pasien.simpan', { data: { nama: 'Siti A', nik: '3201010101950001' } }, TA);
cek('duplikat NIK terdeteksi', !r.ok && r.error.code === 'DUPLIKAT');
r = S.post('pasien.simpan', { data: { nama: '', wa: '12' } }, TA);
cek('validasi nama & WA', !r.ok && r.error.fields.nama && r.error.fields.wa);
r = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '6281234567002', pasien_lama: true, no_rm_lama: 'K-0457' } }, TA);
const p2 = ok(r, 'daftar pasien lama dengan No. RM Lama');
cek('perawat tidak bisa daftar pasien', S.post('pasien.simpan', { data: { nama: 'Q' } }, TP).error.code === 'FORBIDDEN');
r = S.post('pasien.list', { q: 'siti' }, TA);
cek('cari pasien', r.ok && r.data.total === 1 && r.data.items[0].nama === 'Siti Aminah', r);
r = S.post('pasien.cari', { q: '0812345670' }, TA);
cek('autocomplete via nomor WA 08…', r.ok && r.data.length >= 1, r);

console.log('\n# Jadwal & antrean');
const hariIni = S.ctx.CC.env.today();
r = S.post('jadwal.simpan', { data: { pasien_id: p1.id, dokter_id: dokA, tanggal: hariIni, jam: '10:00', durasi: 30, jenis: 'Ortho' } }, TA);
const j1 = ok(r, 'buat jadwal'); cek('nomor antrean 1', j1.no_antrean === 1);
r = S.post('jadwal.simpan', { data: { pasien_id: p2.id, dokter_id: dokA, tanggal: hariIni, jam: '10:15', durasi: 30, jenis: 'Kontrol' } }, TA);
cek('double booking dokter dicegah', !r.ok && r.error.code === 'BENTROK', r.error);
r = S.post('jadwal.simpan', { data: { pasien_id: p2.id, dokter_id: dokB, tanggal: hariIni, jam: '10:15', durasi: 30, jenis: 'Scaling' } }, TA);
const j2 = ok(r, 'dokter lain di jam sama boleh'); cek('nomor antrean 2', j2.no_antrean === 2);
cek('dokter tidak bisa buat jadwal', S.post('jadwal.simpan', { data: {} }, TD).error.code === 'FORBIDDEN');
cek('dokter tidak bisa ubah status jadwal dokter lain', S.post('jadwal.status', { id: j2.id, status: 'Hadir' }, TD).error.code === 'FORBIDDEN');
ok(S.post('jadwal.status', { id: j1.id, status: 'Hadir' }, TP), 'perawat ubah status → Hadir');
ok(S.post('jadwal.status', { id: j1.id, status: 'Sedang Tindakan' }, TD), 'dokter ubah status sendiri → Sedang Tindakan');
r = S.post('jadwal.list', { tgl: hariIni }, TD);
cek('dokter hanya melihat jadwal sendiri', r.ok && r.data.items.length === 1 && r.data.items[0].dokter_id === dokA, r.data && r.data.items.length);

console.log('\n# Rekam medis & riwayat lama');
r = S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', keluhan: 'Kawat longgar', diagnosa: 'Maloklusi kelas I', tindakan_kode: ['TDK-KONTROL'], gigi: '11, 21', jadwal_id: j1.id } }, TD);
const rm1 = ok(r, 'dokter tambah rekam medis baru');
cek('kartu antrean pindah ke Menunggu Kasir', S.post('jadwal.list', { tgl: hariIni }, TA).data.items.find(j => j.id === j1.id).status === 'Menunggu Kasir');
cek('perawat tidak bisa tambah RM baru', S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', diagnosa: 'x' } }, TP).error.code === 'FORBIDDEN');
r = S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Riwayat Lama', tgl_tindakan: '2021-03', dokter_nama_tertulis: 'drg. Hartono (sudah tidak praktik)', gigi: '36', diagnosa: 'Pulpitis', tindakan: 'Perawatan saluran akar', sumber: 'Kartu kertas' } }, TP);
ok(r, 'perawat input riwayat lama (bulan-tahun, dokter ketik bebas)');
r = S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Riwayat Lama', tgl_tindakan: '2099-01-01', diagnosa: 'x', sumber: 'Excel' } }, TD);
cek('riwayat lama tanggal masa depan ditolak', !r.ok && r.error.fields.tgl_tindakan);
r = S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Riwayat Lama', tgl_tindakan: '2020-01-01', gigi: '99', diagnosa: 'x', sumber: 'Excel' } }, TD);
cek('nomor gigi FDI divalidasi', !r.ok && r.error.fields.gigi);
cek('admin tidak bisa input riwayat lama penuh', S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Riwayat Lama', tgl_tindakan: '2020-01', diagnosa: 'x', sumber: 'Excel' } }, TA).error.code === 'FORBIDDEN');
ok(S.post('rm.simpan', { data: { pasien_id: p2.id, jenis: 'Riwayat Lama', tgl_tindakan: '2019-06', sumber: 'Kartu kertas', hanya_scan: true, catatan: 'Scan kartu lama', lampiran: [{ id: 'F1', nama: 'kartu.jpg', mime: 'image/jpeg' }] } }, TA), 'admin unggah scan kartu lama saja');
r = S.post('pasien.get', { id: p2.id }, TD);
cek('garis waktu terpadu memuat riwayat lama', r.ok && r.data.riwayat.length === 2 && r.data.riwayat.every(x => x.jenis === 'Riwayat Lama'), r.data && r.data.riwayat);
r = S.post('pasien.get', { id: p1.id }, TA);
cek('admin hanya melihat ringkasan (tanpa rekam medis)', r.ok && r.data.ringkas_saja && r.data.riwayat.length === 0 && !('nik' in r.data.pasien));
const tagihan0 = S.sheets.Tagihan.data.length;
cek('riwayat lama tidak membuat tagihan', S.sheets.Tagihan.data.length === tagihan0);
r = S.post('rm.impor', { rows: [
  { no_rm_lama: 'K-0457', tgl_tindakan: '15/08/2020', dokter: 'Andi Pratama', gigi: '46', diagnosa: 'Karies', tindakan: 'Tambal' },
  { no_rm_lama: 'TIDAK-ADA', tgl_tindakan: '2020-01-01', diagnosa: 'x' },
  { wa: '081234567002', tgl_tindakan: '13-2020', diagnosa: 'x' }
] }, TD);
cek('impor pratinjau: 1 valid, 2 gagal', r.ok && r.data.valid === 1 && r.data.gagal === 2 && r.data.tersimpan === 0, r.data);
r = S.post('rm.impor', { simpan: true, rows: [{ no_rm_lama: 'K-0457', tgl_tindakan: '15/08/2020', dokter: 'Andi Pratama', gigi: '46', diagnosa: 'Karies', tindakan: 'Tambal' }] }, TD);
cek('impor simpan', r.ok && r.data.tersimpan === 1);

console.log('\n# Master data');
r = S.post('master.simpan', { tabel: 'tindakan', data: { nama: 'Scaling & polishing', kategori_id: 'KAT-PERIO', tarif: 1 } }, T);
cek('nama tindakan kembar dalam kategori ditolak', !r.ok && r.error.fields.nama);
r = S.post('master.simpan', { tabel: 'tindakan', data: { nama: 'Fluoride', kategori_id: 'KAT-UMUM', tarif: -5 } }, T);
cek('tarif negatif ditolak', !r.ok && r.error.fields.tarif);
const tBaru = ok(S.post('master.simpan', { tabel: 'tindakan', data: { nama: 'Fluoride', kategori_id: 'KAT-UMUM', tarif: 150000 } }, T), 'tambah tindakan').id;
r = S.post('master.hapus', { tabel: 'tindakan', id: 'TDK-KONTROL' }, T);
cek('tindakan terpakai hanya dinonaktifkan', r.ok && r.data.hasil === 'nonaktif');
r = S.post('master.hapus', { tabel: 'tindakan', id: tBaru }, T);
cek('tindakan belum terpakai dihapus permanen', r.ok && r.data.hasil === 'permanen');
ok(S.post('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-SCALING', nama: 'Scaling & polishing', kategori_id: 'KAT-PERIO', tarif: 400000 } }, T), 'ubah tarif');
cek('perubahan tarif tidak mengubah riwayat', S.post('pasien.get', { id: p1.id }, TD).data.riwayat[0].tindakan === 'Kontrol behel');
cek('dokter tidak bisa ubah master', S.post('master.simpan', { tabel: 'tindakan', data: {} }, TD).error.code === 'FORBIDDEN');

console.log('\n# Hapus dokter / pegawai');
r = S.post('tim.hapus', { tipe: 'dokter', id: dokB, konfirmasi: 'salah' }, T);
cek('konfirmasi nama wajib', !r.ok && r.error.fields.konfirmasi);
r = S.post('tim.hapus', { tipe: 'dokter', id: dokB, konfirmasi: 'Sari Wulan' }, T);
cek('dokter dengan jadwal mendatang tidak bisa dihapus', !r.ok && r.error.code === 'KONFLIK', r.error);
S.post('jadwal.status', { id: j2.id, status: 'Batal' }, TA);
r = S.post('tim.hapus', { tipe: 'dokter', id: dokB, konfirmasi: 'Sari Wulan' }, T);
cek('dokter yang punya riwayat diarsipkan', r.ok && r.data.hasil === 'arsip', r);
cek('nama dokter arsip tetap tampil di jadwal lama', S.post('jadwal.list', { tgl: hariIni }, TA).data.items.find(j => j.id === j2.id).dokter === 'drg. Sari Wulan');
const pegBaru = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Magang', jabatan: 'Lainnya' } }, T).data.id;
r = S.post('tim.hapus', { tipe: 'pegawai', id: pegBaru, konfirmasi: 'magang' }, T);
cek('pegawai tanpa riwayat dihapus permanen', r.ok && r.data.hasil === 'permanen');
r = S.post('tim.hapus', { tipe: 'pegawai', id: pegDewi, konfirmasi: 'Dewi' }, T);
cek('pegawai yang pernah login diarsipkan', r.ok && r.data.hasil === 'arsip');
cek('akun pegawai arsip langsung tidak berlaku', S.post('auth.boot', {}, TA).error.code === 'AUTH_REQUIRED');
ok(S.post('tim.pulihkan', { tipe: 'pegawai', id: pegDewi }, T), 'pulihkan dari arsip');

console.log('\n# Profil klinik & preferensi');
ok(S.post('klinik.simpan', { data: { nama_klinik: 'Mille Dental Care Bandung', warna_aksen: '#1F5A73' } }, T), 'ubah nama klinik');
cek('branding baru tampil di boot', S.post('auth.boot', {}, TD).data.klinik.nama === 'Mille Dental Care Bandung');
ok(S.post('pref.simpan', { sidebar: 'ikon', lipat: { poli: true }, tema: 'gelap' }, TD), 'simpan preferensi sidebar');
cek('preferensi diingat saat boot', S.post('auth.boot', {}, TD).data.pref.sidebar === 'ikon');
cek('audit log tercatat', S.post('audit.list', {}, T).data.total > 20);
cek('klinik.get menyamarkan token WA', S.post('klinik.get', {}, T).data.wa_token_ada === false);

console.log('\n# Anggaran kinerja (turbo2 §5)');
S.post('auth.boot', {}, TD);
let m = S.ukur('boot ulang', () => S.post('auth.boot', {}, TD));
cek('boot ulang: 0 baca Sheets & dari cache L2', m.u.baca === 0 && m.res.cached, m.u);
m = S.ukur('batch 4 baca', () => S.post('batch', { calls: [{ action: 'dash.data' }, { action: 'jadwal.list', payload: { tgl: hariIni } }, { action: 'pasien.list', payload: {} }, { action: 'master.list' }] }, T));
cek('batch 4 aksi = 1 eksekusi', m.u.eksekusi === 1 && m.res.data.length === 4 && m.res.data.every(x => x.ok), m.u);
m = S.ukur('simpan 1 baris', () => S.post('pasien.simpan', { data: { nama: 'Pasien Anggaran', wa: '081200000777' } }, T));
cek('simpan 1 baris: 0 baca, ≤ 2 tulis (L1 hangat)', m.u.baca === 0 && m.u.tulis <= 2, m.u);
m = S.ukur('daftar setelah simpan', () => S.post('pasien.list', { q: 'anggaran' }, T));
cek('daftar setelah simpan: 0 baca & data baru terlihat', m.u.baca === 0 && m.res.data.total === 1, m.u);
m = S.ukur('simpan + _sesudah', () => S.post('pasien.simpan', { data: { nama: 'Pasien Sesudah', wa: '081200000778' }, _sesudah: [['pasien.list', { q: 'sesudah' }]] }, T));
cek('simpan + baca ulang dalam 1 panggilan', m.u.eksekusi === 1 && m.res.sesudah[0].data.total === 1, m.u);
r = S.post('batch', { calls: [{ action: 'pasien.simpan', payload: {} }] }, T);
cek('batch menolak aksi tulis', r.data[0].ok === false);
cek('respons membawa ms & v', typeof r.ms === 'number' && r.v);
r = S.mentah('bukan json');
cek('body rusak → VALIDATION', !r.ok && r.error.code === 'VALIDATION');

console.log('\n# Data besar (2.000 pasien, 6.000 rekam medis)');
S.ctx.CC.env.lock(() => {
  const ps = [], rms = [];
  for (let i = 0; i < 2000; i++) ps.push({ id: 'PSN-B' + i, no_rm: 'RM-9' + String(i).padStart(5, '0'), nama: 'Pasien Besar ' + i, wa: '62812' + String(10000000 + i), tgl_daftar: '2026-0' + (1 + i % 9) + '-10', alergi: i % 10 ? '' : 'Lateks' });
  for (let i = 0; i < 6000; i++) rms.push({ id: 'RM-B' + i, pasien_id: 'PSN-B' + (i % 2000), jenis: i % 4 ? 'Baru' : 'Riwayat Lama', tgl_tindakan: '2026-' + String(1 + i % 11).padStart(2, '0') + '-05', tgl_input: '2026-11-01 10:00:00', dokter_id: dokA, diagnosa: 'Karies', tindakan: 'Tambal', tindakan_kode: 'TDK-TAMBAL', gigi: '36', lampiran: '[]' });
  S.ctx.DB.insert('Pasien', ps); S.ctx.DB.insert('Rekam_Medis', rms);
});
const t0 = Date.now();
m = S.ukur('pasien.list besar', () => S.post('pasien.list', { q: 'besar 19', _fresh: true }, T));
cek('pasien.list data besar < 300 ms (simulator)', m.res.ok && Date.now() - t0 < 300, { ms: Date.now() - t0, u: m.u });
m = S.ukur('dash besar', () => S.post('dash.data', { _fresh: true }, T));
cek('dashboard data besar tanpa baca Sheets (L1)', m.res.ok && m.u.baca === 0, m.u);

console.log(`\n${gagal ? '✗' : '✓'} ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
