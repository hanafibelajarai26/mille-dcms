# Mille Dental Care Management System (MDCMS) v2.1.0

Aplikasi manajemen klinik gigi: jadwal & antrean, pasien, rekam medis (odontogram FDI, riwayat lama),
master data, tim klinik, profil klinik, kasir & kwitansi ber-QR, DP & pelunasan, pengingat WhatsApp,
obat, resep & stok, serta keuangan & laporan. Semua modul PRD v1.3 (Fase 1–4) aktif.
v1.3.0 menambah menu **Integrasi**: Login Google, WhatsApp Fonnte + pengaturan notifikasi, AI multi-penyedia, dan bot Telegram.
v1.4.0 (revisi 11 poin) merapikan alur jadwal → kasir → kwitansi WhatsApp, template WA kustom/AI, dan logo bank.
v1.5.0 (revisi 5 poin): status Selesai terkunci, urutan antrean, menu **Tanya AI**, antrean di atas grafik (HP), dan Shift 1/2.
v2.1.0: tampilan baru sage, krem, dan tembaga (PRD 7A). **Hanya folder `docs/` yang berubah**; backend tetap v2.0.0.
v2.0.0: menu disederhanakan, stok obat & resep, DP & pelunasan pengganti cicilan, kwitansi langsung tampil (cetak/PDF/WhatsApp),
papan jadwal berwarna, jenis kunjungan bebas, dan semua menu terbuka tanpa jeda.
v1.9.0: AI WA/Telegram menjawab sesuai konteks pesan terbaru (template reservasi tidak diulang), pemasukan lain di Bendahara,
Laporan hanya tampilan dengan laba sama seperti Bendahara, tombol Ambil alih lebih menonjol.
v1.8.0: gaya bahasa & instruksi tambahan AI, Tanya AI lewat Telegram untuk tim, AI menjawab WA bila staf diam 5 menit (Campuran),
peran & menu **Bendahara** (pendapatan, pengeluaran, gaji staf, jasa dokter).
v1.7.0: pilihan mode balasan WhatsApp (notifikasi saja / AI selalu / campuran) dan mode bot Telegram (perintah saja / chat AI / campuran);
chat pasien di Telegram masuk **Inbox WA** dengan tombol Ambil alih.
v1.6.0: WhatsApp masuk lewat webhook Fonnte, asisten AI di luar jam shift, menu **Inbox WA**, dan perbaikan Tanya AI di HP.

```
Peramban (PWA, GitHub Pages /docs)  ──POST text/plain──▶  Google Apps Script (REST JSON)  ──▶  Google Sheets + Drive
```

## Struktur

| Folder | Isi |
|---|---|
| `backend/` | Ditempel ke Apps Script (6 berkas): `appsscript.json`, `Kode.gs` (API, cache, DB), `Logika.gs` (aturan bisnis), `Setup.gs` (setup, backup, migrasi), `AI.gs` (penyedia AI + Isi dengan AI), `Integrasi.gs` (Login Google, Fonnte, bot Telegram) |
| `docs/` | Frontend statis + PWA (`index.html`, `css/`, `js/`, `manifest.json`, `sw.js`). Diterbitkan GitHub Pages dari folder `/docs` |
| `shared/logika.js` | **Sumber tunggal** logika bisnis. Disalin ke `backend/Logika.gs` dan `docs/js/logika.js` |
| `tools/build.js` | Salin logika, buat sprite ikon, sinkronkan versi cache PWA, cek sintaks |
| `tests/` | Simulator GAS + uji backend (182), integrasi (93, layanan luar ditiru), dan uji per versi: v1.4.0 (68), v1.5.0 (49), v1.6.0 (75), v1.7.0 (70), v1.8.0 (115), v1.9.0 (50), v2.0.0 (61) |

## Pemasangan

Ikuti artifact **Panduan Pasang Mille DCMS** (salin nama & isi tiap berkas backend). Ringkasnya:

1. Buat proyek Apps Script, tempel 6 berkas `backend/`, jalankan `setupAppEnvironment` sekali.
   Log menampilkan sandi akun `owner` dan `darurat` **sekali saja**.
2. Deploy → Web app (Execute as: Me, Who has access: Anyone). Salin URL `/exec`.
3. Isi `docs/js/config.js` → `GAS_API_URL: '<URL /exec>'`. Kosong = Mode Demo (data contoh di peramban).
4. Push ke GitHub (repo Public), Settings → Pages → branch `main`, folder `/docs`.
5. Jalankan `pasangPemicu` (backup harian 01.00 WIB + cache hangat tiap 5 menit).

