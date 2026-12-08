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
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
const pegDewi = ok(r, 'tambah admin + akun').id;
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'X', wa: '0812' } }, T);
cek('WA tidak valid ditolak', !r.ok && r.error.fields.wa);
r = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dup', wa: '' }, akun: { username: 'rina', sandi: 'Abcdefg12' } }, T);
cek('username kembar ditolak', !r.ok && r.error.fields && r.error.fields.username);

const lDok = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }); const TD = lDok.data.token;
const lPer = S.post('auth.login', { username: 'rina', password: 'Perawat123' }); const TP = lPer.data.token;
const lAdm = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }); let TA = lAdm.data.token;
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

console.log('\n# Revisi 1: objektif, harga tindakan, kasir, cicilan, WA, inventaris, laporan');
ok(S.post('akun.simpan', { nama: 'Kasir Baru', username: 'kasir2', peran: 'admin', sandi: 'Kasir12345' }, T), 'owner buat akun admin kasir');
TA = S.post('auth.login', { username: 'kasir2', password: 'Kasir12345' }).data.token;
r = S.post('pasien.get', { id: p1.id }, TD);
const rmP1 = r.data.riwayat.find(x => x.id === rm1.id);
cek('RM baru dari antrean menerbitkan tagihan sesuai tarif master', rmP1 && rmP1.tagihan_id && S.post('kasir.list', { status: 'aktif' }, TA).data.items.some(t => t.id === rmP1.tagihan_id && t.total === 250000), rmP1);
ok(S.post('inv.simpan', { data: { nama: 'Resin komposit', kategori: 'Bahan habis pakai', stok: 10, stok_min: 3, satuan: 'tube' } }, TP), 'perawat tambah barang inventaris');
cek('admin tidak bisa ubah inventaris', S.post('inv.simpan', { data: { nama: 'X' } }, TA).error.code === 'FORBIDDEN');
ok(S.post('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-TAMBAL', nama: 'Tambal komposit', kategori_id: 'KAT-KONS', tarif: 400000, bahan: 'Resin komposit 2' } }, T), 'set bahan standar tindakan');
r = S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', keluhan: 'Ngilu', objektif: 'Karies media 36, sondasi (+)', diagnosa: 'Karies media', tindakan_kode: ['TDK-TAMBAL', 'TDK-KONSUL'], rincian_tindakan: [{ id: 'TDK-TAMBAL', harga: 350000 }], gigi: '36' } }, TD);
const rm2 = ok(r, 'dokter simpan RM dengan objektif & harga disesuaikan');
const rm2Data = S.post('pasien.get', { id: p1.id }, TD).data.riwayat.find(x => x.id === rm2.id);
cek('objektif tersimpan', rm2Data.objektif === 'Karies media 36, sondasi (+)');
cek('harga tindakan: disesuaikan dokter + bawaan master', rm2Data.rincian_tindakan.length === 2 && rm2Data.rincian_tindakan[0].harga === 350000 && rm2Data.rincian_tindakan[1].harga === 100000, rm2Data.rincian_tindakan);
cek('stok dipotong otomatis dari bahan standar', rm2.stok.length === 1 && S.post('inv.list', {}, TP).data.items[0].stok === 8, rm2.stok);
cek('harga negatif ditolak', !S.post('rm.simpan', { data: { pasien_id: p1.id, jenis: 'Baru', tindakan_kode: ['TDK-KONSUL'], rincian_tindakan: [{ id: 'TDK-KONSUL', harga: -1 }] } }, TD).ok);
cek('dokter tidak bisa akses kasir', S.post('kasir.list', {}, TD).error.code === 'FORBIDDEN');
const tg2 = rm2.tagihan_id;
r = S.post('kasir.bayar', { tagihan_id: tg2, nominal: 600000, metode: 'Tunai' }, TA);
cek('bayar melebihi sisa ditolak', !r.ok && r.error.fields.nominal);
r = S.post('kasir.bayar', { tagihan_id: tg2, nominal: 200000, metode: 'Transfer' }, TA);
cek('bayar sebagian → status Sebagian + no kwitansi', r.ok && !r.data.lunas && /^KW\/\d{4}\/\d{2}\/0001$/.test(r.data.no_kwitansi), r);
r = S.post('kasir.bayar', { tagihan_id: tg2, metode: 'QRIS' }, TA);
cek('pelunasan sisa', r.ok && r.data.lunas && r.data.sisa === 0);
const kw = S.post('kasir.kwitansi', { id: r.data.id }, TA).data;
cek('kwitansi lengkap & kode verifikasi', kw.nominal === 250000 && kw.rincian.length === 2 && kw.kode.length === 10, kw);
cek('cek kwitansi publik: asli', S.post('kwitansi.cek', { no: kw.no, k: kw.kode }).data.asli === true);
cek('cek kwitansi publik: kode palsu ditolak', S.post('kwitansi.cek', { no: kw.no, k: 'PALSU12345' }).data.asli === false);
r = S.post('kasir.bayar', { tagihan_id: rmP1.tagihan_id, metode: 'Tunai' }, TA);
cek('lunas tagihan dari antrean → jadwal Selesai', r.ok && S.post('jadwal.list', { tgl: hariIni }, TA).data.items.find(j => j.id === j1.id).status === 'Selesai');
const tgM = ok(S.post('kasir.simpan', { data: { pasien_id: p2.id, rincian: [{ id: 'TDK-SCALING', nama: 'Scaling', harga: 400000 }], diskon: 50000 } }, TA), 'kasir buat tagihan manual + diskon');
cek('total manual = subtotal - diskon', tgM.total === 350000);
cek('batal tagihan butuh alasan', !S.post('kasir.batal', { id: tgM.id }, TA).ok);
ok(S.post('kasir.batal', { id: tgM.id, alasan: 'Salah input' }, TA), 'batal tagihan belum dibayar');

