/* =====================================================================
 * MILLE DCMS — HALAMAN 3: Kasir & Tagihan, Cicilan, WhatsApp,
 * Inventaris, Keuangan & Laporan, kwitansi ber-QR + cek keaslian.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  aksiBaca('kasir.list cicilan.list wa.data inv.list inv.riwayat lap.data kasir.kwitansi kwitansi.cek metode.list');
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

  /* =====================================================================
   * KWITANSI — cetak / simpan PDF di peramban, QR verifikasi ber-HMAC
   * ===================================================================== */
  var _qr = null;
  function muatQR() {
    if (W.qrcode) return Promise.resolve(W.qrcode);
    if (_qr) return _qr;
    _qr = new Promise(function (ok) {
      var s = D.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      s.onload = function () { ok(W.qrcode || null); }; s.onerror = function () { _qr = null; ok(null); };
      D.head.appendChild(s); setTimeout(function () { ok(W.qrcode || null); }, 6000);
    });
    return _qr;
  }
  function urlCek(k) { return location.origin + location.pathname + '#/cek-kwitansi?no=' + encodeURIComponent(k.no) + '&k=' + encodeURIComponent(k.kode); }
  function htmlKwitansi(k, qrSvg) {
    var kl = k.klinik || {}, warna = kl.warna || '#2F6F8F';
    var baris = (k.rincian || []).map(function (r) { var q = Number(r.qty) || 1; return '<tr><td>' + esc(r.nama) + (q > 1 ? ' × ' + q : '') + '</td><td class="k">' + esc(rp(r.harga * q)) + '</td></tr>'; }).join('');
    return '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Kwitansi ' + esc(k.no) + '</title><style>' +
      '@page{size:A5;margin:12mm}*{box-sizing:border-box}body{font:13px/1.5 "Plus Jakarta Sans",system-ui,sans-serif;color:#1d2a33;margin:0;padding:18px}' +
      '.kop{display:flex;gap:12px;align-items:center;border-bottom:2px solid ' + esc(warna) + ';padding-bottom:10px}.kop img{width:48px;height:48px;object-fit:contain}.kop h1{font-size:17px;margin:0;color:' + esc(warna) + '}.kop div{font-size:11px;color:#5a6670}' +
      '.judul{display:flex;justify-content:space-between;align-items:baseline;margin:14px 0 8px}.judul h2{font-size:15px;letter-spacing:.12em;margin:0}.mono{font-family:ui-monospace,Consolas,monospace}' +
      'table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid #e3e7ea}.k{text-align:right;white-space:nowrap}.tot td{border:0;font-weight:700;font-size:15px;padding-top:10px}' +
      '.info{display:grid;grid-template-columns:110px 1fr;gap:2px 8px;margin:6px 0 12px}.info span{color:#5a6670}' +
      '.kaki{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:18px}.qr{text-align:center;font-size:10px;color:#5a6670}.qr svg{width:92px;height:92px}.ttd{text-align:center;min-width:150px}.ttd .g{height:48px}' +
      '.lunas{display:inline-block;border:2px solid #3E8E6E;color:#3E8E6E;font-weight:700;padding:2px 10px;border-radius:6px;transform:rotate(-6deg)}' +
      '</style></head><body>' +
      '<div class="kop">' + (kl.logo ? '<img src="' + esc(kl.logo) + '" alt="" referrerpolicy="no-referrer">' : '') + '<div><h1>' + esc(kl.nama || 'Klinik Gigi') + '</h1><div>' + esc([kl.alamat, kl.telepon].filter(Boolean).join(' · ')) + '</div></div></div>' +
      '<div class="judul"><h2>KWITANSI</h2><span class="mono">' + esc(k.no) + '</span></div>' +
      '<div class="info"><span>Tanggal</span><b>' + esc(F.tgl(k.tanggal)) + (k.waktu ? ' · ' + esc(String(k.waktu).slice(11, 16)) : '') + '</b><span>Diterima dari</span><b>' + esc(k.pasien) + (k.no_rm ? ' <span class="mono" style="font-weight:400">(' + esc(k.no_rm) + ')</span>' : '') + '</b><span>Metode</span><b>' + esc(k.metode) + '</b></div>' +
      '<table>' + baris + '<tr class="tot"><td>Dibayar</td><td class="k">' + esc(rp(k.nominal)) + '</td></tr></table>' +
      (k.keterangan ? '<div style="margin-top:6px;color:#5a6670">' + esc(k.keterangan) + '</div>' : '') +
      '<div style="margin-top:8px">' + (k.sisa > 0 ? 'Sisa tagihan: <b>' + esc(rp(k.sisa)) + '</b>' : '<span class="lunas">LUNAS</span>') + '</div>' +
      '<div class="kaki"><div class="qr">' + (qrSvg || '<div class="mono" style="border:1px dashed #b8cad6;padding:10px">' + esc(k.kode) + '</div>') + '<div>Pindai untuk cek keaslian<br><span class="mono">' + esc(k.kode) + '</span></div></div>' +
      '<div class="ttd"><div>Petugas</div><div class="g"></div><b>' + esc(k.diterima_oleh || '') + '</b></div></div>' +
      '</body></html>';
  }
  function bukaKwitansi(idBayar) {
    var s = UI.sheet({ judul: 'Kwitansi', lebar: true, isi: '<div class="sk" style="height:420px"></div>' });
    Promise.all([Q('kasir.kwitansi', { id: idBayar }), muatQR()]).then(function (r) {
      var k = r[0], qr = r[1], svg = '';
      if (qr) { try { var q = qr(0, 'M'); q.addData(urlCek(k)); q.make(); svg = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) { svg = ''; } }
      var html = htmlKwitansi(k, svg);
      s.body.innerHTML = '<div class="tumpuk"><iframe id="kwF" title="Pratinjau kwitansi" style="width:100%;height:520px;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe>' +
        '<div class="baris wrap" style="justify-content:flex-end"><button class="btn ghost" id="kwSalin">' + ik('copy') + 'Salin tautan cek</button><button class="btn" id="kwCetak">' + ik('printer') + 'Cetak / Simpan PDF</button></div>' +
        '<div class="muted kecil">Pilih <b>Simpan sebagai PDF</b> di jendela cetak untuk menyimpan berkas kwitansi.</div></div>';
      var f = $('#kwF', s.body); f.srcdoc = html;
      $('#kwCetak', s.body).onclick = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { UI.galat(e); } };
      $('#kwSalin', s.body).onclick = function () { var u = urlCek(k); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { UI.toast('Tautan cek keaslian disalin.'); }, function () { W.prompt('Salin tautan ini:', u); }); };
    }).catch(function (e) { s.tutup(); UI.galat(e); });
  }
  W.bukaKwitansi = bukaKwitansi;

  /* Halaman publik #/cek-kwitansi?no=..&k=.. (tanpa login, dari QR) */
  W.cekKwitansiPublik = function () {
    var q = {}; (location.hash.split('?')[1] || '').split('&').forEach(function (s) { var p = s.split('='); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ''); });
    var app = $('#app');
    app.innerHTML = '<div class="login-wrap"><div class="login" style="text-align:center"><div class="brand-besar"><div class="logo-kotak">' + ik('shield-check', 'b') + '</div><div class="h1" style="font-size:20px">Cek Keaslian Kwitansi</div></div><div id="cekHasil" class="tumpuk"><div class="sk" style="height:80px"></div></div><a class="btn ghost penuh" href="#/">Ke halaman masuk</a></div></div>';
    API.panggil('kwitansi.cek', { no: q.no || '', k: q.k || '' }).then(function (r) {
      $('#cekHasil').innerHTML = r.asli
        ? '<div class="banner hijau">' + ik('badge-check') + '<span><b>Kwitansi asli</b> diterbitkan ' + esc(r.klinik || '') + '.</span></div><div class="list-sederhana" style="text-align:left"><div><span class="grow muted">Nomor</span><b class="mono">' + esc(r.no) + '</b></div><div><span class="grow muted">Tanggal</span><b>' + esc(F.tgl(r.tanggal)) + '</b></div><div><span class="grow muted">Pasien</span><b>' + esc(r.pasien) + '</b></div><div><span class="grow muted">Nominal</span><b>' + esc(rp(r.nominal)) + '</b></div></div>'
        : '<div class="banner merah">' + ik('triangle-alert') + '<span><b>Tidak cocok.</b> Nomor atau kode kwitansi tidak terdaftar. Hubungi klinik untuk konfirmasi.</span></div>';
    }).catch(function (e) { $('#cekHasil').innerHTML = '<div class="banner kuning">' + ik('info') + '<span>' + esc(e.message || 'Gagal memeriksa.') + '</span></div>'; });
  };

  /* =====================================================================
   * FORM BAYAR (tagihan & cicilan) + unggah bukti
   * ===================================================================== */
  var waKw = '';           // mode kirim kwitansi WA setelah bayar: 'semi' | 'otomatis' | ''
  function formBayar(o) {
    // o: { judul, pasien, rincianHtml, total, sisa, bisaDiskon, diskon, subtotal, cicilan, wa, aksi(data) → Promise }
    Q('metode.list', {}).then(function (d) { waKw = d.wa_kwitansi || ''; bukaFormBayar(o, d.items.filter(function (m) { return m.aktif; })); }).catch(UI.galat);
  }
  /* v1.4.0: kwitansi + ucapan terima kasih via WhatsApp setelah pembayaran */
  function kwitansiWA(wa, w) {
    if (!wa || !wa.url) { if (w) w.close(); }
    if (!wa) return;
    if (wa.mode === 'otomatis') { setTimeout(function () { UI.toast(wa.antre ? 'Kwitansi & ucapan terima kasih masuk antrean WhatsApp otomatis.' : 'Kwitansi WhatsApp sudah pernah dikirim.', 'info'); }, 1800); return; }
    if (wa.url) {
      if (w) { w.location.href = wa.url; return; }
      setTimeout(function () { UI.toast('Kirim kwitansi ke WhatsApp ' + (wa.pasien || 'pasien') + '?', 'info', { label: 'Buka WhatsApp', fn: function () { W.open(wa.url, '_blank', 'noopener'); } }); }, 1800);
      return;
    }
    if (wa.alasan) setTimeout(function () { UI.toast(wa.alasan, 'info'); }, 1800);
  }
  function infoMetode(m) {
    if (!m || (!m.nomor && !m.qr && !m.catatan && !m.atas_nama)) return '';
    return '<div class="baris" style="align-items:flex-start;gap:12px">' + (m.bank && W.logoBank ? W.logoBank(m.bank) : '') +
      (m.qr ? '<a href="' + esc(m.qr) + '" target="_blank" rel="noopener"><img src="' + esc(m.qr) + '" alt="QR ' + esc(m.nama) + '" referrerpolicy="no-referrer" style="width:132px;height:132px;object-fit:contain;border-radius:12px;background:#fff;border:1px solid var(--border);padding:6px"></a>' : '') +
      '<div class="tumpuk s" style="min-width:0">' + (m.nomor ? '<div class="baris"><b class="mono" style="font-size:16px">' + esc(m.nomor) + '</b><button type="button" class="ib kecil" data-salin="' + esc(m.nomor) + '" aria-label="Salin nomor">' + ik('copy', 'k') + '</button></div>' : '') +
      (m.atas_nama ? '<div class="muted kecil">a.n. ' + esc(m.atas_nama) + '</div>' : '') + (m.catatan ? '<div class="muted kecil">' + esc(m.catatan) + '</div>' : '') + '</div></div>';
  }
  function bukaFormBayar(o, daftarMetode) {
    var metode = daftarMetode.map(function (m) { return m.nama; }), bukti = '';
    if (!metode.length) { UI.toast('Belum ada metode pembayaran aktif. Atur di Profil Klinik → Pembayaran.', 'galat'); return; }
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="terpilih">' + M.avatar('', o.pasien, 'k') + '<div class="grow"><b>' + esc(o.pasien) + '</b><div class="muted kecil">' + esc(o.sub || '') + '</div></div></div>' +
      (o.rincianHtml || '') +
      (o.bisaDiskon ? '<div class="field"><label>Diskon</label>' + inRp('diskon', o.diskon) + '<div class="bantu">Subtotal ' + esc(rp(o.subtotal)) + '. Diskon hanya bisa diubah sebelum ada pembayaran.</div></div>' : '') +
      '<div class="kartu" style="background:var(--subtle);box-shadow:none"><div class="baris antara"><span class="muted">Sisa yang harus dibayar</span><b class="num" id="fbSisa" style="font-size:20px">' + esc(rp(o.sisa)) + '</b></div></div>' +
      '<div class="field" data-f="metode"><label>Metode pembayaran</label><div class="seg" id="fbMetode">' + metode.map(function (m, i) { return '<button type="button" data-m="' + esc(m) + '" class="' + (i ? '' : 'aktif') + '">' + esc(m) + '</button>'; }).join('') + '</div><input type="hidden" name="metode" value="' + esc(metode[0]) + '"></div>' +
      (o.cicilan ? '' : '<div class="field"><label>Nominal dibayar</label>' + inRp('nominal', o.sisa) + '<div class="bantu">Isi lebih kecil dari sisa untuk pembayaran sebagian.</div></div>') +
      '<div id="fbInfo"></div><div class="field" id="fbBukti" style="display:none" data-f="bukti"><label>Bukti transfer / QRIS (opsional)</label><div class="baris wrap"><button type="button" class="btn ghost kecil" id="fbUnggah">' + ik('upload', 'k') + 'Unggah bukti</button><span class="muted kecil" id="fbNamaB">Belum ada berkas</span></div></div>' +
      '</form>';
    UI.sheet({
      judul: o.judul || 'Terima Pembayaran', isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan pembayaran', ikon: 'check', kelas: 'hijau', aksi: function (api, btn) {
        var f = M.ambilForm(api.body), d = { metode: f.metode, bukti: bukti, app_url: location.origin + location.pathname };
        if (!o.cicilan) d.nominal = angka(f.nominal);
        if (o.bisaDiskon) d.diskon = angka(f.diskon);
        if (o.diskonTetap != null) d.diskon = o.diskonTetap;
        // v1.4.0: mode WA semi → siapkan tab sekarang (masih dalam klik) agar kwitansi WA tidak diblokir peramban
        var w = waKw === 'semi' && o.wa !== '' ? W.open('about:blank', '_blank') : null;
        UI.kirim(btn, api.body, function () { return o.aksi(d); }).then(function (r) {
          api.tutup(); UI.toast('Pembayaran tersimpan · ' + (r.no_kwitansi || ''), 'ok', { label: 'Kwitansi', fn: function () { bukaKwitansi(r.id); } });
          kwitansiWA(r.wa, w);
          if (o.sesudah) o.sesudah(r);
        }).catch(function () { if (w) w.close(); });
      } }],
      saatBuka: function (b) {
        pasangRp(b);
        var hid = $('[name=metode]', b), kb = $('#fbBukti', b), inf = $('#fbInfo', b);
        var tampil = function () { var m = daftarMetode.filter(function (x) { return x.nama === hid.value; })[0]; kb.style.display = m && m.jenis === 'Tunai' ? 'none' : ''; inf.innerHTML = infoMetode(m); };
        tampil();
        b.addEventListener('click', function (e) {
          var sl = e.target.closest('[data-salin]'); if (sl) { var v = sl.getAttribute('data-salin'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { UI.toast('Nomor disalin.'); }, function () { W.prompt('Salin nomor ini:', v); }); return; }
          var m = e.target.closest('[data-m]'); if (!m) return; $$('[data-m]', b).forEach(function (x) { x.classList.toggle('aktif', x === m); }); hid.value = m.getAttribute('data-m'); tampil();
        });
        if (o.bisaDiskon) $('[name=diskon]', b).addEventListener('input', function (e) { var s = Math.max(0, o.subtotal - angka(e.target.value) - (o.dibayar || 0)); $('#fbSisa', b).textContent = rp(s); var n = $('[name=nominal]', b); if (n) n.value = s ? s.toLocaleString('id-ID') : ''; });
        $('#fbUnggah', b).onclick = function () {
          M.pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (fs) {
            if (!fs[0]) return; $('#fbNamaB', b).textContent = 'Mengunggah…';
            return M.kompres(fs[0], { maks: 1600, batasKB: 700 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'bukti', ref_id: '', nama: 'bukti_' + F.hariIni() + '_' + k.nama, mime: k.mime, data: k.data }); })
              .then(function (r) { bukti = r.id; $('#fbNamaB', b).textContent = r.nama; });
          }).catch(function (e) { $('#fbNamaB', b).textContent = 'Gagal mengunggah'; UI.galat(e); });
        };
      }
    });
  }
  function rincianHtml(rin) {
    return '<div class="list-sederhana">' + (rin || []).map(function (r) { var q = Number(r.qty) || 1; return '<div><span class="grow">' + esc(r.nama) + (q > 1 ? ' <span class="muted">× ' + q + '</span>' : '') + '</span><span class="num">' + esc(rp(r.harga * q)) + '</span></div>'; }).join('') + '</div>';
  }

  /* =====================================================================
   * KASIR & TAGIHAN (F5)
   * ===================================================================== */
  function stKasir() { var h = W.HST.kasir = W.HST.kasir || {}; if (h.q == null) h.q = ''; if (h.status == null) h.status = 'aktif'; return h; }
  /* v1.4.0: langkah 1 = tagihan (rincian, diskon, total). Setelah kasir klik "Bayar", baru muncul langkah 2 = terima pembayaran. */
  function bayarTagihan(t, sesudah) {
    var bisaDiskon = !t.dibayar && t.jenis !== 'DP Paket';
    UI.sheet({
      judul: 'Tagihan',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="terpilih">' + M.avatar('', t.pasien, 'k') + '<div class="grow"><b>' + esc(t.pasien) + '</b><div class="muted kecil">' + esc(t.no_rm + ' · ' + t.jenis + ' · ' + F.tgl(t.tanggal)) + (t.dokter ? ' · ' + esc(t.dokter) : '') + '</div></div>' + badge(t.status) + '</div>' +
        '<div class="lbl">Rincian</div>' + rincianHtml(t.rincian) +
        '<div class="list-sederhana"><div><span class="grow muted">Subtotal</span><span class="num">' + esc(rp(t.subtotal)) + '</span></div>' +
        (bisaDiskon ? '' : t.diskon ? '<div><span class="grow muted">Diskon</span><span class="num">− ' + esc(rp(t.diskon)) + '</span></div>' : '') + '</div>' +
        (bisaDiskon ? '<div class="field" data-f="diskon"><label>Diskon</label>' + inRp('diskon', t.diskon) + '</div>' : '') +
        '<div class="list-sederhana"><div><b class="grow">Total</b><b class="num" id="tgTotal">' + esc(rp(t.total)) + '</b></div>' + (t.dibayar ? '<div><span class="grow muted">Sudah dibayar</span><span class="num">' + esc(rp(t.dibayar)) + '</span></div>' : '') + '</div>' +
        '<div class="kartu" style="background:var(--subtle);box-shadow:none"><div class="baris antara"><span class="muted">Yang harus dibayar</span><b class="num" id="tgSisa" style="font-size:20px">' + esc(rp(t.sisa)) + '</b></div></div></form>',
      tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }, { label: 'Bayar', ikon: 'banknote', kelas: 'hijau', aksi: function (api) {
        var diskon = bisaDiskon ? angka(($('[name=diskon]', api.body) || {}).value) : null;
        if (diskon != null && (diskon < 0 || diskon > t.subtotal)) { M.tampilGalat(api.body, { diskon: 'Diskon 0 – ' + rp(t.subtotal) }); return; }
        api.tutup(); terimaBayar(t, sesudah, diskon);
      } }],
      saatBuka: function (b) {
        if (!bisaDiskon) return;
        pasangRp(b);
        $('[name=diskon]', b).addEventListener('input', function (e) { var d = Math.min(t.subtotal, angka(e.target.value)), tot = t.subtotal - d; $('#tgTotal', b).textContent = rp(tot); $('#tgSisa', b).textContent = rp(Math.max(0, tot - (t.dibayar || 0))); });
      }
    });
  }
  function terimaBayar(t, sesudah, diskon) {
    var sisa = diskon == null ? t.sisa : Math.max(0, t.subtotal - diskon - (t.dibayar || 0));
    formBayar({
      pasien: t.pasien, sub: t.no_rm + ' · ' + t.jenis + ' · ' + F.tgl(t.tanggal), sisa: sisa, diskonTetap: diskon, wa: t.wa || '',
      aksi: function (d) { d.tagihan_id = t.id; return T('kasir.bayar', d, { sesudah: [['kasir.list', { q: stKasir().q, status: stKasir().status }]] }); },
      sesudah: function () { if (sesudah) sesudah(); Router.muatUlang(); }
    });
  }
  function formTagihan(t) {
    t = t || {}; var baru = !t.id;
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien *</label><div id="ftP"></div></div>' +
      '<div class="form-grid dua"><div class="field"><label>Dokter</label><select class="in" name="dokter_id">' + X.opsiDokter(t.dokter_id || '', '—') + '</select></div><div class="field"><label>Diskon</label>' + inRp('diskon', t.diskon) + '</div></div>' +
      '<div class="field" data-f="rincian"><div id="ftT"></div></div>' +
      '<div class="field"><label>Catatan</label><input class="in" name="catatan" value="' + esc(t.catatan || '') + '"></div></form>';
    UI.sheet({
      judul: baru ? 'Tagihan Manual' : 'Ubah Tagihan', lebar: true, isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan tagihan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body), tMap = {}; master().tindakan.forEach(function (x) { tMap[x.id] = x; });
        var rin = JSON.parse(f.rincian_tindakan || '[]').map(function (r) { return { id: r.id, nama: (tMap[r.id] || {}).nama || r.id, harga: r.harga, qty: 1 }; });
        var data = { id: t.id || '', pasien_id: f.pasien_id, dokter_id: f.dokter_id, diskon: angka(f.diskon), catatan: f.catatan, rincian: rin, jadwal_id: t.jadwal_id || '' };
        UI.kirim(btn, api.body, function () { return T('kasir.simpan', { data: data }); }).then(function (r) {
          api.tutup(); UI.toast(baru ? 'Tagihan dibuat.' : 'Tagihan diperbarui.', 'ok', baru ? { label: 'Bayar sekarang', fn: function () { Q('kasir.list', { q: '', status: 'aktif' }, { paksa: true }).then(function (d) { var x = d.items.filter(function (y) { return y.id === r.id; })[0]; if (x) bayarTagihan(x); }); } } : null);
          Router.muatUlang();
        }).catch(function () { });
      } }],
      saatBuka: function (b) {
        pasangRp(b);
        Komp.pilihPasien($('#ftP', b), t.pasien_id ? { id: t.pasien_id, nama: t.pasien, no_rm: t.no_rm } : null);
        Komp.tindakan($('#ftT', b), (t.rincian || []).map(function (r) { return r.id; }).filter(Boolean), t.rincian);
      }
    });
  }
  function detailTagihan(t) {
    var aktif = t.status === 'Belum Bayar' || t.status === 'Sebagian';
    var s = UI.sheet({
      judul: 'Tagihan ' + t.pasien, isi: '<div class="tumpuk"><div class="baris antara wrap"><span class="mono muted">' + esc(t.id) + '</span>' + badge(t.status) + '</div>' +
        '<div class="list-sederhana"><div><span class="grow muted">Tanggal</span><b>' + esc(F.tgl(t.tanggal)) + '</b></div><div><span class="grow muted">Jenis</span><b>' + esc(t.jenis) + '</b></div>' + (t.dokter ? '<div><span class="grow muted">Dokter</span><b>' + esc(t.dokter) + '</b></div>' : '') + '</div>' +
        '<div class="lbl">Rincian</div>' + rincianHtml(t.rincian) +
        '<div class="list-sederhana">' + (t.diskon ? '<div><span class="grow muted">Subtotal</span><span class="num">' + esc(rp(t.subtotal)) + '</span></div><div><span class="grow muted">Diskon</span><span class="num">− ' + esc(rp(t.diskon)) + '</span></div>' : '') +
        '<div><b class="grow">Total</b><b class="num">' + esc(rp(t.total)) + '</b></div><div><span class="grow muted">Sudah dibayar</span><span class="num">' + esc(rp(t.dibayar)) + '</span></div><div><b class="grow">Sisa</b><b class="num" style="color:' + (t.sisa ? 'var(--expense)' : 'var(--positive)') + '">' + esc(rp(t.sisa)) + '</b></div></div>' +
        (t.bayar.length ? '<div class="lbl">Pembayaran</div><div class="list-sederhana">' + t.bayar.map(function (b) { return '<div><div class="grow"><b class="num">' + esc(rp(b.nominal)) + '</b> <span class="muted kecil">' + esc(b.metode) + ' · ' + esc(F.tgl(b.tanggal)) + '</span><div class="mono muted kecil">' + esc(b.no_kwitansi) + '</div></div>' + (b.bukti ? '<button class="ib kecil" data-bukti="' + esc(b.bukti) + '" aria-label="Lihat bukti">' + ik('image', 'k') + '</button>' : '') + '<button class="btn ghost kecil" data-kw="' + esc(b.id) + '">' + ik('receipt', 'k') + 'Kwitansi</button></div>'; }).join('') + '</div>' : '') +
        (t.catatan ? '<div class="muted kecil">' + esc(t.catatan) + '</div>' : '') + '</div>',
      tombol: aktif ? [].concat(!t.dibayar ? [{ label: 'Batalkan', kelas: 'ghost', aksi: function (api) { api.tutup(); batalTagihan(t); } }] : [], t.jenis !== 'DP Paket' ? [{ label: 'Ubah', kelas: 'ghost', ikon: 'pencil', aksi: function (api) { api.tutup(); formTagihan(t); } }] : [], [{ label: 'Bayar', ikon: 'banknote', kelas: 'hijau', aksi: function (api) { api.tutup(); terimaBayar(t); } }]) : null
    });
    s.body.addEventListener('click', function (e) { var k = e.target.closest('[data-kw]'); if (k) bukaKwitansi(k.getAttribute('data-kw')); var b = e.target.closest('[data-bukti]'); if (b) X.lihatBerkas(b.getAttribute('data-bukti'), 'Bukti pembayaran'); });
  }
  function batalTagihan(t) {
    UI.sheet({
      judul: 'Batalkan tagihan', isi: '<form class="tumpuk" onsubmit="return false"><p style="margin:0">Tagihan <b>' + esc(t.pasien) + '</b> sebesar <b>' + esc(rp(t.total)) + '</b> akan dibatalkan. Riwayat tetap tersimpan.</p><div class="field"><label>Alasan *</label><input class="in" name="alasan" autofocus placeholder="mis. Salah input, pasien batal tindakan"></div></form>',
      tombol: [{ label: 'Kembali', kelas: 'ghost', aksi: 'tutup' }, { label: 'Batalkan tagihan', kelas: 'bahaya', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('kasir.batal', { id: t.id, alasan: f.alasan }); }).then(function () { api.tutup(); UI.toast('Tagihan dibatalkan.'); Router.muatUlang(); }).catch(function () { }); } }]
    });
  }
  Router.daftar('kasir', {
    judul: 'Kasir & Tagihan',
    muat: function () { var h = W.HST.kasir || {}; return [['kasir.list', { q: h.q || '', status: h.status == null ? 'aktif' : h.status }]]; },
    render: function (ctx) {
      var h = stKasir();
      return Q('kasir.list', { q: h.q, status: h.status }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas, items = d.items;
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Kasir & Tagihan</div><div class="sub">' + esc(F.hariPanjang(F.hariIni())) + '</div></div><button class="btn kecil" id="kBaru">' + ik('plus') + 'Tagihan Manual</button></div>' +
          '<div class="tumpuk">' +
          '<section class="kartu"><div class="stats">' + stat('wallet', F.rpK(r.masuk_hari_ini), 'Masuk hari ini · ' + r.transaksi_hari_ini + ' transaksi') + stat('receipt', r.belum, 'Tagihan belum lunas', r.belum > 0) + stat('hand-coins', F.rpK(r.piutang), 'Total piutang tagihan', r.piutang > 0) + stat('clock', d.menunggu.length, 'Menunggu kasir', d.menunggu.length > 0) + '</div></section>' +
          (d.menunggu.length ? '<section class="kartu"><div class="kartu-head"><h2>Menunggu Kasir</h2><span class="badge kuning">' + d.menunggu.length + ' pasien</span></div><div class="antrean-mini">' + d.menunggu.map(function (m) {
            return '<div><span class="no-ant">' + esc(m.jam) + '</span><div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(m.pasien) + '</div><div class="muted kecil trunc">' + esc(m.dokter) + (m.tagihan_id ? ' · ' + esc(rp(m.total)) : ' · belum ada tagihan') + '</div></div>' +
              (m.tagihan_id ? '<button class="btn hijau kecil" data-bayar="' + esc(m.tagihan_id) + '">' + ik('banknote', 'k') + 'Bayar</button>' : '') + '</div>';
          }).join('') + '</div></section>' : '') +
          '<section class="kartu rapat"><div style="padding:16px 16px 8px" class="tumpuk s"><label class="cari-pil">' + ik('search') + '<input id="kCari" type="search" autocomplete="off" data-cari placeholder="Nama pasien, No. RM, tindakan…" value="' + esc(h.q) + '"></label>' +
          chips([['aktif', 'Belum lunas'], ['Lunas', 'Lunas'], ['Batal', 'Batal'], ['', 'Semua']], h.status, 'data-st') + '</div>' +
          (items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Pasien</th><th>Rincian</th><th style="text-align:right">Total</th><th style="text-align:right">Sisa</th><th>Status</th><th></th></tr></thead><tbody>' + items.map(function (t) {
            var aktif = t.status === 'Belum Bayar' || t.status === 'Sebagian';
            return '<tr class="klik" data-detail="' + esc(t.id) + '"><td class="num" style="white-space:nowrap">' + esc(F.tglPendek(t.tanggal)) + '</td><td><b>' + esc(t.pasien) + '</b><div class="muted kecil mono">' + esc(t.no_rm) + '</div></td><td><div class="trunc" style="max-width:260px">' + esc(t.rincian.map(function (x) { return x.nama; }).join(', ')) + '</div><div class="muted kecil">' + esc(t.jenis) + (t.dokter ? ' · ' + esc(t.dokter) : '') + '</div></td>' +
              '<td class="num" style="text-align:right">' + esc(rp(t.total)) + '</td><td class="num" style="text-align:right">' + (t.sisa ? esc(rp(t.sisa)) : '–') + '</td><td>' + badge(t.status) + '</td><td style="text-align:right;white-space:nowrap">' + (aktif ? '<button class="btn hijau kecil" data-bayar="' + esc(t.id) + '">Bayar</button>' : (t.bayar.length ? '<button class="btn ghost kecil" data-kw="' + esc(t.bayar[t.bayar.length - 1].id) + '">' + ik('receipt', 'k') + 'Kwitansi</button>' : '')) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + (d.total > items.length ? '<div class="muted kecil" style="padding:12px 16px">Menampilkan ' + items.length + ' dari ' + d.total + '. Persempit dengan pencarian.</div>' : '')
            : X.kosong('receipt', h.status === 'aktif' ? 'Tidak ada tagihan yang belum lunas.' : 'Tidak ada tagihan.')) + '</section></div>';
        var cari = function (id) { return items.filter(function (t) { return t.id === id; })[0]; };
        var cariQ = M.debounce(function (v) { h.q = v; Router.tampilkan(true); }, 300);
        ctx.on('input', '#kCari', function (e, i) { cariQ(i.value.trim()); });
        ctx.on('click', '[data-st]', function (e, b) { h.status = b.getAttribute('data-st'); Router.tampilkan(true); });
        ctx.on('click', '#kBaru', function () { formTagihan(); });
        ctx.on('click', '[data-kw]', function (e, b) { e.stopPropagation(); bukaKwitansi(b.getAttribute('data-kw')); });
        ctx.on('click', '[data-bayar]', function (e, b) {
          e.stopPropagation(); var id = b.getAttribute('data-bayar'), t = cari(id);
          if (t) bayarTagihan(t); else Q('kasir.list', { q: '', status: '' }).then(function (x) { var y = x.items.filter(function (z) { return z.id === id; })[0]; if (y) bayarTagihan(y); }).catch(UI.galat);
        });
        ctx.on('click', '[data-detail]', function (e, tr) { var t = cari(tr.getAttribute('data-detail')); if (t) detailTagihan(t); });
        ctx.nanti(function () { var i = $('#kCari', ctx.el); if (ctx.diam && i && h.q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
      });
    }
  });

  /* =====================================================================
   * CICILAN PERAWATAN (F6)
   * ===================================================================== */
  function stCic() { var h = W.HST.cicilan = W.HST.cicilan || {}; if (h.q == null) h.q = ''; if (h.filter == null) h.filter = 'berjalan'; return h; }
  function bayarCicilan(c, r, sesudah) {
    formBayar({
      judul: 'Bayar Cicilan ke-' + c.ke, pasien: r.pasien, sub: r.nama + ' · jatuh tempo ' + F.tgl(c.jatuh_tempo), cicilan: true, sisa: c.nominal,
      rincianHtml: c.status === 'Menunggak' ? '<div class="banner merah">' + ik('triangle-alert') + '<span>Terlambat ' + c.telat + ' hari.</span></div>' : '',
      aksi: function (d) { d.id = c.id; return T('cicilan.bayar', d); },
      sesudah: function () { if (sesudah) sesudah(); Router.muatUlang(); }
    });
  }
  function detailPaket(r) {
    var berjalan = r.status === 'Berjalan', persen = r.total ? Math.round(r.terbayar / r.total * 100) : 0;
    var s = UI.sheet({
      judul: r.nama, lebar: true,
      isi: '<div class="tumpuk"><div class="terpilih">' + M.avatar('', r.pasien, 'k') + '<div class="grow"><b>' + esc(r.pasien) + '</b><div class="muted kecil mono">' + esc(r.no_rm) + '</div></div>' + badge(r.status) + '</div>' +
        '<div class="stats">' + stat('wallet', F.rpK(r.total), 'Total paket') + stat('circle-check', F.rpK(r.terbayar), 'Terbayar (' + persen + '%)') + stat('hand-coins', F.rpK(r.sisa), 'Sisa cicilan', r.sisa > 0) + stat('calendar-clock', r.lunas_ke + '/' + r.tenor, 'Cicilan lunas') + '</div>' +
        '<div class="progres"><i style="width:' + persen + '%"></i></div>' +
        '<div class="list-sederhana"><div><span class="grow muted">DP</span><b class="num">' + esc(rp(r.dp)) + '</b>' + (r.dp ? badge(r.dp_status) : '') + (r.dp_sisa && berjalan ? '<button class="btn hijau kecil" data-dp>Bayar DP</button>' : '') + '</div><div><span class="grow muted">Cicilan per bulan</span><b class="num">' + esc(rp(r.nominal_cicilan)) + '</b></div><div><span class="grow muted">Mulai</span><b>' + esc(F.tgl(r.tgl_mulai)) + '</b></div><div><span class="grow muted">Kontrol tiap</span><b>' + r.interval_kontrol + ' minggu</b></div></div>' +
        (r.catatan ? '<div class="muted kecil">' + esc(r.catatan) + '</div>' : '') + (r.alasan_batal ? '<div class="banner merah">' + ik('ban') + '<span>Dibatalkan: ' + esc(r.alasan_batal) + '</span></div>' : '') +
        '<div class="lbl">Jadwal cicilan</div><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Ke</th><th>Jatuh tempo</th><th style="text-align:right">Nominal</th><th>Status</th><th></th></tr></thead><tbody>' + r.jadwal.map(function (c) {
          return '<tr><td class="num">' + c.ke + '</td><td class="num">' + esc(F.tgl(c.jatuh_tempo)) + (c.tgl_bayar ? '<div class="muted kecil">dibayar ' + esc(F.tglPendek(c.tgl_bayar)) + ' · ' + esc(c.metode) + '</div>' : '') + '</td><td class="num" style="text-align:right">' + esc(rp(c.nominal)) + '</td><td>' + badge(c.status) + (c.telat ? ' <span class="muted kecil">' + c.telat + ' hr</span>' : '') + '</td>' +
            '<td style="text-align:right">' + ((c.status === 'Belum' || c.status === 'Menunggak') && berjalan ? '<button class="btn hijau kecil" data-cc="' + esc(c.id) + '">Bayar</button>' : (c.pembayaran_id ? '<button class="btn ghost kecil" data-kw="' + esc(c.pembayaran_id) + '">' + ik('receipt', 'k') + '</button>' : '')) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>',
      tombol: berjalan ? [{ label: 'Batalkan paket', kelas: 'ghost', ikon: 'ban', aksi: function (api) { api.tutup(); batalPaket(r); } }, { label: 'Tutup', aksi: 'tutup' }] : [{ label: 'Tutup', aksi: 'tutup' }]
    });
    s.body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cc]'); if (b) { var c = r.jadwal.filter(function (x) { return x.id === b.getAttribute('data-cc'); })[0]; s.tutup(); bayarCicilan(c, r); }
      var k = e.target.closest('[data-kw]'); if (k) bukaKwitansi(k.getAttribute('data-kw'));
      if (e.target.closest('[data-dp]')) { s.tutup(); Q('kasir.list', { q: '', status: '' }).then(function (d) { var t = d.items.filter(function (x) { return x.id === r.dp_tagihan_id; })[0]; if (t) bayarTagihan(t); }).catch(UI.galat); }
    });
  }
  function batalPaket(r) {
    UI.sheet({
      judul: 'Batalkan paket', isi: '<form class="tumpuk" onsubmit="return false"><p style="margin:0">Cicilan yang belum dibayar pada paket <b>' + esc(r.nama) + '</b> (' + esc(r.pasien) + ') akan dibatalkan. Riwayat pembayaran tetap utuh.</p><div class="field"><label>Alasan *</label><input class="in" name="alasan" autofocus></div></form>',
      tombol: [{ label: 'Kembali', kelas: 'ghost', aksi: 'tutup' }, { label: 'Batalkan paket', kelas: 'bahaya', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('cicilan.batal', { id: r.id, alasan: f.alasan }); }).then(function (x) { api.tutup(); UI.toast(x.dibatalkan + ' cicilan dibatalkan.'); Router.muatUlang(); }).catch(function () { }); } }]
    });
  }
  function formPaket(awal) {
    awal = awal || {}; var pk = master().paket || [];
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien *</label><div id="fpP"></div></div>' +
      '<div class="field"><label>Paket dari master</label><select class="in" name="paket_id" id="fpPk">' + X.opsi(pk.map(function (p) { return { v: p.id, l: p.nama + ' — ' + rp(p.harga) }; }), '', 'Tanpa paket (isi manual)') + '</select></div>' +
      '<div class="field"><label>Nama paket *</label><input class="in" name="nama" placeholder="mis. Behel metal rahang atas & bawah"></div>' +
      '<div class="form-grid dua"><div class="field"><label>Total biaya *</label>' + inRp('total') + '</div><div class="field"><label>DP</label>' + inRp('dp') + '</div>' +
      '<div class="field"><label>Tenor (bulan) *</label><input class="in" type="number" min="1" max="60" name="tenor" value="12"></div><div class="field"><label>Mulai</label><input class="in" type="date" name="tgl_mulai" value="' + F.hariIni() + '"></div>' +
      '<div class="field"><label>Kontrol tiap (minggu)</label><input class="in" type="number" min="1" max="26" name="interval_kontrol" value="4"></div><div class="field"><label>Catatan</label><input class="in" name="catatan"></div></div>' +
      '<div class="banner biru" id="fpPrev">' + ik('info') + '<span>Isi total, DP, dan tenor.</span></div></form>';
    UI.sheet({
      judul: 'Paket Cicilan Baru', lebar: true, isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Buat paket & jadwal', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body), data = { pasien_id: f.pasien_id, paket_id: f.paket_id, nama: f.nama, total: angka(f.total), dp: angka(f.dp), tenor: +f.tenor, tgl_mulai: f.tgl_mulai, interval_kontrol: +f.interval_kontrol, catatan: f.catatan };
        UI.kirim(btn, api.body, function () { return T('cicilan.buat', { data: data }); }).then(function (r) {
          api.tutup(); UI.toast(r.cicilan + ' jadwal cicilan terbit' + (r.tagihan_dp ? ' · tagihan DP masuk Kasir' : '') + '.'); Router.muatUlang();
        }).catch(function () { });
      } }],
      saatBuka: function (b) {
        pasangRp(b);
        Komp.pilihPasien($('#fpP', b), awal.pasien_id ? awal : null);
        var prev = function () { var f = M.ambilForm(b), tot = angka(f.total), dp = angka(f.dp), n = +f.tenor || 0; $('#fpPrev span', b).innerHTML = tot && n ? 'DP <b>' + esc(rp(dp)) + '</b>, lalu <b>' + n + ' × ' + esc(rp(Math.floor((tot - dp) / n / 1000) * 1000 || Math.floor((tot - dp) / n))) + '</b> per bulan (sisa pembulatan di cicilan terakhir).' : 'Isi total, DP, dan tenor.'; };
        $('#fpPk', b).onchange = function () { var p = pk.filter(function (x) { return x.id === this.value; }, this)[0]; if (p) M.isiForm(b, { nama: p.nama, total: p.harga.toLocaleString('id-ID'), dp: p.dp ? p.dp.toLocaleString('id-ID') : '', tenor: p.tenor, interval_kontrol: p.interval_kontrol || 4 }); prev(); };
        b.addEventListener('input', prev);
      }
    });
  }
  Router.daftar('cicilan', {
    judul: 'Cicilan Perawatan',
    muat: function () { var h = W.HST.cicilan || {}; return [['cicilan.list', { q: h.q || '', filter: h.filter == null ? 'berjalan' : h.filter }]]; },
    fab: function () { return { ikon: 'plus', label: 'Paket Baru', aksi: function () { formPaket(); } }; },
    render: function (ctx) {
      var h = stCic();
      return Q('cicilan.list', { q: h.q, filter: h.filter }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas;
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Cicilan Perawatan</div><div class="sub">Paket ortho & perawatan bertahap</div></div><button class="btn kecil" id="cBaru">' + ik('plus') + 'Paket Baru</button></div><div class="tumpuk">' +
          '<section class="kartu"><div class="stats">' + stat('list-checks', r.berjalan, 'Paket berjalan') + stat('hand-coins', F.rpK(r.piutang), 'Sisa piutang cicilan') + stat('triangle-alert', r.penunggak, 'Pasien menunggak', r.penunggak > 0) + stat('wallet', F.rpK(r.tunggakan), 'Total tunggakan', r.tunggakan > 0) + '</div></section>' +
          (d.jatuh_tempo.length ? '<section class="kartu"><div class="kartu-head"><h2>Jatuh Tempo 7 Hari & Menunggak</h2><a class="btn teks kecil" href="#/wa">' + ik('message-circle', 'k') + 'Ingatkan via WA</a></div><div class="antrean-mini">' + d.jatuh_tempo.slice(0, 12).map(function (c) {
            return '<div><span class="no-ant" style="width:auto;padding:0 8px">' + esc(F.tglPendek(c.jatuh_tempo)) + '</span><div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(c.pasien) + '</div><div class="muted kecil trunc">' + esc(c.paket) + ' · ke-' + c.ke + ' · ' + esc(rp(c.nominal)) + '</div></div>' + (c.status === 'Menunggak' ? '<span class="badge merah">' + c.telat + ' hr</span>' : '') + '<button class="btn hijau kecil" data-jt="' + esc(c.id) + '" data-r="' + esc(c.rencana_id) + '">Bayar</button></div>';
          }).join('') + '</div></section>' : '') +
          '<section class="tumpuk s"><label class="cari-pil">' + ik('search') + '<input id="cCari" type="search" autocomplete="off" data-cari placeholder="Nama pasien, No. RM, paket…" value="' + esc(h.q) + '"></label>' + chips([['berjalan', 'Berjalan'], ['menunggak', 'Menunggak'], ['selesai', 'Lunas / Batal'], ['', 'Semua']], h.filter, 'data-f') + '</section>' +
          (d.items.length ? '<div class="grid-kartu">' + d.items.map(function (x) {
            var persen = x.total ? Math.round(x.terbayar / x.total * 100) : 0;
            return '<a class="kartu klik" data-paket="' + esc(x.id) + '" href="javascript:void 0" style="display:block"><div class="baris antara"><div class="baris" style="min-width:0">' + M.avatar('', x.pasien, 'k') + '<div style="min-width:0"><b class="trunc" style="display:block">' + esc(x.pasien) + '</b><div class="muted kecil trunc">' + esc(x.nama) + '</div></div></div>' + (x.menunggak ? '<span class="badge merah">Menunggak ' + x.menunggak + '</span>' : badge(x.status)) + '</div>' +
              '<div class="progres" style="margin:12px 0 6px"><i style="width:' + persen + '%"></i></div><div class="baris antara kecil"><span class="muted">' + x.lunas_ke + '/' + x.tenor + ' cicilan · ' + persen + '%</span><b class="num">sisa ' + esc(rp(x.sisa)) + '</b></div>' +
              (x.berikut && x.status === 'Berjalan' ? '<div class="muted kecil" style="margin-top:6px">' + ik('calendar', 'k') + ' Berikutnya ' + esc(F.tgl(x.berikut.jatuh_tempo)) + ' · ' + esc(rp(x.berikut.nominal)) + '</div>' : '') + '</a>';
          }).join('') + '</div>' : '<div class="kartu">' + X.kosong('credit-card', 'Belum ada paket cicilan di filter ini.', '<button class="btn" data-baru2>' + ik('plus') + 'Paket Baru</button>') + '</div>') + '</div>';
        var cariQ = M.debounce(function (v) { h.q = v; Router.tampilkan(true); }, 300);
        ctx.on('input', '#cCari', function (e, i) { cariQ(i.value.trim()); });
        ctx.on('click', '[data-f]', function (e, b) { h.filter = b.getAttribute('data-f'); Router.tampilkan(true); });
        ctx.on('click', '#cBaru, [data-baru2]', function () { formPaket(); });
        var ambilR = function (id) { var x = d.items.filter(function (y) { return y.id === id; })[0]; return x ? Promise.resolve(x) : Q('cicilan.list', { q: '', filter: '' }).then(function (z) { return z.items.filter(function (y) { return y.id === id; })[0]; }); };
        ctx.on('click', '[data-paket]', function (e, a) { e.preventDefault(); ambilR(a.getAttribute('data-paket')).then(detailPaket); });
        ctx.on('click', '[data-jt]', function (e, b) { ambilR(b.getAttribute('data-r')).then(function (x) { var c = x.jadwal.filter(function (y) { return y.id === b.getAttribute('data-jt'); })[0]; bayarCicilan(c, x); }).catch(UI.galat); });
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
    judul: 'Pengingat WhatsApp',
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
            : '<div class="kartu">' + X.kosong('message-circle', 'Tidak ada pengingat yang perlu dikirim hari ini. Pengingat H-1 jadwal, kontrol rutin, dan cicilan H-3/H-0 muncul otomatis di sini.') + '</div>');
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
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Pengingat WhatsApp</div><div class="sub">' + (oto ? 'Mode otomatis (Fonnte) · dikirim bertahap tiap menit' : 'Mode semi-otomatis · tombol membuka WhatsApp dengan pesan siap kirim') + '</div></div>' +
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
  function stInv() { var h = W.HST.inventaris = W.HST.inventaris || {}; if (h.q == null) h.q = ''; if (h.filter == null) h.filter = ''; return h; }
  function formBarang(b) {
    b = b || {}; var baru = !b.id;
    var isi = '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Nama barang *</label><input class="in" name="nama" autofocus></div>' +
      '<div class="form-grid dua"><div class="field"><label>Kategori</label><select class="in" name="kategori">' + X.opsi(lain('kategori_inventaris', ['Bahan habis pakai', 'Obat', 'Alat']), b.kategori || '', 'Pilih') + '</select></div>' +
      '<div class="field"><label>Satuan</label><select class="in" name="satuan">' + X.opsi(lain('satuan', ['pcs', 'box', 'botol', 'tube']), b.satuan || 'pcs') + '</select></div>' +
      (baru ? '<div class="field"><label>Stok awal</label><input class="in" type="number" min="0" name="stok" value="0"></div>' : '') +
      '<div class="field"><label>Stok minimum</label><input class="in" type="number" min="0" name="stok_min"></div>' +
      '<div class="field"><label>Kedaluwarsa</label><input class="in" type="date" name="kedaluwarsa"></div><div class="field"><label>Supplier</label><input class="in" name="supplier"></div></div>' +
      (!baru ? '<label class="baris"><input type="checkbox" name="aktif"> Barang aktif</label><div class="muted kecil">Ubah jumlah stok lewat tombol Masuk / Keluar / Penyesuaian agar riwayat tercatat.</div>' : '') + '</form>';
    UI.sheet({
      judul: baru ? 'Tambah Barang' : 'Ubah Barang', isi: isi,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); f.id = b.id || ''; if (baru) f.aktif = true; UI.kirim(btn, api.body, function () { return T('inv.simpan', { data: f }); }).then(function () { api.tutup(); UI.toast('Barang tersimpan.'); Router.muatUlang(); }).catch(function () { }); } }],
      saatBuka: function (el) { M.isiForm(el, { nama: b.nama, stok_min: b.stok_min, kedaluwarsa: b.kedaluwarsa, supplier: b.supplier, aktif: b.aktif !== false }); }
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
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('inv.mutasi', { barang_id: b.id, arah: f.arah, jumlah: +f.jumlah, keterangan: f.keterangan, referensi: f.referensi }); }).then(function (r) { api.tutup(); UI.toast('Stok ' + r.nama + ' sekarang ' + r.stok + '.'); Router.muatUlang(); }).catch(function () { }); } }],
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
  Router.daftar('inventaris', {
    judul: 'Inventaris',
    muat: function () { var h = W.HST.inventaris || {}; return [['inv.list', { q: h.q || '', filter: h.filter || '' }]]; },
    fab: function () { return ['owner', 'perawat'].indexOf(peran()) >= 0 ? { ikon: 'plus', label: 'Tambah Barang', aksi: function () { formBarang(); } } : null; },
    render: function (ctx) {
      var h = stInv();
      return Q('inv.list', { q: h.q, filter: h.filter }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas;
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Inventaris</div><div class="sub">Stok dipotong otomatis dari bahan standar tindakan saat rekam medis disimpan</div></div>' + (d.bisa_kelola ? '<button class="btn kecil" id="iBaru">' + ik('plus') + 'Tambah Barang</button>' : '') + '</div><div class="tumpuk">' +
          '<section class="kartu"><div class="stats">' + stat('package', r.total, 'Barang aktif') + stat('package-x', r.kritis, 'Stok kritis', r.kritis > 0) + stat('calendar-clock', r.kedaluwarsa, 'Kedaluwarsa ≤ ' + d.ambang + ' hari', r.kedaluwarsa > 0) + '</div></section>' +
          '<section class="kartu rapat"><div style="padding:16px 16px 8px" class="tumpuk s"><label class="cari-pil">' + ik('search') + '<input id="iCari" type="search" placeholder="Nama barang, kategori, supplier…" value="' + esc(h.q) + '"></label>' +
          chips([['', 'Semua'], ['kritis', 'Stok kritis', r.kritis], ['kedaluwarsa', 'Kedaluwarsa', r.kedaluwarsa]].concat(d.bisa_kelola ? [['nonaktif', 'Nonaktif']] : []), h.filter, 'data-f') + '</div>' +
          (d.items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Barang</th><th style="text-align:right">Stok</th><th>Kedaluwarsa</th><th>Supplier</th><th></th></tr></thead><tbody>' + d.items.map(function (b) {
            var persen = Math.min(100, b.stok_min ? b.stok / (b.stok_min * 3) * 100 : 100);
            return '<tr class="' + (b.aktif ? '' : 'nonaktif') + '"><td><b>' + esc(b.nama) + '</b><div class="muted kecil">' + esc(b.kategori || '-') + '</div></td>' +
              '<td style="text-align:right;min-width:120px"><b class="num">' + b.stok + '</b> <span class="muted kecil">' + esc(b.satuan) + '</span><div class="progres kecil' + (b.kritis ? ' merah' : '') + '"><i style="width:' + Math.max(3, persen) + '%"></i></div><div class="muted kecil">min ' + b.stok_min + '</div></td>' +
              '<td>' + (b.kedaluwarsa ? '<span class="num">' + esc(F.tgl(b.kedaluwarsa)) + '</span>' : '<span class="muted">–</span>') + (b.exp_lewat ? ' <span class="badge merah">Lewat</span>' : b.exp_dekat ? ' <span class="badge kuning">Segera</span>' : '') + (b.kritis ? ' <span class="badge ' + (b.habis ? 'merah' : 'kuning') + '">' + (b.habis ? 'Habis' : 'Kritis') + '</span>' : '') + '</td>' +
              '<td class="muted">' + esc(b.supplier || '–') + '</td><td style="text-align:right;white-space:nowrap">' +
              (d.bisa_pakai ? '<button class="btn ghost kecil" data-mut="' + esc(b.id) + '">' + ik(peran() === 'dokter' ? 'minus' : 'arrow-down-to-line', 'k') + (peran() === 'dokter' ? 'Pakai' : 'Mutasi') + '</button> ' : '') +
              '<button class="ib kecil" data-riw="' + esc(b.id) + '" aria-label="Riwayat">' + ik('history', 'k') + '</button>' + (d.bisa_kelola ? '<button class="ib kecil" data-ubah="' + esc(b.id) + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : X.kosong('package', 'Tidak ada barang di filter ini.')) + '</section>' +
          (d.mutasi.length ? '<section class="kartu"><div class="kartu-head"><h2>Mutasi Terbaru</h2></div><div class="list-sederhana">' + d.mutasi.slice(0, 10).map(function (m) {
            var masuk = m.arah === 'Masuk' || (m.arah === 'Penyesuaian' && m.jumlah >= 0);
            return '<div><span class="kotak-ik" style="color:' + (masuk ? 'var(--positive)' : 'var(--expense)') + '">' + ik(masuk ? 'arrow-down-to-line' : 'arrow-up-from-line', 'k') + '</span><div class="grow" style="min-width:0"><b class="trunc" style="display:block">' + esc(m.barang) + '</b><div class="muted kecil trunc">' + esc(m.arah) + ' · ' + esc(m.keterangan || '') + ' · ' + esc(m.oleh || '') + '</div></div><div style="text-align:right"><b class="num">' + (masuk ? '+' : '−') + Math.abs(m.jumlah) + '</b><div class="muted kecil">' + esc(F.tglPendek(m.tanggal)) + '</div></div></div>';
          }).join('') + '</div></section>' : '') + '</div>';
        var cari = function (id) { return d.items.filter(function (b) { return b.id === id; })[0]; };
        var cariQ = M.debounce(function (v) { h.q = v; Router.tampilkan(true); }, 300);
        ctx.on('input', '#iCari', function (e, i) { cariQ(i.value.trim()); });
        ctx.on('click', '[data-f]', function (e, b) { h.filter = b.getAttribute('data-f'); Router.tampilkan(true); });
        ctx.on('click', '#iBaru', function () { formBarang(); });
        ctx.on('click', '[data-ubah]', function (e, b) { formBarang(cari(b.getAttribute('data-ubah'))); });
        ctx.on('click', '[data-mut]', function (e, b) { formMutasi(cari(b.getAttribute('data-mut'))); });
        ctx.on('click', '[data-riw]', function (e, b) { riwayatBarang(b.getAttribute('data-riw')); });
      });
    }
  });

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
  function formPengeluaran(x) {
    x = x || {}; var nota = x.nota || '';
    UI.sheet({
      judul: x.id ? 'Ubah Pengeluaran' : 'Catat Pengeluaran',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="form-grid dua"><div class="field"><label>Tanggal *</label><input class="in" type="date" name="tanggal" max="' + F.hariIni() + '" value="' + esc(x.tanggal || F.hariIni()) + '"></div>' +
        '<div class="field"><label>Kategori *</label><select class="in" name="kategori">' + X.opsi(lain('kategori_pengeluaran', ['Bahan & alat', 'Gaji', 'Sewa', 'Listrik & air', 'Lainnya']), x.kategori || '', 'Pilih') + '</select></div></div>' +
        '<div class="field"><label>Nominal *</label>' + inRp('nominal', x.nominal) + '</div><div class="field"><label>Keterangan</label><input class="in" name="keterangan" value="' + esc(x.keterangan || '') + '"></div>' +
        '<div class="field"><label>Nota (opsional)</label><div class="baris wrap"><button type="button" class="btn ghost kecil" id="fpNota">' + ik('upload', 'k') + 'Unggah nota</button><span class="muted kecil" id="fpNotaN">' + (nota ? 'Sudah ada nota' : 'Belum ada berkas') + '</span></div></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); var data = { id: x.id || '', tanggal: f.tanggal, kategori: f.kategori, nominal: angka(f.nominal), keterangan: f.keterangan, nota: nota }; UI.kirim(btn, api.body, function () { return T('keu.pengeluaran', { data: data }); }).then(function () { api.tutup(); UI.toast('Pengeluaran tersimpan.'); Router.muatUlang(); }).catch(function () { }); } }],
      saatBuka: function (b) {
        pasangRp(b);
        $('#fpNota', b).onclick = function () { M.pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (fs) { if (!fs[0]) return; $('#fpNotaN', b).textContent = 'Mengunggah…'; return M.kompres(fs[0], { maks: 1600, batasKB: 700 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'nota', ref_id: '', nama: 'nota_' + F.hariIni() + '_' + k.nama, mime: k.mime, data: k.data }); }).then(function (r) { nota = r.id; $('#fpNotaN', b).textContent = r.nama; }); }).catch(function (e) { $('#fpNotaN', b).textContent = 'Gagal'; UI.galat(e); }); };
      }
    });
  }
  function eksporExcel(d) {
    X.muatXLSX().then(function (XL) {
      var wb = XL.utils.book_new(), r = d.ringkas, add = function (nama, aoa) { XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(aoa), nama); };
      add('Ringkasan', [['Laporan Keuangan', (Sesi.boot.klinik || {}).nama || ''], ['Periode', d.dari + ' s/d ' + d.sampai], [], ['Pemasukan', r.pemasukan]].concat(d.owner ? [['Pengeluaran', r.pengeluaran], ['Laba sederhana', r.laba]] : []).concat([['Transaksi', r.transaksi], ['Kunjungan', r.kunjungan], ['Piutang', r.piutang], ['Tunggakan', r.tunggakan]]));
      add('Pembayaran', [['Tanggal', 'No. Kwitansi', 'Pasien', 'Jenis', 'Rincian', 'Dokter', 'Metode', 'Nominal', 'Kasir']].concat(d.pembayaran.map(function (b) { return [b.tanggal, b.no_kwitansi, b.pasien, b.jenis, b.rincian, b.dokter, b.metode, b.nominal, b.kasir]; })));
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
      '<div class="ring"><div>Pemasukan<b>' + esc(rp(r.pemasukan)) + '</b></div>' + (d.owner ? '<div>Pengeluaran<b>' + esc(rp(r.pengeluaran)) + '</b></div><div>Laba sederhana<b>' + esc(rp(r.laba)) + '</b></div>' : '') + '<div>Piutang<b>' + esc(rp(r.piutang)) + '</b></div></div>' +
      tb('Pembayaran diterima', ['Tanggal', 'Kwitansi', 'Pasien', 'Rincian', 'Metode', 'Nominal'], d.pembayaran.map(function (b) { return [b.tanggal, b.no_kwitansi, b.pasien, b.rincian, b.metode, b.nominal]; })) +
      (d.owner ? tb('Pengeluaran', ['Tanggal', 'Kategori', 'Keterangan', 'Nominal'], d.pengeluaran.map(function (x) { return [x.tanggal, x.kategori, x.keterangan || '', Number(x.nominal)]; })) : '') +
      tb('Piutang', ['Tanggal', 'Pasien', 'Jenis', 'Status', 'Nominal'], d.piutang.map(function (x) { return [x.tanggal, x.pasien, x.jenis, x.status, x.nominal]; })) + '</body></html>';
    var s = UI.sheet({ judul: 'Laporan PDF', lebar: true, isi: '<div class="tumpuk"><iframe id="lpF" title="Pratinjau laporan" style="width:100%;height:520px;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe><div class="baris" style="justify-content:flex-end"><button class="btn" id="lpCetak">' + ik('printer') + 'Cetak / Simpan PDF</button></div></div>' });
    var f = $('#lpF', s.body); f.srcdoc = html;
    $('#lpCetak', s.body).onclick = function () { f.contentWindow.focus(); f.contentWindow.print(); };
  }
  Router.daftar('laporan', {
    judul: 'Keuangan & Laporan',
    muat: function () { var h = W.HST.laporan || {}; return [['lap.data', { dari: h.dari || '', sampai: h.sampai || '', dokter_id: h.dokter_id || '' }]]; },
    fab: function () { return peran() === 'owner' ? { ikon: 'plus', label: 'Catat Pengeluaran', aksi: function () { formPengeluaran(); } } : null; },
    render: function (ctx) {
      var owner = peran() === 'owner', h = W.HST.laporan = W.HST.laporan || { preset: owner ? 'bulan' : 'hari', tab: 'pembayaran', dokter_id: '' };
      if (!h.dari) { var p = presetLap(h.preset); h.dari = p[0]; h.sampai = p[1]; }
      return Q('lap.data', { dari: h.dari, sampai: h.sampai, dokter_id: h.dokter_id }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas, totMetode = d.metode.reduce(function (a, x) { return a + x.nilai; }, 0);
        var tabs = [['pembayaran', 'Pembayaran', d.pembayaran.length]].concat(owner ? [['pengeluaran', 'Pengeluaran', d.pengeluaran.length]] : []).concat([['piutang', 'Piutang', d.piutang.length], ['stok', 'Pemakaian Stok']]);
        var tabel = '';
        if (h.tab === 'pembayaran') tabel = d.pembayaran.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kwitansi</th><th>Pasien</th><th>Rincian</th><th>Metode</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.pembayaran.map(function (b) { return '<tr class="klik" data-kw="' + esc(b.id) + '"><td class="num">' + esc(F.tglPendek(b.tanggal)) + '</td><td class="mono kecil">' + esc(b.no_kwitansi) + '</td><td>' + esc(b.pasien) + '</td><td><div class="trunc" style="max-width:240px">' + esc(b.rincian) + '</div><div class="muted kecil">' + esc(b.jenis) + (b.dokter ? ' · ' + esc(b.dokter) : '') + '</div></td><td>' + esc(b.metode) + '</td><td class="num" style="text-align:right">' + esc(rp(b.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('receipt', 'Belum ada pembayaran di periode ini.');
        else if (h.tab === 'pengeluaran') tabel = d.pengeluaran.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th><th></th></tr></thead><tbody>' + d.pengeluaran.map(function (x) { return '<tr><td class="num">' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '') + (x.nota ? ' <button class="ib kecil" data-nota="' + esc(x.nota) + '" aria-label="Lihat nota">' + ik('paperclip', 'k') + '</button>' : '') + '</td><td class="num" style="text-align:right">' + esc(rp(x.nominal)) + '</td><td style="text-align:right;white-space:nowrap"><button class="ib kecil" data-ubah-pg="' + esc(x.id) + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-hapus-pg="' + esc(x.id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('wallet', 'Belum ada pengeluaran di periode ini.', '<button class="btn" data-pg-baru>' + ik('plus') + 'Catat Pengeluaran</button>');
        else if (h.tab === 'piutang') tabel = d.piutang.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal / jatuh tempo</th><th>Pasien</th><th>Jenis</th><th>Status</th><th style="text-align:right">Nominal</th></tr></thead><tbody>' + d.piutang.map(function (x) { return '<tr><td class="num">' + esc(F.tgl(x.tanggal)) + '</td><td>' + esc(x.pasien) + '</td><td>' + esc(x.jenis) + '</td><td>' + badge(x.status) + '</td><td class="num" style="text-align:right">' + esc(rp(x.nominal)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('hand-coins', 'Tidak ada piutang.');
        else tabel = d.pemakaian_stok.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Barang</th><th style="text-align:right">Keluar</th><th style="text-align:right">Otomatis dari tindakan</th></tr></thead><tbody>' + d.pemakaian_stok.map(function (x) { return '<tr><td>' + esc(x.nama) + '</td><td class="num" style="text-align:right">' + x.jumlah + ' ' + esc(x.satuan) + '</td><td class="num" style="text-align:right">' + x.otomatis + '</td></tr>'; }).join('') + '</tbody></table></div>' : X.kosong('package', 'Belum ada pemakaian stok di periode ini.');
        var bulanan = d.bulanan.map(function (b) { return { bulan: b.bulan, pemasukan: Math.round(b.pemasukan / 1e5) / 10, pengeluaran: Math.round(b.pengeluaran / 1e5) / 10 }; });
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Keuangan & Laporan</div><div class="sub">' + esc(F.tgl(d.dari)) + (d.sampai !== d.dari ? ' – ' + esc(F.tgl(d.sampai)) : '') + (owner ? '' : ' · admin melihat rekap harian (maks. 7 hari ke belakang)') + '</div></div>' +
          '<div class="baris wrap"><button class="btn ghost kecil" id="lXls">' + ik('file-spreadsheet', 'k') + 'Excel</button><button class="btn ghost kecil" id="lPdf">' + ik('printer', 'k') + 'PDF</button>' + (owner ? '<button class="btn kecil" id="lPg">' + ik('plus', 'k') + 'Pengeluaran</button>' : '') + '</div></div><div class="tumpuk">' +
          '<section class="kartu tumpuk s">' + (owner ? chips([['hari', 'Hari ini'], ['7', '7 hari'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['3', '90 hari']], h.preset, 'data-pre') : '') +
          '<div class="baris wrap"><label class="field" style="gap:2px"><span class="kecil muted">' + (owner ? 'Dari' : 'Tanggal') + '</span><input class="in" type="date" id="lDari" value="' + esc(d.dari) + '" max="' + F.hariIni() + '"' + (owner ? '' : ' min="' + tambahHari(F.hariIni(), -6) + '"') + '></label>' +
          (owner ? '<label class="field" style="gap:2px"><span class="kecil muted">Sampai</span><input class="in" type="date" id="lSampai" value="' + esc(d.sampai) + '" max="' + F.hariIni() + '"></label><label class="field" style="gap:2px"><span class="kecil muted">Dokter</span><select class="in" id="lDok">' + X.opsi(d.dokter.map(function (x) { return { v: x.id, l: x.nama }; }), h.dokter_id, 'Semua dokter') + '</select></label>' : '') + '</div></section>' +
          '<section class="kartu"><div class="stats">' + stat('trending-up', F.rpK(r.pemasukan), 'Pemasukan · ' + r.transaksi + ' transaksi') +
          (owner ? stat('trending-down', F.rpK(r.pengeluaran), 'Pengeluaran', true) + stat('wallet', (r.laba < 0 ? '−' : '') + F.rpK(Math.abs(r.laba)), 'Laba sederhana', r.laba < 0) : stat('calendar-check', r.kunjungan, 'Kunjungan')) +
          stat('hand-coins', F.rpK(r.piutang), 'Piutang · tunggakan ' + F.rpK(r.tunggakan), r.tunggakan > 0) + '</div></section>' +
          (owner ? '<section class="kartu"><div class="kartu-head"><h2>Pemasukan vs Pengeluaran</h2><span class="badge">12 bulan · juta Rp</span></div>' + Grafik.area(bulanan, [{ k: 'pemasukan', l: 'Pemasukan', w: '#3E8E6E' }, { k: 'pengeluaran', l: 'Pengeluaran', w: '#D9825B' }]) + '</section>' : '') +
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
        ctx.on('click', '#lPg, [data-pg-baru]', function () { formPengeluaran(); });
        ctx.on('click', '[data-kw]', function (e, tr) { bukaKwitansi(tr.getAttribute('data-kw')); });
        ctx.on('click', '[data-nota]', function (e, b) { X.lihatBerkas(b.getAttribute('data-nota'), 'Nota'); });
        ctx.on('click', '[data-ubah-pg]', function (e, b) { formPengeluaran(d.pengeluaran.filter(function (x) { return x.id === b.getAttribute('data-ubah-pg'); })[0]); });
        ctx.on('click', '[data-hapus-pg]', function (e, b) {
          var x = d.pengeluaran.filter(function (y) { return y.id === b.getAttribute('data-hapus-pg'); })[0];
          UI.konfirmasi({ judul: 'Hapus pengeluaran', pesan: 'Hapus <b>' + esc(x.kategori) + '</b> ' + esc(rp(x.nominal)) + '? Catatan tetap tersimpan di audit log.', ok: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('keu.pengeluaran', { hapus: true, id: x.id }).then(function () { UI.toast('Pengeluaran dihapus.'); Router.muatUlang(); }).catch(UI.galat); });
        });
      });
    }
  });
})(window);
