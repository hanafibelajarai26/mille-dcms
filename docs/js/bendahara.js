/* =====================================================================
 * MILLE DCMS v1.8.0 (+v1.9.0 pemasukan lain) — MODUL BENDAHARA (hanya Owner & Bendahara; dijaga juga di server)
 *  - Ringkasan bulanan: pendapatan (pembayaran pasien), pengeluaran, gaji staf, jasa dokter, laba
 *  - Pemasukan lain (selain pasien) & pengeluaran dengan kategori bebas (satu-satunya tempat mencatat, v1.9.0)
 *  - Pengeluaran dengan kategori bebas (saran dari Master Data → Kategori Pengeluaran)
 *  - Gaji staf per bulan, jasa (sharing fee) dokter per bulan + rinciannya
 *  - Aturan jasa: persen bawaan, persen khusus & biaya lab per tindakan
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F;
  aksiBaca('bdh.ringkas bdh.fee bdh.gaji bdh.pengeluaran bdh.pemasukan bdh.aturan');

  var TABS = [['ringkas', 'Ringkasan'], ['pemasukan', 'Pemasukan lain'], ['pengeluaran', 'Pengeluaran'], ['gaji', 'Gaji staf'], ['fee', 'Jasa dokter'], ['aturan', 'Aturan jasa']];
  var AKSI = { ringkas: 'bdh.ringkas', pemasukan: 'bdh.pemasukan', pengeluaran: 'bdh.pengeluaran', gaji: 'bdh.gaji', fee: 'bdh.fee', aturan: 'bdh.aturan' };
  function chips(daftar, aktif, attr) { return '<div class="chips">' + daftar.map(function (c) { return '<button class="chip ' + (aktif === c[0] ? 'aktif' : '') + '" ' + attr + '="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>'; }
  function bulanIni() { return F.hariIni().slice(0, 7); }
  function geser(per, n) { var y = +per.slice(0, 4), m = +per.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
  function angka(v) { return Math.round(Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0); }
  function inUang(nama, nilai, label) { return '<input class="in num" type="text" inputmode="numeric" name="' + nama + '" value="' + (nilai ? Math.round(nilai).toLocaleString('id-ID') : '') + '" placeholder="0"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>'; }
  function rapikanUang(el) { el.addEventListener('input', function (e) { var i = e.target; if (!i.classList || !i.classList.contains('num')) return; var n = angka(i.value); i.value = n ? n.toLocaleString('id-ID') : ''; }); }
  function kotak(label, nilai, kls, ket) { return '<div class="kartu bdh-kotak ' + (kls || '') + '"><span class="muted kecil">' + esc(label) + '</span><b>' + esc(F.rp(nilai)) + '</b>' + (ket ? '<span class="muted kecil">' + ket + '</span>' : '') + '</div>'; }
  function daftarNilai(obj, kosong) {
    var k = Object.keys(obj || {}).sort(function (a, b) { return obj[b] - obj[a]; });
    return k.length ? '<div class="list-sederhana">' + k.map(function (x) { return '<div><span class="grow">' + esc(x) + '</span><b>' + esc(F.rp(obj[x])) + '</b></div>'; }).join('') + '</div>' : '<div class="muted kecil">' + kosong + '</div>';
  }
  function kategoriMaster() { var b = typeof Sesi !== 'undefined' && Sesi.boot && Sesi.boot.master; return (b && b.lain && b.lain.kategori_pengeluaran) || []; }

  /* ---------- isi tiap tab ---------- */
  var ISI = {
    ringkas: function (d) {
      return '<div class="bdh-grid">' +
        kotak('Pendapatan pasien', d.pendapatan, 'hijau', 'Pembayaran pasien diterima') +
        kotak('Pemasukan lain', d.pemasukan_lain, 'hijau', 'Dicatat di tab Pemasukan lain') +
        kotak('Pengeluaran', d.pengeluaran, '', 'Dicatat di tab Pengeluaran') +
        kotak('Gaji staf', d.gaji_pegawai, '', 'Sudah dicatat dibayar') +
        kotak('Jasa dokter', d.sharing_dokter, '', 'Sudah dicatat dibayar') +
        kotak('Laba bersih', d.laba, d.laba < 0 ? 'merah' : 'biru', 'Semua pemasukan − semua biaya') + '</div>' +
        '<div class="bdh-dua"><section class="kartu tumpuk"><h3 class="h3">Pendapatan per metode</h3>' + daftarNilai(d.pendapatan_metode, 'Belum ada pembayaran bulan ini.') + '</section>' +
        '<section class="kartu tumpuk"><h3 class="h3">Pemasukan lain per kategori</h3>' + daftarNilai(d.pemasukan_lain_kategori, 'Belum ada pemasukan lain bulan ini.') + '</section>' +
        '<section class="kartu tumpuk"><h3 class="h3">Pengeluaran per kategori</h3>' + daftarNilai(d.pengeluaran_kategori, 'Belum ada pengeluaran bulan ini.') + '</section></div>';
    },
    pemasukan: function (d) {
      return '<div class="baris antara wrap"><b>Total ' + esc(F.rp(d.total)) + '</b><button class="btn kecil" id="bdhMasukBaru">' + ik('plus', 'k') + 'Catat pemasukan</button></div>' +
        (d.items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th><th></th></tr></thead><tbody>' +
          d.items.map(function (x, i) {
            return '<tr><td>' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '-') + '</td><td style="text-align:right">' + esc(F.rp(x.nominal)) + '</td>' +
              '<td style="text-align:right;white-space:nowrap"><button class="ib kecil" data-masuk-ubah="' + i + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-masuk-hapus="' + esc(x.id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="kartu kosong"><div class="bulat">' + ik('hand-coins', 'b') + '</div><b>Belum ada pemasukan lain bulan ini</b></div>');
    },
    pengeluaran: function (d) {
      return '<div class="baris antara wrap"><b>Total ' + esc(F.rp(d.total)) + '</b><button class="btn kecil" id="bdhKeluarBaru">' + ik('plus', 'k') + 'Catat pengeluaran</button></div>' +
        (d.items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th><th></th></tr></thead><tbody>' +
          d.items.map(function (x, i) {
            return '<tr><td>' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '-') + '</td><td style="text-align:right">' + esc(F.rp(x.nominal)) + '</td>' +
              '<td style="text-align:right;white-space:nowrap">' + (x.nota ? '<button class="ib kecil" data-nota="' + esc(x.nota) + '" aria-label="Lihat nota">' + ik('paperclip', 'k') + '</button>' : '') + '<button class="ib kecil" data-keluar-ubah="' + i + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-keluar-hapus="' + esc(x.id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="kartu kosong"><div class="bulat">' + ik('wallet', 'b') + '</div><b>Belum ada pengeluaran bulan ini</b></div>');
    },
    gaji: function (d) {
      var total = d.pegawai.reduce(function (a, g) { return a + g.nominal; }, 0);
      return '<div class="baris antara wrap"><b>Total dicatat ' + esc(F.rp(total)) + '</b><span class="muted kecil">Pegawai aktif dari menu Tim Klinik</span></div>' +
        (d.pegawai.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Pegawai</th><th>Jabatan</th><th style="text-align:right">Gaji bulan ini</th><th>Status</th><th></th></tr></thead><tbody>' +
          d.pegawai.map(function (g, i) {
            var ada = !!g.id && g.nominal > 0;
            return '<tr><td><b>' + esc(g.nama) + '</b>' + (g.catatan ? '<div class="muted kecil">' + esc(g.catatan) + '</div>' : '') + '</td><td>' + esc(g.jabatan || '-') + '</td><td style="text-align:right">' + (ada ? esc(F.rp(g.nominal)) : '-') + '</td>' +
              '<td>' + (ada ? '<span class="badge hijau">Dibayar ' + esc(F.tglPendek(g.tanggal)) + '</span>' : '<span class="badge kuning">Belum</span>') + '</td>' +
              '<td style="text-align:right;white-space:nowrap"><button class="btn ghost kecil" data-gaji="' + i + '">' + ik(ada ? 'pencil' : 'plus', 'k') + (ada ? 'Ubah' : 'Catat') + '</button>' +
              (ada ? '<button class="ib kecil" data-batal="' + esc(g.id) + '" aria-label="Batalkan">' + ik('x', 'k') + '</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="kartu kosong"><div class="bulat">' + ik('users', 'b') + '</div><b>Belum ada pegawai aktif</b></div>');
    },
    fee: function (d) {
      var a = d.aturan || {};
      return '<div class="banner biru">' + ik('info') + '<span>Jasa dokter = (harga tindakan − biaya lab) × persen. Persen bawaan <b>' + esc(a.default) + '%</b>; persen khusus dan biaya lab diatur di tab <a href="#" data-tab="aturan">Aturan jasa</a>. Dihitung dari semua tagihan yang tidak dibatalkan, menurut tanggal tindakan.</span></div>' +
        (d.dokter.length ? d.dokter.map(function (o, i) {
          return '<section class="kartu tumpuk"><div class="baris antara wrap"><div><b>' + esc(o.nama) + '</b><div class="muted kecil">' + o.baris.length + ' tindakan · tarif ' + esc(F.rp(o.kotor)) + (o.lab ? ' · biaya lab ' + esc(F.rp(o.lab)) : '') + '</div></div>' +
            '<div class="baris" style="gap:8px"><b class="bdh-besar">' + esc(F.rp(o.fee)) + '</b>' +
            (o.dibayar ? '<span class="badge hijau">Dibayar ' + esc(F.tglPendek(o.tgl_bayar)) + '</span><button class="ib kecil" data-batal="' + esc(o.bayar_id) + '" aria-label="Batalkan pembayaran">' + ik('x', 'k') + '</button>'
              : (o.fee > 0 ? '<button class="btn kecil" data-fee-bayar="' + esc(o.dokter_id) + '">' + ik('check', 'k') + 'Tandai dibayar</button>' : '')) + '</div></div>' +
            '<details><summary class="muted kecil">Lihat rincian</summary><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tindakan</th><th style="text-align:right">Harga</th><th style="text-align:right">Lab</th><th style="text-align:right">%</th><th style="text-align:right">Jasa</th></tr></thead><tbody>' +
            o.baris.map(function (b) { return '<tr><td>' + esc(b.tindakan) + '</td><td style="text-align:right">' + esc(F.rp(b.harga)) + '</td><td style="text-align:right">' + (b.lab ? esc(F.rp(b.lab)) : '-') + '</td><td style="text-align:right">' + b.persen + '%</td><td style="text-align:right">' + esc(F.rp(b.fee)) + '</td></tr>'; }).join('') +
            '</tbody></table></div></details></section>';
        }).join('') : '<div class="kartu kosong"><div class="bulat">' + ik('stethoscope', 'b') + '</div><b>Belum ada tindakan dokter bulan ini</b></div>');
    },
    aturan: function (d) {
      return '<form class="tumpuk" id="bdhAturan" onsubmit="return false"><section class="kartu tumpuk"><div class="field" style="max-width:240px"><label>Persen jasa dokter bawaan</label><div class="baris" style="gap:6px"><input class="in" type="number" min="0" max="100" name="default" value="' + esc(d.default) + '" style="max-width:110px"><span>%</span></div>' +
        '<div class="bantu">Dipakai untuk tindakan yang kolom persennya kosong.</div></div></section>' +
        '<section class="kartu tumpuk"><h3 class="h3">Persen khusus & biaya lab per tindakan</h3><div class="muted kecil">Kosongkan persen untuk memakai persen bawaan. Biaya lab (per tindakan) dikurangkan dari harga sebelum dihitung persennya, mis. crown atau gigi tiruan.</div>' +
        (d.tindakan.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tindakan</th><th style="text-align:right">Tarif</th><th>Persen dokter</th><th>Biaya lab</th></tr></thead><tbody>' +
          d.tindakan.map(function (t) {
            return '<tr data-tindakan="' + esc(t.id) + '"><td>' + esc(t.nama) + '</td><td style="text-align:right">' + esc(F.rp(t.tarif)) + '</td>' +
              '<td><div class="baris" style="gap:4px;flex-wrap:nowrap"><input class="in bdh-in" type="number" min="0" max="100" name="persen" value="' + (t.persen == null ? '' : esc(t.persen)) + '" placeholder="' + esc(d.default) + '" aria-label="Persen ' + esc(t.nama) + '"><span>%</span></div></td>' +
              '<td>' + inUang('lab', t.lab, 'Biaya lab ' + t.nama) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="muted kecil">Belum ada tindakan aktif di Master Data.</div>') + '</section>' +
        '<div class="baris" style="justify-content:flex-end"><button class="btn" id="bdhAturanSimpan">' + ik('check') + 'Simpan aturan</button></div></form>';
    }
  };

  /* ---------- formulir ---------- */
  function formMasuk(x, d) {
    x = x || {};
    var kat = {}; (d.kategori || []).forEach(function (k) { if (k) kat[k] = 1; });
    UI.sheet({
      judul: x.id ? 'Ubah pemasukan lain' : 'Catat pemasukan lain',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="form-grid dua"><div class="field" data-f="tanggal"><label>Tanggal</label><input class="in" type="date" name="tanggal" value="' + esc(x.tanggal || F.hariIni()) + '"></div>' +
        '<div class="field" data-f="nominal"><label>Nominal (Rp)</label>' + inUang('nominal', x.nominal) + '</div></div>' +
        '<div class="field" data-f="kategori"><label>Kategori</label><input class="in" name="kategori" list="bdhKatM" value="' + esc(x.kategori || '') + '" placeholder="Pilih atau ketik kategori baru"><datalist id="bdhKatM">' + Object.keys(kat).sort().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
        '<div class="bantu">Ketik kategori baru bila belum ada (mis. Penjualan produk, Sewa ruang, Seminar).</div></div>' +
        '<div class="field"><label>Keterangan</label><input class="in" name="keterangan" maxlength="200" value="' + esc(x.keterangan || '') + '"></div></form>',
      saatBuka: function (b) { rapikanUang(b); },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.nominal = angka(f.nominal); if (x.id) f.id = x.id;
        UI.kirim(btn, api.body, function () { return T('bdh.pemasukanSimpan', { data: f }); }).then(function () { api.tutup(); UI.toast('Pemasukan disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formKeluar(x, d) {
    x = x || {}; var notaBaru = '';
    var kat = {}; (d.kategori || []).concat(kategoriMaster()).forEach(function (k) { if (k) kat[k] = 1; });
    UI.sheet({
      judul: x.id ? 'Ubah pengeluaran' : 'Catat pengeluaran',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="form-grid dua"><div class="field" data-f="tanggal"><label>Tanggal</label><input class="in" type="date" name="tanggal" value="' + esc(x.tanggal || F.hariIni()) + '"></div>' +
        '<div class="field" data-f="nominal"><label>Nominal (Rp)</label>' + inUang('nominal', x.nominal) + '</div></div>' +
        '<div class="field" data-f="kategori"><label>Kategori</label><input class="in" name="kategori" list="bdhKat" value="' + esc(x.kategori || '') + '" placeholder="Pilih atau ketik kategori baru"><datalist id="bdhKat">' + Object.keys(kat).sort().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
        '<div class="bantu">Ketik kategori baru bila belum ada (mis. Sewa, Listrik, Marketing).</div></div>' +
        '<div class="field"><label>Keterangan</label><input class="in" name="keterangan" maxlength="200" value="' + esc(x.keterangan || '') + '"></div>' +
        '<div class="field"><label>Nota (opsional)</label><div class="baris wrap"><button type="button" class="btn ghost kecil" id="bdhNota">' + ik('upload', 'k') + 'Unggah nota</button><span class="muted kecil" id="bdhNotaN">' + (x.nota ? 'Sudah ada nota' : 'Belum ada berkas') + '</span></div></div></form>',
      saatBuka: function (b) {
        rapikanUang(b);
        $('#bdhNota', b).onclick = function () {
          M.pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (fs) {
            if (!fs[0]) return; $('#bdhNotaN', b).textContent = 'Mengunggah…';
            return M.kompres(fs[0], { maks: 1600, batasKB: 700 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'nota', ref_id: '', nama: 'nota_' + F.hariIni() + '_' + k.nama, mime: k.mime, data: k.data }); })
              .then(function (r) { notaBaru = r.id; $('#bdhNotaN', b).textContent = 'Nota terunggah ✓'; });
          }).catch(function (e) { $('#bdhNotaN', b).textContent = 'Gagal mengunggah'; UI.galat(e); });
        };
      },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.nominal = angka(f.nominal); if (x.id) f.id = x.id; if (notaBaru) f.nota = notaBaru;
        UI.kirim(btn, api.body, function () { return T('bdh.pengeluaranSimpan', { data: f }); }).then(function () { api.tutup(); UI.toast('Pengeluaran disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formGaji(g, per) {
    UI.sheet({
      judul: 'Gaji ' + g.nama + ' · ' + F.tgl(per),
      isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="nominal"><label>Gaji dibayar (Rp)</label>' + inUang('nominal', g.nominal) + '<div class="bantu">Total yang dibayarkan bulan ini (gaji pokok + tunjangan − potongan).</div></div>' +
        '<div class="field"><label>Catatan</label><input class="in" name="catatan" maxlength="200" value="' + esc(g.catatan || '') + '" placeholder="mis. pokok 3.000.000 + lembur 250.000"></div></form>',
      saatBuka: function (b) { rapikanUang(b); },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        UI.kirim(btn, api.body, function () { return T('bdh.gajiSimpan', { periode: per, pegawai_id: g.pegawai_id, nominal: angka(f.nominal), catatan: f.catatan }); }).then(function () { api.tutup(); UI.toast('Gaji dicatat.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }

  Router.daftar('bendahara', {
    judul: 'Bendahara',
    muat: function () { var h = W.HST.bendahara || {}; return [[AKSI[h.tab] || AKSI.ringkas, { periode: /^\d{4}-\d{2}$/.test(h.per || '') ? h.per : bulanIni() }]]; },
    render: function (ctx) {
      var h = ctx.hst(); h.tab = AKSI[h.tab] ? h.tab : 'ringkas'; h.per = /^\d{4}-\d{2}$/.test(h.per || '') ? h.per : bulanIni();
      return Q(AKSI[h.tab], { periode: h.per }).then(function (d) {
        if (ctx.basi()) return;
        var per = h.tab === 'aturan' ? '' : '<div class="baris bdh-per"><button class="btn ghost kecil" data-per="-1" aria-label="Bulan sebelumnya">' + ik('chevron-left', 'k') + '</button><b>' + esc(F.tgl(h.per)) + '</b><button class="btn ghost kecil" data-per="1" aria-label="Bulan berikutnya">' + ik('chevron-right', 'k') + '</button></div>';
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Bendahara</div><div class="sub">Pendapatan, pemasukan lain, pengeluaran, gaji staf, dan jasa dokter. Hanya Bendahara dan Owner yang bisa membuka halaman ini.</div></div></div>' +
          '<div class="tumpuk">' + chips(TABS, h.tab, 'data-tab') + per + ISI[h.tab](d) + '</div>';
        rapikanUang(ctx.el);
        ctx.on('click', '[data-tab]', function (e, b) { e.preventDefault(); h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '[data-per]', function (e, b) { h.per = geser(h.per, +b.getAttribute('data-per')); Router.tampilkan(true); });
        ctx.on('click', '#bdhKeluarBaru', function () { formKeluar(null, d); });
        ctx.on('click', '[data-nota]', function (e, b) { X.lihatBerkas(b.getAttribute('data-nota'), 'Nota'); });
        ctx.on('click', '#bdhMasukBaru', function () { formMasuk(null, d); });
        ctx.on('click', '[data-masuk-ubah]', function (e, b) { formMasuk(d.items[+b.getAttribute('data-masuk-ubah')], d); });
        ctx.on('click', '[data-masuk-hapus]', function (e, b) {
          UI.konfirmasi({ judul: 'Hapus pemasukan ini?', pesan: 'Nominalnya dijadikan 0 dan tercatat di audit.', ok: 'Hapus', bahaya: true }).then(function (y) { if (y) T('bdh.pemasukanHapus', { id: b.getAttribute('data-masuk-hapus') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-keluar-ubah]', function (e, b) { formKeluar(d.items[+b.getAttribute('data-keluar-ubah')], d); });
        ctx.on('click', '[data-keluar-hapus]', function (e, b) {
          UI.konfirmasi({ judul: 'Hapus pengeluaran ini?', pesan: 'Nominalnya dijadikan 0 dan tercatat di audit.', ok: 'Hapus', bahaya: true }).then(function (y) { if (y) T('bdh.pengeluaranHapus', { id: b.getAttribute('data-keluar-hapus') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-gaji]', function (e, b) { formGaji(d.pegawai[+b.getAttribute('data-gaji')], h.per); });
        ctx.on('click', '[data-batal]', function (e, b) {
          UI.konfirmasi({ judul: 'Batalkan catatan pembayaran?', pesan: 'Nominalnya dijadikan 0. Bisa dicatat ulang.', ok: 'Batalkan', bahaya: true }).then(function (y) { if (y) T('bdh.gajiBatal', { id: b.getAttribute('data-batal') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-fee-bayar]', function (e, b) {
          var o = d.dokter.filter(function (x) { return x.dokter_id === b.getAttribute('data-fee-bayar'); })[0];
          UI.konfirmasi({ judul: 'Tandai jasa ' + o.nama + ' dibayar?', pesan: F.rp(o.fee) + ' untuk ' + F.tgl(h.per) + '. Nominal dikunci sesuai hitungan saat ini.', ok: 'Tandai dibayar' }).then(function (y) {
            if (y) UI.kirim(b, null, function () { return T('bdh.bayarFee', { periode: h.per, dokter_id: o.dokter_id }); }).then(function () { UI.toast('Jasa dokter dicatat dibayar.'); Router.muatUlang(); }).catch(function () { });
          });
        });
        ctx.on('click', '#bdhAturanSimpan', function (e, b) {
          var f = $('#bdhAturan', ctx.el), tindakan = $$('[data-tindakan]', f).map(function (tr) {
            var p = tr.querySelector('[name=persen]').value.trim();
            return { id: tr.getAttribute('data-tindakan'), persen: p === '' ? null : Number(p), lab: angka(tr.querySelector('[name=lab]').value) };
          });
          UI.kirim(b, f, function () { return T('bdh.aturanSimpan', { default: Number(f.querySelector('[name=default]').value), tindakan: tindakan }); }).then(function (r) { UI.toast('Aturan jasa disimpan (' + r.khusus + ' tindakan khusus).'); Router.muatUlang(); }).catch(function () { });
        });
      });
    }
  });
})(window);
