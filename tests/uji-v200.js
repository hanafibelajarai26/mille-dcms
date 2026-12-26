/* Uji v2.0.0: DP & pelunasan, resep obat, kwitansi langsung, jenis kunjungan bebas,
 * data cicilan lama, menu gabungan, skema otomatis. Jalankan: node tests/uji-v200.js */
const { buatSimulator } = require('./sim-gas');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
const ok = (r, n) => { cek(n, r && r.ok, r && r.error); return r && r.data; };
let sandi = ''; const S = buatSimulator({ diam: true, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const kol = (t, k) => S.sheets[t].data[0].indexOf(k), baris = (t, id) => S.sheets[t].data.find(x => x[0] === id), sel = (t, id, k) => baris(t, id)[kol(t, k)];
const tim = (tipe, data, u, peran) => { const x = S.post('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }, T); if (!x.ok) throw new Error(JSON.stringify(x.error)); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const TD = tim('dokter', { nama: 'Andi', gelar: 'drg.', sip: 'SIP-1' }, 'andi', 'dokter'), TA = tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin'), TP = tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat'), TB = tim('pegawai', { nama: 'Sinta', jabatan: 'Bendahara' }, 'sinta', 'bendahara');
const dok = S.post('tim.list', {}, T).data.dokter[0].id;
const pas = (nama, wa) => S.post('pasien.simpan', { data: { nama, wa } }, TA).data.id;
const p1 = pas('Budi Santoso', '081299990001'), p2 = pas('Siti Aminah', '081299990002'), p3 = pas('Tanpa WA', '');
const lihat = id => S.post('kasir.list', {}, TA).data.items.find(t => t.id === id);

console.log('\n# Menu disederhanakan');
const menu = tk => S.post('auth.boot', {}, tk).data.menu;
cek('menu Cicilan hilang untuk semua peran', [T, TA, TD, TP, TB].every(tk => !menu(tk).some(m => m.id === 'cicilan')));
cek('Pesan Masuk jadi tab WhatsApp, Bendahara jadi tab Keuangan', menu(T).find(m => m.id === 'inbox').induk === 'wa' && menu(T).find(m => m.id === 'bendahara').induk === 'laporan');
cek('hak akses tidak berubah: admin tanpa Bendahara, bendahara tanpa Kasir', !menu(TA).some(m => m.id === 'bendahara') && !menu(TB).some(m => m.id === 'kasir'));

console.log('\n# Jenis kunjungan bebas');
const jd = (p, jam, jenis) => S.post('jadwal.simpan', { data: { pasien_id: p, dokter_id: dok, tanggal: hariIni, jam, jenis } }, TA);
const j1 = ok(jd(p1, '09:00', 'Lepas benang jahitan'), 'jenis kunjungan diketik sendiri diterima');
cek('teks tersimpan apa adanya', sel('Jadwal', j1.id, 'jenis') === 'Lepas benang jahitan');
cek('jenis kosong / terlalu panjang ditolak', !jd(p1, '10:00', '').ok && !jd(p1, '10:00', 'x'.repeat(61)).ok);

console.log('\n# Obat & resep');
const obat = (nama, stok, harga, aturan) => ok(S.post('inv.simpan', { data: { nama, kategori: 'Obat', stok, stok_min: 5, satuan: 'tablet', harga, aturan_pakai: aturan } }, TP), 'obat ' + nama).id;
const amox = obat('Amoksisilin 500 mg', 30, 1500, '3 x 1 sesudah makan'), pct = obat('Parasetamol 500 mg', 10, 0, '3 x 1 bila nyeri');
const bhn = S.post('inv.simpan', { data: { nama: 'Kapas', kategori: 'Bahan habis pakai', stok: 10 } }, TP).data.id;
const stok = id => Number(sel('Inventaris', id, 'stok'));
cek('kategori Obat tersedia di pilihan', S.post('auth.boot', {}, TP).data.master.lain.kategori_inventaris.includes('Obat'));
const rmD = (x, tk) => S.post('rm.simpan', { data: Object.assign({ pasien_id: p1, jenis: 'Baru', diagnosa: 'Gangren radiks', tindakan_kode: ['TDK-CABUT'] }, x) }, tk || TD);
let r = rmD({ resep: { item: [{ barang_id: amox, jumlah: 15, aturan: '3 x 1 habiskan' }, { barang_id: pct, jumlah: 6, aturan: '3 x 1 bila nyeri' }, { nama: 'Obat kumur X', jumlah: 1, satuan: 'botol', aturan: '2 x sehari' }], catatan: 'Kontrol 3 hari' } });
const rm1 = ok(r, 'rekam medis + resep tersimpan sekaligus');
cek('stok obat terpotong, obat luar tidak', stok(amox) === 15 && stok(pct) === 4);
let t1 = lihat(rm1.tagihan_id);
cek('obat berharga masuk tagihan (300.000 + 15 x 1.500); obat gratis & luar tidak', t1.total === 322500 && t1.rincian.length === 2, t1);
let rw = S.post('pasien.get', { id: p1 }, TD).data.riwayat[0];
cek('resep tampil di riwayat pasien', rw.resep && rw.resep.item.length === 3 && rw.resep.item[2].luar === true && rw.resep.status === 'Disiapkan', rw.resep);
cek('stok kurang ditolak & tidak ada yang tersimpan', (() => { const n = S.sheets.Rekam_Medis.data.length, x = rmD({ resep: { item: [{ barang_id: pct, jumlah: 5, aturan: 'a' }] } }); return !x.ok && /tinggal 4/.test(x.error.message) && S.sheets.Rekam_Medis.data.length === n && stok(pct) === 4; })());
cek('bahan bukan obat, jumlah 0, atau tanpa aturan ditolak', [[bhn, 1, 'a'], [amox, 0, 'a'], [amox, 1, '']].every(x => !rmD({ resep: { item: [{ barang_id: x[0], jumlah: x[1], aturan: x[2] }] } }).ok));
ok(rmD({ id: rm1.id, resep: { item: [{ barang_id: amox, jumlah: 10, aturan: '3 x 1 habiskan' }], catatan: '' } }), 'resep diubah sebelum dibayar');
t1 = lihat(rm1.tagihan_id);
cek('selisih stok kembali & tagihan ikut berubah', stok(amox) === 20 && stok(pct) === 10 && t1.total === 315000, [stok(amox), stok(pct), t1.total]);
ok(rmD({ id: rm1.id, diagnosa: 'Sisa akar' }), 'ubah RM tanpa mengirim resep');
cek('resep & obat di tagihan tetap', lihat(rm1.tagihan_id).total === 315000 && stok(amox) === 20);
const rl = S.post('resep.list', {}, TA).data;
cek('admin melihat daftar resep tanpa diagnosa', rl.siap === 1 && rl.items[0].pasien === 'Budi Santoso' && !JSON.stringify(rl).includes('Sisa akar'));
cek('bendahara tidak bisa melihat resep', S.post('resep.list', {}, TB).error.code === 'FORBIDDEN');
cek('data cetak resep lengkap', (() => { const x = S.post('resep.get', { id: rl.items[0].id }, TP).data; return x.sip === 'SIP-1' && x.klinik.nama && x.item.length === 1; })());

console.log('\n# Kasir: perawatan biasa dibayar penuh, kwitansi langsung');
cek('jadwal pasien pindah ke Menunggu Kasir', sel('Jadwal', j1.id, 'status') === 'Menunggu Kasir');
r = S.post('kasir.bayar', { tagihan_id: rm1.tagihan_id, nominal: 100000, metode: 'Tunai' }, TA);
cek('bayar sebagian untuk perawatan tanpa DP ditolak', !r.ok && /Perlu DP/.test(r.error.fields.nominal));
cek('uang diterima kurang ditolak', !S.post('kasir.bayar', { tagihan_id: rm1.tagihan_id, metode: 'Tunai', diterima: 300000 }, TA).ok);
S.post('metode.list', {}, TA); S.post('wa.data', {}, TA);                                                                  // formulir bayar memuat metode lebih dulu
const u = S.ukur('bayar', () => S.post('kasir.bayar', { tagihan_id: rm1.tagihan_id, metode: 'Tunai', diterima: 350000, dibayar_sebelum: 0, _sesudah: [['kasir.list', {}]] }, TA));
const b1 = ok(u.res, 'bayar penuh');
cek('1 panggilan: kwitansi + daftar kasir terbaru ikut dikembalikan, 0 baca Sheets', u.u.eksekusi === 1 && u.u.baca === 0 && b1.kwitansi.no === b1.no_kwitansi && b1.kwitansi.klinik.nama && u.res.sesudah[0].ok, u.u);
cek('kembalian tercatat di kwitansi', /diterima Rp 350.000, kembali Rp 35.000/.test(b1.kwitansi.keterangan), b1.kwitansi.keterangan);
cek('kunjungan Selesai', sel('Jadwal', j1.id, 'status') === 'Selesai');
cek('obat berbayar terkunci setelah dibayar', rmD({ id: rm1.id, resep: { item: [] } }).error.code === 'TERKUNCI');
ok(S.post('resep.serahkan', { id: rl.items[0].id }, TP), 'perawat menandai obat diserahkan');
cek('daftar siap kosong', S.post('resep.list', {}, TP).data.siap === 0);

console.log('\n# DP & pelunasan');
cek('DP ≥ tarif ditolak', !S.post('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-BEHEL', nama: 'Pemasangan behel', kategori_id: 'KAT-ORTHO', tarif: 6000000, perlu_dp: true, dp: 6000000 } }, T).ok);
ok(S.post('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-BEHEL', nama: 'Pemasangan behel', kategori_id: 'KAT-ORTHO', tarif: 6000000, perlu_dp: true, dp: 1500000 } }, T), 'owner menandai behel perlu DP 1,5 jt');
const j2 = jd(p2, '11:00', 'Ortho').data;
const rm2 = rmD({ pasien_id: p2, tindakan_kode: ['TDK-BEHEL', 'TDK-KONSUL'] }).data;
let t2 = lihat(rm2.tagihan_id);
cek('DP disarankan = DP behel + konsultasi penuh', t2.perlu_dp && t2.dp_saran === 1600000, t2.dp_saran);
const d1 = ok(S.post('kasir.bayar', { tagihan_id: t2.id, nominal: t2.dp_saran, metode: 'Transfer', dibayar_sebelum: 0 }, TA), 'bayar DP');
cek('kwitansi DP berisi total & sisa', d1.kwitansi.tahap === 'DP' && d1.kwitansi.sisa === 4500000 && d1.kwitansi.total === 6100000);
cek('kunjungan Selesai walau belum lunas', sel('Jadwal', j2.id, 'status') === 'Selesai');
cek('klik ulang setelah koneksi putus tidak mencatat DP dua kali', !S.post('kasir.bayar', { tagihan_id: t2.id, nominal: 1600000, metode: 'Transfer', dibayar_sebelum: 0 }, TA).ok);
let kl = S.post('kasir.list', {}, TA).data;
cek('masuk daftar menunggu pelunasan', kl.ringkas.pelunasan === 1 && kl.ada_dp === true);
const j3 = jd(p2, '13:00', 'Kontrol behel').data; rmD({ pasien_id: p2, tindakan_kode: ['TDK-KONTROL'] });
kl = S.post('kasir.list', {}, TA).data;
cek('kunjungan berikutnya: kasir diingatkan sisa pelunasan lama', kl.menunggu[0].jadwal_id === j3.id && kl.menunggu[0].sisa_lama === 4500000, kl.menunggu);
const d2 = ok(S.post('kasir.bayar', { tagihan_id: t2.id, metode: 'QRIS', dibayar_sebelum: 1600000 }, TA), 'pelunasan');
cek('lunas; kwitansi pelunasan mencatat DP sebelumnya', d2.lunas && d2.kwitansi.tahap === 'Pelunasan' && d2.kwitansi.dibayar_sebelum === 1600000 && d2.kwitansi.sisa === 0);
cek('kwitansi DP dicetak ulang tetap menampilkan sisa saat itu', S.post('kasir.kwitansi', { id: d1.id }, TA).data.sisa === 4500000);
cek('kwitansi DP lolos cek keaslian', S.post('kwitansi.cek', { no: d1.no_kwitansi, k: d1.kwitansi.kode }).data.asli === true);
const fee = S.post('bdh.fee', {}, T).data.dokter[0];
cek('jasa dokter tidak menghitung obat', fee.kotor === 300000 + 6100000 + 250000 && !fee.baris.some(x => /^Obat/.test(x.tindakan)), fee.kotor);

