#!/usr/bin/env node
/* Build Mille DCMS:
 *  1. Salin shared/logika.js → backend/Logika.gs & docs/js/logika.js
 *  2. Bangun sprite ikon SVG (docs/js/ikon.js) dari daftar IKON (sumber: lucide-static)
 *  3. Samakan versi aset di docs/sw.js & index.html (?v=)
 *  4. Cek sintaks semua berkas JS/GS
 * Pakai: node tools/build.js [--ikon /path/lucide-static/icons]
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..');
const baca = p => fs.readFileSync(path.join(R, p), 'utf8');
const tulis = (p, s) => fs.writeFileSync(path.join(R, p), s);

// 1. logika bersama
const logika = baca('shared/logika.js');
const VERSI = (logika.match(/CC\.VERSI = '([^']+)'/) || [])[1];
// Versi aset frontend. Rilis yang hanya mengubah tampilan menaikkan nomor ini saja; logika & backend tetap memakai VERSI.
const VERSI_ASET = '2.1.0';
const kepala = '/* SALINAN OTOMATIS dari shared/logika.js — JANGAN DIEDIT. Jalankan: node tools/build.js */\n';
tulis('backend/Logika.gs', kepala + logika);
tulis('docs/js/logika.js', kepala + logika);

// 2. sprite ikon
const IKON = ('layout-dashboard calendar users file-heart receipt credit-card message-circle package chart-column database user-cog building-2 circle-user ' +
  'search sun moon bell menu x plus chevron-left chevron-right chevron-down chevron-up panel-left panel-left-close power log-out eye eye-off info ' +
  'triangle-alert circle-alert circle-check check phone pencil trash-2 archive archive-restore upload download camera image paperclip file-text ' +
  'clock calendar-check calendar-plus user-plus user-round stethoscope pill package-x more-horizontal more-vertical grid-2x2 list kanban ' +
  'arrow-right arrow-left move-right refresh-cw filter history sparkles shield-check key-round lock wifi-off loader-circle copy external-link ' +
  'smartphone hospital hand-coins wallet file-spreadsheet palette toggle-left toggle-right circle-dot users-round badge-check scroll-text package-check printer send banknote trending-up trending-down arrow-down-to-line arrow-up-from-line qr-code minus rotate-ccw settings-2 bell-off ban list-checks calendar-clock plug bot log-in link-2 tooth').split(/\s+/).filter(Boolean);
const iArg = process.argv.indexOf('--ikon');
const dirIkon = iArg > 0 ? process.argv[iArg + 1] : '/tmp/lucide/package/icons';
if (fs.existsSync(dirIkon)) {
  const simbol = [];
  IKON.forEach(n => {
    let f = path.join(dirIkon, n + '.svg');
    if (n === 'tooth') {   // ikon gigi buatan sendiri (Lucide tidak punya)
      simbol.push('<symbol id="i-tooth" viewBox="0 0 24 24"><path d="M7 3C4.8 3 3 4.8 3 7c0 2.6 1.2 4.8 1.8 7.4.5 2.1.8 4.6 2.2 6.1.7.7 1.7.3 2-.6l1.5-4.4c.3-.9 1.2-1.5 1.5-1.5s1.2.6 1.5 1.5l1.5 4.4c.3.9 1.3 1.3 2 .6 1.4-1.5 1.7-4 2.2-6.1.6-2.6 1.8-4.8 1.8-7.4 0-2.2-1.8-4-4-4-1.6 0-3 .9-4 2.1C10 3.9 8.6 3 7 3Z"/></symbol>');
      return;
    }
    if (!fs.existsSync(f)) { console.warn('⚠️  ikon tidak ada:', n); return; }
    const isi = fs.readFileSync(f, 'utf8').replace(/<!--.*?-->/gs, '').match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1].replace(/\s*\n\s*/g, '');
    simbol.push(`<symbol id="i-${n}" viewBox="0 0 24 24">${isi}</symbol>`);
  });
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${simbol.join('')}</svg>`;
  tulis('docs/js/ikon.js', '/* Sprite ikon (Lucide, ISC License) — dibangun tools/build.js */\n(function(){var d=document.createElement("div");d.innerHTML=' + JSON.stringify(sprite) + ';document.body.insertBefore(d.firstChild,document.body.firstChild);})();\n');
  console.log('✓ ikon:', simbol.length);
} else console.warn('⚠️  folder ikon tidak ditemukan, ikon.js tidak diperbarui');

// 3. versi aset
let sw = baca('docs/sw.js').replace(/const VERSI = '[^']*'/, `const VERSI = '${VERSI_ASET}'`);
tulis('docs/sw.js', sw);
let html = baca('docs/index.html').replace(/\?v=[\w.\-]+/g, '?v=' + VERSI_ASET);
tulis('docs/index.html', html);

// 4. cek sintaks
let gagal = 0;
const cek = d => fs.readdirSync(path.join(R, d)).filter(f => /\.(js|gs)$/.test(f)).forEach(f => {
  try { new vm.Script(baca(d + '/' + f), { filename: d + '/' + f }); } catch (e) { gagal++; console.error('✗', d + '/' + f, e.message); }
});
['backend', 'docs', 'docs/js', 'shared', 'tools', 'tests'].forEach(d => fs.existsSync(path.join(R, d)) && cek(d));
console.log(gagal ? `✗ ${gagal} berkas gagal cek sintaks` : `✓ build ${VERSI} (aset ${VERSI_ASET}) selesai, sintaks OK`);
process.exit(gagal ? 1 : 0);
