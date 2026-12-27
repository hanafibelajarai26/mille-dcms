/* =====================================================================
 * MILLE DCMS — HALAMAN 3: Kasir (DP & pelunasan), WhatsApp,
 * Obat & Stok (termasuk resep), Keuangan & Laporan. Kwitansi: kwitansi.js
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  aksiBaca('kasir.list wa.data inv.list inv.riwayat lap.data metode.list');
  function peran() { return Sesi.me ? Sesi.me.peran : ''; }
  function master() { return Sesi.boot.master; }
  function lain(g, def) { return (master().lain || {})[g] || def; }
  function rp(n) { return F.rp(n); }
  function angka(v) { return Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0; }
  function stat(ikon, nilai, label, peach) { return '<article class="stat ' + (peach ? 'peach' : '') + '"><div class="baris antara"><div class="kotak">' + ik(ikon) + '</div></div><div><div class="nilai">' + nilai + '</div><div class="label">' + label + '</div></div></article>'; }
  function chips(daftar, aktif, attr) { return '<div class="chips">' + daftar.map(function (c) { return '<button class="chip ' + (aktif === c[0] ? 'aktif' : '') + '" ' + attr + '="' + esc(c[0]) + '">' + esc(c[1]) + (c[2] != null ? ' <span class="jml">' + c[2] + '</span>' : '') + '</button>'; }).join('') + '</div>'; }
  var WARNA_TAG = { 'Lunas': 'hijau', 'Belum Bayar': 'kuning', 'Sebagian': 'biru', 'Batal': 'merah', 'Menunggak': 'merah', 'Belum': 'kuning', 'Berjalan': 'biru', 'Dibatalkan': 'lama' };
  function badge(s) { return '<span class="badge ' + (WARNA_TAG[s] || '') + '">' + esc(s) + '</span>'; }
  /* input rupiah: tampil 1.250.000, nilai angka murni */
  function inRp(nama, nilai, attr) { return '<label class="in-rp" style="width:100%"><span>Rp</span><input class="in num" style="width:100%" type="text" inputmode="numeric" name="' + nama + '" value="' + (nilai ? Math.round(nilai).toLocaleString('id-ID') : '') + '"' + (attr || '') + '></label>'; }
  function pasangRp(el) {
    el.addEventListener('input', function (e) {
      var i = e.target; if (!i.closest || !i.closest('.in-rp')) return;
      var a = i.value.replace(/[^\d]/g, ''), pos = i.value.length - i.selectionStart;
      i.value = a ? Number(a).toLocaleString('id-ID') : '';
      try { i.setSelectionRange(i.value.length - pos, i.value.length - pos); } catch (x) { }
    });
  }

  function infoMetode(m) {
    if (!m || (!m.nomor && !m.qr && !m.catatan && !m.atas_nama)) return '';
    return '<div class="baris" style="align-items:flex-start;gap:12px">' + (m.bank && W.logoBank ? W.logoBank(m.bank) : '') +
      (m.qr ? '<a href="' + esc(m.qr) + '" target="_blank" rel="noopener"><img src="' + esc(m.qr) + '" alt="QR ' + esc(m.nama) + '" referrerpolicy="no-referrer" style="width:132px;height:132px;object-fit:contain;border-radius:12px;background:#fff;border:1px solid var(--border);padding:6px"></a>' : '') +
      '<div class="tumpuk s" style="min-width:0">' + (m.nomor ? '<div class="baris"><b class="mono" style="font-size:16px">' + esc(m.nomor) + '</b><button type="button" class="ib kecil" data-salin="' + esc(m.nomor) + '" aria-label="Salin nomor">' + ik('copy', 'k') + '</button></div>' : '') +
      (m.atas_nama ? '<div class="muted kecil">a.n. ' + esc(m.atas_nama) + '</div>' : '') + (m.catatan ? '<div class="muted kecil">' + esc(m.catatan) + '</div>' : '') + '</div></div>';
  }
  function rincianHtml(rin) {
    return '<div class="list-sederhana">' + (rin || []).map(function (r) { var q = Number(r.qty) || 1; return '<div><span class="grow">' + esc(r.nama) + (q > 1 ? ' <span class="muted">× ' + q + '</span>' : '') + '</span><span class="num">' + esc(rp(r.harga * q)) + '</span></div>'; }).join('') + '</div>';
  }


  /* =====================================================================
   * KASIR (F5) — v2.0.0: satu lembar bayar, kwitansi langsung tampil,
   * DP & pelunasan hanya untuk perawatan bertanda "Perlu DP" (F6).
   * Seluruh daftar dimuat sekali; filter & pencarian berjalan di peramban.
   * ===================================================================== */
  function stKasir() { var h = W.HST.kasir = W.HST.kasir || {}; if (h.q == null) h.q = ''; if (h.status == null) h.status = 'aktif'; return h; }
  function terbuka(t) { return t.status === 'Belum Bayar' || t.status === 'Sebagian'; }
  function tungguLunas(t) { return t.status === 'Sebagian' || (t.jenis === 'Pelunasan' && t.status === 'Belum Bayar'); }
  function labelStatus(t) { return t.status === 'Sebagian' ? '<span class="badge biru">DP masuk</span>' : badge(t.status); }
  function pecahan(n) {                                                  // tombol cepat uang tunai: uang pas + pecahan di atasnya
    var out = [n]; [20000, 50000, 100000, 500000].forEach(function (p) { var v = Math.ceil(n / p) * p; if (v > n && out.indexOf(v) < 0) out.push(v); }); return out.slice(0, 4);
  }
  function lembarBayar(t, semua) {
    Q('metode.list', {}).then(function (d) {
      var metode = d.items.filter(function (m) { return m.aktif; });
      if (!metode.length) { UI.toast('Belum ada metode pembayaran aktif. Atur di Profil Klinik → Pembayaran.', 'galat'); return; }
      gambarBayar(t, metode, semua);
    }).catch(UI.galat);
  }
  function gambarBayar(t, metode, semua) {
    var bisaDiskon = !t.dibayar && t.jenis !== 'DP Paket' && t.jenis !== 'Pelunasan', mulaiDP = t.perlu_dp && !t.dibayar;
    var st = { m: metode[0], mode: mulaiDP ? 'dp' : 'lunas', diskon: t.diskon || 0, bukti: '', putus: false };
    var lama = (semua || []).filter(function (x) { return x.pasien_id === t.pasien_id && x.id !== t.id && tungguLunas(x); }), sisaLama = lama.reduce(function (a, x) { return a + x.sisa; }, 0);
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="terpilih">' + M.avatar('', t.pasien, 'k') + '<div class="grow"><b>' + esc(t.pasien) + '</b><div class="muted kecil">' + esc([t.no_rm, t.dokter, F.tgl(t.tanggal)].filter(Boolean).join(' · ')) + '</div></div>' + labelStatus(t) + '</div>' +
      (sisaLama ? '<div class="banner kuning">' + ik('info') + '<span>Pasien ini masih punya sisa pelunasan <b>' + esc(rp(sisaLama)) + '</b> dari perawatan sebelumnya.</span><button type="button" class="btn ghost kecil" id="kbLama">Bayar itu dulu</button></div>' : '') +
      rincianHtml(t.rincian) +
      '<div class="list-sederhana kb-hitung"><div><span class="grow muted">Subtotal</span><span class="num">' + esc(rp(t.subtotal)) + '</span></div>' +
      (bisaDiskon ? '<div data-f="diskon" class="field sebaris"><label class="grow muted">Diskon</label>' + inRp('diskon', t.diskon, ' placeholder="0"') + '</div>' : t.diskon ? '<div><span class="grow muted">Diskon</span><span class="num">− ' + esc(rp(t.diskon)) + '</span></div>' : '') +
      (t.dibayar ? '<div><span class="grow muted">Sudah dibayar (DP)</span><span class="num">− ' + esc(rp(t.dibayar)) + '</span></div>' : '') +
      '<div><b class="grow">' + (t.dibayar ? 'Sisa pelunasan' : 'Total') + '</b><b class="num" id="kbSisa"></b></div></div>' +
      (t.bertahap ? '<div class="field"><label>' + (mulaiDP ? 'Pasien membayar' : 'Pembayaran') + '</label><div class="pilih-dua" id="kbMode"><button type="button" data-mode="dp"><b>' + (mulaiDP ? 'DP dulu' : 'Sebagian') + '</b><span>' + (mulaiDP ? 'Sisanya dilunasi nanti' : 'Masih ada sisa') + '</span></button><button type="button" data-mode="lunas"><b>' + (mulaiDP ? 'Langsung lunas' : 'Lunasi') + '</b><span id="kbLunasN"></span></button></div></div>' +
        '<div class="field" id="kbNom" data-f="nominal"><label>' + (mulaiDP ? 'Nominal DP' : 'Nominal dibayar') + '</label>' + inRp('nominal', mulaiDP ? t.dp_saran : 0) + '</div>' : '<input type="hidden" name="nominal">') +
      '<div class="field" data-f="metode"><label>Metode pembayaran</label><div class="pilih-metode" id="kbMetode">' + metode.map(function (m, i) { return '<button type="button" data-m="' + i + '" class="' + (i ? '' : 'aktif') + '">' + ik(m.jenis === 'Tunai' ? 'banknote' : /QRIS/i.test(m.jenis) ? 'qr-code' : /kartu/i.test(m.jenis) ? 'credit-card' : 'wallet', 'k') + esc(m.nama) + '</button>'; }).join('') + '</div></div>' +
      '<div class="field" id="kbTunai" data-f="diterima"><label>Uang diterima</label>' + inRp('diterima', 0, ' placeholder="Uang pas"') + '<div class="chips" id="kbCepat"></div><div class="kembali" id="kbKembali"></div></div>' +
      '<div id="kbInfo"></div><div id="kbBukti"><button type="button" class="btn ghost kecil" id="kbUnggah">' + ik('upload', 'k') + 'Lampirkan bukti</button> <span class="muted kecil" id="kbNamaB">Opsional</span></div></form>';
    var s = UI.sheet({
      judul: t.dibayar || t.jenis === 'Pelunasan' ? 'Pelunasan' : 'Pembayaran', isi: isi,
      tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }, { label: 'Bayar', ikon: 'check', kelas: 'hijau grow', aksi: bayar }],
      saatBuka: function (b, api) {
        pasangRp(b);
        b.addEventListener('input', function (e) { if (e.target.name === 'diskon') st.diskon = Math.min(t.subtotal, angka(e.target.value)); hitung(b, api); });
        b.addEventListener('click', function (e) {
          var x = e.target.closest('[data-mode]'); if (x) { st.mode = x.getAttribute('data-mode'); hitung(b, api); return; }
          x = e.target.closest('[data-m]'); if (x) { st.m = metode[+x.getAttribute('data-m')]; $$('[data-m]', b).forEach(function (y) { y.classList.toggle('aktif', y === x); }); hitung(b, api); return; }
          x = e.target.closest('[data-uang]'); if (x) { $('[name=diterima]', b).value = (+x.getAttribute('data-uang')).toLocaleString('id-ID'); hitung(b, api); return; }
          x = e.target.closest('[data-salin]'); if (x) { var v = x.getAttribute('data-salin'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { UI.toast('Nomor disalin.'); }, function () { W.prompt('Salin nomor ini:', v); }); return; }
          if (e.target.closest('#kbLama')) { api.tutup(); lembarBayar(lama[0], semua); return; }
          if (e.target.closest('#kbUnggah')) unggah(b);
        });
        hitung(b, api);
      }
    });
    function sisaKini() { return Math.max(0, t.subtotal - st.diskon - (t.dibayar || 0)); }
    function nominalKini(b) { var sisa = sisaKini(); return t.bertahap && st.mode === 'dp' ? angka($('[name=nominal]', b).value) : sisa; }
    function hitung(b, api) {
      var sisa = sisaKini(), n = nominalKini(b), tunai = st.m.jenis === 'Tunai', dt = angka($('[name=diterima]', b).value);
      $('#kbSisa', b).textContent = rp(sisa);
      if (t.bertahap) { $$('[data-mode]', b).forEach(function (x) { x.classList.toggle('aktif', x.getAttribute('data-mode') === st.mode); }); $('#kbLunasN', b).textContent = rp(sisa); $('#kbNom', b).style.display = st.mode === 'dp' ? '' : 'none'; }
      $('#kbTunai', b).style.display = tunai ? '' : 'none'; $('#kbBukti', b).style.display = tunai ? 'none' : ''; $('#kbInfo', b).innerHTML = tunai ? '' : infoMetode(st.m);
      if (tunai) {
        $('#kbCepat', b).innerHTML = n ? pecahan(n).map(function (p, i) { return '<button type="button" class="chip' + (dt === p ? ' aktif' : '') + '" data-uang="' + p + '">' + (i ? esc(rp(p)) : 'Uang pas') + '</button>'; }).join('') : '';
        var k = $('#kbKembali', b); k.className = 'kembali' + (dt && dt < n ? ' kurang' : ''); k.innerHTML = !dt || dt === n ? '' : dt < n ? 'Kurang <b>' + esc(rp(n - dt)) + '</b>' : 'Kembalian <b>' + esc(rp(dt - n)) + '</b>';
      }
      var tb = api.tombol(1); tb.lastChild.textContent = (t.bertahap && st.mode === 'dp' ? (mulaiDP ? 'Terima DP ' : 'Terima ') : 'Bayar ') + rp(n); tb.disabled = !n || n > sisa || (tunai && dt > 0 && dt < n);
    }
    function bayar(api, btn) {
      var b = api.body, d = { tagihan_id: t.id, metode: st.m.nama, bukti: st.bukti, nominal: nominalKini(b), dibayar_sebelum: t.dibayar || 0, app_url: location.origin + location.pathname };
      if (bisaDiskon) d.diskon = st.diskon;
      if (st.m.jenis === 'Tunai') d.diterima = angka($('[name=diterima]', b).value);
      btn.classList.add('memuat');
      T('kasir.bayar', d, { sesudah: [['kasir.list', {}]] }).then(function (r) {
        api.tutup(); r.kwitansi.id = r.id; r.kwitansi.wa = r.wa;
        W.tampilKwitansi(r.kwitansi, true);                              // kwitansi dari respons yang sama: tidak ada panggilan kedua
        if (Router.saatIni.id === 'kasir') Router.muatUlang();
        if (W.Shell && Shell._cekKasir) Shell._cekKasir();
      }, function (er) {
        btn.classList.remove('memuat');
        // koneksi sempat putus: bila ternyata sudah tercatat, tampilkan kwitansinya (tidak pernah tercatat dua kali)
        if (st.putus && /baru saja tercatat|sudah lunas/.test(er.message)) {
          Q('kasir.list', {}, { paksa: true }).then(function (x) { var y = x.items.filter(function (z) { return z.id === t.id; })[0]; api.tutup(); Router.muatUlang(); if (y && y.bayar.length) W.bukaKwitansi(y.bayar[y.bayar.length - 1].id); }).catch(UI.galat);
          return;
        }
        if (er.code === 'JARINGAN') { st.putus = true; UI.toast('Koneksi terputus. Tekan Bayar lagi: pembayaran tidak akan tercatat dua kali.', 'galat'); return; }
        if (er.fields) M.tampilGalat(b, er.fields); UI.galat(er);
      });
    }
    function unggah(b) {
      M.pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (fs) {
        if (!fs[0]) return; $('#kbNamaB', b).textContent = 'Mengunggah…';
        return M.kompres(fs[0], { maks: 1600, batasKB: 700 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'bukti', ref_id: '', nama: 'bukti_' + F.hariIni() + '_' + k.nama, mime: k.mime, data: k.data }, { tanpaSegar: true }); })
          .then(function (r) { st.bukti = r.id; $('#kbNamaB', b).textContent = r.nama; });
      }).catch(function (e) { $('#kbNamaB', b).textContent = 'Gagal mengunggah'; UI.galat(e); });
    }
    return s;
  }
  function formTagihan(t) {
    t = t || {}; var baru = !t.id, tMap = {}; master().tindakan.forEach(function (x) { tMap[x.id] = x; });
    var tetap = (t.rincian || []).filter(function (r) { return !tMap[r.id]; });      // obat dari resep & item lama: tidak ikut hilang saat tagihan diubah
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien *</label><div id="ftP"></div></div>' +
      '<div class="form-grid dua"><div class="field"><label>Dokter</label><select class="in" name="dokter_id">' + X.opsiDokter(t.dokter_id || '', '—') + '</select></div><div class="field"><label>Diskon</label>' + inRp('diskon', t.diskon) + '</div></div>' +
      '<div class="field" data-f="rincian"><div id="ftT"></div></div>' + (tetap.length ? '<div class="field"><span class="lbl">Obat & item lain (ikut ditagih)</span>' + rincianHtml(tetap) + '</div>' : '') +
      '<div class="field"><label>Catatan</label><input class="in" name="catatan" value="' + esc(t.catatan || '') + '"></div></form>';
    UI.sheet({
      judul: baru ? 'Tagihan Baru' : 'Ubah Tagihan', lebar: true, isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan & lanjut bayar', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        var rin = JSON.parse(f.rincian_tindakan || '[]').map(function (r) { return { id: r.id, nama: (tMap[r.id] || {}).nama || r.id, harga: r.harga, qty: 1 }; }).concat(tetap);
        var data = { id: t.id || '', pasien_id: f.pasien_id, dokter_id: f.dokter_id, diskon: angka(f.diskon), catatan: f.catatan, rincian: rin, jadwal_id: t.jadwal_id || '' };
        UI.kirim(btn, api.body, function () { return T('kasir.simpan', { data: data }, { sesudah: [['kasir.list', {}]] }); }).then(function (r) {
          api.tutup(); if (Router.saatIni.id === 'kasir') Router.muatUlang();
          return Q('kasir.list', {}).then(function (d) { var x = d.items.filter(function (y) { return y.id === r.id; })[0]; if (x) lembarBayar(x, d.items); });
        }).catch(function () { });
      } }],
      saatBuka: function (b) {
        pasangRp(b);
        Komp.pilihPasien($('#ftP', b), t.pasien_id ? { id: t.pasien_id, nama: t.pasien, no_rm: t.no_rm || '' } : null);
        Komp.tindakan($('#ftT', b), (t.rincian || []).map(function (r) { return r.id; }).filter(function (i) { return tMap[i]; }), t.rincian);
      }
    });
  }
  function detailTagihan(t, semua) {
    var aktif = terbuka(t);
    var s = UI.sheet({
      judul: 'Tagihan ' + t.pasien, isi: '<div class="tumpuk"><div class="baris antara wrap"><span class="mono muted">' + esc(t.id) + '</span>' + labelStatus(t) + '</div>' +
        '<div class="muted kecil">' + esc([F.tgl(t.tanggal), t.jenis, t.dokter].filter(Boolean).join(' · ')) + '</div>' + rincianHtml(t.rincian) +
        '<div class="list-sederhana">' + (t.diskon ? '<div><span class="grow muted">Subtotal</span><span class="num">' + esc(rp(t.subtotal)) + '</span></div><div><span class="grow muted">Diskon</span><span class="num">− ' + esc(rp(t.diskon)) + '</span></div>' : '') +
        '<div><b class="grow">Total</b><b class="num">' + esc(rp(t.total)) + '</b></div><div><span class="grow muted">Sudah dibayar</span><span class="num">' + esc(rp(t.dibayar)) + '</span></div><div><b class="grow">Sisa</b><b class="num" style="color:' + (t.sisa ? 'var(--expense)' : 'var(--positive)') + '">' + esc(rp(t.sisa)) + '</b></div></div>' +
        (t.bayar.length ? '<div class="lbl">Pembayaran & kwitansi</div><div class="list-sederhana">' + t.bayar.map(function (b) { return '<div><div class="grow"><b class="num">' + esc(rp(b.nominal)) + '</b> ' + (b.jenis === 'DP' || b.jenis === 'Pelunasan' ? '<span class="badge biru">' + esc(b.jenis) + '</span>' : '') + ' <span class="muted kecil">' + esc(b.metode) + ' · ' + esc(F.tgl(b.tanggal)) + '</span><div class="mono muted kecil">' + esc(b.no_kwitansi) + '</div></div>' + (b.bukti ? '<button class="ib kecil" data-bukti="' + esc(b.bukti) + '" aria-label="Lihat bukti">' + ik('image', 'k') + '</button>' : '') + '<button class="btn ghost kecil" data-kw="' + esc(b.id) + '">' + ik('receipt', 'k') + 'Kwitansi</button></div>'; }).join('') + '</div>' : '') +
        (t.catatan ? '<div class="muted kecil">' + esc(t.catatan) + '</div>' : '') + '</div>',
      tombol: aktif ? [].concat(!t.dibayar ? [{ label: 'Batalkan', kelas: 'ghost', aksi: function (api) { api.tutup(); batalTagihan(t); } }] : [], t.jenis !== 'DP Paket' && t.jenis !== 'Pelunasan' ? [{ label: 'Ubah', kelas: 'ghost', ikon: 'pencil', aksi: function (api) { api.tutup(); formTagihan(t); } }] : [], [{ label: t.dibayar ? 'Lunasi' : 'Bayar', ikon: 'banknote', kelas: 'hijau', aksi: function (api) { api.tutup(); lembarBayar(t, semua); } }]) : null
    });
    s.body.addEventListener('click', function (e) { var k = e.target.closest('[data-kw]'); if (k) W.bukaKwitansi(k.getAttribute('data-kw')); var b = e.target.closest('[data-bukti]'); if (b) X.lihatBerkas(b.getAttribute('data-bukti'), 'Bukti pembayaran'); });
  }
  function batalTagihan(t) {
    UI.sheet({
      judul: 'Batalkan tagihan', isi: '<form class="tumpuk" onsubmit="return false"><p style="margin:0">Tagihan <b>' + esc(t.pasien) + '</b> sebesar <b>' + esc(rp(t.total)) + '</b> akan dibatalkan. Riwayat tetap tersimpan.</p><div class="field"><label>Alasan *</label><input class="in" name="alasan" autofocus placeholder="mis. Salah input, pasien batal tindakan"></div></form>',
      tombol: [{ label: 'Kembali', kelas: 'ghost', aksi: 'tutup' }, { label: 'Batalkan tagihan', kelas: 'bahaya', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('kasir.batal', { id: t.id, alasan: f.alasan }); }).then(function () { api.tutup(); UI.toast('Tagihan dibatalkan.'); Router.muatUlang(); }).catch(function () { }); } }]
    });
  }
  Router.daftar('kasir', {
    judul: 'Kasir',
    muat: function () { return [['kasir.list', {}], ['metode.list', {}]]; },
    render: function (ctx) {
      var h = stKasir(); if (ctx.q.tab) { h.status = ctx.q.tab; h.q = ''; }
      return Q('kasir.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas, semua = d.items, FILTER = { aktif: terbuka, pelunasan: tungguLunas, Lunas: function (t) { return t.status === 'Lunas'; }, Batal: function (t) { return t.status === 'Batal'; }, '': function () { return true; } };
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Kasir</div><div class="sub">' + esc(F.hariPanjang(F.hariIni())) + '</div></div><button class="btn kecil" id="kBaru">' + ik('plus') + 'Tagihan Baru</button></div>' +
          '<div class="tumpuk">' +
          (d.warisan && d.warisan.paket ? '<div class="banner kuning">' + ik('info') + '<span>Ada <b>' + d.warisan.paket + ' paket cicilan lama</b> yang belum selesai, sisa <b>' + esc(rp(d.warisan.nominal)) + '</b>. Modul Cicilan sudah tidak dipakai; ubah sisanya menjadi tagihan pelunasan supaya bisa dibayar di sini.</span><button class="btn kecil" id="kAlih">Ubah jadi pelunasan</button></div>' : '') +
          (!d.ada_dp && peran() === 'owner' ? '<div class="banner biru">' + ik('info') + '<span>Belum ada perawatan bertanda <b>Perlu DP</b>, jadi semua tagihan dibayar penuh. Tandai di Master Data bila ada yang memakai DP.</span><a class="btn ghost kecil" href="#/master">Buka Master Data</a></div>' : '') +
          '<section class="kartu ' + (d.menunggu.length ? 'sorot' : '') + '"><div class="kartu-head"><h2>Menunggu dibayar sekarang</h2><span class="badge ' + (d.menunggu.length ? 'kuning' : '') + '">' + d.menunggu.length + ' pasien</span></div>' + (d.menunggu.length ? '<div class="antrean-mini">' + d.menunggu.map(function (m, i) {
            return '<div class="kasir-baris"><span class="no-ant" style="width:auto;padding:0 10px">' + esc(m.jam) + '</span><div class="grow" style="min-width:0"><div class="tebal" style="font-size:15px">' + esc(m.pasien) + '</div><div class="muted kecil">' + esc(m.dokter) + (m.perlu_dp ? ' · <b>bisa DP</b>' : '') + (m.sisa_lama ? ' · sisa pelunasan lama ' + esc(rp(m.sisa_lama)) : '') + '</div></div>' +
              (m.tagihan_id ? '<button class="btn hijau" data-bayar="' + esc(m.tagihan_id) + '">' + ik('banknote') + 'Bayar ' + esc(rp(m.total)) + '</button>' : '<button class="btn" data-buat="' + i + '">' + ik('plus') + 'Buat tagihan</button>') + '</div>';
          }).join('') + '</div>' : '<div class="muted">Tidak ada pasien yang menunggu. Pasien muncul di sini begitu dokter menyimpan rekam medis.</div>') + '</section>' +
          '<section class="kartu"><div class="stats">' + stat('wallet', F.rpK(r.masuk_hari_ini), 'Masuk hari ini · ' + r.transaksi_hari_ini + ' transaksi') + stat('receipt', r.belum, 'Tagihan belum lunas', r.belum > 0) + stat('hand-coins', r.pelunasan, 'Menunggu pelunasan', r.pelunasan > 0) + stat('banknote', F.rpK(r.piutang), 'Total belum dibayar') + '</div></section>' +
          '<section class="kartu rapat"><div style="padding:16px 16px 8px" class="tumpuk s"><label class="cari-pil">' + ik('search') + '<input id="kCari" type="search" autocomplete="off" data-cari placeholder="Nama pasien, No. RM, tindakan…" value="' + esc(h.q) + '"></label><div id="kFilter"></div></div><div id="kIsi"></div></section></div>';
        function gambar(tambahan) {
          var q = h.q.toLowerCase(), items = semua.concat(tambahan || []).filter(function (t) { return !q || (t.pasien + ' ' + t.no_rm + ' ' + t.id + ' ' + t.rincian.map(function (x) { return x.nama; }).join(' ') + ' ' + t.bayar.map(function (x) { return x.no_kwitansi; }).join(' ')).toLowerCase().indexOf(q) >= 0; });
          var n = function (k) { return items.filter(FILTER[k]).length; }, tampil = items.filter(FILTER[h.status] || FILTER['']).slice(0, 100);
          $('#kFilter', ctx.el).innerHTML = chips([['aktif', 'Belum lunas', n('aktif')], ['pelunasan', 'Menunggu pelunasan', n('pelunasan')], ['Lunas', 'Lunas'], ['Batal', 'Batal'], ['', 'Semua']], h.status, 'data-st');
          $('#kIsi', ctx.el).innerHTML = tampil.length ? '<div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>Tanggal</th><th>Pasien</th><th>Rincian</th><th style="text-align:right">Total</th><th style="text-align:right">Sisa</th><th>Status</th><th></th></tr></thead><tbody>' + tampil.map(function (t) {
            return '<tr class="klik" data-detail="' + esc(t.id) + '"><td data-l="Tanggal" class="num" style="white-space:nowrap">' + esc(F.tglPendek(t.tanggal)) + '</td><td data-l="Pasien"><b>' + esc(t.pasien) + '</b> <span class="muted kecil mono">' + esc(t.no_rm) + '</span></td><td data-l="Rincian"><div class="trunc" style="max-width:260px">' + esc(t.rincian.map(function (x) { return x.nama; }).join(', ')) + '</div></td>' +
              '<td data-l="Total" class="num" style="text-align:right">' + esc(rp(t.total)) + '</td><td data-l="Sisa" class="num" style="text-align:right">' + (t.sisa ? esc(rp(t.sisa)) : '–') + '</td><td data-l="Status">' + labelStatus(t) + '</td><td style="text-align:right;white-space:nowrap">' + (terbuka(t) ? '<button class="btn hijau kecil" data-bayar="' + esc(t.id) + '">' + (t.dibayar ? 'Lunasi' : 'Bayar') + '</button>' : (t.bayar.length ? '<button class="btn ghost kecil" data-kw="' + esc(t.bayar[t.bayar.length - 1].id) + '">' + ik('receipt', 'k') + 'Kwitansi</button>' : '')) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : X.kosong('receipt', h.q ? 'Tidak ada tagihan yang cocok.' : h.status === 'aktif' ? 'Semua tagihan sudah lunas.' : h.status === 'pelunasan' ? 'Tidak ada pasien yang menunggu pelunasan.' : 'Tidak ada tagihan.');
        }
        var arsip = [];
        gambar();
        var cari = function (id) { return semua.concat(arsip).filter(function (t) { return t.id === id; })[0]; };
        // daftar sudah di peramban → hasil muncul saat diketik; arsip lama (di luar 200 terakhir) menyusul dari server
        var cariArsip = M.debounce(function (v) { if (v.length < 3 || d.total <= semua.length) return; Q('kasir.list', { q: v }).then(function (x) { if (h.q !== v || ctx.basi()) return; var ada = {}; semua.forEach(function (t) { ada[t.id] = 1; }); arsip = x.items.filter(function (t) { return !ada[t.id]; }); if (arsip.length) gambar(arsip); }).catch(function () { }); }, 350);
        ctx.on('input', '#kCari', function (e, i) { h.q = i.value.trim(); arsip = []; gambar(); cariArsip(h.q); });
        ctx.on('click', '[data-st]', function (e, b) { h.status = b.getAttribute('data-st'); gambar(arsip); });
        ctx.on('click', '#kBaru', function () { formTagihan(); });
        ctx.on('click', '[data-buat]', function (e, b) { var m = d.menunggu[+b.getAttribute('data-buat')]; formTagihan({ pasien_id: m.pasien_id, pasien: m.pasien, jadwal_id: m.jadwal_id }); });
        ctx.on('click', '#kAlih', function () {
          UI.konfirmasi({ judul: 'Ubah sisa cicilan jadi pelunasan?', pesan: '<b>' + d.warisan.paket + ' paket</b> dengan total sisa <b>' + esc(rp(d.warisan.nominal)) + '</b> akan menjadi tagihan pelunasan. Riwayat pembayaran & kwitansi lama tetap tersimpan.', ok: 'Ubah sekarang' }).then(function (y) {
            if (y) T('kasir.alihkanCicilan', {}, { sesudah: [['kasir.list', {}]] }).then(function (x) { UI.toast(x.paket + ' paket diubah menjadi tagihan pelunasan.'); h.status = 'pelunasan'; Router.muatUlang(); }).catch(UI.galat);
          });
        });
        ctx.on('click', '[data-kw]', function (e, b) { e.stopPropagation(); W.bukaKwitansi(b.getAttribute('data-kw')); });
        ctx.on('click', '[data-bayar]', function (e, b) { e.stopPropagation(); var t = cari(b.getAttribute('data-bayar')); if (t) lembarBayar(t, semua); });
        ctx.on('click', '[data-detail]', function (e, tr) { if (e.target.closest('button')) return; var t = cari(tr.getAttribute('data-detail')); if (t) detailTagihan(t, semua); });
        ctx.nanti(function () { var i = $('#kCari', ctx.el); if (ctx.diam && i && h.q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
      });
    }
  });

  /* =====================================================================
   * PENGINGAT WHATSAPP (F7)
   * ===================================================================== */
  /* v1.4.0: formulir template WA kustom; denganAI = langsung buka bagian "Buat dengan AI" */
  function formTemplateWA(t, d, denganAI) {
    var baru = !t.id;
    var aiHtml = d.ai ? '<details class="kartu ai-tpl" style="box-shadow:none;border:1px dashed var(--border)"' + (denganAI ? ' open' : '') + '><summary class="tebal" style="cursor:pointer">' + ik('sparkles', 'k') + ' Buat dengan AI</summary><div class="tumpuk s" style="margin-top:10px">' +
      '<div class="field"><label>Tujuan pesan</label><textarea class="in" id="aiTujuan" rows="2" placeholder="mis. Ucapan selamat ulang tahun + promo scaling diskon 20% bulan ini"></textarea></div>' +
      '<div class="baris wrap"><select class="in" id="aiNada" style="width:auto">' + ['ramah dan sopan', 'resmi', 'santai dan hangat', 'singkat dan jelas'].map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select><button type="button" class="btn kecil" id="aiBuat">' + ik('sparkles', 'k') + 'Buatkan</button></div>' +
      '<div class="muted kecil">Hasil AI hanya mengisi kolom di bawah. Periksa lalu tekan Simpan.</div></div></details>' : '';
    UI.sheet({
      judul: baru ? 'Template WhatsApp Baru' : 'Ubah Template', isi: '<form class="tumpuk" onsubmit="return false">' + aiHtml +
        '<div class="field" data-f="nama"><label>Nama template *</label><input class="in" name="nama" maxlength="60" placeholder="mis. Ucapan ulang tahun"></div>' +
        '<div class="field" data-f="isi"><label>Isi pesan *</label><textarea class="in" name="isi" rows="7" maxlength="1000" placeholder="Halo {nama}, ..."></textarea><div class="bantu">Variabel: <span class="mono">{nama}</span> (nama depan pasien), <span class="mono">{nama_klinik}</span>.</div></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        UI.kirim(btn, api.body, function () { return T('wa.templateSimpan', { id: t.id || '', nama: f.nama, isi: f.isi }); }).then(function () { api.tutup(); UI.toast('Template tersimpan.'); Router.muatUlang(); }).catch(function () { });
      } }],
      saatBuka: function (b) {
        M.isiForm(b, { nama: t.nama || '', isi: t.isi || '' });
        var tb = $('#aiBuat', b); if (!tb) return;
        if (denganAI) setTimeout(function () { var x = $('#aiTujuan', b); if (x) x.focus(); }, 60);
        tb.onclick = function () {
          var tujuan = $('#aiTujuan', b).value.trim(); if (tujuan.length < 5) { UI.toast('Tulis dulu tujuan pesannya.', 'galat'); return; }
          UI.kirim(tb, null, function () { return API.panggil('ai.templateWA', { tujuan: tujuan, nada: $('#aiNada', b).value }, { batasMs: 90000 }); }).then(function (r) {
            var n = $('[name=nama]', b), i = $('[name=isi]', b);
            if (!n.value.trim()) n.value = r.nama; i.value = r.isi;
            [n, i].forEach(function (el) { el.classList.add('ai-terisi'); setTimeout(function () { el.classList.remove('ai-terisi'); }, 4000); });
            UI.toast('Template dibuat AI (' + r.penyedia + '). Periksa lalu simpan.');
          }).catch(function () { });
        };
      }
    });
  }
  Router.daftar('wa', {
    judul: 'WhatsApp',
    muat: function () { return [['wa.data', {}]]; },
    render: function (ctx) {
      var h = W.HST.wa = W.HST.wa || { tab: 'antrean', pilih: {} };
      return Q('wa.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var oto = d.mode === 'otomatis', siap = d.antrean.filter(function (k) { return !k.status && !k.optout && k.wa; });
        var tabs = [['antrean', 'Antrean', d.antrean.length], ['template', 'Template'], ['riwayat', 'Riwayat'], ['optout', 'Opt-out', d.optout.length]];
        var isi = '';
        if (h.tab === 'antrean') {
          isi = (d.antrean.length ? '<div class="tumpuk s">' + (oto ? '<div class="baris antara wrap"><label class="baris"><input type="checkbox" id="waSemua"> Pilih semua yang siap (' + siap.length + ')</label><button class="btn kecil" id="waAntre">' + ik('send', 'k') + 'Kirim otomatis</button></div>' : '') +
            d.antrean.map(function (k) {
              var bisa = !k.status && !k.optout && k.wa;
              return '<article class="kartu"><div class="baris antara wrap"><div class="baris" style="min-width:0">' + (oto && bisa ? '<input type="checkbox" data-pilih="' + esc(k.kunci) + '"' + (h.pilih[k.kunci] ? ' checked' : '') + '>' : '') + M.avatar('', k.pasien, 'k') + '<div style="min-width:0"><b>' + esc(k.pasien) + '</b><div class="muted kecil">' + esc(k.wa ? F.wa(k.wa) : 'Nomor WA kosong') + '</div></div></div>' +
                '<div class="baris wrap"><span class="badge biru">' + esc(k.label) + '</span><span class="muted kecil">' + esc(F.tgl(k.tanggal)) + '</span></div></div>' +
                '<div class="wa-gelembung">' + esc(k.pesan) + '</div>' +
                '<div class="baris" style="justify-content:flex-end;margin-top:8px">' + (k.optout ? '<span class="badge lama">' + ik('bell-off', 'k') + 'Opt-out</span>' : k.status ? '<span class="badge hijau">' + ik('check', 'k') + esc(k.status) + '</span>' : !k.wa ? '<span class="badge merah">Tanpa nomor</span>' : '') +
                (bisa && !oto ? '<button class="btn hijau kecil" data-kirim="' + esc(k.kunci) + '">' + ik('message-circle', 'k') + 'Kirim via WhatsApp</button>' : '') + '</div></article>';
            }).join('') + '</div>'
            : '<div class="kartu">' + X.kosong('message-circle', 'Tidak ada pengingat yang perlu dikirim hari ini. Pengingat H-1 jadwal, kontrol rutin, dan sisa pelunasan muncul otomatis di sini.') + '</div>');
        } else if (h.tab === 'template') {
          var kustom = d.kustom || [];
          isi = '<div class="tumpuk s"><div class="banner biru">' + ik('info') + '<span>Variabel: ' + d.variabel.map(function (v) { return '<span class="mono">' + esc(v) + '</span>'; }).join(' ') + '</span></div>' +
            // v1.4.0: template kustom (tambah / ubah / hapus, bisa dibuat dengan AI)
            '<section class="kartu tumpuk s"><div class="kartu-head"><h2>Template kustom</h2><div class="baris wrap">' + (d.ai ? '<button class="btn ghost kecil" data-tpl-ai>' + ik('sparkles', 'k') + 'Buat dengan AI</button>' : '') + '<button class="btn kecil" data-tpl-baru>' + ik('plus', 'k') + 'Tambah template</button></div></div>' +
            (kustom.length ? kustom.map(function (t) {
              return '<article class="kartu" style="box-shadow:none;border:1px solid var(--border)"><div class="baris antara wrap"><b>' + esc(t.nama) + '</b><div class="baris"><button class="btn teks kecil" data-tpl-hapus="' + esc(t.id) + '" style="color:var(--danger)">' + ik('trash-2', 'k') + 'Hapus</button><button class="btn ghost kecil" data-tpl-ubah="' + esc(t.id) + '">' + ik('pencil', 'k') + 'Ubah</button></div></div><div class="wa-gelembung" style="margin-top:8px">' + esc(t.isi) + '</div></article>';
            }).join('') : '<div class="muted kecil">Belum ada template kustom. Buat sendiri atau minta AI membuatkan, lalu pakai lewat tombol <b>Pesan bebas</b>.' + (d.ai ? '' : ' Tombol "Buat dengan AI" muncul setelah penyedia AI diaktifkan di menu Integrasi → AI.') + '</div>') + '</section>' +
            d.template.map(function (t) {
            return '<section class="kartu"><div class="kartu-head"><h2>' + esc(t.label) + '</h2></div><textarea class="in" rows="4" data-tpl="' + esc(t.id) + '">' + esc(t.isi) + '</textarea><div class="baris" style="justify-content:flex-end;margin-top:8px"><button class="btn ghost kecil" data-simpan-tpl="' + esc(t.id) + '">' + ik('check', 'k') + 'Simpan</button></div></section>';
          }).join('') + '</div>';
        } else if (h.tab === 'riwayat') {
          isi = '<section class="kartu rapat">' + (d.log.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Waktu</th><th>Pasien</th><th>Jenis</th><th>Mode</th><th>Status</th><th>Oleh</th></tr></thead><tbody>' + d.log.map(function (l) {
            return '<tr title="' + esc(l.pesan) + '"><td class="num" style="white-space:nowrap">' + esc(String(l.waktu).slice(0, 16)) + '</td><td>' + esc(l.pasien) + '</td><td>' + esc(l.jenis) + '</td><td>' + esc(l.mode) + '</td><td>' + badge(l.status) + '</td><td class="muted">' + esc(l.oleh || '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : X.kosong('history', 'Belum ada pesan terkirim.')) + '</section>';
        } else {
          isi = '<section class="kartu"><div class="kartu-head"><h2>Pasien yang tidak mau menerima WA</h2><button class="btn ghost kecil" id="waTambahOpt">' + ik('plus', 'k') + 'Tambah</button></div>' + (d.optout.length ? '<div class="list-sederhana">' + d.optout.map(function (p) { return '<div>' + M.avatar('', p.nama, 'k') + '<div class="grow"><b>' + esc(p.nama) + '</b><div class="muted kecil mono">' + esc(p.no_rm) + '</div></div><button class="btn ghost kecil" data-optin="' + esc(p.id) + '">Aktifkan lagi</button></div>'; }).join('') + '</div>' : X.kosong('bell-off', 'Tidak ada pasien opt-out.')) + '</section>';
        }
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">WhatsApp</div><div class="sub">' + (oto ? 'Mode otomatis (Fonnte) · dikirim bertahap tiap menit' : 'Mode semi-otomatis · tombol membuka WhatsApp dengan pesan siap kirim') + '</div></div>' +
          '<div class="baris wrap"><button class="btn ghost kecil" id="waBebas">' + ik('pencil', 'k') + 'Pesan bebas</button>' + (peran() === 'owner' ? '<div class="seg" id="waMode"><button data-mode="semi" class="' + (oto ? '' : 'aktif') + '">Semi-otomatis</button><button data-mode="otomatis" class="' + (oto ? 'aktif' : '') + '">Otomatis</button></div>' : '') + '</div></div>' +
          (oto && !d.token_ada && !d.demo ? '<div class="banner kuning" style="margin-bottom:12px">' + ik('key-round') + '<span>Token Fonnte belum disimpan. Jalankan <span class="mono">simpanTokenFonnte()</span> di editor Apps Script (token disimpan di Script Properties), atau kembali ke mode semi-otomatis.</span></div>' : '') +
          (oto && d.demo ? '<div class="banner biru" style="margin-bottom:12px">' + ik('info') + '<span>Mode Demo: pesan otomatis hanya dicatat, tidak benar-benar dikirim.</span></div>' : '') +
          '<div class="tumpuk">' + chips(tabs, h.tab, 'data-tab') + isi + '</div>';
        var cariK = function (k) { return d.antrean.filter(function (x) { return x.kunci === k; })[0]; };
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '[data-mode]', function (e, b) { var m = b.getAttribute('data-mode'); if (m === d.mode) return; T('wa.mode', { mode: m }).then(function () { UI.toast('Mode WhatsApp: ' + (m === 'otomatis' ? 'otomatis' : 'semi-otomatis') + '.'); Router.muatUlang(); }).catch(UI.galat); });
        ctx.on('click', '[data-kirim]', function (e, b) {
          var k = cariK(b.getAttribute('data-kirim')), w = W.open('about:blank', '_blank');
          b.classList.add('memuat');
          T('wa.catat', { pasien_id: k.pasien_id, jenis: k.jenis, pesan: k.pesan, kunci: k.kunci }).then(function (r) { if (w) w.location.href = r.url; else location.href = r.url; Router.muatUlang(); }).catch(function (er) { if (w) w.close(); b.classList.remove('memuat'); UI.galat(er); });
        });
        ctx.on('change', '[data-pilih]', function (e, c) { if (c.checked) h.pilih[c.getAttribute('data-pilih')] = 1; else delete h.pilih[c.getAttribute('data-pilih')]; });
        ctx.on('change', '#waSemua', function (e, c) { $$('[data-pilih]', ctx.el).forEach(function (x) { x.checked = c.checked; if (c.checked) h.pilih[x.getAttribute('data-pilih')] = 1; else delete h.pilih[x.getAttribute('data-pilih')]; }); });
        ctx.on('click', '#waAntre', function (e, b) {
          var kunci = Object.keys(h.pilih).filter(cariK); if (!kunci.length) { UI.toast('Pilih pesan yang akan dikirim.', 'info'); return; }
          UI.kirim(b, null, function () { return T('wa.antre', { kunci: kunci }); }).then(function (r) { h.pilih = {}; UI.toast(r.masuk + ' pesan masuk antrean' + (r.dilewati ? ', ' + r.dilewati + ' dilewati' : '') + '.'); Router.muatUlang(); }).catch(function () { });
        });
        ctx.on('click', '[data-simpan-tpl]', function (e, b) { var id = b.getAttribute('data-simpan-tpl'), t = $('[data-tpl="' + id + '"]', ctx.el); UI.kirim(b, null, function () { return T('wa.template', { id: id, isi: t.value }); }).then(function () { UI.toast('Template tersimpan.'); }).catch(function () { }); });
        var cariTpl = function (id) { return (d.kustom || []).filter(function (t) { return t.id === id; })[0]; };
        ctx.on('click', '[data-tpl-baru]', function () { formTemplateWA({}, d, false); });
        ctx.on('click', '[data-tpl-ai]', function () { formTemplateWA({}, d, true); });
        ctx.on('click', '[data-tpl-ubah]', function (e, b) { formTemplateWA(cariTpl(b.getAttribute('data-tpl-ubah')) || {}, d, false); });
        ctx.on('click', '[data-tpl-hapus]', function (e, b) {
          var t = cariTpl(b.getAttribute('data-tpl-hapus')); if (!t) return;
          UI.konfirmasi({ judul: 'Hapus template "' + esc(t.nama) + '"?', pesan: 'Template kustom ini dihapus permanen.', ok: 'Hapus', bahaya: true }).then(function (y) {
            if (y) T('wa.templateHapus', { id: t.id }).then(function () { UI.toast('Template dihapus.'); Router.muatUlang(); }).catch(UI.galat);
          });
        });
        ctx.on('click', '[data-optin]', function (e, b) { T('wa.optout', { pasien_id: b.getAttribute('data-optin'), optout: false }).then(function () { UI.toast('Pasien menerima WA lagi.'); Router.muatUlang(); }).catch(UI.galat); });
        ctx.on('click', '#waTambahOpt', function () {
          UI.sheet({ judul: 'Tandai opt-out', isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien</label><div id="woP"></div></div></form>', saatBuka: function (b) { Komp.pilihPasien($('#woP', b)); },
            tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('wa.optout', { pasien_id: f.pasien_id, optout: true }); }).then(function () { api.tutup(); Router.muatUlang(); }).catch(function () { }); } }] });
        });
        ctx.on('click', '#waBebas', function () {
          var kt = d.kustom || [];
          UI.sheet({ judul: 'Pesan WhatsApp bebas', isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien</label><div id="wbP"></div></div>' +
            (kt.length ? '<div class="field"><label>Pakai template</label><select class="in" id="wbTpl"><option value="">— Tulis sendiri —</option>' + kt.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.nama) + '</option>'; }).join('') + '</select><div class="bantu">{nama} dan {nama_klinik} diisi otomatis saat dikirim.</div></div>' : '') +
            '<div class="field"><label>Pesan</label><textarea class="in" name="pesan" rows="5" placeholder="Halo, ..."></textarea></div></form>',
            saatBuka: function (b) { Komp.pilihPasien($('#wbP', b)); var s = $('#wbTpl', b); if (s) s.onchange = function () { var t = kt.filter(function (x) { return x.id === s.value; })[0]; if (t) $('[name=pesan]', b).value = t.isi; }; },
            tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Buka WhatsApp', ikon: 'message-circle', kelas: 'hijau', aksi: function (api, btn) { var f = M.ambilForm(api.body), w = W.open('about:blank', '_blank'); UI.kirim(btn, api.body, function () { return T('wa.catat', { pasien_id: f.pasien_id, jenis: 'bebas', pesan: f.pesan }); }).then(function (r) { api.tutup(); if (w) w.location.href = r.url; else location.href = r.url; }).catch(function () { if (w) w.close(); }); } }] });
        });
      });
    }
  });

  /* =====================================================================
   * INVENTARIS (F8)
   * ===================================================================== */
  function stInv() { var h = W.HST.inventaris = W.HST.inventaris || {}; if (h.q == null) h.q = ''; if (h.filter == null) h.filter = ''; if (!h.tab) h.tab = 'obat'; return h; }
  function bolehResep() { return peran() !== 'bendahara'; }
  function formBarang(b, obatBaru) {
    b = b || {}; var baru = !b.id, kat = lain('kategori_inventaris', ['Bahan habis pakai', 'Obat', 'Alat']), pilih = b.kategori || (obatBaru ? 'Obat' : '');
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Nama ' + (obatBaru ? 'obat' : 'barang') + ' *</label><input class="in" name="nama" autofocus placeholder="' + (obatBaru ? 'mis. Amoksisilin 500 mg' : '') + '"></div>' +
      '<div class="form-grid dua"><div class="field"><label>Kategori</label><select class="in" name="kategori" id="fbKat">' + X.opsi(kat, pilih, 'Pilih') + '</select></div>' +
      '<div class="field"><label>Satuan</label><input class="in" name="satuan" list="dlSatuan" placeholder="tablet, botol, pcs"><datalist id="dlSatuan">' + lain('satuan', ['pcs', 'box', 'botol', 'tube']).concat(['tablet', 'kapsul', 'strip']).filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></div>' +
      (baru ? '<div class="field"><label>Stok awal</label><input class="in" type="number" min="0" name="stok" value="0"></div>' : '') +
      '<div class="field"><label>Stok minimum</label><input class="in" type="number" min="0" name="stok_min"><div class="bantu">Diberi peringatan bila stok sampai angka ini.</div></div>' +
      '<div class="field"><label>Kedaluwarsa</label><input class="in" type="date" name="kedaluwarsa"></div><div class="field"><label>Supplier</label><input class="in" name="supplier"></div></div>' +
      '<div id="fbObat" class="form-grid dua"><div class="field"><label>Harga jual per satuan</label>' + inRp('harga', b.harga) + '<div class="bantu">Kosong = gratis / termasuk biaya tindakan. Bila diisi, otomatis masuk tagihan saat diresepkan.</div></div><div class="field"><label>Aturan pakai bawaan</label><input class="in" name="aturan_pakai" placeholder="mis. 3 x 1 sesudah makan"><div class="bantu">Terisi sendiri saat dokter memilih obat ini.</div></div></div>' +
      (!baru ? '<label class="baris"><input type="checkbox" name="aktif"> Barang aktif</label><div class="muted kecil">Ubah jumlah stok lewat tombol Stok agar riwayat tercatat.</div>' : '') + '</form>';
    UI.sheet({
      judul: (baru ? 'Tambah ' : 'Ubah ') + (obatBaru || b.obat ? 'Obat' : 'Barang'), isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); f.id = b.id || ''; f.harga = angka(f.harga); if (baru) f.aktif = true; UI.kirim(btn, api.body, function () { return T('inv.simpan', { data: f }, { sesudah: [['inv.list', {}]] }); }).then(function () { api.tutup(); UI.toast('Tersimpan: ' + f.nama); Router.muatUlang(); }).catch(function () { }); } }],
      saatBuka: function (el) {
        pasangRp(el); M.isiForm(el, { nama: b.nama, satuan: b.satuan || (obatBaru ? 'tablet' : 'pcs'), stok_min: b.stok_min, kedaluwarsa: b.kedaluwarsa, supplier: b.supplier, aturan_pakai: b.aturan_pakai, aktif: b.aktif !== false });
        var k = $('#fbKat', el), o = $('#fbObat', el), f = function () { o.style.display = /obat/i.test(k.value) ? '' : 'none'; }; k.onchange = f; f();
      }
    });
  }
  function formMutasi(b, arahAwal) {
    var dokter = peran() === 'dokter', arah = dokter ? 'Keluar' : (arahAwal || 'Masuk');
    var LBL = { Masuk: 'Jumlah masuk', Keluar: 'Jumlah dipakai / keluar', Penyesuaian: 'Stok fisik sebenarnya' };
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="terpilih"><span class="kotak-ik">' + ik('package') + '</span><div class="grow"><b>' + esc(b.nama) + '</b><div class="muted kecil">Stok sekarang ' + b.stok + ' ' + esc(b.satuan) + '</div></div></div>' +
      (dokter ? '' : '<div class="seg" id="fmA">' + ['Masuk', 'Keluar', 'Penyesuaian'].map(function (a) { return '<button type="button" data-a="' + a + '" class="' + (a === arah ? 'aktif' : '') + '">' + a + '</button>'; }).join('') + '</div>') +
      '<input type="hidden" name="arah" value="' + arah + '"><div class="field"><label id="fmL">' + LBL[arah] + '</label><input class="in" type="number" min="0" name="jumlah" autofocus></div>' +
      '<div class="field"><label>Keterangan</label><input class="in" name="keterangan" placeholder="mis. Pembelian dari supplier, pemakaian tindakan, stok opname"></div>' +
      '<div class="field"><label>No. referensi / nota</label><input class="in" name="referensi"></div></form>';
    UI.sheet({
      judul: 'Mutasi Stok', isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('inv.mutasi', { barang_id: b.id, arah: f.arah, jumlah: +f.jumlah, keterangan: f.keterangan, referensi: f.referensi }, { sesudah: [['inv.list', {}]] }); }).then(function (r) { api.tutup(); UI.toast('Stok ' + r.nama + ' sekarang ' + r.stok + '.'); Router.muatUlang(); }).catch(function () { }); } }],
      saatBuka: function (el) { el.addEventListener('click', function (e) { var s = e.target.closest('[data-a]'); if (!s) return; $$('[data-a]', el).forEach(function (x) { x.classList.toggle('aktif', x === s); }); var a = s.getAttribute('data-a'); $('[name=arah]', el).value = a; $('#fmL', el).textContent = LBL[a]; }); }
    });
  }
  function riwayatBarang(id) {
    var s = UI.sheet({ judul: 'Riwayat Stok', lebar: true, isi: '<div class="sk" style="height:240px"></div>' });
    Q('inv.riwayat', { id: id }).then(function (d) {
      var b = d.barang;
      s.body.innerHTML = '<div class="tumpuk"><div class="baris antara"><div><b>' + esc(b.nama) + '</b><div class="muted kecil">' + esc(b.kategori || '') + ' · stok ' + b.stok + ' ' + esc(b.satuan) + '</div></div></div>' +
        (d.mutasi.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Jenis</th><th style="text-align:right">Jumlah</th><th style="text-align:right">Sisa</th><th>Keterangan</th><th>Oleh</th></tr></thead><tbody>' + d.mutasi.map(function (m) {
          var n = Number(m.jumlah) || 0, tanda = m.arah === 'Masuk' ? '+' : m.arah === 'Keluar' ? '−' : (n >= 0 ? '+' : '−');
          return '<tr><td class="num">' + esc(F.tglPendek(m.tanggal)) + '</td><td>' + esc(m.arah) + '</td><td class="num" style="text-align:right;color:' + (tanda === '+' ? 'var(--positive)' : 'var(--expense)') + '">' + tanda + Math.abs(n) + '</td><td class="num" style="text-align:right">' + esc(m.sisa === '' || m.sisa == null ? '' : m.sisa) + '</td><td>' + esc(m.keterangan || '') + (m.referensi ? ' <span class="mono muted kecil">' + esc(m.referensi) + '</span>' : '') + '</td><td class="muted">' + esc(m.oleh || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : X.kosong('history', 'Belum ada mutasi.')) + '</div>';
    }).catch(function (e) { s.tutup(); UI.galat(e); });
  }
  /* v2.0.0: Obat, bahan, dan resep dalam satu menu. Daftar dimuat sekali, filter & pencarian di peramban. */
  Router.daftar('inventaris', {
    judul: 'Obat & Stok',
    muat: function () { return [['inv.list', {}]].concat(bolehResep() ? [['resep.list', {}]] : []); },
    fab: function () { var h = stInv(); return ['owner', 'perawat'].indexOf(peran()) >= 0 && h.tab !== 'resep' ? { ikon: 'plus', label: h.tab === 'obat' ? 'Tambah Obat' : 'Tambah Barang', aksi: function () { formBarang(null, stInv().tab === 'obat'); } } : null; },
    render: function (ctx) {
      var h = stInv(); if (ctx.q.tab) h.tab = ctx.q.tab; if (h.tab === 'resep' && !bolehResep()) h.tab = 'obat';
      return Promise.all([Q('inv.list', {}), bolehResep() ? Q('resep.list', {}) : null, h.filter === 'nonaktif' ? Q('inv.list', { filter: 'nonaktif' }) : null]).then(function (hs) {
        if (ctx.basi()) return;
        var d = hs[0], rs = hs[1], semua = h.filter === 'nonaktif' ? hs[2].items : d.items, r = d.ringkas, siap = rs ? rs.siap : 0;
        var tabs = [['obat', 'Obat', r.obat], ['bahan', 'Bahan & Alat', r.total - r.obat]].concat(rs ? [['resep', 'Resep', siap || null]] : [], [['mutasi', 'Riwayat Stok']]);
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Obat & Stok</div><div class="sub">Stok berkurang sendiri saat dokter meresepkan obat atau memakai bahan standar tindakan</div></div>' + (d.bisa_kelola && h.tab !== 'resep' && h.tab !== 'mutasi' ? '<button class="btn kecil" id="iBaru">' + ik('plus') + (h.tab === 'obat' ? 'Tambah Obat' : 'Tambah Barang') + '</button>' : '') + '</div><div class="tumpuk">' +
          '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (h.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] != null ? ' <span class="badge ' + (t[0] === 'resep' ? 'kuning' : '') + '">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
          (h.tab === 'mutasi' ? '' : '<label class="cari-pil">' + ik('search') + '<input id="iCari" type="search" data-cari placeholder="' + (h.tab === 'resep' ? 'Nama pasien, obat, dokter…' : 'Nama, kategori, supplier…') + '" value="' + esc(h.q) + '"></label>') +
          (h.tab === 'obat' || h.tab === 'bahan' ? chips([['', 'Semua'], ['kritis', 'Hampir habis', semua.filter(function (b) { return b.kritis && b.obat === (h.tab === 'obat'); }).length], ['kedaluwarsa', 'Kedaluwarsa ≤ ' + d.ambang + ' hari', semua.filter(function (b) { return (b.exp_dekat || b.exp_lewat) && b.obat === (h.tab === 'obat'); }).length]].concat(d.bisa_kelola ? [['nonaktif', 'Nonaktif']] : []), h.filter, 'data-f') : '') +
          '<div id="iIsi"></div></div>';
        function gambar() {
          var q = h.q.toLowerCase(), isi = $('#iIsi', ctx.el);
          if (h.tab === 'resep') { isi.innerHTML = daftarResep(rs.items.filter(function (x) { return !q || (x.pasien + ' ' + x.no_rm + ' ' + x.dokter + ' ' + x.item.map(function (i) { return i.nama; }).join(' ')).toLowerCase().indexOf(q) >= 0; })); return; }
          if (h.tab === 'mutasi') { isi.innerHTML = daftarMutasi(d.mutasi); return; }
          var items = semua.filter(function (b) { return b.obat === (h.tab === 'obat') && (h.filter !== 'kritis' || b.kritis) && (h.filter !== 'kedaluwarsa' || b.exp_dekat || b.exp_lewat) && (!q || (b.nama + ' ' + b.kategori + ' ' + b.supplier).toLowerCase().indexOf(q) >= 0); });
          isi.innerHTML = items.length ? '<section class="kartu rapat"><div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>' + (h.tab === 'obat' ? 'Obat' : 'Barang') + '</th><th style="text-align:right">Stok</th>' + (h.tab === 'obat' ? '<th style="text-align:right">Harga jual</th>' : '') + '<th>Kedaluwarsa</th><th></th></tr></thead><tbody>' + items.map(function (b) {
            var persen = Math.min(100, b.stok_min ? b.stok / (b.stok_min * 3) * 100 : 100);
            return '<tr class="' + (b.aktif ? '' : 'nonaktif') + '"><td data-l="Nama"><div><b>' + esc(b.nama) + '</b>' + (b.kritis ? ' <span class="badge ' + (b.habis ? 'merah' : 'kuning') + '">' + (b.habis ? 'Habis' : 'Hampir habis') + '</span>' : '') + '<div class="muted kecil">' + esc(h.tab === 'obat' ? b.aturan_pakai || 'Aturan pakai belum diisi' : [b.kategori, b.supplier].filter(Boolean).join(' · ') || '-') + '</div></div></td>' +
              '<td data-l="Stok" style="text-align:right;min-width:120px"><div><b class="num">' + b.stok + '</b> <span class="muted kecil">' + esc(b.satuan) + ' · min ' + b.stok_min + '</span><div class="progres kecil' + (b.kritis ? ' merah' : '') + '"><i style="width:' + Math.max(3, persen) + '%"></i></div></div></td>' +
              (h.tab === 'obat' ? '<td data-l="Harga" class="num" style="text-align:right">' + (b.harga ? esc(rp(b.harga)) : '<span class="muted">Gratis</span>') + '</td>' : '') +
              '<td data-l="Kedaluwarsa">' + (b.kedaluwarsa ? '<span class="num">' + esc(F.tgl(b.kedaluwarsa)) + '</span>' : '<span class="muted">–</span>') + (b.exp_lewat ? ' <span class="badge merah">Lewat</span>' : b.exp_dekat ? ' <span class="badge kuning">Segera</span>' : '') + '</td>' +
              '<td style="text-align:right;white-space:nowrap">' + (d.bisa_pakai ? '<button class="btn ghost kecil" data-mut="' + esc(b.id) + '">' + ik(peran() === 'dokter' ? 'minus' : 'arrow-down-to-line', 'k') + (peran() === 'dokter' ? 'Pakai' : 'Stok') + '</button> ' : '') +
              '<button class="ib kecil" data-riw="' + esc(b.id) + '" aria-label="Riwayat">' + ik('history', 'k') + '</button>' + (d.bisa_kelola ? '<button class="ib kecil" data-ubah="' + esc(b.id) + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div></section>' : '<div class="kartu">' + X.kosong(h.tab === 'obat' ? 'pill' : 'package', h.q || h.filter ? 'Tidak ada yang cocok.' : h.tab === 'obat' ? 'Belum ada obat. Tambahkan obat supaya dokter bisa meresepkannya dari rekam medis.' : 'Belum ada barang.', d.bisa_kelola && !h.q && !h.filter ? '<button class="btn" data-baru2>' + ik('plus') + (h.tab === 'obat' ? 'Tambah Obat' : 'Tambah Barang') + '</button>' : '') + '</div>';
        }
        gambar();
        var cari = function (id) { return semua.filter(function (b) { return b.id === id; })[0]; };
        ctx.on('input', '#iCari', function (e, i) { h.q = i.value.trim(); gambar(); });
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); h.q = ''; h.filter = ''; if (ctx.q.tab) history.replaceState(null, '', '#/inventaris'); Router.tampilkan(true); });
        ctx.on('click', '[data-f]', function (e, b) { h.filter = b.getAttribute('data-f'); Router.tampilkan(true); });
        ctx.on('click', '#iBaru, [data-baru2]', function () { formBarang(null, h.tab === 'obat'); });
        ctx.on('click', '[data-ubah]', function (e, b) { formBarang(cari(b.getAttribute('data-ubah'))); });
        ctx.on('click', '[data-mut]', function (e, b) { formMutasi(cari(b.getAttribute('data-mut'))); });
        ctx.on('click', '[data-riw]', function (e, b) { riwayatBarang(b.getAttribute('data-riw')); });
        ctx.on('click', '[data-cetak-resep]', function (e, b) { W.cetakResep(b.getAttribute('data-cetak-resep')); });
        ctx.on('click', '[data-serah]', function (e, b) {
          var id = b.getAttribute('data-serah'), x = rs.items.filter(function (y) { return y.id === id; })[0]; x.status = 'Diserahkan'; x.diserahkan_oleh = Sesi.me.nama; rs.siap = Math.max(0, rs.siap - 1); Router.tampilkan(true);      // tampil seketika, server menyusul
          T('resep.serahkan', { id: id }, { diam: true, sesudah: [['resep.list', {}], ['inv.list', {}]] }).then(function () { UI.toast('Obat ' + x.pasien + ' ditandai sudah diserahkan.'); }).catch(function (er) { UI.galat(er); Q('resep.list', {}, { paksa: true }).then(function () { Router.tampilkan(true); }); });
        });
      });
    }
  });
  function daftarResep(items) {
    if (!items.length) return '<div class="kartu">' + X.kosong('pill', 'Belum ada resep. Dokter menulis resep di formulir rekam medis setelah tindakan.') + '</div>';
    return '<div class="grid-kartu">' + items.map(function (x) {
      var siap = x.status === 'Disiapkan';
      return '<article class="kartu resep ' + (siap ? 'siap' : '') + '"><div class="baris antara wrap"><div style="min-width:0"><b>' + esc(x.pasien) + '</b> <span class="mono muted kecil">' + esc(x.no_rm) + '</span><div class="muted kecil">' + esc(F.tgl(x.tanggal)) + ' · ' + esc(x.dokter) + '</div></div><span class="badge ' + (siap ? 'kuning' : 'hijau') + '">' + (siap ? 'Perlu disiapkan' : 'Diserahkan') + '</span></div>' +
        (x.alergi ? '<div class="banner merah" style="margin-top:8px;padding:8px 12px">' + ik('triangle-alert') + '<span><b>Alergi:</b> ' + esc(x.alergi) + '</span></div>' : '') +
        '<ul class="resep-item">' + x.item.map(function (i) { return '<li><b>' + esc(i.nama) + '</b> <span class="num">' + i.jumlah + ' ' + esc(i.satuan || '') + '</span>' + (i.luar ? ' <span class="badge">Beli di apotek</span>' : '') + '<div class="muted kecil">' + esc(i.aturan) + '</div></li>'; }).join('') + '</ul>' +
        (x.catatan ? '<div class="muted kecil">' + esc(x.catatan) + '</div>' : '') +
        '<div class="baris wrap" style="justify-content:flex-end;margin-top:8px">' + (siap ? '' : '<span class="muted kecil grow">oleh ' + esc(x.diserahkan_oleh || '-') + '</span>') + '<button class="btn ghost kecil" data-cetak-resep="' + esc(x.id) + '">' + ik('printer', 'k') + 'Cetak</button>' + (siap ? '<button class="btn hijau kecil" data-serah="' + esc(x.id) + '">' + ik('check', 'k') + 'Sudah diserahkan</button>' : '') + '</div></article>';
    }).join('') + '</div>';
  }
  function daftarMutasi(list) {
    if (!list.length) return '<div class="kartu">' + X.kosong('history', 'Belum ada pergerakan stok.') + '</div>';
    return '<section class="kartu"><div class="list-sederhana">' + list.map(function (m) {
      var masuk = m.arah === 'Masuk' || (m.arah === 'Penyesuaian' && m.jumlah >= 0);
      return '<div><span class="kotak-ik" style="color:' + (masuk ? 'var(--positive)' : 'var(--expense)') + '">' + ik(masuk ? 'arrow-down-to-line' : 'arrow-up-from-line', 'k') + '</span><div class="grow" style="min-width:0"><b class="trunc" style="display:block">' + esc(m.barang) + '</b><div class="muted kecil trunc">' + esc(m.arah) + ' · ' + esc(m.keterangan || '') + ' · ' + esc(m.oleh || '') + '</div></div><div style="text-align:right"><b class="num">' + (masuk ? '+' : '−') + Math.abs(m.jumlah) + '</b><div class="muted kecil">' + esc(F.tglPendek(m.tanggal)) + '</div></div></div>';
    }).join('') + '</div></section>';
  }

  /* =====================================================================
   * KEUANGAN & LAPORAN (F9)
   * ===================================================================== */
  function tambahHari(t, n) { var d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function presetLap(k) {
    var hari = F.hariIni(), bln = hari.slice(0, 7);
    if (k === 'hari') return [hari, hari];
    if (k === '7') return [tambahHari(hari, -6), hari];
    if (k === 'bulan') return [bln + '-01', hari];
    if (k === 'lalu') { var d = new Date(Date.UTC(+bln.slice(0, 4), +bln.slice(5, 7) - 2, 1)), a = d.toISOString().slice(0, 10), e = new Date(Date.UTC(+bln.slice(0, 4), +bln.slice(5, 7) - 1, 0)).toISOString().slice(0, 10); return [a, e]; }
    if (k === '3') return [tambahHari(hari, -89), hari];
    return [bln + '-01', hari];
  }
  function barList(data, total) {
    if (!data.length) return X.kosong('chart-column', 'Belum ada data.');
    var maks = Math.max.apply(null, data.map(function (d) { return d.nilai; })) || 1;
    return '<div class="bar-h">' + data.map(function (d) { return '<div class="r"><span class="trunc">' + esc(d.nama) + (total ? ' <span class="muted kecil">' + Math.round(d.nilai / total * 100) + '%</span>' : '') + '</span><b class="num">' + F.rpK(d.nilai) + '</b><div class="trek"><i style="width:' + Math.max(4, d.nilai / maks * 100) + '%"></i></div></div>'; }).join('') + '</div>';
  }
  /* v1.9.0: formulir pengeluaran dipindah ke menu Bendahara (Laporan hanya tampilan) */
  function eksporExcel(d) {
    X.muatXLSX().then(function (XL) {
      var wb = XL.utils.book_new(), r = d.ringkas, add = function (nama, aoa) { XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(aoa), nama); };
      add('Ringkasan', [['Laporan Keuangan', (Sesi.boot.klinik || {}).nama || ''], ['Periode', d.dari + ' s/d ' + d.sampai], [], ['Pemasukan pasien', r.pemasukan]].concat(d.owner ? [['Pemasukan lain', r.pemasukan_lain], ['Pengeluaran', r.pengeluaran], ['Gaji staf', r.gaji_pegawai], ['Jasa dokter', r.jasa_dokter], ['Laba bersih', r.laba]] : []).concat([['Transaksi', r.transaksi], ['Kunjungan', r.kunjungan], ['Piutang', r.piutang], ['Tunggakan', r.tunggakan]]));
      add('Pembayaran', [['Tanggal', 'No. Kwitansi', 'Pasien', 'Jenis', 'Rincian', 'Dokter', 'Metode', 'Nominal', 'Kasir']].concat(d.pembayaran.map(function (b) { return [b.tanggal, b.no_kwitansi, b.pasien, b.jenis, b.rincian, b.dokter, b.metode, b.nominal, b.kasir]; })));
      if (d.owner) add('Pemasukan Lain', [['Tanggal', 'Kategori', 'Keterangan', 'Nominal']].concat(d.pemasukan_lain.map(function (x) { return [x.tanggal, x.kategori, x.keterangan, x.nominal]; })));
      if (d.owner) add('Pengeluaran', [['Tanggal', 'Kategori', 'Keterangan', 'Nominal', 'Dicatat oleh']].concat(d.pengeluaran.map(function (x) { return [x.tanggal, x.kategori, x.keterangan, Number(x.nominal), x.dicatat_oleh]; })));
      add('Piutang', [['Jatuh tempo / tanggal', 'Pasien', 'Jenis', 'Status', 'Nominal']].concat(d.piutang.map(function (x) { return [x.tanggal, x.pasien, x.jenis, x.status, x.nominal]; })));
      add('Pemakaian Stok', [['Barang', 'Satuan', 'Jumlah keluar', 'Otomatis dari tindakan']].concat(d.pemakaian_stok.map(function (x) { return [x.nama, x.satuan, x.jumlah, x.otomatis]; })));
      XL.writeFile(wb, 'laporan_' + d.dari + '_' + d.sampai + '.xlsx');
    }).catch(UI.galat);
  }
  function eksporPDF(d) {
    var r = d.ringkas, kl = Sesi.boot.klinik || {};
    var tb = function (judul, kepala, baris) { return '<h3>' + esc(judul) + '</h3>' + (baris.length ? '<table><thead><tr>' + kepala.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + baris.map(function (b) { return '<tr>' + b.map(function (c, i) { return '<td' + (typeof c === 'number' ? ' class="k"' : '') + '>' + esc(typeof c === 'number' ? rp(c) : c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' : '<p class="m">Tidak ada data.</p>'); };
    var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan ' + esc(d.dari) + ' – ' + esc(d.sampai) + '</title><style>@page{size:A4;margin:14mm}body{font:12px/1.5 system-ui,sans-serif;color:#1d2a33}h1{font-size:18px;margin:0}h3{font-size:14px;margin:18px 0 6px}.m{color:#5a6670}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #e3e7ea}th{font-size:11px;color:#5a6670}.k{text-align:right;white-space:nowrap}.ring{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.ring div{border:1px solid #e3e7ea;border-radius:8px;padding:8px}.ring b{display:block;font-size:15px}</style></head><body>' +
      '<h1>Laporan Keuangan · ' + esc(kl.nama || '') + '</h1><div class="m">Periode ' + esc(F.tgl(d.dari)) + ' – ' + esc(F.tgl(d.sampai)) + ' · dicetak ' + esc(new Date().toLocaleString('id-ID')) + '</div>' +
      '<div class="ring"><div>Pemasukan<b>' + esc(rp(r.pemasukan)) + '</b></div>' + (d.owner ? '<div>Pemasukan lain<b>' + esc(rp(r.pemasukan_lain)) + '</b></div><div>Pengeluaran<b>' + esc(rp(r.pengeluaran)) + '</b></div><div>Gaji staf + jasa dokter<b>' + esc(rp(r.gaji_pegawai + r.jasa_dokter)) + '</b></div><div>Laba bersih<b>' + esc(rp(r.laba)) + '</b></div>' : '') + '<div>Piutang<b>' + esc(rp(r.piutang)) + '</b></div></div>' +
      tb('Pembayaran diterima', ['Tanggal', 'Kwitansi', 'Pasien', 'Rincian', 'Metode', 'Nominal'], d.pembayaran.map(function (b) { return [b.tanggal, b.no_kwitansi, b.pasien, b.rincian, b.metode, b.nominal]; })) +
      (d.owner ? tb('Pemasukan lain', ['Tanggal', 'Kategori', 'Keterangan', 'Nominal'], d.pemasukan_lain.map(function (x) { return [x.tanggal, x.kategori, x.keterangan || '', x.nominal]; })) : '') +
      (d.owner ? tb('Pengeluaran', ['Tanggal', 'Kategori', 'Keterangan', 'Nominal'], d.pengeluaran.map(function (x) { return [x.tanggal, x.kategori, x.keterangan || '', Number(x.nominal)]; })) : '') +
      tb('Piutang', ['Tanggal', 'Pasien', 'Jenis', 'Status', 'Nominal'], d.piutang.map(function (x) { return [x.tanggal, x.pasien, x.jenis, x.status, x.nominal]; })) + '</body></html>';
    var s = UI.sheet({ judul: 'Laporan PDF', lebar: true, isi: '<div class="tumpuk"><iframe id="lpF" title="Pratinjau laporan" style="width:100%;height:520px;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe><div class="baris" style="justify-content:flex-end"><button class="btn" id="lpCetak">' + ik('printer') + 'Cetak / Simpan PDF</button></div></div>' });
    var f = $('#lpF', s.body); f.srcdoc = html;
    $('#lpCetak', s.body).onclick = function () { f.contentWindow.focus(); f.contentWindow.print(); };
  }
  function stLap() { var h = W.HST.laporan = W.HST.laporan || { preset: peran() === 'owner' ? 'bulan' : 'hari', tab: 'pembayaran', dokter_id: '' }; if (!h.dari) { var p = presetLap(h.preset); h.dari = p[0]; h.sampai = p[1]; } return h; }
  Router.daftar('laporan', {
    judul: 'Keuangan',
    muat: function () { var h = stLap(); return [['lap.data', { dari: h.dari, sampai: h.sampai, dokter_id: h.dokter_id }]]; },
    render: function (ctx) {
      var owner = peran() === 'owner', h = stLap();
      return Q('lap.data', { dari: h.dari, sampai: h.sampai, dokter_id: h.dokter_id }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas, totMetode = d.metode.reduce(function (a, x) { return a + x.nilai; }, 0);
        var tabs = [['pembayaran', 'Pembayaran', d.pembayaran.length]].concat(owner ? [['lain', 'Pemasukan lain', d.pemasukan_lain.length], ['pengeluaran', 'Pengeluaran', d.pengeluaran.length]] : []).concat([['piutang', 'Piutang', d.piutang.length], ['stok', 'Pemakaian Stok']]);
        var tabel = '';
        if (h.tab === 'pembayaran') tabel = d.pembayaran.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kwitansi</th><th>Pasien</th><th>Rincian</th><th>Metode</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.pembayaran.map(function (b) { return '<tr class="klik" data-kw="' + esc(b.id) + '"><td class="num">' + esc(F.tglPendek(b.tanggal)) + '</td><td class="mono kecil">' + esc(b.no_kwitansi) + '</td><td>' + esc(b.pasien) + '</td><td><div class="trunc" style="max-width:240px">' + esc(b.rincian) + '</div><div class="muted kecil">' + esc(b.jenis) + (b.dokter ? ' · ' + esc(b.dokter) : '') + '</div></td><td>' + esc(b.metode) + '</td><td class="num" style="text-align:right">' + esc(rp(b.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('receipt', 'Belum ada pembayaran di periode ini.');
        else if (h.tab === 'pengeluaran') tabel = d.pengeluaran.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.pengeluaran.map(function (x) { return '<tr><td class="num">' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '') + (x.nota ? ' <button class="ib kecil" data-nota="' + esc(x.nota) + '" aria-label="Lihat nota">' + ik('paperclip', 'k') + '</button>' : '') + '</td><td class="num" style="text-align:right">' + esc(rp(x.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('wallet', 'Belum ada pengeluaran di periode ini. Dicatat di menu Bendahara.');
        else if (h.tab === 'lain') tabel = d.pemasukan_lain.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.pemasukan_lain.map(function (x) { return '<tr><td class="num">' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '') + '</td><td class="num" style="text-align:right">' + esc(rp(x.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('hand-coins', 'Belum ada pemasukan lain. Dicatat di menu Bendahara.');
        else if (h.tab === 'piutang') tabel = d.piutang.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal / jatuh tempo</th><th>Pasien</th><th>Jenis</th><th>Status</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.piutang.map(function (x) { return '<tr><td class="num">' + esc(F.tgl(x.tanggal)) + '</td><td>' + esc(x.pasien) + '</td><td>' + esc(x.jenis) + '</td><td>' + badge(x.status) + '</td><td class="num" style="text-align:right">' + esc(rp(x.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('hand-coins', 'Tidak ada piutang.');
        else tabel = d.pemakaian_stok.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Barang</th><th style="text-align:right">Keluar</th><th style="text-align:right">Otomatis dari tindakan</th></tr></thead><tbody>' + d.pemakaian_stok.map(function (x) { return '<tr><td>' + esc(x.nama) + '</td><td class="num" style="text-align:right">' + x.jumlah + ' ' + esc(x.satuan) + '</td><td class="num" style="text-align:right">' + x.otomatis + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('package', 'Belum ada pemakaian stok di periode ini.');
        var bulanan = d.bulanan.map(function (b) { return { bulan: b.bulan, pemasukan: Math.round(b.pemasukan / 1e5) / 10, pengeluaran: Math.round(b.pengeluaran / 1e5) / 10 }; });
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Laporan Keuangan</div><div class="sub">' + esc(F.tgl(d.dari)) + (d.sampai !== d.dari ? ' – ' + esc(F.tgl(d.sampai)) : '') + (owner ? '' : ' · admin melihat rekap harian (maks. 7 hari ke belakang)') + '</div></div>' +
          '<div class="baris wrap"><button class="btn ghost kecil" id="lXls">' + ik('file-spreadsheet', 'k') + 'Excel</button><button class="btn ghost kecil" id="lPdf">' + ik('printer', 'k') + 'PDF</button>' + '</div></div><div class="tumpuk">' +
          '<section class="kartu tumpuk s">' + (owner ? chips([['hari', 'Hari ini'], ['7', '7 hari'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['3', '90 hari']], h.preset, 'data-pre') : '') +
          '<div class="baris wrap"><label class="field" style="gap:2px"><span class="kecil muted">' + (owner ? 'Dari' : 'Tanggal') + '</span><input class="in" type="date" id="lDari" value="' + esc(d.dari) + '" max="' + F.hariIni() + '"' + (owner ? '' : ' min="' + tambahHari(F.hariIni(), -6) + '"') + '></label>' +
          (owner ? '<label class="field" style="gap:2px"><span class="kecil muted">Sampai</span><input class="in" type="date" id="lSampai" value="' + esc(d.sampai) + '" max="' + F.hariIni() + '"></label><label class="field" style="gap:2px"><span class="kecil muted">Dokter</span><select class="in" id="lDok">' + X.opsi(d.dokter.map(function (x) { return { v: x.id, l: x.nama }; }), h.dokter_id, 'Semua dokter') + '</select></label>' : '') + '</div></section>' +
          '<section class="kartu"><div class="stats">' + stat('trending-up', F.rpK(r.pemasukan), (owner ? 'Pemasukan pasien · ' : 'Pemasukan · ') + r.transaksi + ' transaksi') +
          (owner ? stat('plus', F.rpK(r.pemasukan_lain), 'Pemasukan lain') + stat('trending-down', F.rpK(r.pengeluaran + r.gaji_pegawai + r.jasa_dokter), 'Biaya · gaji ' + F.rpK(r.gaji_pegawai) + ' · jasa dokter ' + F.rpK(r.jasa_dokter), true) + stat('wallet', (r.laba < 0 ? '−' : '') + F.rpK(Math.abs(r.laba)), 'Laba bersih', r.laba < 0) : stat('calendar-check', r.kunjungan, 'Kunjungan')) +
          stat('hand-coins', F.rpK(r.piutang), 'Piutang · tunggakan ' + F.rpK(r.tunggakan), r.tunggakan > 0) + '</div></section>' +
          (owner ? '<section class="kartu"><div class="kartu-head"><h2>Pemasukan vs Pengeluaran</h2><span class="badge">12 bulan · juta Rp</span></div>' + Grafik.area(bulanan, [{ k: 'pemasukan', l: 'Pemasukan', w: 'var(--g-teal)' }, { k: 'pengeluaran', l: 'Pengeluaran', w: 'var(--g-tembaga)' }]) + '</section>' : '') +
          '<div class="dash-keu"><section class="kartu"><div class="kartu-head"><h2>Komposisi Pendapatan</h2></div>' + barList(d.komposisi, r.pemasukan) + '</section>' +
          '<section class="kartu"><div class="kartu-head"><h2>Per Dokter</h2></div>' + barList(d.per_dokter, r.pemasukan) + '</section>' +
          '<section class="kartu"><div class="kartu-head"><h2>Metode Bayar</h2></div>' + barList(d.metode, totMetode) + '</section></div>' +
          '<section class="kartu rapat"><div style="padding:16px 16px 8px">' + chips(tabs, h.tab, 'data-tab') + '</div>' + tabel + '</section></div>';
        var ganti = function () { h.preset = ''; Router.tampilkan(true); };
        ctx.on('click', '[data-pre]', function (e, b) { h.preset = b.getAttribute('data-pre'); var p = presetLap(h.preset); h.dari = p[0]; h.sampai = p[1]; Router.tampilkan(true); });
        ctx.on('change', '#lDari', function (e, i) { h.dari = i.value; if (!owner || h.sampai < h.dari) h.sampai = i.value; ganti(); });
        ctx.on('change', '#lSampai', function (e, i) { h.sampai = i.value; ganti(); });
        ctx.on('change', '#lDok', function (e, s) { h.dokter_id = s.value; Router.tampilkan(true); });
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '#lXls', function () { eksporExcel(d); });
        ctx.on('click', '#lPdf', function () { eksporPDF(d); });
        ctx.on('click', '[data-kw]', function (e, tr) { bukaKwitansi(tr.getAttribute('data-kw')); });
        ctx.on('click', '[data-nota]', function (e, b) { X.lihatBerkas(b.getAttribute('data-nota'), 'Nota'); });
      });
    }
  });
})(window);