## Mode Demo

Bila `GAS_API_URL` kosong, aplikasi berjalan sepenuhnya di peramban dengan logika yang sama.
Akun demo: `owner/Owner123`, `drg.andi/Dokter123`, `rina/Perawat123`, `dewi/Admin1234`.
(Hanya untuk demo; tidak ada di backend asli.)

## Keamanan

- Rahasia hanya di **Script Properties**: `SESSION_SECRET`, `EMERGENCY_*`, `FONNTE_TOKEN`, `GOOGLE_CLIENT_ID`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `AI_KEY_<id>`. Tidak ada di kode, Sheets, atau frontend.
  Owner mengisinya dari menu **Integrasi** (allowlist di server, balasan hanya tersamar, audit tanpa nilai).
- Sandi: hash HMAC 300 iterasi + salt, perbandingan waktu-konstan, kunci 15 menit setelah 5 gagal.
- Token sesi HMAC 12 jam (diperpanjang otomatis), dicabut saat ganti sandi / akun dinonaktifkan.
- Berkas pasien di Drive privat, hanya bisa diambil lewat API sesuai peran. Sel Sheets dilindungi dari formula injection.

## Performa (gas-scale-turbo2)

Tabel dimuat ke memori + cache berversi (L1), respons per pengguna di-cache (L2), tulis dikumpulkan lalu 1 `setValues` per blok,
login → dashboard 1 panggilan, simpan + muat ulang daftar 1 panggilan (`_sesudah`), batch baca, SWR 30 dtk, prefetch semua menu peran itu
setelah login & saat kursor mendekat, satu detak pengecekan berkala (45 dtk aktif / 2 menit diam).

## Pengembangan

```bash
node tools/build.js        # setelah mengubah shared/logika.js atau aset
for f in tests/uji-*.js; do node "$f" | tail -1; done   # semua uji
```

Setelah mengubah backend: Apps Script → Deploy → Manage deployments → Edit → New version.
Setelah edit langsung di Sheets: jalankan `bersihkanCache` (atau `sinkronSkema` bila menambah kolom).

## Fungsi editor (Setup.gs)

`setupAppEnvironment`, `sinkronSkema`, `pasangPemicu`, `backupHarian`, `resetSandiOwner`, `resetAksesDarurat`,
`rotasiSecretSesi`, `simpanTokenFonnte`, `isiDataContoh`, `hapusDataContoh`, `pindaiMigrasiPasien` (dry-run), `jalankanMigrasiPasien`.

## Data contoh

- Mode Demo otomatis berisi data contoh (64 pasien, jadwal, rekam medis, resep, tagihan, DP, stok, WA).
- Backend asli: jalankan `isiDataContoh` dari editor untuk mencoba semua modul, lalu `hapusDataContoh`
  sebelum klinik mulai dipakai sungguhan (hanya menghapus data berawalan `PSN-D1…` dan turunannya).

## Pembaruan v2.1.0 (tampilan saja)

1. **Gaya baru di semua halaman:** kartu krem timbul, latar sage bergelombang, aksen tembaga, dan sidebar dengan menu aktif berbentuk pil. Tema terang dan gelap.
2. **Fungsi tidak berubah:** berkas `backend/`, `shared/logika.js`, dan database sama persis dengan v2.0.0. Tidak perlu deploy ulang Apps Script.
3. **Pasang:** ganti isi folder `docs/` (pertahankan `docs/js/config.js`), lalu commit dan push.
4. **Nomor versi:** halaman masuk dan Akun tetap menulis v2.0.0 karena itu nomor logika dan server. Versi aset frontend (`VERSI_ASET` di `tools/build.js`) adalah 2.1.0.
5. **Warna aksen** di Profil Klinik tetap berfungsi. Nilai bawaan `#1F5A73` kini tampil sebagai palet baru; di kwitansi warnanya tetap seperti semula.
6. **Komposisi Tindakan:** warna kategori bawaan ditampilkan dalam palet baru. Kategori yang warnanya dipilih Owner sendiri memakai warna pilihan itu.

## Pembaruan v2.0.0 (penyederhanaan, obat & resep, DP & pelunasan)

