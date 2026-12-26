/* =====================================================================
 * MILLE DCMS — KWITANSI & CETAK (v2.0.0, PRD F5)
 * Setelah pembayaran tersimpan, kwitansi langsung tampil dari respons yang sama
 * (tanpa panggilan kedua) dan bisa dicetak (A5 / struk 80 / struk 58), diunduh
 * sebagai PDF asli, dikirim ke WhatsApp, atau dibagikan sebagai berkas (HP).
 * PDF dibuat sendiri di peramban: vektor, tanpa pustaka luar, tanpa CDN.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  var rp = F.rp;
  aksiBaca('kasir.kwitansi kwitansi.cek resep.get');

  /* ---------------- Ukuran kertas (diingat per perangkat) ---------------- */
  var KERTAS = [['a5', 'A5'], ['80', 'Struk 80 mm'], ['58', 'Struk 58 mm']];
  function kertas(v) {
    try { if (v) localStorage.setItem('mdcms_kertas', v); v = v || localStorage.getItem('mdcms_kertas'); } catch (e) { }
    return KERTAS.some(function (k) { return k[0] === v; }) ? v : 'a5';
  }

  /* ---------------- QR ---------------- */
  function buatQR(teks) { try { var q = W.qrcode(0, 'M'); q.addData(teks); q.make(); return q; } catch (e) { return null; } }
  function svgQR(teks) { var q = buatQR(teks); return q ? q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }) : ''; }
  function urlCek(k) { return location.origin + location.pathname + '#/cek-kwitansi?no=' + encodeURIComponent(k.no) + '&k=' + encodeURIComponent(k.kode); }

  /* ---------------- HTML cetak ---------------- */
  function gaya(uk, warna) {
    var struk = uk !== 'a5', lebar = uk === '58' ? 48 : 72;
    return (struk ? '@page{size:' + uk + 'mm auto;margin:0}body{width:' + lebar + 'mm;margin:0 auto;padding:3mm 0 6mm;font:' + (uk === '58' ? 11 : 12) + 'px/1.4 Arial,Helvetica,sans-serif;color:#000}' : '@page{size:A5;margin:12mm}body{margin:0;padding:18px;font:13px/1.5 "Plus Jakarta Sans",system-ui,Arial,sans-serif;color:#1d2a33}') +
      '*{box-sizing:border-box}@media print{body{padding:' + (struk ? '2mm 0 4mm' : '0') + '}}' +
      'h1{font-size:' + (struk ? 15 : 17) + 'px;margin:0;color:' + (struk ? '#000' : warna) + '}.mono{font-family:ui-monospace,Consolas,monospace}.abu{color:' + (struk ? '#000' : '#5a6670') + '}' +
      '.kop{display:flex;gap:12px;align-items:center;border-bottom:' + (struk ? '1px dashed #000' : '2px solid ' + warna) + ';padding-bottom:8px;' + (struk ? 'flex-direction:column;text-align:center;gap:4px;' : '') + '}.kop img{width:' + (struk ? 40 : 48) + 'px;height:' + (struk ? 40 : 48) + 'px;object-fit:contain}.kop div div{font-size:11px}' +
      '.judul{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:12px 0 8px;flex-wrap:wrap}.judul h2{font-size:' + (struk ? 13 : 15) + 'px;letter-spacing:.1em;margin:0}' +
      '.info{display:grid;grid-template-columns:' + (struk ? '64px' : '110px') + ' 1fr;gap:2px 8px;margin:6px 0 10px}' +
      'table{width:100%;border-collapse:collapse}td{padding:' + (struk ? '3px 0' : '6px 0') + ';border-bottom:1px ' + (struk ? 'dashed #999' : 'solid #e3e7ea') + ';vertical-align:top}.k{text-align:right;white-space:nowrap;padding-left:8px}tr.rk td{border:0;padding:3px 0}tr.tot td{border:0;font-weight:700;font-size:' + (struk ? 14 : 16) + 'px;padding-top:8px}' +
      '.cap{display:inline-block;border:2px solid ' + (struk ? '#000' : '#2f7d5d') + ';color:' + (struk ? '#000' : '#2f7d5d') + ';font-weight:700;padding:2px 12px;border-radius:6px}.cap.sisa{border-color:' + (struk ? '#000' : '#b4552b') + ';color:' + (struk ? '#000' : '#b4552b') + '}' +
      '.kaki{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:16px;' + (struk ? 'flex-direction:column;align-items:center;text-align:center;' : '') + '}.qr{text-align:center;font-size:10px}.qr svg{width:92px;height:92px}.ttd{text-align:center;min-width:140px}.ttd .g{height:' + (struk ? 8 : 48) + 'px}' +
      '.rx{font-size:22px;font-weight:700;font-style:italic;color:' + (struk ? '#000' : warna) + '}.obat{padding:8px 0;border-bottom:1px ' + (struk ? 'dashed #999' : 'solid #e3e7ea') + '}.obat b{font-size:' + (struk ? 13 : 15) + 'px}.awas{border:1.5px solid #a63b3b;color:#a63b3b;border-radius:6px;padding:4px 10px;margin:8px 0}';
  }
  function warnaAman(w) { return /^#[0-9a-fA-F]{6}$/.test(w || '') ? w : '#1F5A73'; }
  function kop(kl) { return '<div class="kop">' + (kl.logo ? '<img src="' + esc(kl.logo) + '" alt="" referrerpolicy="no-referrer">' : '') + '<div><h1>' + esc(kl.nama || 'Klinik Gigi') + '</h1><div class="abu">' + esc([kl.alamat, kl.telepon].filter(Boolean).join(' · ')) + '</div></div></div>'; }
  function dokumen(judul, uk, warna, isi) { return '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(judul) + '</title><style>' + gaya(uk, warnaAman(warna)) + '</style></head><body>' + isi + '</body></html>'; }
  function judulKw(k) { return 'KWITANSI' + (k.tahap === 'DP' ? ' DP' : k.tahap === 'Pelunasan' ? ' PELUNASAN' : ''); }
  function htmlKwitansi(k, uk) {
    var kl = k.klinik || {}, bertahap = k.sisa > 0 || k.dibayar_sebelum > 0 || k.diskon > 0;
    var rk = function (l, v) { return '<tr class="rk"><td class="abu">' + l + '</td><td class="k">' + esc(v) + '</td></tr>'; };
    return dokumen('Kwitansi ' + k.no, uk, kl.warna, kop(kl) +
      '<div class="judul"><h2>' + judulKw(k) + '</h2><span class="mono">' + esc(k.no) + '</span></div>' +
      '<div class="info"><span class="abu">Tanggal</span><b>' + esc(F.tgl(k.tanggal)) + (k.waktu ? ' · ' + esc(String(k.waktu).slice(11, 16)) : '') + '</b><span class="abu">Dari</span><b>' + esc(k.pasien) + (k.no_rm ? ' <span class="mono" style="font-weight:400">(' + esc(k.no_rm) + ')</span>' : '') + '</b><span class="abu">Metode</span><b>' + esc(k.metode) + '</b></div>' +
      '<table>' + (k.rincian || []).map(function (r) { var q = Number(r.qty) || 1; return '<tr><td>' + esc(r.nama) + (q > 1 ? ' × ' + q : '') + '</td><td class="k">' + esc(rp(r.harga * q)) + '</td></tr>'; }).join('') +
      (k.diskon > 0 ? rk('Diskon', '− ' + rp(k.diskon)) : '') + (bertahap ? rk('Total perawatan', rp(k.total)) : '') + (k.dibayar_sebelum > 0 ? rk('Sudah dibayar', rp(k.dibayar_sebelum)) : '') +
      '<tr class="tot"><td>' + (k.tahap === 'DP' ? 'DP dibayar' : k.tahap === 'Pelunasan' ? 'Pelunasan' : 'Dibayar') + '</td><td class="k">' + esc(rp(k.nominal)) + '</td></tr></table>' +
      (k.keterangan ? '<div class="abu" style="margin-top:4px">' + esc(k.keterangan) + '</div>' : '') +
      '<div style="margin-top:10px">' + (k.sisa > 0 ? '<span class="cap sisa">Sisa pelunasan ' + esc(rp(k.sisa)) + '</span>' : '<span class="cap">LUNAS</span>') + '</div>' +
      '<div class="kaki"><div class="qr">' + (svgQR(urlCek(k)) || '') + '<div class="abu">Pindai untuk cek keaslian<br><span class="mono">' + esc(k.kode) + '</span></div></div>' +
      '<div class="ttd"><div class="abu">Petugas</div><div class="g"></div><b>' + esc(k.diterima_oleh || '') + '</b></div></div>');
  }
  function htmlResep(r, uk) {
    var kl = r.klinik || {};
    return dokumen('Resep ' + r.pasien, uk, kl.warna, kop(kl) +
      '<div class="judul"><h2>RESEP OBAT</h2><span class="mono">' + esc(F.tgl(r.tanggal)) + '</span></div>' +
      '<div class="info"><span class="abu">Dokter</span><b>' + esc(r.dokter || '-') + '</b>' + (r.sip ? '<span class="abu">SIP</span><span class="mono">' + esc(r.sip) + '</span>' : '') + '<span class="abu">Pasien</span><b>' + esc(r.pasien) + (r.umur != null ? ' (' + r.umur + ' th)' : '') + '</b><span class="abu">No. RM</span><span class="mono">' + esc(r.no_rm) + '</span></div>' +
      (r.alergi ? '<div class="awas"><b>Alergi:</b> ' + esc(r.alergi) + '</div>' : '') + '<div class="rx">R/</div>' +
      r.item.map(function (x) { return '<div class="obat"><b>' + esc(x.nama) + '</b> <span class="mono">No. ' + x.jumlah + ' ' + esc(x.satuan || '') + '</span><div>S. ' + esc(x.aturan) + (x.luar ? ' <span class="abu">(beli di apotek)</span>' : '') + '</div></div>'; }).join('') +
      (r.catatan ? '<div style="margin-top:8px"><span class="abu">Catatan:</span> ' + esc(r.catatan) + '</div>' : '') +
      '<div class="kaki" style="justify-content:flex-end"><div class="ttd"><div class="abu">Dokter</div><div class="g"></div><b>' + esc(r.dokter || '') + '</b></div></div>');
  }

  /* ---------------- PDF vektor buatan sendiri (Helvetica bawaan PDF) ---------------- */
  var LB = {
    F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
  };
  function teksPdf(s) { return String(s == null ? '' : s).replace(/[–—−]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/•/g, '·').replace(/\s+/g, ' ').replace(/[^\x20-\x7e\xa1-\xff]/g, '?'); }
  function lebarTeks(s, uk, f) { var w = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i) - 32; w += LB[f][c] || 556; } return w * uk / 1000; }
  function bungkus(s, uk, f, maks) {
    var out = [], cur = '';
    teksPdf(s).split(' ').forEach(function (k) {
      while (lebarTeks(k, uk, f) > maks) { var n = k.length; while (n > 1 && lebarTeks(k.slice(0, n), uk, f) > maks) n--; if (cur) { out.push(cur); cur = ''; } out.push(k.slice(0, n)); k = k.slice(n); }
      var c = cur ? cur + ' ' + k : k; if (lebarTeks(c, uk, f) > maks) { out.push(cur); cur = k; } else cur = c;
    });
    if (cur || !out.length) out.push(cur); return out;
  }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return (v / 255).toFixed(3); }).join(' '); }
  /* Gambar dikumpulkan dengan y dari ATAS; tinggi halaman mengikuti isi (minimal A5). */
  function KanvasPdf(lebar, tinggi) {
    var ops = [], self = this; this.w = lebar; this.h = tinggi; this.gambar = null;
    var n2 = function (v) { return (Math.round(v * 100) / 100).toString(); };
    this.teks = function (x, y, s, o) {
      o = o || {}; var f = o.tebal ? 'F2' : 'F1', uk = o.uk || 10; s = teksPdf(s);
      var w = lebarTeks(s, uk, f); if (o.rata === 'kanan') x -= w; else if (o.rata === 'tengah') x -= w / 2;
      ops.push(function (H) { return 'BT /' + f + ' ' + uk + ' Tf ' + rgb(o.warna || '#1d2a33') + ' rg ' + n2(x) + ' ' + n2(H - y) + ' Td (' + s.replace(/([\\()])/g, '\\$1') + ') Tj ET'; }); return w;
    };
    this.garis = function (x1, y1, x2, y2, warna, tebal) { ops.push(function (H) { return rgb(warna) + ' RG ' + (tebal || .7) + ' w ' + n2(x1) + ' ' + n2(H - y1) + ' m ' + n2(x2) + ' ' + n2(H - y2) + ' l S'; }); };
    this.kotak = function (x, y, w, h, warna, isi) { ops.push(function (H) { return (isi ? rgb(warna) + ' rg ' : rgb(warna) + ' RG 1.4 w ') + n2(x) + ' ' + n2(H - y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re ' + (isi ? 'f' : 'S'); }); };
    this.qr = function (x, y, sisi, q) {
      var n = q.getModuleCount(), s = sisi / n;
      ops.push(function (H) { var a = '0 0 0 rg'; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) { var c0 = c; while (c + 1 < n && q.isDark(r, c + 1)) c++; a += ' ' + n2(x + c0 * s) + ' ' + n2(H - y - (r + 1) * s) + ' ' + n2((c - c0 + 1) * s) + ' ' + n2(s) + ' re'; } return a + ' f'; });
    };
    this.jpeg = function (x, y, w, h, g) { self.gambar = g; ops.push(function (H) { return 'q ' + n2(w) + ' 0 0 ' + n2(h) + ' ' + n2(x) + ' ' + n2(H - y - h) + ' cm /Im1 Do Q'; }); };
    this.simpan = function (judul) {
      var H = self.h, isi = ops.map(function (f) { return f(H); }).join('\n'), g = self.gambar;
      var obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n2(self.w) + ' ' + n2(H) + '] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >>' + (g ? ' /XObject << /Im1 8 0 R >>' : '') + ' >> >>',
        '<< /Length ' + isi.length + ' >>\nstream\n' + isi + '\nendstream',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        '<< /Title (' + teksPdf(judul).replace(/([\\()])/g, '\\$1') + ') /Producer (Mille DCMS) >>'];
      if (g) obj.push('<< /Type /XObject /Subtype /Image /Width ' + g.w + ' /Height ' + g.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.data.length + ' >>\nstream\n' + g.data + '\nendstream');
      var out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', pos = [];
      obj.forEach(function (o, i) { pos.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
      var x = out.length; out += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + pos.map(function (p) { return ('000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root 1 0 R /Info 7 0 R >>\nstartxref\n' + x + '\n%%EOF';
      var b = new Uint8Array(out.length); for (var i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
      return new Blob([b], { type: 'application/pdf' });
    };
  }
  /* Logo klinik → JPEG (dimuat sekali). Bila server gambar menolak, PDF tetap jadi tanpa logo. */
  var _logo = {};
  function muatLogo(url) {
    if (!url) return Promise.resolve(null);
    if (_logo[url]) return _logo[url];
    var m = String(url).match(/(?:\/d\/|[?&]id=)([\w-]{20,})/), src = /^data:/.test(url) || !m ? url : 'https://lh3.googleusercontent.com/d/' + m[1] + '=w256';
    return (_logo[url] = new Promise(function (ok) {
      var img = new Image(); if (!/^data:/.test(src)) { img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer'; }
      img.onload = function () { try { var s = Math.min(1, 256 / Math.max(img.width, img.height)), c = D.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); ok({ w: c.width, h: c.height, data: atob(c.toDataURL('image/jpeg', .9).split(',')[1]) }); } catch (e) { ok(null); } };
      img.onerror = function () { ok(null); }; img.src = src; setTimeout(function () { ok(null); }, 3000);
    }));
  }
  function pdfKwitansi(k, logo) {
    var kl = k.klinik || {}, warna = warnaAman(kl.warna), w = 419.53, L = 34, R = w - 34, abu = '#5a6670', y = 34;
    var p = new KanvasPdf(w, 595.28), x = L;
    if (logo) { var s = Math.min(44 / logo.w, 44 / logo.h); p.jpeg(L, y, logo.w * s, logo.h * s, logo); x = L + 54; }
    p.teks(x, y + 16, kl.nama || 'Klinik Gigi', { tebal: 1, uk: 15, warna: warna });
    var ya = y + 30; bungkus([kl.alamat, kl.telepon].filter(Boolean).join(' · '), 8.5, 'F1', R - x).slice(0, 2).forEach(function (b) { p.teks(x, ya, b, { uk: 8.5, warna: abu }); ya += 11; });
    y = Math.max(y + 52, ya + 2); p.garis(L, y, R, y, warna, 1.6); y += 24;
    p.teks(L, y, judulKw(k), { tebal: 1, uk: 13 }); p.teks(R, y, k.no, { uk: 10, rata: 'kanan' }); y += 20;
    [['Tanggal', F.tgl(k.tanggal) + (k.waktu ? ' · ' + String(k.waktu).slice(11, 16) : '')], ['Diterima dari', k.pasien + (k.no_rm ? ' (' + k.no_rm + ')' : '')], ['Metode', k.metode]].forEach(function (b) { p.teks(L, y, b[0], { warna: abu }); bungkus(b[1], 10, 'F2', R - L - 90).forEach(function (t) { p.teks(L + 90, y, t, { tebal: 1 }); y += 15; }); });
    y += 6; p.garis(L, y, R, y, '#d5dde2'); y += 16;
    (k.rincian || []).forEach(function (r) { var q = Number(r.qty) || 1; p.teks(R, y, rp(r.harga * q), { rata: 'kanan' }); bungkus(r.nama + (q > 1 ? ' × ' + q : ''), 10, 'F1', R - L - 100).forEach(function (t) { p.teks(L, y, t); y += 13; }); y += 2; p.garis(L, y - 5, R, y - 5, '#e3e7ea', .5); y += 9; });
    var rk = function (l, v) { p.teks(L, y, l, { warna: abu }); p.teks(R, y, v, { rata: 'kanan' }); y += 15; };
    if (k.diskon > 0) rk('Diskon', '- ' + rp(k.diskon));
    if (k.sisa > 0 || k.dibayar_sebelum > 0 || k.diskon > 0) rk('Total perawatan', rp(k.total));
    if (k.dibayar_sebelum > 0) rk('Sudah dibayar', rp(k.dibayar_sebelum));
    y += 6; p.teks(L, y, k.tahap === 'DP' ? 'DP dibayar' : k.tahap === 'Pelunasan' ? 'Pelunasan' : 'Dibayar', { tebal: 1, uk: 13 }); p.teks(R, y, rp(k.nominal), { tebal: 1, uk: 13, rata: 'kanan' }); y += 16;
    if (k.keterangan) bungkus(k.keterangan, 9, 'F1', R - L).forEach(function (t) { p.teks(L, y, t, { uk: 9, warna: abu }); y += 12; });
    y += 8; var cap = k.sisa > 0 ? 'Sisa pelunasan ' + rp(k.sisa) : 'LUNAS', wc = k.sisa > 0 ? '#b4552b' : '#2f7d5d', lb = lebarTeks(teksPdf(cap), 11, 'F2');
    p.kotak(L, y, lb + 20, 20, wc); p.teks(L + 10, y + 14, cap, { tebal: 1, uk: 11, warna: wc }); y += 40;
    var bawah = Math.max(y, 595.28 - 34 - 104), q = buatQR(urlCek(k));
    if (q) p.qr(L, bawah, 78, q);
    p.teks(L, bawah + 91, 'Pindai untuk cek keaslian', { uk: 7.5, warna: abu }); p.teks(L, bawah + 101, k.kode, { uk: 8 });
    p.teks(R - 65, bawah + 14, 'Petugas', { warna: abu, rata: 'tengah' }); p.teks(R - 65, bawah + 78, k.diterima_oleh || '', { tebal: 1, rata: 'tengah' });
    p.h = Math.max(595.28, bawah + 104 + 30);
    return p.simpan('Kwitansi ' + k.no);
  }

  /* ---------------- Cetak lewat iframe ---------------- */
  function cetakBingkai(f) { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { UI.galat(e); } }
  /* o: { judul, html(ukuran), atas (html), tombol (html), pasang(body, api) } */
  function lembarCetak(o) {
    var uk = kertas();
    return UI.sheet({
      judul: o.judul, lebar: true,
      isi: '<div class="tumpuk">' + (o.atas || '') +
        '<div class="aksi-kw">' + '<button class="btn" id="kwCetak">' + ik('printer') + 'Cetak</button>' + (o.tombol || '') + '</div>' +
        '<div class="baris wrap kecil muted">Kertas <div class="seg" id="kwUk">' + KERTAS.map(function (k) { return '<button type="button" data-uk="' + k[0] + '" class="' + (k[0] === uk ? 'aktif' : '') + '">' + k[1] + '</button>'; }).join('') + '</div></div>' +
        '<iframe id="kwF" title="Pratinjau ' + esc(o.judul) + '" class="kw-bingkai"></iframe></div>',
      saatBuka: function (b, api) {
        var f = $('#kwF', b);
        f.onload = function () { try { f.style.height = Math.max(320, f.contentDocument.documentElement.scrollHeight + 4) + 'px'; } catch (e) { } };
        f.srcdoc = o.html(uk);
        $('#kwCetak', b).onclick = function () { cetakBingkai(f); };
        $('#kwUk', b).onclick = function (e) { var t = e.target.closest('[data-uk]'); if (!t) return; uk = kertas(t.getAttribute('data-uk')); $$('[data-uk]', b).forEach(function (x) { x.classList.toggle('aktif', x === t); }); f.srcdoc = o.html(uk); };
        if (o.pasang) o.pasang(b, api);
      }
    });
  }

  /* ---------------- Kwitansi: tampil, unduh, WhatsApp, bagikan ---------------- */
  function urlApp() { return location.origin + location.pathname; }
  /* k = data kwitansi + id + wa. baru = tepat setelah pembayaran. */
  function tampilKwitansi(k, baru) {
    var wa = k.wa || {}, nama = 'Kwitansi_' + String(k.no).replace(/[^\w-]+/g, '-') + '.pdf', pdf = null;
    var atas = baru ? '<div class="banner hijau besar">' + ik('circle-check') + '<span><b>Pembayaran ' + esc(rp(k.nominal)) + ' berhasil dicatat.</b><br>' + (k.sisa > 0 ? 'DP diterima. Sisa pelunasan <b>' + esc(rp(k.sisa)) + '</b>.' : 'Tagihan lunas.') + (k.keterangan ? ' ' + esc(k.keterangan) + '.' : '') + '</span></div>' : '';
    if (wa.antre) atas += '<div class="banner biru">' + ik('message-circle') + '<span>Kwitansi juga sudah masuk antrean WhatsApp otomatis.</span></div>';
    var bisaBagi = !!(navigator.canShare && W.File && matchMedia('(pointer: coarse)').matches);
    var s = lembarCetak({
      judul: baru ? 'Pembayaran berhasil' : 'Kwitansi', html: function (uk) { return htmlKwitansi(k, uk); }, atas: atas,
      tombol: '<button class="btn ghost" id="kwUnduh">' + ik('download') + 'Unduh PDF</button>' + (wa.optout ? '' : '<button class="btn hijau" id="kwWA">' + ik('message-circle') + 'Kirim WhatsApp</button>') +
        (bisaBagi ? '<button class="btn ghost" id="kwBagi">' + ik('send') + 'Bagikan PDF</button>' : '') + '<button class="btn teks" id="kwSalin">' + ik('copy') + 'Salin tautan cek</button>',
      pasang: function (b) {
        var siap = muatLogo((k.klinik || {}).logo).then(function (l) { return (pdf = pdfKwitansi(k, l)); });
        $('#kwUnduh', b).onclick = function () { siap.then(function (p) { var a = D.createElement('a'); a.href = URL.createObjectURL(p); a.download = nama; D.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); UI.toast('PDF kwitansi diunduh.'); }).catch(UI.galat); };
        if ($('#kwBagi', b)) $('#kwBagi', b).onclick = function () {
          var kirim = function (p) { var f = new File([p], nama, { type: 'application/pdf' }); if (!navigator.canShare({ files: [f] })) { $('#kwUnduh', b).click(); return; } return navigator.share({ files: [f], title: 'Kwitansi ' + k.no }).catch(function (e) { if (e.name !== 'AbortError') UI.galat(e); }); };
          if (pdf) kirim(pdf); else siap.then(kirim);
        };
        $('#kwSalin', b).onclick = function () { var u = urlCek(k); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { UI.toast('Tautan cek keaslian disalin.'); }, function () { W.prompt('Salin tautan ini:', u); }); };
        if ($('#kwWA', b)) $('#kwWA', b).onclick = function () { if (wa.nomor) kirimWA('', this); else tanyaNomor(); };
      }
    });
    /* Mode semi: tab WhatsApp dibuka SAAT ITU JUGA (masih di dalam klik) supaya tidak diblokir peramban; pencatatan menyusul diam-diam. */
    function kirimWA(nomor, btn) {
      var no = nomor || wa.nomor, langsung = wa.mode !== 'otomatis' && wa.pesan;
      if (langsung) W.open('https://wa.me/' + no + '?text=' + encodeURIComponent(wa.pesan), '_blank', 'noopener');
      return UI.kirim(btn, null, function () { return T('kasir.kirimWA', { id: k.id, nomor: nomor || '', app_url: urlApp() }, { diam: true, tanpaSegar: !nomor }); }).then(function (r) {
        wa.nomor = no;
        if (r.mode === 'otomatis') UI.toast('Kwitansi masuk antrean WhatsApp.'); else if (!langsung) W.open(r.url, '_blank', 'noopener');
      }).catch(function () { });
    }
    function tanyaNomor() {
      UI.sheet({
        judul: 'Nomor WhatsApp pasien', isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Nomor WhatsApp ' + esc(k.pasien) + '</label><input class="in" name="nomor" inputmode="tel" placeholder="0812xxxxxxx" autofocus><div class="bantu">Nomor ini sekaligus disimpan ke data pasien.</div></div></form>',
        tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim', ikon: 'message-circle', kelas: 'hijau', aksi: function (api) {
          var n = M.ambilForm(api.body).nomor.replace(/[^\d]/g, '').replace(/^0/, '62').replace(/^8/, '628');
          if (!/^62\d{8,13}$/.test(n)) { M.tampilGalat(api.body, { nomor: 'Contoh 0812xxxxxxx' }); return; }
          api.tutup(); kirimWA(n, $('#kwWA', s.body));
        } }]
      });
    }
    return s;
  }
  W.tampilKwitansi = tampilKwitansi;
  W.bukaKwitansi = function (idBayar) {
    var t = UI.sheet({ judul: 'Kwitansi', lebar: true, isi: '<div class="sk" style="height:420px"></div>' });
    Q('kasir.kwitansi', { id: idBayar, app_url: urlApp() }).then(function (k) { t.tutup(); tampilKwitansi(k); }, function (e) { t.tutup(); UI.galat(e); });
  };
  W.cetakResep = function (id) {
    Q('resep.get', { id: id }).then(function (r) { lembarCetak({ judul: 'Resep Obat', html: function (uk) { return htmlResep(r, uk); } }); }).catch(UI.galat);
  };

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
})(window);
