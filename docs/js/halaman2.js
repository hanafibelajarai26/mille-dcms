/* =====================================================================
 * MILLE DCMS — HALAMAN 2: Rekam Medis (daftar), Master Data, Tim Klinik,
 * Profil Klinik & Pengaturan, Akun Saya.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  function peran() { return Sesi.me ? Sesi.me.peran : ''; }

  /* =====================================================================
   * REKAM MEDIS — daftar catatan terbaru lintas pasien
   * ===================================================================== */
  function stRM() { var h = W.HST.rekam = W.HST.rekam || {}; if (h.q == null) h.q = ''; if (h.jenis == null) h.jenis = ''; if (!h.hal) h.hal = 1; if (h.saya == null) h.saya = peran() === 'dokter'; return h; }
  Router.daftar('rekam', {
    judul: 'Rekam Medis',
    muat: function () { var h = W.HST.rekam || {}; return [['rm.list', { q: h.q || '', jenis: h.jenis || '', saya: h.saya == null ? peran() === 'dokter' : h.saya, hal: 1 }]]; },
    render: function (ctx) {
      var h = stRM(), hal = [];
      for (var i = 1; i <= h.hal; i++) hal.push(Q('rm.list', { q: h.q, jenis: h.jenis, saya: h.saya, hal: i }));
      return Promise.all(hal).then(function (hs) {
        if (ctx.basi()) return;
        var items = [].concat.apply([], hs.map(function (x) { return x.items; })), total = hs[0].total;
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Rekam Medis</div><div class="sub">' + total + ' catatan · terbaru di atas</div></div></div>' +
          '<div class="tumpuk s" style="margin-bottom:12px"><label class="cari-pil">' + ik('search') + '<input id="rmCari" type="search" autocomplete="off" data-cari placeholder="Pasien, diagnosa, tindakan, nomor gigi…" value="' + esc(h.q) + '"></label>' +
          '<div class="chips">' + [['', 'Semua'], ['Baru', 'Catatan Baru'], ['Riwayat Lama', 'Riwayat Lama']].map(function (f) { return '<button class="chip ' + (h.jenis === f[0] ? 'aktif' : '') + '" data-jenis="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
          (peran() === 'dokter' ? '<button class="chip ' + (h.saya ? 'aktif' : '') + '" data-saya>Pasien saya</button>' : '') + '</div></div>' +
          (items.length ? '<div class="tumpuk s">' + items.map(function (x) {
            return '<a class="kartu klik" href="#/pasien/' + esc(x.pasien_id) + '" style="display:block"><div class="baris antara wrap"><div class="baris">' + M.avatar('', x.pasien, 'k') + '<b>' + esc(x.pasien) + '</b><span class="mono muted">' + esc(x.no_rm) + '</span></div><div class="baris">' + (x.jenis === 'Riwayat Lama' ? '<span class="badge lama">Riwayat Lama</span>' : '<span class="badge biru">Baru</span>') + '<span class="muted kecil num">' + esc(F.tgl(x.tgl_tindakan)) + '</span></div></div>' +
              '<div style="margin-top:8px">' + (x.diagnosa ? '<b>' + esc(x.diagnosa) + '</b> · ' : '') + esc(x.tindakan || '-') + (x.gigi ? ' <span class="mono muted">gigi ' + esc(x.gigi) + '</span>' : '') + '</div>' +
              '<div class="muted kecil" style="margin-top:4px">' + esc(x.dokter || 'Dokter tidak tercatat') + (x.alergi ? ' · <span style="color:var(--danger)">Alergi: ' + esc(x.alergi) + '</span>' : '') + '</div></a>';
          }).join('') + '</div>' + (items.length < total ? '<div class="muat-lagi"><button class="btn ghost" id="rmLagi">Muat lagi</button></div>' : '')
            : '<div class="kartu">' + X.kosong('file-heart', 'Belum ada catatan. Buka profil pasien untuk menambah rekam medis atau riwayat lama.', '<a class="btn" href="#/pasien">' + ik('users') + 'Ke daftar pasien</a>') + '</div>');
        var cari = M.debounce(function (v) { h.q = v; h.hal = 1; Router.tampilkan(true); }, 300);
        ctx.on('input', '#rmCari', function (e, i) { cari(i.value.trim()); });
        ctx.on('click', '[data-jenis]', function (e, b) { h.jenis = b.getAttribute('data-jenis'); h.hal = 1; Router.tampilkan(true); });
        ctx.on('click', '[data-saya]', function () { h.saya = !h.saya; h.hal = 1; Router.tampilkan(true); });
        ctx.on('click', '#rmLagi', function (e, b) { b.classList.add('memuat'); h.hal++; Router.tampilkan(true); });
        ctx.nanti(function () { var i = $('#rmCari', ctx.el); if (ctx.diam && i && h.q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
      });
    }
  });

  /* =====================================================================
   * MASTER DATA (F11) — tabel edit di tempat, aktif/nonaktif, hapus aman
   * ===================================================================== */
  function dpYa(r) { return r.perlu_dp === true || r.perlu_dp === 'Ya'; }
  var TAB_M = [['tindakan', 'Perawatan & Tarif'], ['kategori', 'Kategori'], ['lain', 'Daftar Lain']];
  Router.daftar('master', {
    judul: 'Master Data',
    muat: function () { return [['master.list', {}]]; },
    fab: function () { return { ikon: 'plus', label: 'Tambah', aksi: function () { formMaster((W.HST.master || {}).tab || 'tindakan', {}); } }; },
    render: function (ctx) {
      var h = W.HST.master = W.HST.master || { tab: 'tindakan', q: '', kat: '', grup: 'jenis_kunjungan' };
      return Q('master.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var katMap = {}; d.kategori.forEach(function (k) { katMap[k.id] = k; });
        var q = (h.q || '').toLowerCase(), rows = d[h.tab].filter(function (r) { return (!q || String(r.nama).toLowerCase().indexOf(q) >= 0) && (h.tab !== 'tindakan' || !h.kat || r.kategori_id === h.kat) && (h.tab !== 'lain' || r.grup === h.grup); });
        var saklar = function (r) { return '<label class="saklar" title="Aktif / nonaktif"><input type="checkbox" data-aktif="' + esc(r.id) + '"' + (r.aktif ? ' checked' : '') + '><span></span></label>'; };
        var hapus = function (r) { return '<button class="ib kecil" data-hapus="' + esc(r.id) + '" aria-label="Hapus" title="' + (r.dipakai ? 'Sudah dipakai: hanya bisa dinonaktifkan' : 'Hapus permanen') + '">' + ik(r.dipakai ? 'archive' : 'trash-2', 'k') + '</button>'; };
        var inl = function (r, k, tipe, extra) { return '<input class="in" data-inl="' + esc(r.id) + '" data-k="' + k + '" value="' + esc(r[k]) + '"' + (tipe === 'num' ? ' inputmode="numeric" type="number" min="0"' : '') + (extra || '') + '>'; };
        var tabel = '';
        if (h.tab === 'tindakan') tabel = '<table class="tabel kartu-m"><thead><tr><th>Nama perawatan</th><th>Kategori</th><th>Tarif (Rp)</th><th>Perlu DP?</th><th>Nominal DP (Rp)</th><th>Aktif</th><th></th></tr></thead><tbody>' + rows.map(function (r) {
          return '<tr class="' + (r.aktif ? '' : 'nonaktif') + '"><td data-l="Nama">' + inl(r, 'nama') + '</td><td data-l="Kategori"><select class="in" data-inl="' + esc(r.id) + '" data-k="kategori_id">' + X.opsi(d.kategori.map(function (k) { return { v: k.id, l: k.nama }; }), r.kategori_id) + '</select></td><td data-l="Tarif">' + inl(r, 'tarif', 'num') + '</td><td data-l="Perlu DP?"><label class="saklar" title="Boleh dibayar DP dulu, sisanya pelunasan"><input type="checkbox" data-dp="' + esc(r.id) + '"' + (dpYa(r) ? ' checked' : '') + '><span></span></label></td><td data-l="Nominal DP">' + (dpYa(r) ? inl(r, 'dp', 'num') : '<span class="muted">Bayar penuh</span>') + '</td><td data-l="Aktif">' + saklar(r) + '</td><td>' + hapus(r) + '</td></tr>';
        }).join('') + '</tbody></table>';
        if (h.tab === 'kategori') tabel = '<table class="tabel kartu-m"><thead><tr><th>Warna</th><th>Nama kategori</th><th>Urutan</th><th>Aktif</th><th></th></tr></thead><tbody>' + rows.map(function (r) {
          return '<tr class="' + (r.aktif ? '' : 'nonaktif') + '"><td data-l="Warna"><input type="color" data-inl="' + esc(r.id) + '" data-k="warna" value="' + esc(r.warna || '#4E7A93') + '" style="width:44px;height:36px;border:0;background:none"></td><td data-l="Nama">' + inl(r, 'nama') + '</td><td data-l="Urutan">' + inl(r, 'urutan', 'num', ' style="width:80px"') + '</td><td data-l="Aktif">' + saklar(r) + '</td><td>' + hapus(r) + '</td></tr>';
        }).join('') + '</tbody></table>';
        if (h.tab === 'lain') tabel = '<table class="tabel kartu-m"><thead><tr><th>Nama</th><th>Urutan</th><th>Aktif</th><th></th></tr></thead><tbody>' + rows.map(function (r) {
          return '<tr class="' + (r.aktif ? '' : 'nonaktif') + '"><td data-l="Nama">' + inl(r, 'nama') + '</td><td data-l="Urutan">' + inl(r, 'urutan', 'num', ' style="width:80px"') + '</td><td data-l="Aktif">' + saklar(r) + '</td><td>' + hapus(r) + '</td></tr>';
        }).join('') + '</tbody></table>';
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Master Data</div><div class="sub">Ubah langsung di tabel; tersimpan otomatis. Tarif baru tidak mengubah tagihan & riwayat lama.</div></div><div class="baris"><button class="btn ghost kecil" data-ekspor>' + ik('download', 'k') + 'Ekspor</button><button class="btn kecil" data-tambah>' + ik('plus', 'k') + 'Tambah</button></div></div>' +
          '<div class="tabs" style="margin-bottom:12px">' + TAB_M.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (h.tab === t[0] ? 'aktif' : '') + '">' + t[1] + ' <span class="badge">' + d[t[0]].length + '</span></button>'; }).join('') + '</div>' +
          '<div class="baris wrap" style="margin-bottom:12px"><label class="cari-pil grow" style="min-width:220px">' + ik('search') + '<input id="mCari" type="search" placeholder="Cari nama…" value="' + esc(h.q) + '"></label>' +
          (h.tab === 'tindakan' ? '<select class="in" id="mKat" style="width:auto;min-height:44px">' + X.opsi(d.kategori.map(function (k) { return { v: k.id, l: k.nama }; }), h.kat, 'Semua kategori') + '</select>' : '') +
          (h.tab === 'lain' ? '<select class="in" id="mGrup" style="width:auto;min-height:44px">' + X.opsi(Object.keys(d.grup_lain).map(function (g) { return { v: g, l: d.grup_lain[g] }; }), h.grup) + '</select>' : '') + '</div>' +
          (rows.length ? '<div class="kartu rapat"><div class="tabel-wrap">' + tabel + '</div></div>' : '<div class="kartu">' + X.kosong('database', 'Tidak ada data.') + '</div>') +
          '<p class="muted kecil">' + ik('info', 'k') + ' Item yang sudah pernah dipakai (ikon arsip) hanya bisa dinonaktifkan agar riwayat tetap utuh. Item yang belum pernah dipakai dapat dihapus permanen.</p>' + (h.tab === 'tindakan' ? '<p class="muted kecil">' + ik('hand-coins', 'k') + ' Nyalakan <b>Perlu DP</b> hanya untuk perawatan yang boleh dibayar DP dulu (mis. behel, implan). Perawatan lain selalu dibayar penuh di Kasir.</p>' : '');
        var tab = h.tab;
        function baris(id) { return d[h.tab].filter(function (r) { return r.id === id; })[0]; }
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); h.q = ''; Router.tampilkan(true); });
        var cari = M.debounce(function (v) { h.q = v; Router.tampilkan(true); }, 250);
        ctx.on('input', '#mCari', function (e, i) { cari(i.value.trim()); });
        ctx.on('change', '#mKat', function (e, s) { h.kat = s.value; Router.tampilkan(true); });
        ctx.on('change', '#mGrup', function (e, s) { h.grup = s.value; Router.tampilkan(true); });
        ctx.on('click', '[data-tambah]', function () { formMaster(h.tab, h.tab === 'lain' ? { grup: h.grup } : h.tab === 'tindakan' && h.kat ? { kategori_id: h.kat } : {}, d); });
        ctx.on('change', '[data-inl]', function (e, i) {
          var r = baris(i.getAttribute('data-inl')), data = Object.assign({}, r); data[i.getAttribute('data-k')] = i.value;
          i.style.borderColor = 'var(--warning)';
          T('master.simpan', { tabel: tab, data: data }, { diam: true }).then(function (res) {
            r[i.getAttribute('data-k')] = i.value; i.style.borderColor = 'var(--positive)'; setTimeout(function () { i.style.borderColor = ''; }, 900);
            UI.toast(res.peringatan || 'Tersimpan: ' + data.nama, res.peringatan ? 'info' : 'ok');
            if (W.Shell) API.panggil('auth.boot', {}, { diam: true }).then(function (b) { Sesi.terapkanBoot(b); }).catch(function () { });
          }).catch(function (er) { i.value = r[i.getAttribute('data-k')]; i.style.borderColor = ''; UI.galat(er); });
        });
        ctx.on('change', '[data-dp]', function (e, c) {
          var r = baris(c.getAttribute('data-dp')), data = Object.assign({}, r, { perlu_dp: c.checked, dp: c.checked ? Number(r.dp) || Math.round((Number(r.tarif) || 0) * .3 / 50000) * 50000 : 0 });
          T('master.simpan', { tabel: 'tindakan', data: data }, { diam: true, sesudah: [['master.list', {}], ['auth.boot', {}], ['kasir.list', {}]] }).then(function () {
            var b = Data.c[Data.kunci('auth.boot', {})]; if (b) Sesi.terapkanBoot(b.d);
            UI.toast(c.checked ? r.nama + ' sekarang bisa dibayar DP dulu. Sesuaikan nominalnya bila perlu.' : r.nama + ' kembali dibayar penuh.'); Router.muatUlang();
          }).catch(function (er) { c.checked = !c.checked; UI.galat(er); });
        });
        ctx.on('change', '[data-aktif]', function (e, c) {
          var r = baris(c.getAttribute('data-aktif'));
          T('master.status', { tabel: tab, id: r.id, aktif: c.checked }, { diam: true, sesudah: [['master.list', {}]] }).then(function () { UI.toast(r.nama + (c.checked ? ' diaktifkan' : ' dinonaktifkan')); Router.segarkanDiam(); }).catch(function (er) { c.checked = !c.checked; UI.galat(er); });
        });
        ctx.on('click', '[data-hapus]', function (e, b) {
          var r = baris(b.getAttribute('data-hapus'));
          UI.konfirmasi({ judul: r.dipakai ? 'Nonaktifkan "' + r.nama + '"?' : 'Hapus "' + r.nama + '"?', pesan: r.dipakai ? 'Item ini sudah dipakai di rekam medis/jadwal, jadi akan dinonaktifkan (disembunyikan dari pilihan baru). Riwayat tetap utuh.' : 'Item belum pernah dipakai dan akan dihapus permanen.', ok: r.dipakai ? 'Nonaktifkan' : 'Hapus permanen', bahaya: !r.dipakai })
            .then(function (y) { if (!y) return; T('master.hapus', { tabel: tab, id: r.id }, { sesudah: [['master.list', {}]] }).then(function (res) { UI.toast(res.pesan); Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-ekspor]', function () {
          var kol = Object.keys(d[h.tab][0] || { nama: 1 }).filter(function (k) { return ['dipakai'].indexOf(k) < 0; });
          var aoa = [kol].concat(d[h.tab].map(function (r) { return kol.map(function (k) { return r[k]; }); }));
          X.muatXLSX().then(function (XL) { var wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(aoa), h.tab); XL.writeFile(wb, 'master_' + h.tab + '.xlsx'); })
            .catch(function () { X.unduh('master_' + h.tab + '.csv', aoa.map(function (r) { return r.map(X.csvSel).join(','); }).join('\n')); });
        });
      });
    }
  });
  function formMaster(tab, r, d) {
    var kat = Sesi.boot.master.kategori, grupLain = (d && d.grup_lain) || { jenis_kunjungan: 'Jenis Kunjungan', sumber_data: 'Sumber Data', metode_bayar: 'Metode Pembayaran', kategori_pengeluaran: 'Kategori Pengeluaran', satuan: 'Satuan Barang', kategori_inventaris: 'Kategori Inventaris', jabatan: 'Jabatan Pegawai' };
    var isi = { tindakan: '<div class="field"><label>Nama perawatan *</label><input class="in" name="nama" autofocus></div><div class="form-grid dua"><div class="field"><label>Kategori *</label><select class="in" name="kategori_id">' + X.opsi(kat.map(function (k) { return { v: k.id, l: k.nama }; }), r.kategori_id, 'Pilih') + '</select></div><div class="field"><label>Tarif (Rp) *</label><input class="in" name="tarif" type="number" inputmode="numeric" min="0"></div><label class="cek" style="grid-column:1/-1"><input type="checkbox" name="perlu_dp"> Boleh dibayar DP dulu, sisanya pelunasan</label><div class="field" id="fmDp"><label>Nominal DP (Rp)</label><input class="in" name="dp" type="number" inputmode="numeric" min="0"></div><div class="field" style="grid-column:1/-1"><label>Bahan standar</label><input class="in" name="bahan" placeholder="mis. Resin komposit 1, Bonding 1"><div class="bantu">Nama barang inventaris + jumlah, pisahkan dengan koma. Stok dipotong otomatis saat rekam medis disimpan.</div></div></div>',
      kategori: '<div class="field"><label>Nama kategori *</label><input class="in" name="nama" autofocus></div><div class="field"><label>Warna label</label><input type="color" name="warna" value="#4E7A93" style="width:64px;height:44px;border:0;background:none"></div>',
      lain: '<div class="field"><label>Grup</label><select class="in" name="grup">' + X.opsi(Object.keys(grupLain).map(function (g) { return { v: g, l: grupLain[g] }; }), r.grup) + '</select></div><div class="field"><label>Nama *</label><input class="in" name="nama" autofocus></div>' }[tab];
    UI.sheet({
      judul: 'Tambah ' + { tindakan: 'Perawatan', kategori: 'Kategori', lain: 'Item' }[tab], isi: '<form class="tumpuk" onsubmit="return false">' + isi + '</form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        UI.kirim(btn, api.body, function () { return T('master.simpan', { tabel: tab, data: f }, { sesudah: [['master.list', {}], ['auth.boot', {}]] }); }).then(function () { api.tutup(); UI.toast('Tersimpan: ' + f.nama); var b = Data.c[Data.kunci('auth.boot', {})]; if (b) Sesi.terapkanBoot(b.d); Router.muatUlang(); }).catch(function () { });
      } }],
      saatBuka: function (b) { M.isiForm(b, r); var c = $('[name=perlu_dp]', b), f = $('#fmDp', b); if (c) { var s = function () { f.style.display = c.checked ? '' : 'none'; }; c.onchange = s; s(); } }
    });
  }

  /* =====================================================================
   * TIM KLINIK (F13) — Dokter, Pegawai, Diarsipkan, Akun
   * ===================================================================== */
  var HARI = [['sen', 'Sen'], ['sel', 'Sel'], ['rab', 'Rab'], ['kam', 'Kam'], ['jum', 'Jum'], ['sab', 'Sab'], ['min', 'Min']];
  Router.daftar('tim', {
    judul: 'Tim Klinik',
    muat: function () { return [['tim.list', {}]]; },
    fab: function () { return peran() === 'owner' ? { ikon: 'user-plus', label: 'Tambah', aksi: function () { formTim((W.HST.tim || {}).tab === 'pegawai' ? 'pegawai' : 'dokter', {}); } } : null; },
    render: function (ctx) {
      var h = W.HST.tim = W.HST.tim || { tab: 'dokter' };
      return Q('tim.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var owner = d.bisa_kelola;
        var dok = d.dokter.filter(function (x) { return x.status !== 'Diarsipkan'; }), peg = d.pegawai.filter(function (x) { return x.status !== 'Diarsipkan'; });
        var arsip = d.dokter.filter(function (x) { return x.status === 'Diarsipkan'; }).map(function (x) { x._t = 'dokter'; return x; }).concat(d.pegawai.filter(function (x) { return x.status === 'Diarsipkan'; }).map(function (x) { x._t = 'pegawai'; return x; }));
        var tabs = [['dokter', 'Dokter', dok.length], ['pegawai', 'Pegawai', peg.length]].concat(owner ? [['arsip', 'Diarsipkan', arsip.length], ['akun', 'Akun Lain', d.akun_lain.length]] : []);
        var akunInfo = function (a) { return a ? '<div class="baris kecil muted">' + ik('key-round', 'k') + '<span class="mono">' + esc(a.username) + '</span><span class="badge ' + (a.aktif ? 'hijau' : 'merah') + '">' + (a.aktif ? 'Aktif' : 'Nonaktif') + '</span>' + (a.wajib_ganti ? '<span class="badge kuning">Sandi awal</span>' : '') + '</div>' : (owner ? '<div class="kecil muted">' + ik('lock', 'k') + ' Belum punya akun login</div>' : ''); };
        var kartuDok = function (x) {
          var jp = x.praktik_teks || x.jadwal_praktik || {}, hariP = HARI.filter(function (hh) { return jp[hh[0]]; }).map(function (hh) { return hh[1] + ' ' + jp[hh[0]]; });   // v1.5.0: label shift
          return '<article class="kartu tim-kartu"><div class="atas">' + M.avatar(x.foto, x.nama, 'b') + '<div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(x.nama_lengkap) + '</div><div class="muted kecil">' + esc(x.spesialisasi || 'Dokter gigi umum') + '</div><div class="baris kecil muted"><span class="warna-titik" style="background:' + esc(x.warna) + '"></span>' + (x.sip ? 'SIP ' + esc(x.sip) : 'SIP -') + (x.status === 'Nonaktif' ? ' <span class="badge merah">Nonaktif</span>' : '') + '</div></div></div>' +
            '<div class="kecil">' + (hariP.length ? ik('clock', 'k') + ' ' + esc(hariP.join(' · ')) : '<span class="muted">Jadwal praktik belum diisi</span>') + '</div>' + akunInfo(x.akun) +
            ((owner || x.id === Sesi.me.ref_id) ? '<div class="baris" style="justify-content:flex-end">' + (owner ? '<button class="btn teks kecil" data-hapus="dokter:' + esc(x.id) + '" style="color:var(--danger)">' + ik('trash-2', 'k') + 'Hapus</button>' : '') + '<button class="btn ghost kecil" data-ubah="dokter:' + esc(x.id) + '">' + ik('pencil', 'k') + 'Ubah</button></div>' : '') + '</article>';
        };
        var kartuPeg = function (x) {
          return '<article class="kartu tim-kartu"><div class="atas">' + M.avatar(x.foto, x.nama, 'b') + '<div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(x.nama) + '</div><div class="muted kecil">' + esc(x.jabatan) + (x.tgl_gabung ? ' · sejak ' + esc(F.tgl(x.tgl_gabung)) : '') + '</div>' + (x.wa ? '<div class="kecil muted num">' + esc(F.wa(x.wa)) + '</div>' : '') + (x.status === 'Nonaktif' ? '<span class="badge merah">Nonaktif</span>' : '') + '</div></div>' + akunInfo(x.akun) +
            ((owner || x.id === Sesi.me.ref_id) ? '<div class="baris" style="justify-content:flex-end">' + (owner ? '<button class="btn teks kecil" data-hapus="pegawai:' + esc(x.id) + '" style="color:var(--danger)">' + ik('trash-2', 'k') + 'Hapus</button>' : '') + '<button class="btn ghost kecil" data-ubah="pegawai:' + esc(x.id) + '">' + ik('pencil', 'k') + 'Ubah</button></div>' : '') + '</article>';
        };
        var isi = '';
        if (h.tab === 'dokter') isi = dok.length ? '<div class="tim-grid">' + dok.map(kartuDok).join('') + '</div>' : '<div class="kartu">' + X.kosong('stethoscope', 'Belum ada dokter.', owner ? '<button class="btn" data-tambah="dokter">' + ik('user-plus') + 'Tambah Dokter</button>' : '') + '</div>';
        if (h.tab === 'pegawai') isi = peg.length ? '<div class="tim-grid">' + peg.map(kartuPeg).join('') + '</div>' : '<div class="kartu">' + X.kosong('users-round', 'Belum ada pegawai.', owner ? '<button class="btn" data-tambah="pegawai">' + ik('user-plus') + 'Tambah Pegawai</button>' : '') + '</div>';
        if (h.tab === 'arsip') isi = arsip.length ? '<div class="kartu"><div class="list-sederhana">' + arsip.map(function (x) { return '<div>' + M.avatar(x.foto, x.nama) + '<div class="grow"><b>' + esc(x.nama_lengkap || x.nama) + '</b><div class="muted kecil">' + (x._t === 'dokter' ? 'Dokter' : esc(x.jabatan)) + ' · diarsipkan, nama tetap tampil di riwayat</div></div><button class="btn ghost kecil" data-pulih="' + x._t + ':' + esc(x.id) + '">' + ik('archive-restore', 'k') + 'Pulihkan</button></div>'; }).join('') + '</div></div>' : '<div class="kartu">' + X.kosong('archive', 'Tidak ada data yang diarsipkan.') + '</div>';
        if (h.tab === 'akun') isi = '<div class="kartu"><div class="kartu-head"><h2>Akun tanpa profil dokter/pegawai</h2><button class="btn kecil" data-akun-baru>' + ik('plus', 'k') + 'Akun baru</button></div><div class="list-sederhana">' + d.akun_lain.map(function (a) { return '<div>' + M.avatar('', a.nama) + '<div class="grow"><b>' + esc(a.nama) + '</b><div class="muted kecil"><span class="mono">' + esc(a.username) + '</span> · ' + esc(a.peran) + (a.login_terakhir ? ' · login ' + esc(String(a.login_terakhir).slice(0, 16)) : '') + '</div></div><span class="badge ' + (a.aktif ? 'hijau' : 'merah') + '">' + (a.aktif ? 'Aktif' : 'Nonaktif') + '</span><button class="ib kecil" data-akun-ubah="' + esc(a.id) + '" aria-label="Ubah username / sandi" title="Ubah username / sandi">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-reset="' + esc(a.id) + '" title="Reset sandi">' + ik('key-round', 'k') + '</button></div>'; }).join('') + '</div></div>';
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Tim Klinik</div><div class="sub">' + dok.length + ' dokter · ' + peg.length + ' pegawai</div></div>' + (owner ? '<div class="baris"><button class="btn ghost kecil" data-tambah="pegawai">' + ik('user-plus', 'k') + 'Pegawai</button><button class="btn kecil" data-tambah="dokter">' + ik('user-plus', 'k') + 'Dokter</button></div>' : '') + '</div>' +
          '<div class="tabs" style="margin-bottom:14px">' + tabs.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (h.tab === t[0] ? 'aktif' : '') + '">' + t[1] + ' <span class="badge">' + t[2] + '</span></button>'; }).join('') + '</div>' + isi;
        function cari(kode) { var p = kode.split(':'); return { tipe: p[0], x: d[p[0]].filter(function (y) { return y.id === p[1]; })[0] }; }
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '[data-tambah]', function (e, b) { formTim(b.getAttribute('data-tambah'), {}); });
        ctx.on('click', '[data-ubah]', function (e, b) { var c = cari(b.getAttribute('data-ubah')); formTim(c.tipe, c.x); });
        ctx.on('click', '[data-reset]', function (e, b) { resetSandi(b.getAttribute('data-reset')); });
        ctx.on('click', '[data-akun-baru]', function () { formAkun(); });
        ctx.on('click', '[data-akun-ubah]', function (e, b) { formUbahAkun(d.akun_lain.filter(function (a) { return a.id === b.getAttribute('data-akun-ubah'); })[0]); });
        ctx.on('click', '[data-pulih]', function (e, b) { var c = cari(b.getAttribute('data-pulih')); T('tim.pulihkan', { tipe: c.tipe, id: c.x.id }, { sesudah: [['tim.list', {}]] }).then(function () { UI.toast(c.x.nama + ' dipulihkan.'); Router.muatUlang(); }).catch(UI.galat); });
        ctx.on('click', '[data-hapus]', function (e, b) {
          var c = cari(b.getAttribute('data-hapus'));
          UI.konfirmasi({ judul: 'Hapus ' + c.x.nama + '?', bahaya: true, ok: 'Hapus', ketik: c.x.nama,
            pesan: 'Jika belum punya riwayat, data dihapus permanen. Jika sudah punya riwayat (rekam medis, jadwal, login), data <b>diarsipkan</b>: hilang dari daftar & pilihan, nama tetap tampil di data lama, dan akun login langsung dinonaktifkan.' })
            .then(function (v) { if (!v) return; T('tim.hapus', { tipe: c.tipe, id: c.x.id, konfirmasi: v }, { sesudah: [['tim.list', {}]] }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }).catch(UI.galat); });
        });
      });
    }
  });
  /* v1.5.0: jam Shift 1 & Shift 2 dari Profil Klinik (boot) */
  function shiftKlinik() { var k = (Sesi.boot && Sesi.boot.klinik && Sesi.boot.klinik.shift) || {}; return { S1: k.S1 || '09:00-15:00', S2: k.S2 || '15:00-21:00', S12: k.S12 || '' }; }
  function opsiShift() { var sj = shiftKlinik(), j = function (v) { return String(v).replace(/-/g, '–'); }; return [['S1', 'Shift 1 (' + j(sj.S1) + ')'], ['S2', 'Shift 2 (' + j(sj.S2) + ')'], ['S12', 'Shift 1 + 2'], ['lain', 'Jam lain…']].map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join(''); }
  function formTim(tipe, x) {
    var baru = !x.id, owner = peran() === 'owner', dok = tipe === 'dokter', jab = (Sesi.boot.master.lain.jabatan || ['Perawat', 'Admin', 'Lainnya']);
    var foto = x.foto || '';
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="foto-unggah"><span id="fotoPrev">' + M.avatar(foto, x.nama || '?', 'xl') + '</span><div class="tumpuk s"><button type="button" class="btn ghost kecil" id="btnFoto">' + ik('camera', 'k') + 'Unggah foto</button><span class="muted kecil">Dipotong bulat & dikompres otomatis</span></div><input type="hidden" name="foto"></div>' +
      (dok ? '<div class="form-grid dua"><div class="field"><label>Gelar</label><input class="in" name="gelar" placeholder="drg." ' + (owner ? '' : 'disabled') + '></div><div class="field"><label>Nama lengkap *</label><input class="in" name="nama" ' + (owner ? 'autofocus' : 'readonly') + '></div><div class="field"><label>Spesialisasi</label><input class="in" name="spesialisasi" placeholder="mis. Ortodonti"></div><div class="field"><label>No. SIP</label><input class="in" name="sip" ' + (owner ? '' : 'readonly') + '></div><div class="field"><label>No. WhatsApp</label><input class="in" name="wa" inputmode="tel"></div><div class="field"><label>Warna kalender</label><input type="color" name="warna" value="#4E7A93" style="width:64px;height:44px;border:0;background:none" ' + (owner ? '' : 'disabled') + '></div></div>' +
        '<div class="field"><span class="lbl">Jadwal praktik</span><div class="muted kecil">Aktifkan hari praktik, lalu pilih Shift 1, Shift 2, Shift 1 + 2, atau Jam lain. Jam shift diatur Owner di Profil Klinik → Pengaturan.</div><div class="tumpuk s" style="margin-top:8px">' + HARI.map(function (h) { return '<div class="praktik" data-hari="' + h[0] + '"><label class="saklar" title="Praktik hari ' + h[1] + '"><input type="checkbox" name="jh_' + h[0] + '"><span></span></label><b class="tebal">' + h[1] + '</b><div class="jam-praktik" data-f="jpm_' + h[0] + '"><select class="in" name="jsh_' + h[0] + '" aria-label="Shift ' + h[1] + '">' + opsiShift() + '</select><span class="jam-lain"><input class="in" type="time" name="jpm_' + h[0] + '" aria-label="Mulai ' + h[1] + '"><span class="muted">s/d</span><input class="in" type="time" name="jps_' + h[0] + '" aria-label="Selesai ' + h[1] + '"></span></div></div>'; }).join('') + '</div></div>'
        : '<div class="form-grid dua"><div class="field"><label>Nama lengkap *</label><input class="in" name="nama" ' + (owner ? 'autofocus' : 'readonly') + '></div><div class="field"><label>Jabatan</label><select class="in" name="jabatan" ' + (owner ? '' : 'disabled') + '>' + X.opsi(jab, x.jabatan || 'Perawat') + '</select></div><div class="field"><label>No. WhatsApp</label><input class="in" name="wa" inputmode="tel"></div><div class="field"><label>Tanggal bergabung</label><input class="in" type="date" name="tgl_gabung" ' + (owner ? '' : 'readonly') + '></div></div>') +
      (owner && (baru || !x.akun) ? '<div class="kartu" style="background:var(--subtle);box-shadow:none"><label class="cek"><input type="checkbox" name="buat_akun" id="cbAkun"' + (baru ? ' checked' : '') + '> Buatkan akun login</label><div id="fAkun" class="form-grid dua"><div class="field"><label>Username</label><input class="in" name="username" autocapitalize="none" placeholder="' + (dok ? 'drg.nama' : 'nama') + '"></div><div class="field"><label>Peran</label><select class="in" name="peran">' + X.opsi([{ v: 'dokter', l: 'Dokter' }, { v: 'perawat', l: 'Perawat' }, { v: 'admin', l: 'Admin' }, { v: 'bendahara', l: 'Bendahara' }, { v: 'owner', l: 'Owner' }], dok ? 'dokter' : (x.jabatan === 'Perawat' || !x.jabatan ? 'perawat' : 'admin')) + '</select></div><div class="field lebar"><label>Sandi awal</label><div class="baris"><input class="in" name="sandi" id="sandiAwal"><button type="button" class="btn ghost kecil" id="btnAcak">' + ik('refresh-cw', 'k') + 'Acak</button></div><div class="bantu">Wajib diganti saat login pertama. Catat & berikan ke yang bersangkutan.</div></div></div></div>' : '') +
      (owner && x.akun ? '<div class="kartu tumpuk s" style="background:var(--subtle);box-shadow:none"><div class="baris antara wrap"><div><div class="tebal">Akun login</div><div class="muted kecil">' + esc(x.akun.peran) + (x.akun.login_terakhir ? ' · login terakhir ' + esc(String(x.akun.login_terakhir).slice(0, 16)) : ' · belum pernah login') + '</div></div><div class="baris"><button type="button" class="btn ghost kecil" data-reset-akun>' + ik('key-round', 'k') + 'Reset sandi</button><button type="button" class="btn ghost kecil" data-status-akun>' + (x.status === 'Nonaktif' ? 'Aktifkan' : 'Nonaktifkan') + '</button></div></div>' +
        '<div class="form-grid dua"><div class="field"><label>Username</label><input class="in" name="ak_username" id="akUsername" autocapitalize="none" autocomplete="off"></div><div class="field"><label>Sandi baru</label><div class="baris"><input class="in" name="ak_sandi" id="akSandi" type="password" autocomplete="new-password" placeholder="Kosongkan bila tidak diubah"><button type="button" class="btn ghost kecil" id="akAcak">' + ik('refresh-cw', 'k') + 'Acak</button></div><div class="bantu">Min. 8 karakter, huruf + angka. Semua sesi akun ini diakhiri saat sandi diganti.</div></div></div>' +
        '<label class="baris"><input type="checkbox" name="ak_wajib" checked> Wajib ganti sandi saat login berikutnya</label></div>' : '') + '</form>';
    UI.sheet({
      judul: (baru ? 'Tambah ' : 'Ubah ') + (dok ? 'Dokter' : 'Pegawai'), lebar: true, isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body), data = { id: x.id || '', nama: f.nama, wa: f.wa, foto: f.foto };
        if (dok) { data.gelar = f.gelar; data.spesialisasi = f.spesialisasi; data.sip = f.sip; data.warna = f.warna; data.jadwal_praktik = {}; HARI.forEach(function (h) { if (f['jh_' + h[0]]) data.jadwal_praktik[h[0]] = f['jsh_' + h[0]] && f['jsh_' + h[0]] !== 'lain' ? f['jsh_' + h[0]] : (f['jpm_' + h[0]] || '') + '-' + (f['jps_' + h[0]] || ''); }); }
        else { data.jabatan = f.jabatan; data.tgl_gabung = f.tgl_gabung; }
        var akun = f.buat_akun ? { username: f.username, peran: f.peran, sandi: f.sandi } : null;
        var akunUbah = (x.akun && (f.ak_username || f.ak_sandi)) ? { username: f.ak_username, sandi: f.ak_sandi, wajib_ganti: !!f.ak_wajib } : null;
        UI.kirim(btn, api.body, function () { return T('tim.simpan', { tipe: tipe, data: data, akun: akun, akun_ubah: akunUbah }, { sesudah: [['tim.list', {}], ['auth.boot', {}]] }); }).then(function () {
          api.tutup(); UI.toast((dok ? 'Dokter' : 'Pegawai') + ' tersimpan' + (akun ? '. Akun: ' + akun.username : akunUbah ? '. Akun login diperbarui.' : '.'));
          var b = Data.c[Data.kunci('auth.boot', {})]; if (b) { Sesi.terapkanBoot(b.d); Shell.gambarMenu(); }
          Router.muatUlang();
        }).catch(function () { });
      } }],
      saatBuka: function (b) {
        var v = { nama: x.nama, gelar: x.gelar || (dok && baru ? 'drg.' : ''), spesialisasi: x.spesialisasi, sip: x.sip, wa: x.wa, warna: x.warna || '#4E7A93', jabatan: x.jabatan, tgl_gabung: x.tgl_gabung, foto: foto };
        // v1.5.0: nilai asli bisa kode shift (S1/S2/S12) atau jam bebas; jam yang sama persis dengan shift dikenali sebagai shift itu
        var sj = shiftKlinik();
        HARI.forEach(function (h) {
          var asli = String(((x.shift_praktik || x.jadwal_praktik || {})[h[0]]) || ''), kode = /^S(1|2|12)$/.test(asli) ? asli : (asli && asli === sj.S1 ? 'S1' : asli && asli === sj.S2 ? 'S2' : (asli ? 'lain' : ''));
          var r = (kode && kode !== 'lain' ? '' : asli).split('-');
          v['jh_' + h[0]] = !!asli; v['jsh_' + h[0]] = kode || 'S1'; v['jpm_' + h[0]] = r[0] || ''; v['jps_' + h[0]] = r[1] || '';
        });
        M.isiForm(b, v);
        $$('.praktik', b).forEach(function (r) {
          var cb = $('input[type=checkbox]', r), t = $$('input[type=time]', r), sel = $('select', r), lain = $('.jam-lain', r);
          var sk = function () { var manual = sel.value === 'lain'; sel.disabled = !cb.checked; t.forEach(function (i) { i.disabled = !cb.checked || !manual; }); lain.style.display = manual ? '' : 'none'; r.classList.toggle('libur', !cb.checked); };
          cb.onchange = function () { sk(); };
          sel.onchange = function () { if (sel.value === 'lain') { if (!t[0].value) t[0].value = (sj.S1.split('-')[0] || '09:00'); if (!t[1].value) t[1].value = (sj.S2.split('-')[1] || '17:00'); } sk(); };
          sk();
        });
        var iu = $('#akUsername', b); if (iu) iu.value = x.akun.username;

        $('#btnFoto', b).onclick = function () {
          var t = this;
          M.pilihBerkas({ accept: 'image/*' }).then(function (fs) {
            if (!fs[0]) return; t.classList.add('memuat');
            return M.kompres(fs[0], { maks: 400, kotak: true, bulat: true }).then(function (k) {
              $('#fotoPrev', b).innerHTML = M.avatar(k.url, '', 'xl');
              return API.panggil('berkas.unggah', { jenis: dok ? 'dokter' : 'pegawai', nama: 'foto_' + (x.nama || 'baru') + '.png', mime: k.mime, data: k.data });
            }).then(function (r) { $('[name=foto]', b).value = r.url; UI.toast('Foto terunggah.'); });
          }).catch(UI.galat).then(function () { t.classList.remove('memuat'); });
        };
        var cb = $('#cbAkun', b); if (cb) { var sk = function () { $('#fAkun', b).style.display = cb.checked ? '' : 'none'; }; cb.onchange = sk; sk(); }
        var acak = function () { var h = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', a = '23456789', s = ''; var r = new Uint32Array(10); crypto.getRandomValues(r); for (var i = 0; i < 8; i++) s += h[r[i] % h.length]; s += a[r[8] % a.length] + a[r[9] % a.length]; return s; };
        var as = $('#akSandi', b); if (as) { $('#akAcak', b).onclick = function () { as.value = acak(); as.type = 'text'; }; }
        var sa = $('#sandiAwal', b); if (sa) { sa.value = acak(); $('#btnAcak', b).onclick = function () { sa.value = acak(); }; }
        var ra = $('[data-reset-akun]', b); if (ra) ra.onclick = function () { resetSandi(x.akun.id); };
        var st = $('[data-status-akun]', b); if (st) st.onclick = function () { T('tim.nonaktif', { tipe: tipe, id: x.id, aktif: x.status === 'Nonaktif' }, { sesudah: [['tim.list', {}]] }).then(function (r) { UI.toast(x.nama + ': ' + r.status); UI.tumpukan[UI.tumpukan.length - 1].tutup(); Router.muatUlang(); }).catch(UI.galat); };
      }
    });
  }
  function resetSandi(id) {
    UI.konfirmasi({ judul: 'Reset sandi akun?', pesan: 'Sandi sementara baru akan dibuat dan semua sesi akun ini diakhiri.', ok: 'Reset sandi' }).then(function (y) {
      if (!y) return;
      T('akun.reset', { id: id }).then(function (r) {
        UI.sheet({ judul: 'Sandi sementara', isi: '<div class="tumpuk"><div class="banner kuning">' + ik('key-round') + '<span>Catat sekarang. Sandi ini hanya ditampilkan sekali dan wajib diganti saat login.</span></div><div class="list-sederhana"><div><span class="muted" style="width:100px">Username</span><b class="mono">' + esc(r.username) + '</b></div><div><span class="muted" style="width:100px">Sandi</span><b class="mono" style="font-size:18px">' + esc(r.sandi_sementara) + '</b><button class="ib kecil" id="salinS" aria-label="Salin">' + ik('copy', 'k') + '</button></div></div></div>', saatBuka: function (b) { $('#salinS', b).onclick = function () { navigator.clipboard && navigator.clipboard.writeText(r.sandi_sementara); UI.toast('Disalin.'); }; } });
      }).catch(UI.galat);
    });
  }
  function formUbahAkun(a) {
    UI.sheet({
      judul: 'Ubah akun ' + a.nama, isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Username</label><input class="in" name="ak_username" autocapitalize="none" autocomplete="off"></div>' +
        '<div class="field"><label>Sandi baru</label><div class="baris"><input class="in" name="ak_sandi" type="password" autocomplete="new-password" placeholder="Kosongkan bila tidak diubah"></div><div class="bantu">Min. 8 karakter, huruf + angka. Semua sesi akun ini diakhiri saat sandi diganti.</div></div>' +
        '<label class="baris"><input type="checkbox" name="ak_wajib" checked> Wajib ganti sandi saat login berikutnya</label></form>',
      saatBuka: function (b) { M.isiForm(b, { ak_username: a.username }); },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        UI.kirim(btn, api.body, function () { return T('akun.ubah', { id: a.id, username: f.ak_username, sandi: f.ak_sandi, wajib_ganti: !!f.ak_wajib }, { sesudah: [['tim.list', {}]] }); }).then(function () { api.tutup(); UI.toast('Akun diperbarui.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formAkun() {
    UI.sheet({ judul: 'Akun baru', isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Nama</label><input class="in" name="nama" autofocus></div><div class="form-grid dua"><div class="field"><label>Username</label><input class="in" name="username" autocapitalize="none"></div><div class="field"><label>Peran</label><select class="in" name="peran">' + X.opsi([{ v: 'owner', l: 'Owner' }, { v: 'admin', l: 'Admin' }, { v: 'perawat', l: 'Perawat' }, { v: 'dokter', l: 'Dokter' }], 'admin') + '</select></div></div><div class="field"><label>Sandi awal</label><input class="in" name="sandi"><div class="bantu">Min. 8 karakter, huruf + angka. Wajib diganti saat login pertama.</div></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Buat akun', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('akun.simpan', f, { sesudah: [['tim.list', {}]] }); }).then(function () { api.tutup(); UI.toast('Akun dibuat.'); Router.muatUlang(); }).catch(function () { }); } }] });
  }

  /* =====================================================================
   * PROFIL KLINIK & PENGATURAN (F12, F10) + LOG AUDIT
   * ===================================================================== */
  Router.daftar('klinik', {
    judul: 'Profil Klinik',
    muat: function () { return [['klinik.get', {}]]; },
    render: function (ctx) {
      var h = W.HST.klinik = W.HST.klinik || { tab: 'profil' };
      return Q('klinik.get', {}).then(function (d) {
        if (ctx.basi()) return;
        var s = d.pengaturan;
        var tabs = '<div class="tabs" style="margin-bottom:14px">' + [['profil', 'Profil & Branding'], ['atur', 'Pengaturan'], ['bayar', 'Pembayaran'], ['audit', 'Log Audit']].map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (h.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
        var head = '<div class="hal-head"><div><div class="h1">Profil Klinik</div><div class="sub">Perubahan langsung tampil di sidebar, halaman login, judul tab, dan (nanti) kwitansi & laporan.</div></div></div>';
        if (h.tab === 'audit') return renderAudit(ctx, head + tabs, h);
        if (h.tab === 'bayar') return renderBayar(ctx, head + tabs, h);
        if (h.tab === 'profil') {
          ctx.el.innerHTML = head + tabs + '<div class="pratinjau"><form class="kartu tumpuk" id="fKlinik" onsubmit="return false">' +
            '<div class="foto-unggah"><span id="logoPrev">' + logoHTML(s.logo, s.nama_klinik, 64) + '</span><div class="tumpuk s"><div class="baris"><button type="button" class="btn ghost kecil" id="btnLogo">' + ik('upload', 'k') + 'Unggah logo</button>' + (s.logo ? '<button type="button" class="btn teks kecil" id="hapusLogo">Hapus</button>' : '') + '</div><span class="muted kecil">PNG/JPG/SVG, dipotong persegi & dikompres. Tanpa logo → inisial nama.</span></div><input type="hidden" name="logo"></div>' +
            '<div class="form-grid dua"><div class="field"><label>Nama klinik *</label><input class="in" name="nama_klinik" maxlength="60"></div><div class="field"><label>Tagline</label><input class="in" name="tagline"></div>' +
            '<div class="field"><label>Telepon</label><input class="in" name="telepon" inputmode="tel"></div><div class="field"><label>Email</label><input class="in" name="email" type="email"></div>' +
            '<div class="field lebar"><label>Alamat</label><textarea class="in" name="alamat" rows="2"></textarea></div>' +
            '<div class="field"><label>Warna aksen</label><div class="baris"><input type="color" name="warna_aksen" style="width:64px;height:44px;border:0;background:none"><button type="button" class="btn teks kecil" id="warnaDefault">Kembalikan bawaan</button></div></div></div>' +
            '<div class="baris" style="justify-content:flex-end"><button class="btn" id="simpanKlinik">' + ik('check') + 'Simpan profil</button></div></form>' +
            '<div class="tumpuk"><div class="muted kecil tebal">PRATINJAU LANGSUNG</div><div class="mini-sb" id="pvSb"></div><div class="mini-kw" id="pvKw"></div></div></div>';
          var f = $('#fKlinik', ctx.el);
          M.isiForm(f, s);
          var pv = function () {
            var v = M.ambilForm(f);
            var aks = v.warna_aksen.toUpperCase() === '#1F5A73' ? '' : v.warna_aksen;   // v2.1.0: warna bawaan = palet baru
            $('#pvSb', ctx.el).style.background = aks;
            $('#pvSb', ctx.el).innerHTML = '<div class="baris">' + logoHTML(v.logo, v.nama_klinik, 36) + '<b class="grow trunc">' + esc(v.nama_klinik || 'Nama klinik') + '</b></div><div class="nav-a aktif" style="border-radius:999px;color:' + esc(aks) + '">' + ik('layout-dashboard') + 'Overview</div><div class="nav-a">' + ik('calendar') + 'Jadwal</div>';
            $('#pvKw', ctx.el).innerHTML = '<div class="baris" style="border-bottom:2px solid ' + esc(v.warna_aksen) + ';padding-bottom:8px;margin-bottom:8px">' + logoHTML(v.logo, v.nama_klinik, 36) + '<div class="grow"><b style="font-size:14px;color:' + esc(v.warna_aksen) + '">' + esc(v.nama_klinik) + '</b><div>' + esc(v.alamat || 'Alamat klinik') + '</div><div>' + esc([v.telepon, v.email].filter(Boolean).join(' · ')) + '</div></div></div><div class="baris antara"><b>KWITANSI</b><span class="mono">KW/2026/0001</span></div><div class="baris antara" style="margin-top:6px"><span>Scaling & polishing</span><span>Rp 350.000</span></div><div class="muted" style="margin-top:8px">Contoh tampilan kwitansi (modul Kasir Fase 2)</div>';
          };
          f.addEventListener('input', pv); pv();
          $('#warnaDefault', ctx.el).onclick = function () { $('[name=warna_aksen]', f).value = '#1F5A73'; pv(); };
          var hl = $('#hapusLogo', ctx.el); if (hl) hl.onclick = function () { $('[name=logo]', f).value = ''; $('#logoPrev', ctx.el).innerHTML = logoHTML('', s.nama_klinik, 64); pv(); };
          $('#btnLogo', ctx.el).onclick = function () {
            var t = this;
            M.pilihBerkas({ accept: 'image/png,image/jpeg,image/svg+xml,image/webp' }).then(function (fs) {
              if (!fs[0]) return; t.classList.add('memuat');
              var file = fs[0], pr = file.type === 'image/svg+xml' ? (file.size > 300000 ? Promise.reject(new M.ApiError('VALIDATION', 'SVG maksimal 300 KB.')) : M.kompres(file)) : M.kompres(file, { maks: 512, kotak: true, png: true });
              return pr.then(function (k) { return API.panggil('berkas.unggah', { jenis: 'logo', nama: 'logo_klinik.' + (k.mime === 'image/svg+xml' ? 'svg' : 'png'), mime: k.mime, data: k.data }).then(function (r) { $('[name=logo]', f).value = r.url || k.url; $('#logoPrev', ctx.el).innerHTML = logoHTML(k.url, s.nama_klinik, 64); pv(); UI.toast('Logo terunggah. Tekan Simpan profil.'); }); });
            }).catch(UI.galat).then(function () { t.classList.remove('memuat'); });
          };
          $('#simpanKlinik', ctx.el).onclick = function () {
            var v = M.ambilForm(f), btn = this;
            UI.kirim(btn, f, function () { return T('klinik.simpan', { data: v }, { sesudah: [['auth.boot', {}], ['klinik.get', {}]] }); }).then(function (r) {
              var b = Data.c[Data.kunci('auth.boot', {})]; if (b) { Shell.terapkanBoot(b.d); Shell.gambarMenu(); }
              UI.toast('Profil klinik disimpan.'); Router.muatUlang();
            }).catch(function () { });
          };
        } else {
          ctx.el.innerHTML = head + tabs + '<form class="kartu tumpuk" id="fAtur" onsubmit="return false" style="max-width:760px">' +
            '<div class="field"><label>Jam operasional</label><input class="in" name="jam_operasional"></div>' +
            '<div class="field"><span class="lbl">Shift operasional</span><div class="bantu">Klinik beroperasi dalam 2 shift. Jam ini dipakai sebagai pilihan jadwal praktik dokter (Tim Klinik → Ubah dokter); dokter yang memilih shift otomatis ikut bila jam shift diubah.</div><div class="tumpuk s" style="margin-top:8px">' +
              [['shift_1', 'Shift 1'], ['shift_2', 'Shift 2']].map(function (x) { return '<div class="praktik shift-baris"><b class="tebal">' + x[1] + '</b><div class="jam-praktik" data-f="' + x[0] + '"><input class="in" type="time" name="' + x[0] + '_mulai" aria-label="Mulai ' + x[1] + '"><span class="muted">s/d</span><input class="in" type="time" name="' + x[0] + '_selesai" aria-label="Selesai ' + x[1] + '"></div></div>'; }).join('') + '</div></div>' +
            '<div class="field"><label>Poli / ruang (pisahkan dengan koma)</label><input class="in" name="poli" placeholder="Poli Umum, Poli Ortho"><div class="bantu">Ditampilkan di bagian Poli/Ruang pada sidebar.</div></div>' +
            '<div class="form-grid dua"><div class="field"><label>Mode pengingat WhatsApp</label><select class="in" name="mode_wa">' + X.opsi([{ v: 'semi', l: 'Semi-otomatis (tombol wa.me, aman)' }, { v: 'otomatis', l: 'Otomatis penuh (gateway Fonnte)' }], s.mode_wa) + '</select><div class="bantu">Dipakai modul WhatsApp (Fase 3).</div></div>' +
            '<div class="field"><label>Peringatan kedaluwarsa stok (hari)</label><input class="in" name="ambang_stok" type="number" inputmode="numeric" min="0"></div></div>' +
            '<div class="banner ' + (d.wa_token_ada ? 'hijau' : 'kuning') + '" style="background:var(--' + (d.wa_token_ada ? 'b-paid' : 'b-pend') + ');color:var(--' + (d.wa_token_ada ? 'b-paid-t' : 'b-pend-t') + ')">' + ik('shield-check') + '<span>Token gateway WA: ' + (d.wa_token_ada ? '<span class="mono">' + esc(d.wa_token_samar) + '</span> (tersimpan aman di Script Properties)' : 'belum diatur. Token disimpan lewat Script Properties, tidak pernah lewat aplikasi atau spreadsheet.') + '</span></div>' +
            '<div class="baris" style="justify-content:flex-end"><button class="btn" id="simpanAtur">' + ik('check') + 'Simpan pengaturan</button></div></form>';
          var fa = $('#fAtur', ctx.el), sIsi = {}; Object.keys(s).forEach(function (k) { sIsi[k] = s[k]; });
          ['shift_1', 'shift_2'].forEach(function (k) { var p = String(s[k] || '').split('-'); sIsi[k + '_mulai'] = p[0] || ''; sIsi[k + '_selesai'] = p[1] || ''; });   // v1.5.0
          M.isiForm(fa, sIsi);
          $('#simpanAtur', ctx.el).onclick = function () {
            var v0 = M.ambilForm(fa), v = {};
            Object.keys(v0).forEach(function (k) { if (!/^shift_[12]_/.test(k)) v[k] = v0[k]; });
            ['shift_1', 'shift_2'].forEach(function (k) { v[k] = (v0[k + '_mulai'] || '') + '-' + (v0[k + '_selesai'] || ''); });
            UI.kirim(this, fa, function () { return T('klinik.simpan', { data: v }, { sesudah: [['auth.boot', {}]] }); }).then(function () { var b = Data.c[Data.kunci('auth.boot', {})]; if (b) { Shell.terapkanBoot(b.d); Shell.gambarMenu(); } UI.toast('Pengaturan disimpan.'); }).catch(function () { });
          };
        }
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
      });
    }
  });
  function logoHTML(url, nama, px) { return '<span class="logo-kotak" style="width:' + px + 'px;height:' + px + 'px;border-radius:' + Math.round(px / 3.5) + 'px;font-size:' + Math.round(px / 2.8) + 'px">' + (url ? '<img src="' + esc(url) + '" alt="" referrerpolicy="no-referrer">' : esc(F.inisial(nama))) + '</span>'; }
  /* =====================================================================
   * PENGATURAN PEMBAYARAN — rekening bank, QRIS statis, virtual account, metode lain
   * ===================================================================== */
  var IKON_METODE = { 'Tunai': 'banknote', 'Transfer Bank': 'credit-card', 'QRIS Statis': 'qr-code', 'Virtual Account': 'hand-coins', 'E-Wallet': 'smartphone', 'Lainnya': 'wallet' };
  var FORM_METODE = {
    'Tunai': { nama: 'Nama metode', ph: 'Tunai', nomor: null, atas: null },
    'Transfer Bank': { nama: 'Nama tampilan', ph: 'mis. Transfer BCA', nomor: 'No. rekening', atas: 'Atas nama' },
    'QRIS Statis': { nama: 'Nama tampilan', ph: 'mis. QRIS Klinik', nomor: null, atas: 'Nama merchant', qr: true },
    'Virtual Account': { nama: 'Nama tampilan', ph: 'mis. VA BNI', nomor: 'Nomor virtual account', atas: 'Atas nama (opsional)' },
    'E-Wallet': { nama: 'Nama tampilan', ph: 'mis. GoPay / OVO / DANA', nomor: 'Nomor e-wallet', atas: 'Atas nama' },
    'Lainnya': { nama: 'Nama metode', ph: 'mis. Kartu debit / EDC', nomor: null, atas: null }
  };
  /* v1.4.0: logo bank (lencana warna merek, dibuat di peramban — tanpa gambar luar, tetap jalan offline) */
  function infoBank(k) { return (W.CC && CC.BANK || []).filter(function (b) { return b.k === k; })[0] || null; }
  function logoBank(k, besar) {
    var b = infoBank(k); if (!b) return '';
    return '<span class="logo-bank' + (besar ? ' besar' : '') + '" style="background:' + esc(b.w) + ';color:' + esc(b.t) + '" title="' + esc(b.l) + '" aria-label="' + esc(b.l) + '">' + esc(b.n) + '</span>';
  }
  W.logoBank = logoBank;
  function renderBayar(ctx, head, h) {
    return Q('metode.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var aktifN = d.items.filter(function (m) { return m.aktif; }).length;
      ctx.el.innerHTML = head +
        '<div class="tumpuk"><div class="baris antara wrap"><div><div class="h2">Metode pembayaran</div><div class="muted kecil">Daftar ini tampil di Kasir saat menerima pembayaran. ' + aktifN + ' aktif dari ' + d.items.length + '.</div></div><button class="btn kecil" id="mTambah">' + ik('plus', 'k') + 'Tambah metode</button></div>' +
        (d.bawaan ? '<div class="banner biru">' + ik('info') + '<span>Ini metode bawaan. Lengkapi nomor rekening dan unggah QRIS, atau tambahkan metode lain. Perubahan pertama akan menyimpan daftar ini.</span></div>' : '') +
        '<div class="tim-grid">' + d.items.map(function (m) {
          return '<article class="kartu tumpuk s' + (m.aktif ? '' : ' nonaktif') + '" style="' + (m.aktif ? '' : 'opacity:.6') + '"><div class="baris antara"><div class="baris" style="min-width:0">' + (m.bank ? logoBank(m.bank, true) : '<span class="kotak-ik">' + ik(IKON_METODE[m.jenis] || 'wallet') + '</span>') + '<div style="min-width:0"><div class="tebal trunc">' + esc(m.nama) + '</div><div class="muted kecil">' + esc(m.jenis) + (m.bank && infoBank(m.bank) ? ' · ' + esc(infoBank(m.bank).l) : '') + '</div></div></div>' +
            '<label class="saklar" title="Aktif / nonaktif"><input type="checkbox" data-m-aktif="' + esc(m.id) + '"' + (m.aktif ? ' checked' : '') + '><span></span></label></div>' +
            (m.nomor ? '<div class="baris"><b class="mono" style="font-size:15px">' + esc(m.nomor) + '</b><button class="ib kecil" data-m-salin="' + esc(m.nomor) + '" aria-label="Salin nomor">' + ik('copy', 'k') + '</button></div>' : '') +
            (m.atas_nama ? '<div class="muted kecil">a.n. ' + esc(m.atas_nama) + '</div>' : '') +
            (m.qr ? '<img src="' + esc(m.qr) + '" alt="QR ' + esc(m.nama) + '" referrerpolicy="no-referrer" style="width:120px;height:120px;object-fit:contain;border-radius:12px;background:#fff;border:1px solid var(--border);padding:6px">' : '') +
            (m.catatan ? '<div class="muted kecil">' + esc(m.catatan) + '</div>' : '') +
            '<div class="baris" style="justify-content:flex-end"><button class="btn teks kecil" data-m-hapus="' + esc(m.id) + '" style="color:var(--danger)">' + ik('trash-2', 'k') + 'Hapus</button><button class="btn ghost kecil" data-m-ubah="' + esc(m.id) + '">' + ik('pencil', 'k') + 'Ubah</button></div></article>';
        }).join('') + '</div></div>';
      var cari = function (id) { return d.items.filter(function (m) { return m.id === id; })[0]; };
      ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
      ctx.on('click', '#mTambah', function () { formMetode(d, {}); });
      ctx.on('click', '[data-m-ubah]', function (e, b) { formMetode(d, cari(b.getAttribute('data-m-ubah'))); });
      ctx.on('click', '[data-m-salin]', function (e, b) { var v = b.getAttribute('data-m-salin'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { UI.toast('Nomor disalin.'); }, function () { W.prompt('Salin nomor ini:', v); }); });
      ctx.on('change', '[data-m-aktif]', function (e, c) {
        T('metode.aktif', { id: c.getAttribute('data-m-aktif'), aktif: c.checked }, { sesudah: [['metode.list', {}], ['auth.boot', {}]] }).then(function () { refreshBoot(); Router.muatUlang(); }).catch(function (er) { c.checked = !c.checked; UI.galat(er); });
      });
      ctx.on('click', '[data-m-hapus]', function (e, b) {
        var m = cari(b.getAttribute('data-m-hapus'));
        UI.konfirmasi({ judul: 'Hapus ' + m.nama + '?', bahaya: true, ok: 'Hapus', pesan: m.dipakai ? 'Metode ini sudah dipakai di pembayaran, jadi akan <b>dinonaktifkan</b> (riwayat tetap utuh).' : 'Metode ini dihapus permanen.' }).then(function (y) {
          if (!y) return; T('metode.hapus', { id: m.id }, { sesudah: [['metode.list', {}], ['auth.boot', {}]] }).then(function (r) { UI.toast(r.pesan); refreshBoot(); Router.muatUlang(); }).catch(UI.galat);
        });
      });
    });
  }
  aksiBaca('metode.list');
  function refreshBoot() { var b = Data.c[Data.kunci('auth.boot', {})]; if (b) Sesi.terapkanBoot(b.d); }
  function formMetode(d, x) {
    var baru = !x.id, qr = x.qr || '';
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="jenis"><label>Jenis metode *</label><select class="in" name="jenis">' + X.opsi(d.jenis, x.jenis || 'Transfer Bank') + '</select></div>' +
      '<div class="field" id="fBank" data-f="bank"><label>Bank</label><input type="hidden" name="bank"><div class="baris" style="margin-bottom:6px"><span id="bankPilih"></span><span class="muted kecil" id="bankKet"></span></div>' +
      '<div class="pilih-bank">' + (d.bank || (W.CC && CC.BANK) || []).map(function (bk) { return '<button type="button" data-bank="' + esc(bk.k) + '" title="' + esc(bk.l) + '">' + logoBank(bk.k) + '<span class="kecil trunc">' + esc(bk.l) + '</span></button>'; }).join('') + '</div>' +
      '<div class="bantu">Bank terdeteksi otomatis dari nama metode atau nomor rekening. Klik untuk memilih sendiri.</div></div>' +
      '<div class="field" data-f="nama"><label id="lbNama">Nama tampilan *</label><input class="in" name="nama" maxlength="40" autofocus></div>' +
      '<div class="field" data-f="nomor" id="fNomor"><label id="lbNomor">No. rekening *</label><div class="baris"><input class="in" name="nomor" inputmode="text" autocomplete="off" style="flex:1"></div></div>' +
      '<div class="field" id="fAtas"><label id="lbAtas">Atas nama</label><input class="in" name="atas_nama" maxlength="60"></div>' +
      '<div class="field" data-f="qr" id="fQr"><label>Gambar QR code *</label><div class="baris wrap"><span id="qrPrev"></span><div class="tumpuk s"><button type="button" class="btn ghost kecil" id="btnQr">' + ik('upload', 'k') + 'Unggah QR</button><span class="muted kecil">Foto/tangkapan layar QRIS statis klinik. Tampil di Kasir saat pasien memilih metode ini.</span></div></div><input type="hidden" name="qr"></div>' +
      '<div class="field"><label>Catatan (opsional)</label><input class="in" name="catatan" maxlength="200" placeholder="mis. Konfirmasi via WhatsApp setelah transfer"></div></form>';
    UI.sheet({
      judul: baru ? 'Tambah Metode Pembayaran' : 'Ubah Metode Pembayaran', isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.id = x.id || ''; f.qr = qr;
        UI.kirim(btn, api.body, function () { return T('metode.simpan', { data: f }, { sesudah: [['metode.list', {}], ['auth.boot', {}]] }); }).then(function () { api.tutup(); UI.toast('Metode pembayaran tersimpan.'); refreshBoot(); Router.muatUlang(); }).catch(function () { });
      } }],
      saatBuka: function (b) {
        M.isiForm(b, { nama: x.nama, nomor: x.nomor, atas_nama: x.atas_nama, catatan: x.catatan });
        var sel = $('[name=jenis]', b), nama = $('[name=nama]', b), disarankan = x.nama || '';
        // v1.4.0: pilihan bank + deteksi otomatis
        var inBank = $('[name=bank]', b), manual = !!x.bank;
        var setBank = function (k, ket) {
          inBank.value = k || ''; $('#bankPilih', b).innerHTML = k ? logoBank(k, true) : '';
          $('#bankKet', b).textContent = k ? (infoBank(k) || {}).l + (ket ? ' · ' + ket : '') : 'Belum dipilih';
          $$('[data-bank]', b).forEach(function (t) { t.classList.toggle('aktif', t.getAttribute('data-bank') === k); });
        };
        var deteksi = function () {
          if (manual) return;
          var k = CC.deteksiBank(nama.value + ' ' + (($('[name=catatan]', b) || {}).value || ''), sel.value === 'Transfer Bank' ? ($('[name=nomor]', b) || {}).value : '');
          setBank(k, k ? 'terdeteksi otomatis' : '');
        };
        setBank(x.bank || '', '');
        $$('[data-bank]', b).forEach(function (t) {
          t.onclick = function () {
            var k = t.getAttribute('data-bank'); manual = true; setBank(k, 'dipilih');
            var ib = infoBank(k); if (ib && k !== 'lain' && (!nama.value || nama.value === disarankan)) { nama.value = (sel.value === 'Virtual Account' ? 'VA ' : 'Transfer ') + ib.n.replace(/^mandiri$/, 'Mandiri'); disarankan = nama.value; }
          };
        });
        ['nama', 'nomor', 'catatan'].forEach(function (n) { var el = $('[name=' + n + ']', b); if (el) el.addEventListener('input', deteksi); });
        if (!x.bank) deteksi();
        var prevQr = function () { $('#qrPrev', b).innerHTML = qr ? '<img src="' + esc(qr) + '" alt="QR" referrerpolicy="no-referrer" style="width:96px;height:96px;object-fit:contain;border-radius:10px;background:#fff;border:1px solid var(--border);padding:4px">' : ''; };
        var atur = function () {
          var c = FORM_METODE[sel.value] || FORM_METODE.Lainnya;
          $('#lbNama', b).textContent = c.nama + ' *'; nama.placeholder = c.ph;
          $('#fNomor', b).style.display = c.nomor ? '' : 'none'; if (c.nomor) $('#lbNomor', b).textContent = c.nomor + ' *';
          $('#fAtas', b).style.display = c.atas ? '' : 'none'; if (c.atas) $('#lbAtas', b).textContent = c.atas;
          $('#fQr', b).style.display = c.qr ? '' : 'none';
          $('#fBank', b).style.display = sel.value === 'Transfer Bank' || sel.value === 'Virtual Account' ? '' : 'none';
          if (!x.id && (!nama.value || nama.value === disarankan)) { nama.value = sel.value === 'QRIS Statis' ? 'QRIS' : ''; disarankan = nama.value; }
        };
        sel.onchange = atur; atur(); prevQr();
        $('#btnQr', b).onclick = function () {
          var t = this;
          M.pilihBerkas({ accept: 'image/*' }).then(function (fs) {
            if (!fs[0]) return; t.classList.add('memuat');
            return M.kompres(fs[0], { maks: 900, png: true }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'qris', nama: 'qris_' + F.hariIni() + '.png', mime: k.mime, data: k.data }); }).then(function (r) { qr = r.url; prevQr(); UI.toast('QR terunggah.'); });
          }).catch(UI.galat).then(function () { t.classList.remove('memuat'); });
        };
      }
    });
  }

  function renderAudit(ctx, head, h) {
    h.aq = h.aq || ''; h.ahal = h.ahal || 1;
    return Q('audit.list', { q: h.aq, hal: h.ahal }).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = head + '<div class="tumpuk s" style="margin-bottom:12px"><label class="cari-pil">' + ik('search') + '<input id="aCari" type="search" placeholder="Pengguna, aksi, data…" value="' + esc(h.aq) + '"></label></div>' +
        '<div class="kartu rapat"><div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Data</th><th>Keterangan</th></tr></thead><tbody>' +
        d.items.map(function (l) { return '<tr><td data-l="Waktu" class="num kecil">' + esc(String(l.waktu).slice(0, 16)) + '</td><td data-l="Pengguna">' + esc(l.pengguna) + '</td><td data-l="Aksi"><span class="badge">' + esc(l.aksi) + '</span></td><td data-l="Data" class="kecil">' + esc(l.sheet) + '</td><td data-l="Ket" class="kecil">' + esc(l.ringkas) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
        '<div class="baris" style="justify-content:center;margin-top:12px">' + (h.ahal > 1 ? '<button class="btn ghost kecil" data-ahal="-1">' + ik('chevron-left', 'k') + 'Baru</button>' : '') + '<span class="muted kecil">Hal. ' + h.ahal + ' · ' + d.total + ' entri</span>' + (h.ahal * 50 < d.total ? '<button class="btn ghost kecil" data-ahal="1">Lama' + ik('chevron-right', 'k') + '</button>' : '') + '</div>';
      var cari = M.debounce(function (v) { h.aq = v; h.ahal = 1; Router.tampilkan(true); }, 300);
      ctx.on('input', '#aCari', function (e, i) { cari(i.value.trim()); });
      ctx.on('click', '[data-ahal]', function (e, b) { h.ahal += +b.getAttribute('data-ahal'); Router.tampilkan(true); });
      ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
    });
  }

  /* =====================================================================
   * AKUN SAYA — profil, ganti sandi, tampilan
   * ===================================================================== */
  Router.daftar('akun', {
    judul: 'Akun Saya', bebas: true,
    render: function (ctx) {
      var me = Sesi.boot.me;
      ctx.el.innerHTML = '<div class="hal-head"><div class="h1">Akun Saya</div></div><div class="tumpuk" style="max-width:720px">' +
        '<section class="kartu"><div class="baris">' + M.avatar(me.foto, me.nama, 'b') + '<div class="grow"><div class="h2">' + esc(me.nama) + '</div><div class="muted">' + esc(me.label_peran) + '</div></div>' + (me.ref_id ? '<button class="btn ghost kecil" id="ubahProfil">' + ik('pencil', 'k') + 'Ubah profil</button>' : '') + '</div></section>' +
        '<section class="kartu"><div class="kartu-head"><h2>Tampilan</h2></div><div class="list-sederhana"><div><span class="grow">Mode gelap</span><label class="saklar"><input type="checkbox" id="swTema"' + (Shell.tema === 'gelap' ? ' checked' : '') + '><span></span></label></div>' +
        '<div><span class="grow muted kecil">Pintasan: <span class="mono">/</span> cari pasien</span></div></div></section>' +
        (me.darurat ? '' : '<section class="kartu"><div class="kartu-head"><h2>Ganti sandi</h2></div><form class="tumpuk" id="fSandi" onsubmit="return false"><div class="field"><label>Sandi saat ini</label><input class="in" type="password" name="lama" autocomplete="current-password"></div><div class="form-grid dua"><div class="field"><label>Sandi baru</label><input class="in" type="password" name="baru" autocomplete="new-password"></div><div class="field"><label>Ulangi sandi baru</label><input class="in" type="password" name="ulang" autocomplete="new-password"></div></div><div class="baris" style="justify-content:flex-end"><button class="btn" id="btnSandi">' + ik('key-round') + 'Simpan sandi</button></div></form></section>') +
        '<section class="kartu"><div class="list-sederhana"><div><span class="grow muted kecil">Mille DCMS v' + esc(CC.VERSI) + (W.CONFIG.DEMO ? ' · Mode Demo' : '') + ' · server ' + API.lastMs + ' ms</span></div><div><button class="btn teks" id="akunKeluar" style="color:var(--danger);padding:0">' + ik('power') + 'Log out</button></div></div></section></div>';
      ctx.on('change', '#swTema', function (e, c) { Shell.terapkanTema(c.checked ? 'gelap' : 'terang'); var b = $('#btnTema'); if (b) b.innerHTML = ik(Shell.tema === 'gelap' ? 'sun' : 'moon'); Shell.simpanPref(); });
      ctx.on('click', '#akunKeluar', function () { Shell.keluar(); });
      ctx.on('click', '#ubahProfil', function () { Q('tim.list', {}).then(function (d) { var t = me.ref_tipe, x = d[t].filter(function (y) { return y.id === me.ref_id; })[0]; if (x) formTim(t, x); }).catch(UI.galat); });
      ctx.on('click', '#btnSandi', function (e, b) {
        var f = M.ambilForm($('#fSandi', ctx.el));
        if (f.baru !== f.ulang) { M.tampilGalat($('#fSandi', ctx.el), { ulang: 'Sandi tidak sama' }); return; }
        UI.kirim(b, $('#fSandi', ctx.el), function () { return T('auth.gantiSandi', { lama: f.lama, baru: f.baru }); }).then(function (r) { Sesi.me.wajib_ganti = false; Sesi.simpan(r.token, Sesi.me); $('#fSandi', ctx.el).reset(); UI.toast('Sandi berhasil diganti.'); }).catch(function () { });
      });
    }
  });

})(window);