1. **Menu lebih sedikit:** *Cicilan* dihapus; *Inbox WA* → tab **Pesan Masuk** di WhatsApp; *Bendahara* → tab di **Keuangan** (Owner);
   *Inventaris* → **Obat & Stok**. Alamat lama (`#/cicilan`) diarahkan ke Kasir. Hak akses tidak berubah.
2. **Obat & resep:** barang berkategori *Obat* punya `harga` dan `aturan_pakai`. Dokter menulis resep di formulir Rekam Medis Baru; stok terpotong,
   obat berharga masuk tagihan, resep tampil di *Obat & Stok → Resep* (Disiapkan → Diserahkan) dan bisa dicetak. Aksi: `resep.list`, `resep.get`, `resep.serahkan`.
3. **DP & pelunasan:** hanya untuk tindakan bertanda `Master_Tindakan.perlu_dp`; `dp` = nominal yang disarankan. Tindakan lain wajib lunas (dicek server).
   Pengingat WhatsApp `pelunasan` (bawaan 14 hari) menggantikan pengingat cicilan.
4. **Kasir satu lembar & kwitansi langsung tampil:** `kasir.bayar` mengembalikan `kwitansi` dan `wa` dalam jawaban yang sama. Cetak A5/80 mm/58 mm,
   unduh PDF (dibuat di peramban, `docs/js/kwitansi.js`; QR di `docs/js/qr.js`, pustaka qrcode-generator, lisensi MIT), kirim WhatsApp (`kasir.kirimWA`).
   `dibayar_sebelum` mencegah pembayaran ganda saat koneksi putus.
5. **Jadwal:** jenis kunjungan teks bebas (maks. 60 huruf), warna tetap per status, tombol langkah berikutnya di setiap kartu.
6. **Data cicilan v1.x tidak dihapus.** Tab `Rencana_Perawatan`, `Cicilan`, `Master_Paket_Ortho` tetap dibaca untuk laporan & kwitansi lama.
   Sisa paket berjalan bisa diubah menjadi tagihan pelunasan dari Kasir (`kasir.alihkanCicilan`, aman diulang).

**Upgrade dari versi mana pun:** tempel ulang 6 berkas backend → Deploy → Manage deployments → Edit → **New version** → unggah ulang folder `docs/`
(pertahankan `docs/js/config.js`). Tab `Resep` dan kolom baru dibuat otomatis pada permintaan pertama (`pastikanSkema_`); `sinkronSkema` tetap bisa
dijalankan manual. Setelah itu Owner menandai perawatan yang boleh DP di *Master Data* dan mengisi harga serta aturan pakai obat di *Obat & Stok*.

## Pembaruan v1.2.0 (Revisi 2)

- **Tim Klinik**: username dan sandi akun bisa diubah (Ubah → bagian *Akun login*). Sandi baru mengakhiri semua sesi akun itu;
  centang "Wajib ganti sandi" mengatur apakah akun diminta ganti sandi saat login berikutnya.
- **Jadwal praktik dokter**: pilih hari praktik lalu isi jam mulai dan selesai per hari.
- **Rekam medis**: Odontogram kini di bawah Keluhan, sebelum Objektif.
- **Pembayaran** (Profil Klinik → tab Pembayaran): tambah, ubah, nonaktifkan, hapus metode (Tunai, Transfer/nomor rekening,
  QRIS statis dengan gambar QR, Virtual Account, dan lainnya). Info rekening/QR tampil di Kasir saat memilih metode.
  Metode yang sudah dipakai transaksi dinonaktifkan, tidak dihapus. Grup "Metode Pembayaran" di Master Data dipindah ke sini.
- **Peran**: Admin, Kasir, dan Resepsionis digabung menjadi satu peran **Admin** (jabatan lama otomatis dipetakan).
- Upgrade dari v1.1.0: tempel ulang 4 berkas backend, jalankan `sinkronSkema` (membuat tab Metode_Bayar dan menggabungkan
  jabatan), lalu Deploy → Manage deployments → Edit → New version.

## Pembaruan v1.1.0 (Revisi 1)

- Rekam medis baru: kolom **Objektif** sebelum Diagnosa; biaya tindakan bawaan master tarif, bisa disesuaikan dokter,
  otomatis jadi tagihan di Kasir dan memotong stok bahan.
