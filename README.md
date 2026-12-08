# Mille Dental Care Management System (MDCMS) v1.2.0

Aplikasi manajemen klinik gigi: jadwal & antrean, pasien, rekam medis (odontogram FDI, riwayat lama),
master data, tim klinik, profil klinik, kasir & kwitansi ber-QR, cicilan, pengingat WhatsApp,
inventaris, serta keuangan & laporan. Semua modul PRD v1.3 (Fase 1–4) aktif.

```
Peramban (PWA, GitHub Pages /docs)  ──POST text/plain──▶  Google Apps Script (REST JSON)  ──▶  Google Sheets + Drive
```

## Struktur

| Folder | Isi |
|---|---|
| `backend/` | Ditempel ke Apps Script: `appsscript.json`, `Kode.gs` (API, cache, DB), `Logika.gs` (aturan bisnis), `Setup.gs` (setup, backup, migrasi) |
| `docs/` | Frontend statis + PWA (`index.html`, `css/`, `js/`, `manifest.json`, `sw.js`). Diterbitkan GitHub Pages dari folder `/docs` |
| `shared/logika.js` | **Sumber tunggal** logika bisnis. Disalin ke `backend/Logika.gs` dan `docs/js/logika.js` |
| `tools/build.js` | Salin logika, buat sprite ikon, sinkronkan versi cache PWA, cek sintaks |
| `tests/` | Simulator GAS + 91 uji backend (RBAC, validasi, anggaran baca/tulis Sheets) |

## Pemasangan

Ikuti artifact **Panduan Pasang Mille DCMS** (salin nama & isi tiap berkas backend). Ringkasnya:

1. Buat proyek Apps Script, tempel 4 berkas `backend/`, jalankan `setupAppEnvironment` sekali.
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

- Rahasia hanya di **Script Properties**: `SESSION_SECRET`, `EMERGENCY_*`, `FONNTE_TOKEN` . Tidak ada di kode, Sheets, atau frontend.
- Sandi: hash HMAC 300 iterasi + salt, perbandingan waktu-konstan, kunci 15 menit setelah 5 gagal.
- Token sesi HMAC 12 jam (diperpanjang otomatis), dicabut saat ganti sandi / akun dinonaktifkan.
- Berkas pasien di Drive privat, hanya bisa diambil lewat API sesuai peran. Sel Sheets dilindungi dari formula injection.

## Performa (gas-scale-turbo2)

Tabel dimuat ke memori + cache berversi (L1), respons per pengguna di-cache (L2), tulis dikumpulkan lalu 1 `setValues` per blok,
login → dashboard 1 panggilan, simpan + muat ulang daftar 1 panggilan (`_sesudah`), batch baca, SWR 30 dtk, prefetch per peran & saat kursor mendekat.

## Pengembangan

```bash
node tools/build.js        # setelah mengubah shared/logika.js atau aset
node tests/uji-backend.js  # 91 uji
```

Setelah mengubah backend: Apps Script → Deploy → Manage deployments → Edit → New version.
Setelah edit langsung di Sheets: jalankan `bersihkanCache` (atau `sinkronSkema` bila menambah kolom).

## Fungsi editor (Setup.gs)

`setupAppEnvironment`, `sinkronSkema`, `pasangPemicu`, `backupHarian`, `resetSandiOwner`, `resetAksesDarurat`,
`rotasiSecretSesi`, `simpanTokenFonnte`, `isiDataContoh`, `hapusDataContoh`, `pindaiMigrasiPasien` (dry-run), `jalankanMigrasiPasien`.

## Data contoh

- Mode Demo otomatis berisi data contoh (64 pasien, jadwal, rekam medis, tagihan, cicilan, stok, WA).
- Backend asli: jalankan `isiDataContoh` dari editor untuk mencoba semua modul, lalu `hapusDataContoh`
  sebelum klinik mulai dipakai sungguhan (hanya menghapus data berawalan `PSN-D1…` dan turunannya).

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