r = S.post('cicilan.buat', { data: { pasien_id: p2.id, paket_id: 'PKT-METAL', total: 6000000, dp: 1500000, tenor: 12, tgl_mulai: '2026-01-31' } }, TA);
const rp1 = ok(r, 'buat paket cicilan (sekali klik → 12 cicilan + tagihan DP)');
cek('nominal cicilan & tanggal akhir bulan aman', rp1.cicilan === 12 && S.sheets.Cicilan.data.filter(c => c[1] === rp1.id).length === 12);
let cl = S.post('cicilan.list', {}, TA).data;
const pk = cl.items.find(x => x.id === rp1.id);
cek('jatuh tempo Feb disesuaikan ke akhir bulan', pk.jadwal[0].jatuh_tempo === '2026-02-28', pk.jadwal[0]);
cek('jumlah cicilan = total - DP', pk.jadwal.reduce((a, c) => a + c.nominal, 0) === 4500000);
cek('cicilan lewat jatuh tempo berstatus Menunggak', pk.menunggak > 0 && cl.ringkas.penunggak === 1, pk.menunggak);
r = S.post('cicilan.bayar', { id: pk.jadwal[0].id, metode: 'Tunai' }, TA);
cek('bayar cicilan ke-1 + kwitansi', r.ok && /^KW\//.test(r.data.no_kwitansi));
cek('cicilan yang sudah lunas tidak bisa dibayar lagi', !S.post('cicilan.bayar', { id: pk.jadwal[0].id, metode: 'Tunai' }, TA).ok);
r = S.post('cicilan.batal', { id: rp1.id, alasan: 'Pindah kota' }, TA);
cek('batal paket aman: riwayat bayar tetap', r.ok && r.data.dibatalkan === 11 && S.sheets.Pembayaran.data.some(b => b[1] === pk.jadwal[0].id));

const waD = S.post('wa.data', {}, TA).data;
cek('WA: data antrean & template tersedia', Array.isArray(waD.antrean) && waD.template.length === 5 && waD.mode === 'semi');
ok(S.post('wa.template', { id: 'TPL-h1', isi: 'Halo {nama}, besok {tanggal} jam {jam} ya. – {nama_klinik}' }, TA), 'ubah template WA');
ok(S.post('wa.optout', { pasien_id: p1.id, optout: true }, TA), 'pasien opt-out WA');
cek('pesan ke pasien opt-out ditolak', !S.post('wa.catat', { pasien_id: p1.id, pesan: 'x' }, TA).ok);
r = S.post('wa.catat', { pasien_id: p2.id, jenis: 'bebas', pesan: 'Halo, tes' }, TA);
cek('mode semi: log + tautan wa.me', r.ok && /^https:\/\/wa\.me\/62/.test(r.data.url));
cek('mode otomatis tanpa token Fonnte ditolak', !S.post('wa.antre', { kunci: ['x'] }, TA).ok);

ok(S.post('inv.mutasi', { barang_id: S.post('inv.list', {}, TP).data.items[0].id, arah: 'Masuk', jumlah: 5, keterangan: 'Beli' }, TP), 'stok masuk');
const brg = S.post('inv.list', {}, TP).data.items[0];
cek('stok keluar melebihi sisa ditolak', !S.post('inv.mutasi', { barang_id: brg.id, arah: 'Keluar', jumlah: 99 }, TD).ok);
cek('dokter hanya boleh catat bahan terpakai', S.post('inv.mutasi', { barang_id: brg.id, arah: 'Masuk', jumlah: 1 }, TD).error.code === 'FORBIDDEN');
cek('penyesuaian wajib alasan', !S.post('inv.mutasi', { barang_id: brg.id, arah: 'Penyesuaian', jumlah: 2 }, TP).ok);
r = S.post('inv.mutasi', { barang_id: brg.id, arah: 'Penyesuaian', jumlah: 2, keterangan: 'Stok opname' }, TP);
cek('penyesuaian stok fisik → stok kritis', r.ok && r.data.stok === 2 && S.post('inv.list', { filter: 'kritis' }, TA).data.items.length === 1);

ok(S.post('keu.pengeluaran', { data: { kategori: 'Bahan', nominal: 300000, keterangan: 'Resin' } }, T), 'catat pengeluaran');
cek('admin tidak bisa catat pengeluaran', S.post('keu.pengeluaran', { data: { kategori: 'Bahan', nominal: 1 } }, TA).error.code === 'FORBIDDEN');
const lap = S.post('lap.data', {}, T).data;
cek('laporan owner: pemasukan, pengeluaran, laba', lap.ringkas.pemasukan > 0 && lap.ringkas.pengeluaran === 300000 && lap.ringkas.laba === lap.ringkas.pemasukan - 300000, lap.ringkas);
cek('laporan: pemakaian stok & 12 bulan', lap.pemakaian_stok.length >= 1 && lap.bulanan.length === 12);
const lapA = S.post('lap.data', { dari: '2020-01-01', sampai: '2030-01-01' }, TA).data;
cek('admin hanya rekap harian (tanpa pengeluaran/laba)', lapA.dari === lapA.sampai && lapA.ringkas.laba === null && lapA.pengeluaran.length === 0);
const dashO = S.post('dash.data', {}, T).data;
cek('dashboard owner: pemasukan hari ini & stok kritis', dashO.keu && dashO.keu.pemasukan_hari_ini > 0 && dashO.keu.stok_kritis.length === 1, dashO.keu);
cek('dashboard dokter tanpa data keuangan', S.post('dash.data', {}, TD).data.keu === null);
cek('menu semua modul terbuka (tanpa label fase)', S.post('auth.boot', {}, T).data.menu.every(m => !m.fase));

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

console.log('\n# Data contoh (dummy) untuk semua modul');
S.jalankan('isiDataContoh');
cek('isiDataContoh menambah pasien contoh', !!S.post('pasien.get', { id: 'PSN-D1000' }, T).data);
S.jalankan('isiDataContoh');
cek('isiDataContoh aman diulang', S.ctx.DB.all('Pasien').filter(x => x.id === 'PSN-D1000').length === 1);
cek('No. RM contoh tidak bentrok dengan data asli', new Set(S.ctx.DB.all('Pasien').map(x => x.no_rm)).size === S.ctx.DB.all('Pasien').length);
['kasir.list', 'cicilan.list', 'wa.data', 'inv.list', 'lap.data', 'dash.data'].forEach(a => { const x = S.post(a, { _fresh: true }, T); cek('modul ' + a + ' terbuka dengan data contoh', x.ok && JSON.stringify(x.data).length > 200, x.error); });
const cc = S.post('cicilan.list', {}, T).data;
cek('contoh cicilan: ada penunggak & jatuh tempo', cc.ringkas.penunggak >= 1 && cc.jatuh_tempo.length >= 1, cc.ringkas);
cek('contoh WA: antrean pengingat terisi', S.post('wa.data', {}, T).data.antrean.length >= 3);
cek('contoh inventaris: ada stok kritis', S.post('inv.list', {}, T).data.ringkas.kritis >= 1);
S.jalankan('hapusDataContoh');
cek('hapusDataContoh membersihkan data contoh', !S.post('pasien.get', { id: 'PSN-D1000' }, T).ok || !S.post('pasien.get', { id: 'PSN-D1000' }, T).data);

console.log('\n# Revisi 2: akun & jadwal praktik');
{
  const tim = S.post('tim.list', {}, T).data, dk = tim.dokter.filter(x => x.id === dokA)[0];
  let x = S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama', jadwal_praktik: { sen: '09:00-15:00', sel: '15:00-09:00' } } }, T);
  cek('jadwal praktik jam terbalik ditolak', !x.ok && x.error.fields && x.error.fields.jpm_sel, x.error);
  x = S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama', jadwal_praktik: { sen: '09:00-15:00', kam: '13:30-20:00' } } }, T);
  cek('jadwal praktik hari + jam tersimpan', x.ok && JSON.stringify(S.post('tim.list', {}, T).data.dokter.filter(y => y.id === dokA)[0].jadwal_praktik) === '{"sen":"09:00-15:00","kam":"13:30-20:00"}');
  x = S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama' }, akun_ubah: { username: 'rina', sandi: '' } }, T);
  cek('ubah username ke yang sudah dipakai ditolak', !x.ok && x.error.fields && x.error.fields.ak_username, x.error);
  x = S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama' }, akun_ubah: { username: 'drg.andi2', sandi: 'lemah' } }, T);
  cek('sandi lemah ditolak & username tidak berubah (atomik)', !x.ok && S.post('tim.list', {}, T).data.dokter.filter(y => y.id === dokA)[0].akun.username === 'drg.andi', x.error);
  const lamaTok = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' });
  x = S.post('tim.simpan', { tipe: 'dokter', data: { id: dokA, nama: 'Andi Pratama' }, akun_ubah: { username: 'drg.andi2', sandi: 'Baru12345', wajib_ganti: false } }, T);
  cek('owner ubah username + sandi', x.ok, x.error);
  cek('login username lama gagal', !S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).ok);
  const b2 = S.post('auth.login', { username: 'drg.andi2', password: 'Baru12345' });
  cek('login username & sandi baru berhasil', b2.ok && b2.data.me.peran === 'dokter', b2.error);
  cek('sesi lama berakhir setelah sandi diganti', lamaTok.ok && !S.post('auth.boot', {}, lamaTok.data.token).ok);
  cek('wajib ganti sandi sesuai pilihan owner', b2.ok && !b2.data.me.wajib_ganti);
  x = S.post('akun.ubah', { id: dk.akun.id, username: 'drg.andi' }, b2.data.token);
  cek('dokter tidak boleh ubah akun', !x.ok && x.error.code === 'FORBIDDEN');
  x = S.post('akun.ubah', { id: dk.akun.id, username: 'drg.andi' }, T);
  cek('akun.ubah owner mengembalikan username', x.ok && x.data.username === 'drg.andi', x.error);
  cek('akun.ubah tanpa perubahan ditolak', !S.post('akun.ubah', { id: dk.akun.id }, T).ok);
}