- Sidebar selalu tampil penuh (tanpa tombol sembunyi). Durasi dihapus dari form jadwal & master data (internal 30 menit).
- Modul Kasir, Cicilan, WhatsApp, Inventaris, Laporan aktif. Cek keaslian kwitansi publik: `#/cek-kwitansi?no=…&k=…`.
- Upgrade dari v1.0.0: tempel ulang 4 berkas backend, jalankan `sinkronSkema` (menambah kolom baru tanpa menyentuh data),
  izinkan akses baru (UrlFetch untuk Fonnte), lalu Deploy → Manage deployments → Edit → New version.

## Pembaruan v1.3.0 (Integrasi)

Menu baru **Pengaturan → Integrasi** (khusus Owner), lima tab: Ringkasan, Login Google, WhatsApp, AI, Telegram.

- **Login Google**: tempel OAuth Client ID, isi email Google tiap akun. Tombol *Masuk dengan Google* muncul di halaman login.
  Hanya email terdaftar & akun aktif yang bisa masuk; username + sandi tetap berfungsi. Token Google diverifikasi di server.
- **WhatsApp**: pilih semi-otomatis (wa.me) atau otomatis (Fonnte), simpan & uji token Fonnte (status perangkat, kuota, pesan tes),
  pilih notifikasi yang dikirim (H-1/H-2/H-3 jadwal, kontrol, cicilan H-n/H-0, tunggakan, **konfirmasi jadwal baru**, **terima kasih + kwitansi**),
  kirim harian otomatis pada jam tertentu, dan ubah template. Pengiriman tetap lewat pemicu `pemicuHangat` (jalankan `pasangPemicu`).
- **AI**: Gemini, Groq, OpenRouter, Mistral (+ OpenAI-compatible lain), failover, pilih model lewat dropdown, uji otomatis.
  Tombol **✨ Isi dengan AI** di formulir Rekam Medis & Pasien (teks/dikte/foto → kolom terisi, tetap diperiksa sebelum Simpan).
- **Telegram**: token BotFather → *Sambungkan bot* (webhook ber-rahasia) → daftarkan Chat ID tiap anggota tim.
  Catatan/foto ke bot → AI merapikan → tombol ✅ Simpan. Dokter = Rekam Medis Baru (tagihan & stok ikut), Owner/perawat = Riwayat Lama,
  Owner/Admin/dokter = pasien baru. Chat yang tidak terdaftar hanya dibalas Chat ID-nya.
- Skema: kolom `email` di `Pengguna`, tab baru `Pengaturan_AI`. Setelah memperbarui kode jalankan `sinkronSkema` sekali.

## Pembaruan v1.4.0 (revisi 11 poin)

1. **Template WhatsApp kustom**: menu WhatsApp → tab Template → *Tambah template* / *Buat dengan AI* (tombol AI muncul bila penyedia AI aktif).
   Template kustom bisa diubah & dihapus, dipakai lewat *Pesan bebas → Pakai template*. `{nama}` dan `{nama_klinik}` terisi otomatis.
2. **Kolom pencarian pasien** tidak lagi terisi otomatis oleh peramban (mis. tulisan "owner").
3. **Status jadwal otomatis**: dokter menyimpan rekam medis baru → kartu pasien hari itu pindah ke *Menunggu Kasir*
   (tanpa biaya → langsung *Selesai*). Tagihan lunas → *Selesai*.
4. **Notifikasi Kasir**: angka merah di menu Kasir + pemberitahuan "… menunggu di Kasir" (dicek tiap 45 detik).
5. **Kwitansi + ucapan terima kasih via WhatsApp** setelah pembayaran (tagihan & cicilan): mode otomatis → antrean Fonnte;
   mode semi → WhatsApp langsung terbuka berisi kwitansi. Bisa dimatikan di Integrasi → WhatsApp (notifikasi "Terima kasih & kwitansi").
6. Kolom **Rencana tindakan** dihapus dari formulir jadwal (data lama tetap tersimpan).
7. **Dokter hanya melihat** data pasien (tombol ubah disembunyikan, server menolak perubahan). Dokter tetap bisa mendaftarkan pasien baru.
8. Kasir: tombol bulat **Tagihan Manual** di kanan bawah dihapus; tombol di atas tetap.
9. Kasir: klik **Bayar** → tampil **Tagihan** dulu (rincian, diskon, total) → klik **Bayar** lagi → **Terima Pembayaran**.
10. **Logo bank**: pilihan bank Indonesia beserta logonya di Profil Klinik → Pembayaran (Transfer/VA), terdeteksi otomatis dari nama metode
    atau nomor rekening (15 digit → BRI, 13 digit → Mandiri). Logo tampil di daftar metode dan saat Terima Pembayaran.