console.log('\n# Kirim kwitansi WhatsApp');
const rm3 = rmD({ pasien_id: p3 }).data, b3 = S.post('kasir.bayar', { tagihan_id: rm3.tagihan_id, metode: 'Tunai' }, TA).data;
cek('pasien tanpa nomor: kwitansi tetap terbit', b3.kwitansi && b3.wa.nomor === '');
cek('kirim tanpa nomor ditolak', !S.post('kasir.kirimWA', { id: b3.id }, TA).ok);
const kw = ok(S.post('kasir.kirimWA', { id: b3.id, nomor: '081277770000' }, TA), 'kirim ke nomor yang diketik kasir');
cek('tautan wa.me benar & nomor dilengkapi ke data pasien', kw.url.startsWith('https://wa.me/6281277770000?text=') && sel('Pasien', p3, 'wa') === '6281277770000');

console.log('\n# Data cicilan v1.x tetap aman');
S.ctx.CC.env.lock(() => {
  S.ctx.DB.insert('Rencana_Perawatan', [{ id: 'RPK-1', pasien_id: p1, paket_id: 'PKT-METAL', jenis: 'Behel Metal', total: 3000000, dp: 0, tenor: 3, tgl_mulai: hariIni, interval_kontrol: 4, status: 'Berjalan' }]);
  S.ctx.DB.insert('Cicilan', [1, 2, 3].map(n => ({ id: 'CCL-' + n, paket_id: 'RPK-1', ke: n, jatuh_tempo: hariIni, nominal: 1000000, status: n === 1 ? 'Lunas' : 'Belum', pasien_id: p1, pembayaran_id: n === 1 ? 'BYR-L1' : '' })));
  S.ctx.DB.insert('Pembayaran', [{ id: 'BYR-L1', ref_id: 'CCL-1', tanggal: hariIni, nominal: 1000000, metode: 'Tunai', no_kwitansi: 'KW/2020/01/0001', pasien_id: p1, jenis: 'Cicilan' }]);
});
cek('sisa cicilan lama terlihat di Kasir', JSON.stringify(S.post('kasir.list', {}, TA).data.warisan) === '{"paket":1,"nominal":2000000}');
const piu0 = S.post('lap.data', {}, T).data.ringkas.piutang;
ok(S.post('kasir.alihkanCicilan', {}, TA), 'alihkan jadi tagihan pelunasan');
cek('aman diulang', S.post('kasir.alihkanCicilan', {}, TA).data.paket === 0 && S.sheets.Tagihan.data.filter(x => x[0] === 'TGH-LRPK-1').length === 1);
cek('total piutang tidak berubah', S.post('lap.data', {}, T).data.ringkas.piutang === piu0, piu0);
cek('kwitansi cicilan lama tetap bisa dibuka', (() => { const k = S.post('kasir.kwitansi', { id: 'BYR-L1' }, TA).data; return k.nominal === 1000000 && /Cicilan ke-1/.test(k.rincian[0].nama) && k.sisa === 2000000; })());
cek('tagihan pelunasan boleh dibayar bertahap', S.post('kasir.bayar', { tagihan_id: 'TGH-LRPK-1', nominal: 500000, metode: 'Tunai' }, TA).ok && lihat('TGH-LRPK-1').sisa === 1500000);