console.log('\n# Revisi 2: pengaturan pembayaran');
{
  let x = S.post('metode.list', {}, T).data;
  cek('metode bawaan terisi saat setup: Tunai, Transfer, QRIS', x.items.map(m => m.nama).join() === 'Tunai,Transfer,QRIS');
  cek('metode bawaan dipakai master (boot)', S.post('auth.boot', {}, T).data.master.lain.metode_bayar.join() === 'Tunai,Transfer,QRIS');
  let r = S.post('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'Transfer BCA', nomor: '', atas_nama: 'Mille' } }, T);
  cek('rekening tanpa nomor ditolak', !r.ok && r.error.fields.nomor, r.error);
  r = S.post('metode.simpan', { data: { jenis: 'QRIS Statis', nama: 'QRIS Klinik' } }, T);
  cek('QRIS statis tanpa gambar ditolak', !r.ok && r.error.fields.qr, r.error);
  r = S.post('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'Transfer BCA', nomor: '123 456 7890', atas_nama: 'Mille Dental' } }, T);
  const idBca = ok(r, 'tambah rekening bank').id;
  ok(S.post('metode.simpan', { data: { jenis: 'Virtual Account', nama: 'VA BNI', nomor: '8808 1234 5678' } }, T), 'tambah virtual account');
  ok(S.post('metode.simpan', { data: { jenis: 'QRIS Statis', nama: 'QRIS Klinik', qr: 'https://contoh/qr.png', atas_nama: 'Mille' } }, T), 'tambah QRIS statis');
  ok(S.post('metode.simpan', { data: { jenis: 'E-Wallet', nama: 'GoPay', nomor: '081234567890' } }, T), 'tambah e-wallet');
  r = S.post('metode.simpan', { data: { jenis: 'Lainnya', nama: 'transfer bca' } }, T);
  cek('nama metode kembar ditolak', !r.ok && r.error.fields.nama);
  x = S.post('metode.list', {}, T).data;
  cek('daftar tersimpan (bawaan + 4 baru)', !x.bawaan && x.items.length === 7);
  cek('metode baru tampil di master/boot', S.post('auth.boot', {}, T).data.master.lain.metode_bayar.indexOf('VA BNI') >= 0);
  cek('admin bisa lihat metode, tidak bisa ubah', S.post('metode.list', {}, TA).ok && S.post('metode.simpan', { data: { jenis: 'Lainnya', nama: 'X' } }, TA).error.code === 'FORBIDDEN');
  const tg = ok(S.post('kasir.simpan', { data: { pasien_id: S.post('pasien.list', {}, T).data.items[0].id, rincian: [{ id: 'TDK-KONSUL', nama: 'Konsultasi', harga: 100000, qty: 1 }] } }, T), 'tagihan uji metode').id;
  r = S.post('kasir.bayar', { tagihan_id: tg, metode: 'VA BNI', nominal: 40000 }, T);
  cek('bayar dengan metode baru (VA BNI)', r.ok, r.error);
  r = S.post('kasir.bayar', { tagihan_id: tg, metode: 'Kartu Kredit', nominal: 1000 }, T);
  cek('metode tak dikenal ditolak', !r.ok && r.error.fields.metode);
  r = S.post('metode.hapus', { id: x.items.filter(m => m.nama === 'VA BNI')[0].id }, T);
  cek('metode yang sudah dipakai hanya dinonaktifkan', r.ok && r.data.hasil === 'nonaktif', r);
  cek('metode nonaktif tidak bisa dipakai bayar', !S.post('kasir.bayar', { tagihan_id: tg, metode: 'VA BNI', nominal: 1000 }, T).ok);
  r = S.post('metode.hapus', { id: idBca }, T);
  cek('metode belum dipakai dihapus permanen', r.ok && r.data.hasil === 'permanen' && S.post('metode.list', {}, T).data.items.every(m => m.id !== idBca));
  r = S.post('metode.simpan', { data: { id: x.items.filter(m => m.nama === 'VA BNI')[0].id, jenis: 'Virtual Account', nama: 'VA BNI baru', nomor: '8808 1' } }, T);
  cek('ganti nama metode yang sudah dipakai ditolak', !r.ok && r.error.fields.nama);
  const aktifSemua = S.post('metode.list', {}, T).data.items.filter(m => m.aktif);
  let blok = null; aktifSemua.slice(0, -1).forEach(m => S.post('metode.aktif', { id: m.id, aktif: false }, T));
  blok = S.post('metode.aktif', { id: aktifSemua[aktifSemua.length - 1].id, aktif: false }, T);
  cek('minimal satu metode aktif', !blok.ok);
  aktifSemua.forEach(m => S.post('metode.aktif', { id: m.id, aktif: true }, T));
}

console.log('\n# Revisi 2: peran Admin gabungan');
{
  const k = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Kasir Lama', jabatan: 'Kasir', wa: '' } }, T);
  const r2 = S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Resepsionis Lama', jabatan: 'Resepsionis', wa: '' } }, T);
  const peg = S.post('tim.list', {}, T).data.pegawai;
  cek('jabatan Kasir & Resepsionis menjadi Admin', k.ok && r2.ok && peg.filter(x => /Lama$/.test(x.nama)).every(x => x.jabatan === 'Admin'), peg.map(x => x.jabatan));
  cek('daftar jabatan master: Perawat, Admin, Lainnya', S.post('auth.boot', {}, T).data.master.lain.jabatan.join() === 'Perawat,Admin,Lainnya', S.post('auth.boot', {}, T).data.master.lain.jabatan);
  cek('label peran admin = Admin', S.post('auth.boot', {}, TA).data.me.label_peran === 'Admin');
}

console.log(`\n${gagal ? '✗' : '✓'} ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