11. Kasir: daftar *Menunggu Kasir* tidak lagi punya tombol **Buat tagihan**.

Upgrade dari v1.3.0: tempel ulang 6 berkas backend, jalankan `sinkronSkema` (kolom baru `Template_WA.nama`, `Metode_Bayar.bank`),
lalu Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` ke GitHub.

## Pembaruan v1.5.0 (revisi 5 poin)

1. **Status Selesai terkunci**: kunjungan *Selesai* tidak bisa dipindah ke status lain atau diubah/dijadwal ulang (server menolak dengan kode `TERKUNCI`).
   Kartunya menampilkan tombol **Jadwal Baru** / **Buat Jadwal Baru** (Owner/Admin) untuk kunjungan berikutnya.
2. **Urutan antrean hari ini**: *Terjadwal* paling atas, lalu Hadir, Sedang Tindakan, Menunggu Kasir, dan *Selesai* paling bawah
   (kartu *Antrean Hari Ini* di Overview dan tampilan *List* di Jadwal; dalam status yang sama urut jam).
3. **Tanya AI** (menu baru, semua peran): asisten untuk pertanyaan aplikasi, database, teknis, dan operasional. Memakai penyedia di
   Integrasi → AI (aksi `ai.tanya` di `AI.gs`). Konteks = panduan bawaan + struktur tab + ringkasan angka hari ini sesuai peran; tanpa nama pasien
   atau rahasia. Batas 30 pertanyaan/10 menit per akun. Frontend: `docs/js/tanya.js`.
4. **Beranda HP**: kartu *Antrean Hari Ini* tampil di atas grafik *Tren Kunjungan* (layar < 900 px; komputer tidak berubah).
5. **Shift 1 & Shift 2**: Owner mengatur jam di Profil Klinik → Pengaturan (`Pengaturan.shift_1/shift_2`, bawaan 09:00–15:00 & 15:00–21:00).
   Jadwal praktik dokter per hari: Shift 1 / Shift 2 / Shift 1 + 2 / Jam lain. Kode shift (`S1`, `S2`, `S12`) ikut jam shift terbaru.

Upgrade dari v1.4.0: tempel ulang 6 berkas backend (berubah: `Logika.gs`, `AI.gs`), Deploy → Manage deployments → Edit → **New version**.
Tidak ada kolom/tab baru (`sinkronSkema` tidak wajib). Unggah ulang folder `docs/` (berkas baru `docs/js/tanya.js`), pertahankan `docs/js/config.js` lama.

## Pembaruan v1.9.0 (AI sesuai konteks, pemasukan lain, Laporan tanpa tumpang tindih)

1. **AI WhatsApp & Telegram sesuai konteks.** Prompt kini memisahkan *PESAN TERBARU PASIEN* dari riwayat, memuat reservasi yang
   sudah tercatat beserta statusnya, dan melarang mengulang kalimat. Template konfirmasi reservasi hanya dikirim bila reservasinya
   **baru atau berubah**; data yang sama persis dengan reservasi terakhir nomor itu dianggap salinan dari riwayat dan diabaikan
   (penyebab bug v1.8.0: setiap pesan dibalas template "Permintaan reservasi sudah kami catat").
2. **Pemasukan lain** (Bendahara → tab *Pemasukan lain*, tab baru `Pemasukan_Lain`): kategori bebas, ubah, hapus. Ikut dihitung
   di ringkasan & laba Bendahara dan di Laporan.
3. **Tanpa tumpang tindih:** pengeluaran dan pemasukan lain **hanya dicatat di Bendahara**. Laporan menjadi tampilan saja
   (tombol *Catat Pengeluaran* & ubah/hapus dihapus; tombol *Catat di Bendahara*), tab baru *Pemasukan lain*, dan **laba bersih**
   = pasien + lain − pengeluaran − gaji staf − jasa dokter (sama dengan Bendahara; gaji & jasa per bulan yang tercakup periode).
   Unggah nota pengeluaran pindah ke formulir Bendahara; mengubah pengeluaran tanpa nota baru tidak lagi menghapus nota lama.
   Aksi server lama `keu.pengeluaran` dibiarkan untuk kompatibilitas, tapi tidak dipakai tampilan.
4. **Inbox WA:** tombol *Ambil alih* berwarna oranye & lebih besar di kepala chat, plus tombol kedua di banner AI.

**Upgrade dari v1.8.0:** tempel ulang 6 berkas backend → jalankan **`sinkronSkema`** sekali (membuat tab `Pemasukan_Lain`) →
Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`).