console.log('\n# Pengingat pelunasan');
baris('Pembayaran', S.sheets.Pembayaran.data.find(x => x[1] === 'TGH-LRPK-1')[0])[kol('Pembayaran', 'tanggal')] = '2020-01-01'; S.jalankan('bersihkanCache');
const an = S.post('wa.data', {}, TA).data.antrean.find(k => k.jenis === 'pelunasan');
cek('DP lama belum lunas masuk antrean pengingat', an && /1\.500\.000/.test(an.pesan), an);

console.log('\n# Skema otomatis saat naik versi');
{
  const L = buatSimulator({ diam: true, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
  L.jalankan('setupAppEnvironment');
  delete L.sheets.Resep; const i = L.sheets.Master_Tindakan.data[0].indexOf('perlu_dp');           // tiru database v1.9.0
  L.sheets.Master_Tindakan.data.forEach(b => b.splice(i, 2)); L.sheets.Inventaris.data.forEach(b => b.splice(b.length - 2, 2));
  L.props.SKEMA_VERSI = ''; delete L.props.SKEMA_VERSI; L.jalankan('bersihkanCache');
  const isi0 = JSON.stringify(L.sheets.Master_Tindakan.data.slice(1).map(b => b.slice(0, 9)));
  const tk = L.post('auth.login', { username: 'owner', password: sandi }).data.token;
  cek('tab Resep & kolom baru dibuat sendiri pada permintaan pertama', !!L.sheets.Resep && L.sheets.Master_Tindakan.data[0].includes('perlu_dp') && L.sheets.Inventaris.data[0].includes('aturan_pakai'));
  cek('data lama tidak berubah', JSON.stringify(L.sheets.Master_Tindakan.data.slice(1).map(b => b.slice(0, 9))) === isi0);
  cek('resep.list langsung jalan', L.post('resep.list', {}, tk).ok);
  const m = L.ukur('boot', () => L.post('auth.boot', {}, tk)), m2 = L.ukur('boot', () => L.post('auth.boot', {}, tk));
  cek('permintaan berikutnya tidak memeriksa ulang', m2.u.baca === 0, [m.u, m2.u]);
}
console.log((gagal ? '\n✗ ' : '\n✓ ') + lulus + ' lulus, ' + gagal + ' gagal'); process.exit(gagal ? 1 : 0);
