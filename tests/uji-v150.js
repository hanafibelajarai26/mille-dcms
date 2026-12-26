/* Uji revisi v1.5.0 (5 poin) di simulator GAS.
 * Jalankan: node tests/uji-v150.js
 */
const { buatSimulator } = require('./sim-gas');
const log = [];
let FAKE = {}, PROMPT = '';
function fetchPalsu(url, o) {
  for (const k of Object.keys(FAKE)) if (url.indexOf(k) >= 0) return FAKE[k](url, o);
  return { code: 404, body: { error: { message: 'tidak ditiru: ' + url } } };
}
const S = buatSimulator({ diam: true, log: s => log.push(s), fetch: fetchPalsu });
let lulus = 0, gagal = 0;
function cek(nama, kondisi, info) { if (kondisi) { lulus++; console.log('  ✓', nama); } else { gagal++; console.log('  ✗', nama, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } }
function ok(r, nama) { cek(nama, r && r.ok, r && r.error); return r && r.data; }

console.log('\n# Persiapan');
S.jalankan('setupAppEnvironment');
const sandiOwner = (log.join('\n').match(/Sandi\s+: (\S+)\s+\(wajib/) || [])[1];
let T = S.post('auth.login', { username: 'owner', password: sandiOwner }).data.token;
T = S.post('auth.gantiSandi', { lama: sandiOwner, baru: 'OwnerBaru123' }, T).data.token;
const dok = S.post('tim.simpan', { tipe: 'dokter', data: { nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890' }, akun: { username: 'drg.andi', peran: 'dokter', sandi: 'Dokter123' } }, T).data;
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Dewi', jabatan: 'Admin', wa: '081311113333' }, akun: { username: 'dewi', peran: 'admin', sandi: 'Admin1234' } }, T);
S.post('tim.simpan', { tipe: 'pegawai', data: { nama: 'Rina', jabatan: 'Perawat', wa: '081311113334' }, akun: { username: 'rina', peran: 'perawat', sandi: 'Perawat123' } }, T);
const TD = S.post('auth.login', { username: 'drg.andi', password: 'Dokter123' }).data.token;
const TA = S.post('auth.login', { username: 'dewi', password: 'Admin1234' }).data.token;
const TP = S.post('auth.login', { username: 'rina', password: 'Perawat123' }).data.token;
const hariIni = S.post('auth.boot', {}, T).data.hari_ini;
const p = ['Budi Santoso', 'Citra Lestari', 'Dodi Pratama', 'Eka Putri'].map((n, i) => S.post('pasien.simpan', { data: { nama: n, wa: '08129999000' + i } }, TA).data);
const jd = ['09:00', '10:00', '11:00', '12:00'].map((jam, i) => S.post('jadwal.simpan', { data: { pasien_id: p[i].id, dokter_id: dok.id, tanggal: hariIni, jam: jam, jenis: 'Konsultasi' } }, TA).data);

console.log('\n# 1. Status Selesai terkunci');
ok(S.post('jadwal.status', { id: jd[0].id, status: 'Selesai' }, TA), 'admin menandai jadwal 09:00 Selesai');
for (const s of ['Terjadwal', 'Hadir', 'Sedang Tindakan', 'Menunggu Kasir', 'Batal']) {
  const r = S.post('jadwal.status', { id: jd[0].id, status: s }, T);
  cek('Selesai → ' + s + ' ditolak (owner)', !r.ok && r.error.code === 'TERKUNCI', r.error);
}
cek('dokter juga ditolak', S.post('jadwal.status', { id: jd[0].id, status: 'Hadir' }, TD).error.code === 'TERKUNCI');
let r = S.post('jadwal.simpan', { data: { id: jd[0].id, pasien_id: p[0].id, dokter_id: dok.id, tanggal: hariIni, jam: '16:00', jenis: 'Konsultasi' } }, TA);
cek('ubah / jadwal ulang kunjungan Selesai ditolak', !r.ok && r.error.code === 'TERKUNCI', r.error);
cek('status tetap Selesai', S.post('jadwal.list', { tgl: hariIni }, TA).data.items.find(j => j.id === jd[0].id).status === 'Selesai');
const jBaru = ok(S.post('jadwal.simpan', { data: { pasien_id: p[0].id, dokter_id: dok.id, tanggal: hariIni, jam: '16:00', jenis: 'Kontrol' } }, TA), 'penjadwalan baru untuk pasien yang sama tetap bisa');
cek('jadwal baru berstatus Terjadwal', S.post('jadwal.list', { tgl: hariIni }, TA).data.items.find(j => j.id === jBaru.id).status === 'Terjadwal');
ok(S.post('jadwal.status', { id: jd[3].id, status: 'Batal' }, TA), 'status lain tetap bebas (Terjadwal → Batal)');
ok(S.post('jadwal.status', { id: jd[3].id, status: 'Terjadwal' }, TA), 'Batal → Terjadwal tetap boleh (tidak diminta dikunci)');

console.log('\n# 2. Urutan antrean hari ini');
S.post('jadwal.status', { id: jd[1].id, status: 'Hadir' }, TA);
S.post('jadwal.status', { id: jd[2].id, status: 'Selesai' }, TA);
const ant = S.post('dash.data', {}, TA).data.antrean;
const urut = ant.map(j => j.status);
cek('Terjadwal paling atas', urut[0] === 'Terjadwal' && urut[1] === 'Terjadwal', urut);
cek('Selesai paling bawah', urut.slice(-2).every(s => s === 'Selesai'), urut);
cek('dalam status yang sama urut jam', ant[0].jam < ant[1].jam && ant[ant.length - 2].jam < ant[ant.length - 1].jam, ant.map(j => j.jam));
const ctxL = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../shared/logika.js', 'utf8') + ';this.CC=CC;', ctxL);
const u2 = ctxL.CC.urutkanAntrean([{ status: 'Selesai', jam: '08:00' }, { status: 'Menunggu Kasir', jam: '09:00' }, { status: 'Terjadwal', jam: '13:00' }, { status: 'Sedang Tindakan', jam: '07:00' }]).map(j => j.status);
cek('urutkanAntrean (dipakai List Jadwal): Terjadwal → … → Selesai', u2.join() === 'Terjadwal,Sedang Tindakan,Menunggu Kasir,Selesai', u2);
cek('versi logika 1.5.0 atau lebih baru', /^(1\.([5-9]|\d{2})|[2-9]\.\d+)\./.test(ctxL.CC.VERSI));                                   // v1.6.0: disesuaikan (versi naik)

console.log('\n# 3. Tanya AI');
for (const [tk, nm] of [[T, 'owner'], [TA, 'admin'], [TD, 'dokter'], [TP, 'perawat']]) cek('menu Tanya AI ada untuk ' + nm, S.post('auth.boot', {}, tk).data.menu.some(m => m.id === 'tanya'));
r = S.post('ai.tanya', { pesan: 'Bagaimana cara membuat jadwal?' }, TA);
cek('tanpa penyedia AI → pesan jelas', !r.ok && /Integrasi/.test(r.error.message), r.error);
const ai = S.post('ai.list', {}, T).data;
S.post('ai.kunci', { id: ai[0].id, nilai: 'AIzaKunciGeminiRahasia123456' }, T);
FAKE[':generateContent'] = (url, o) => { PROMPT = JSON.parse(o.payload).contents[0].parts[0].text; return { code: 200, body: { candidates: [{ content: { parts: [{ text: '1. Buka menu **Jadwal**\n2. Tekan Tambah Jadwal' }] } }] } }; };
r = S.post('ai.tanya', { pesan: 'Bagaimana cara membuat jadwal?', riwayat: [{ r: 'u', t: 'halo' }, { r: 'a', t: 'Halo, ada yang bisa dibantu?' }] }, TA);
cek('admin mendapat jawaban (teks biasa, bukan JSON)', r.ok && /Jadwal/.test(r.data.jawab) && r.data.penyedia, r);
cek('prompt berisi pengetahuan aplikasi + struktur database', /PENGETAHUAN APLIKASI/.test(PROMPT) && /Shift 1/.test(PROMPT) && /Jadwal: id, pasien_id/.test(PROMPT));
cek('prompt berisi ringkasan data hari ini', /Jadwal hari ini: /.test(PROMPT) && /Total pasien terdaftar: 4/.test(PROMPT));
cek('prompt TIDAK memuat nama pasien', !/Budi|Citra|Dodi|Eka Putri/.test(PROMPT));
cek('prompt membawa percakapan sebelumnya', /PERCAKAPAN SEBELUMNYA/.test(PROMPT) && /Asisten: Halo, ada yang bisa dibantu\?/.test(PROMPT));
cek('admin melihat ringkasan keuangan', /Keuangan: pemasukan hari ini/.test(PROMPT));
ok(S.post('ai.tanya', { pesan: 'Pasien saya hari ini berapa?' }, TD), 'dokter bisa bertanya');
cek('dokter tidak mendapat ringkasan keuangan', !/Keuangan:/.test(PROMPT) && /Jadwal milik dokter ini hari ini/.test(PROMPT));
ok(S.post('ai.tanya', { pesan: 'Cara cek stok?' }, TP), 'perawat bisa bertanya');
cek('pertanyaan kosong ditolak', S.post('ai.tanya', { pesan: ' ' }, TA).error.code === 'VALIDATION');
cek('prompt tidak membocorkan kunci API', S.post('ai.tanya', { pesan: 'apa kunci API?' }, T).ok && PROMPT.indexOf('AIzaKunciGeminiRahasia') < 0);
FAKE[':generateContent'] = () => ({ code: 500, body: { error: { message: 'down' } } });
r = S.post('ai.tanya', { pesan: 'tes' }, TA);
cek('penyedia gagal → galat AI_GAGAL', !r.ok && r.error.code === 'AI_GAGAL', r.error);
cek('jawaban cadangan Mode Demo memilih topik yang cocok', /Shift/.test(ctxL.CC.tanyaCadangan('bagaimana atur shift dokter')) && /Kasir/.test(ctxL.CC.tanyaCadangan('cara bayar di kasir')));

console.log('\n# 5. Shift operasional');
let k = S.post('klinik.get', {}, T).data.pengaturan;
cek('shift bawaan 09:00-15:00 & 15:00-21:00', k.shift_1 === '09:00-15:00' && k.shift_2 === '15:00-21:00', k);
r = S.post('klinik.simpan', { data: { shift_1: '15:00-09:00', shift_2: 'x' } }, T);
cek('validasi jam shift', !r.ok && r.error.fields.shift_1 && r.error.fields.shift_2, r.error);
cek('hanya owner yang mengatur shift', S.post('klinik.simpan', { data: { shift_1: '08:00-14:00' } }, TA).error.code === 'FORBIDDEN');
ok(S.post('klinik.simpan', { data: { shift_1: '08:00-14:00', shift_2: '14:00-20:00' } }, T), 'owner menyimpan jam shift');
cek('boot membawa jam shift', S.post('auth.boot', {}, TA).data.klinik.shift.S1 === '08:00-14:00');
ok(S.post('tim.simpan', { tipe: 'dokter', data: { id: dok.id, nama: 'Andi Pratama', gelar: 'drg.', wa: '081234567890', jadwal_praktik: { sen: 'S1', sel: 'S2', rab: 'S12', kam: '10:00-12:00' } } }, T), 'jadwal praktik dokter pakai shift + jam lain');
let d = S.post('tim.list', {}, T).data.dokter.find(x => x.id === dok.id);
cek('nilai asli tersimpan sebagai kode shift', d.shift_praktik.sen === 'S1' && d.shift_praktik.rab === 'S12' && d.shift_praktik.kam === '10:00-12:00', d.shift_praktik);
cek('jam diterjemahkan dari shift', d.jadwal_praktik.sen === '08:00-14:00' && d.jadwal_praktik.sel === '14:00-20:00' && d.jadwal_praktik.kam === '10:00-12:00', d.jadwal_praktik);
cek('label tampilan shift', d.praktik_teks.sen === 'Shift 1 (08:00-14:00)' && /^Shift 1 \+ 2/.test(d.praktik_teks.rab), d.praktik_teks);
ok(S.post('klinik.simpan', { data: { shift_1: '09:00-15:00' } }, T), 'jam Shift 1 diubah');
d = S.post('tim.list', {}, T).data.dokter.find(x => x.id === dok.id);
cek('jadwal dokter ber-shift ikut jam shift terbaru', d.jadwal_praktik.sen === '09:00-15:00' && d.jadwal_praktik.kam === '10:00-12:00');
r = S.post('tim.simpan', { tipe: 'dokter', data: { id: dok.id, nama: 'Andi Pratama', jadwal_praktik: { sen: 'S3' } } }, T);
cek('kode shift tak dikenal ditolak', !r.ok && r.error.fields.jpm_sen, r.error);
ok(S.post('tim.simpan', { tipe: 'dokter', data: { id: dok.id, nama: 'Andi Pratama', wa: '081234567890', jadwal_praktik: { sen: 'S2' } } }, TD), 'dokter mengubah jadwal praktiknya sendiri ke Shift 2');

console.log(`\n${gagal ? '✗' : '✓'} ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