## Pembaruan v1.8.0 (gaya bahasa AI, Tanya AI di Telegram, tunggu staf 5 menit, modul Bendahara)

1. **Gaya bahasa AI** (Integrasi → WhatsApp → kartu *Gaya bahasa & instruksi AI*, `Pengaturan.ai_gaya`): *Sopan* (bawaan, sama seperti
   sebelumnya) · *Santai & hangat* · *Formal*. Berlaku untuk balasan AI ke pasien di WhatsApp dan bot Telegram. Aturan keamanan tetap
   (tidak mengarang harga/jadwal, tidak membuka data pasien, darurat → IGD).
2. **Instruksi tambahan untuk AI** (`Pengaturan.ai_instruksi`, maks. 1.000 karakter): ditambahkan ke prompt WA/Telegram dan Tanya AI,
   diikuti hanya bila tidak bertentangan dengan aturan keamanan.
3. **Tanya AI lewat Telegram** untuk semua chat tim terdaftar (owner, dokter, perawat, admin, bendahara): `/tanya <pertanyaan>`,
   `?<pertanyaan>`, atau pertanyaan biasa yang bukan data pasien/rekam medis. Batas 20 pertanyaan per 10 menit per chat.
4. **WA Campuran: tunggu staf 5 menit.** Di jam shift pesan berstatus *Menunggu staf*; pemicu 5 menit (`pemicuHangat` → `cekTungguWA_`)
   menyerahkan ke AI bila 5 menit tanpa balasan staf. Batal bila staf membalas atau menekan Ambil alih. Jeda nyata 5–10 menit
   (pemicu berjalan tiap 5 menit). Telegram Campuran tidak berubah.
5. **Peran & modul Bendahara** (menu *Bendahara*, hanya Owner & Bendahara, dicek di server): ringkasan pendapatan (pembayaran diterima,
   tanpa yang Batal), pengeluaran (kategori bebas), gaji staf, jasa dokter = (tarif − biaya lab) × persen per tindakan (bawaan 40%,
   bisa diubah per tindakan di *Aturan jasa*), dan laba bersih per bulan. Tab baru `Gaji_Bayar`. Bendahara hanya bisa melihat modul
   umum (Overview, Jadwal, Pasien, Inventaris) tanpa mengubahnya; Kasir, Laporan, Rekam Medis tidak tampil.

**Upgrade dari v1.7.0:** tempel ulang 6 berkas backend → jalankan **`sinkronSkema`** sekali (membuat tab `Gaji_Bayar`) → Deploy →
Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`). Lalu pilih gaya bahasa di
Integrasi → WhatsApp, buat akun peran *Bendahara* di Tim Klinik, dan (opsional) Integrasi → Telegram → *Sambungkan ulang* agar menu
bot memuat `/tanya`.

## Pembaruan v1.7.0 (mode WhatsApp & mode bot Telegram)

1. **Mode WhatsApp** (Integrasi → WhatsApp → *Mode balasan WhatsApp*, `Pengaturan.wa_mode`):
   *Notifikasi saja (AI mati)* · *Chat dengan AI (selalu)*, termasuk di jam shift · *Campuran* (perilaku v1.6.0: staf di jam shift, AI di luar jam).
   Data lama tanpa `wa_mode` dibaca dari `wa_ai_aktif` (Ya → Campuran, kosong → Notifikasi saja), jadi perilaku setelah upgrade tidak berubah.
2. **Mode bot Telegram** (Integrasi → Telegram → *Mode bot untuk pasien*, `Pengaturan.tg_mode`, bawaan *Perintah saja*):
   *Perintah saja* (seperti v1.3–v1.6: hanya chat tim terdaftar, chat lain dibalas Chat ID) · *Chat dengan AI* (pasien chat dengan bot, AI dari
   Integrasi membalas setiap saat) · *Campuran* (jam shift → diteruskan ke staf, di luar jam → AI). Bot hanya kurir; AI-nya tetap dari tab AI.
   Chat tim yang terdaftar tetap memakai alur isi data (AI menyiapkan, tersimpan setelah ✅) di semua mode.
3. **Telegram di Inbox**: kontak Telegram memakai id `tg:<chat_id>` di tab yang sama (`Kontak_WA`, `Percakapan_WA`, `Reservasi_WA`), tampil dengan
   label Telegram. Ambil alih / Kembalikan ke AI / balasan staf sama seperti WA; balasan staf dikirim lewat bot (`tgKirimKontak_`, *tebal* → `<b>`).
   Prompt AI untuk Telegram meminta nomor HP/No. RM (nomor tidak terlihat di Telegram). AI tetap tidak bisa mengubah rekam medis/tagihan/jadwal/pasien.
4. Perintah bot baru **/chatid**: selalu membalas Chat ID, untuk mendaftarkan staf baru saat bot sudah melayani pasien.

Tidak ada tab/kolom baru → **tidak perlu `sinkronSkema`**. Upgrade dari v1.6.0: tempel ulang `Kode.gs`, `Logika.gs`, `AI.gs`, `Integrasi.gs`
→ Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`).
Lalu Integrasi → Telegram → pilih mode bot → *Simpan mode*; Integrasi → WhatsApp → cek mode → Simpan.

