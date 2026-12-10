/* =====================================================================
 * MILLE DCMS — TANYA AI (v1.5.0)
 * Asisten untuk operator: cara pakai aplikasi, database (Sheets), teknis/pemasangan,
 * dan operasional klinik. Memakai penyedia AI yang aktif di menu Integrasi → AI
 * (aksi ai.tanya di AI.gs). Server menambahkan pengetahuan aplikasi + ringkasan
 * data hari ini sesuai peran (angka saja, tanpa nama pasien).
 * Riwayat obrolan disimpan di sessionStorage peramban ini saja (hilang saat tab ditutup).
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, esc = M.esc, ik = M.ik, D = document, CFG = W.CONFIG || {};   // CFG.DEMO diisi shell.js saat mulai
  var SARAN = [
    'Bagaimana alur pasien dari jadwal sampai kasir?',
    'Kenapa kartu pasien Selesai tidak bisa dipindahkan?',
    'Cara mengatur jam Shift 1 dan Shift 2?',
    'Ringkas kondisi klinik hari ini',
    'Data tidak berubah setelah saya edit di Google Sheets, kenapa?',
    'Cara upgrade aplikasi ke versi baru?'
  ];
  var st = { menunggu: false, aktif: null };

  function kunci() { return 'mdcms_tanya_' + (Sesi.uid || (Sesi.me && Sesi.me.id) || ''); }
  function muat() { try { return JSON.parse(sessionStorage.getItem(kunci()) || '[]'); } catch (e) { return []; } }
  function simpan(log) { try { sessionStorage.setItem(kunci(), JSON.stringify(log.slice(-40))); } catch (e) { } }

  /* Markdown ringan → HTML aman (teks di-escape dulu) */
  function md(teks) {
    var baris = esc(teks).split('\n'), out = [], daftar = null;
    var inline = function (s) { return s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'); };
    var tutup = function () { if (daftar) { out.push('</' + daftar + '>'); daftar = null; } };
    baris.forEach(function (b) {
      var m = b.match(/^\s*(?:[-*•]\s+)(.*)$/), n = b.match(/^\s*\d+[.)]\s+(.*)$/), h = b.match(/^\s*#{1,4}\s+(.*)$/);
      if (m || n) { var jenis = m ? 'ul' : 'ol'; if (daftar !== jenis) { tutup(); out.push('<' + jenis + '>'); daftar = jenis; } out.push('<li>' + inline((m || n)[1]) + '</li>'); return; }
      tutup();
      if (h) { out.push('<p><b>' + inline(h[1]) + '</b></p>'); return; }
      if (b.trim()) out.push('<p>' + inline(b) + '</p>');
    });
    tutup();
    return out.join('');
  }

  function gelembung(m, i) {
    if (m.r === 'u') return '<div class="ty-msg u">' + esc(m.t) + '</div>';
    return '<div class="ty-msg a">' + md(m.t) + '<div class="ty-meta">' + ik('bot', 'k') + '<span>' + esc(m.m || 'Asisten Mille') + '</span>' +
      '<button type="button" class="btn teks kecil" data-salin="' + i + '">' + ik('copy', 'k') + 'Salin</button></div></div>';
  }

  Router.daftar('tanya', {
    judul: 'Tanya AI', kerangka: false,
    render: function (ctx) {
      var cekAktif = CFG.DEMO ? Promise.resolve(true) : (st.aktif !== null ? Promise.resolve(st.aktif) : API.panggil('ai.status', {}, { diam: true }).then(function (d) { st.aktif = !!(d && d.aktif); return st.aktif; }, function () { return false; }));
      return cekAktif.then(function (aktif) {
        if (ctx.basi()) return;
        var log = muat(), owner = Sesi.me && Sesi.me.peran === 'owner';
        var info = !aktif ? '<div class="banner kuning">' + ik('info') + '<span>Belum ada penyedia AI aktif. ' + (owner ? '<a href="#/integrasi" style="font-weight:700;color:inherit;text-decoration:underline">Aktifkan di Integrasi → AI</a> (Gemini, Groq, OpenRouter, atau Mistral).' : 'Minta Owner mengaktifkannya di menu Integrasi → AI.') + '</span></div>'
          : (CFG.DEMO ? '<div class="banner biru">' + ik('info') + '<span>Mode Demo: jawaban diambil dari panduan bawaan aplikasi, tanpa AI sungguhan.</span></div>' : '');
        ctx.el.innerHTML =
          '<div class="hal-head"><div><div class="h1">Tanya AI</div><div class="sub">Asisten untuk pertanyaan seputar aplikasi, database, teknis, dan operasional klinik.</div></div>' +
          (log.length ? '<button class="btn ghost kecil" id="tyBaru">' + ik('rotate-ccw', 'k') + 'Obrolan baru</button>' : '') + '</div>' +
          '<div class="ty-wrap"><div class="tumpuk">' + info +
          (log.length ? '<div class="ty-log" id="tyLog">' + log.map(gelembung).join('') + (st.menunggu ? '<div class="ty-msg a muted">' + ik('loader-circle', 'k') + ' Sedang menyusun jawaban…</div>' : '') + '</div>'
            : '<div class="kartu tumpuk"><div class="baris">' + '<span class="kotak-ik">' + ik('bot') + '</span><div><b>Halo, ' + esc((Sesi.me && Sesi.me.nama) || '') + '!</b><div class="muted kecil">Tanyakan apa saja tentang Mille DCMS. Jawaban AI bisa keliru — periksa lagi untuk hal penting. Jangan menulis sandi atau token di sini.</div></div></div>' +
              '<div class="ty-saran">' + SARAN.map(function (s) { return '<button type="button" class="chip" data-saran="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div></div>') +
          '</div>' +
          '<form class="ty-form" id="tyForm" onsubmit="return false"><textarea id="tyIn" rows="1" maxlength="2000" placeholder="Tulis pertanyaan…" title="Enter kirim, Shift+Enter baris baru" aria-label="Pertanyaan"' + (aktif ? '' : ' disabled') + '></textarea>' +
          '<button class="btn" id="tyKirim" aria-label="Kirim"' + (aktif && !st.menunggu ? '' : ' disabled') + '>' + ik('send') + '</button></form></div>';

        function kirim(teks) {
          teks = String(teks || '').trim(); if (!teks || st.menunggu) return;
          var lg = muat(), riwayat = lg.slice(-8).map(function (m) { return { r: m.r, t: m.t }; });
          lg.push({ r: 'u', t: teks }); simpan(lg); st.menunggu = true; Router.tampilkan(true);
          API.panggil('ai.tanya', { pesan: teks, riwayat: riwayat }, { batasMs: 90000, diam: true }).then(function (r) {
            var l2 = muat(); l2.push({ r: 'a', t: r.jawab, m: r.penyedia ? r.penyedia + (r.model ? ' · ' + r.model : '') : '' }); simpan(l2);
          }).catch(function (er) {
            var l2 = muat(); l2.push({ r: 'a', t: '⚠️ ' + (er.message || 'Gagal menghubungi AI.'), m: 'Galat' }); simpan(l2);
          }).then(function () { st.menunggu = false; if (Router.saatIni.id === 'tanya') Router.tampilkan(true); });
        }
        ctx.on('click', '[data-saran]', function (e, b) { kirim(b.getAttribute('data-saran')); });
        ctx.on('click', '#tyKirim', function () { var i = $('#tyIn', ctx.el); kirim(i.value); });
        ctx.on('keydown', '#tyIn', function (e, i) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); kirim(i.value); } });
        ctx.on('input', '#tyIn', function (e, i) { i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px'; });
        ctx.on('click', '[data-salin]', function (e, b) { var m = muat()[+b.getAttribute('data-salin')]; if (!m) return; try { navigator.clipboard.writeText(m.t); UI.toast('Jawaban disalin.'); } catch (x) { UI.toast('Gagal menyalin.', 'info'); } });
        ctx.on('click', '#tyBaru', function () { if (st.menunggu) return; simpan([]); Router.tampilkan(true); });
        ctx.nanti(function () {
          var l = $('#tyLog', ctx.el); if (l) W.scrollTo(0, D.body.scrollHeight);
          var i = $('#tyIn', ctx.el); if (i && !i.disabled && W.matchMedia && W.matchMedia('(hover: hover)').matches) i.focus();
        });
      });
    }
  });

  /* Mode Demo: jawaban dari panduan bawaan (tanpa AI sungguhan) */
  function pasangDemo() {
    if (!W.CC || !CC.A || CC.A['ai.tanya']) return;
    CC.A['ai.tanya'] = { roles: ['owner', 'dokter', 'perawat', 'admin', 'bendahara'], fn: function (c, d) {
      var p = String(d.pesan || '').trim(); if (p.length < 2) { var e = new Error('Tulis pertanyaannya dulu.'); e.code = 'VALIDATION'; throw e; }
      return { jawab: CC.tanyaCadangan(p), penyedia: 'Demo (panduan bawaan)', model: '' };
    } };
  }
  pasangDemo();                                  // hanya dipakai saat Mode Demo (backend asli memakai AI.gs)
})(window);