## Pembaruan v1.6.0 (WA masuk + asisten AI, Tanya AI di HP)

1. **Webhook pesan masuk Fonnte**: `doPost` dengan `?wa=<rahasia>` → `waWebhook_` (`Integrasi.gs`). Rahasia 40 karakter dibuat Owner di
   Integrasi → WhatsApp (*Buat alamat webhook*) dan disimpan di Script Properties `FONNTE_WEBHOOK_SECRET` (bukan di kode/Sheets).
   Tanpa rahasia yang cocok kiriman diabaikan. Pesan grup/status diabaikan; kiriman ulang Fonnte (inboxid sama) tidak dicatat dua kali.
2. **Pemilah jam shift** (`CC.statusShift`): di dalam Shift 1/Shift 2 pada hari kerja staf (`Pengaturan.wa_ai_hari`, bawaan Sen–Sab),
   pesan hanya dicatat + diteruskan ke staf (angka merah menu Inbox WA, Telegram Owner/Admin bila bot tersambung). Di luar itu asisten AI membalas.
3. **Asisten AI WA** (`aiBalasWA_` di `AI.gs`, prompt `CC.waAiPrompt`): hanya data publik klinik (profil, jam, shift, tarif, jadwal praktik dokter)
   + percakapan nomor itu. Reservasi: nama, No. HP/RM, tanggal (≥ hari ini), keluhan → tab `Reservasi_WA` status **Menunggu konfirmasi staf**;
   balasan konfirmasinya disusun server (AI tidak bisa menjanjikan jam/dokter). AI **tidak punya jalur tulis** ke Pasien, Rekam_Medis, Tagihan, Jadwal.
   Batas 15 balasan AI/jam/nomor; AI gagal → satu balasan sopan "akan dibalas staf" per 6 jam + tanda *Perlu staf*.
4. **Menu Inbox WA** (Owner/Admin, `docs/js/inbox.js`): daftar percakapan, chat per nomor, balas (langsung lewat Fonnte), **Ambil alih** /
   **Kembalikan ke AI**, daftar reservasi → *Konfirmasi & buat jadwal* (pilih/daftarkan pasien → form Jadwal biasa → reservasi tertaut ke jadwal).
   Mode Demo punya tombol *Simulasi pesan*.
5. **Tanya AI di HP**: halaman tidak lagi melebar (saran panjang turun baris, kolom grid `minmax(0,1fr)`), kolom ketik 16 px (tidak memicu zoom iPhone).

Tab baru: `Kontak_WA`, `Percakapan_WA`, `Reservasi_WA`. Pengaturan baru: `wa_ai_aktif`, `wa_ai_hari`.

Upgrade dari v1.5.0: tempel ulang 6 berkas backend (berubah: `Kode.gs`, `Logika.gs`, `AI.gs`, `Integrasi.gs`), **jalankan `sinkronSkema`** (membuat 3 tab baru),
Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (berkas baru `docs/js/inbox.js`), pertahankan `docs/js/config.js` lama.
Lalu Integrasi → WhatsApp → *Buat alamat webhook* → tempel di md.fonnte.com → Device → Edit → kolom **Webhook** → Save → centang asisten AI → Simpan.
