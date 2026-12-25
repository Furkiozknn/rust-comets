// Tek dosyalık index.html üretir.
// Kullanım: node build.mjs <node_modules klasörü> [--dev] [--out <dosya>] [--giris <js>]
//   Gerekenler: three 0.188 ve esbuild. Yazı tipleri (Rubik Distressed, Barlow Condensed) bu klasördedir.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const here = dirname(fileURLToPath(import.meta.url)), nm = resolve(process.argv[2] || join(here, 'node_modules')), dev = process.argv.includes('--dev'), arg = n => { const i = process.argv.indexOf(n); return i > 0 ? resolve(process.argv[i + 1]) : null; };
const hedef = arg('--out') || join(here, '..', 'index.html'), esbuild = createRequire(pathToFileURL(join(nm, 'x.js')))('esbuild'), r = f => readFileSync(join(here, f), 'utf8'), b64 = f => readFileSync(join(here, f)).toString('base64');
const out = await esbuild.build({ entryPoints: [arg('--giris') || join(here, 'main.js')], bundle: true, format: 'iife', minify: !dev, write: false, target: 'es2020', legalComments: 'none', alias: { K: here, three: join(nm, 'three/build/three.module.js') }, logLevel: 'warning', charset: 'utf8' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), css = existsSync(join(here, 'style.css')) ? (await esbuild.transform(r('style.css'), { loader: 'css', minify: !dev })).code : '';
const fonts = [['KWTitle', 'distressed.woff2', 400], ['KWTitle', 'distressed-tr.woff2', 400, 1], ['KWBody', 'barlow-700.woff2', 700], ['KWBody', 'barlow-700-tr.woff2', 700, 1], ['KWBody', 'barlow-800.woff2', 800], ['KWBody', 'barlow-800-tr.woff2', 800, 1]].map(([n, f, w, ext]) => `@font-face{font-family:${n};font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(f)}) format('woff2')${ext ? ';unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`).join('\n');
const lic = `Kitewake GP - Rust Comets\nCode, models, shaders and sounds were made for this game.\n\n=== three.js (MIT) ===\n${readFileSync(join(nm, 'three/LICENSE'), 'utf8')}\n=== Rubik Distressed (SIL OFL 1.1) ===\n${r('OFL-rubik-distressed.txt')}\n=== Barlow Condensed (SIL OFL 1.1) ===\n${r('OFL-barlow.txt')}`.replace(/--+/g, m => '='.repeat(m.length));
const html = `<!doctype html>
<html lang="en" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Kitewake GP: Rust Comets</title><meta name="description" content="Scrap jets, saws and big guns over an oil canyon. Three laps. Finish first."><meta property="og:type" content="website"><meta property="og:title" content="Kitewake GP: Rust Comets"><meta property="og:description" content="Scrap jets, saws and big guns over an oil canyon. Three laps. Finish first."><meta property="og:url" content="https://furkiozknn.github.io/rust-comets/"><meta property="og:image" content="https://furkiozknn.github.io/rust-comets/yayin/gamejolt-kapak.jpg"><meta property="og:image:width" content="1920"><meta property="og:image:height" content="1080"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#12a5a8"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23ffc21a'/%3E%3Cpath d='M20 5L3 23l11-7zM25 8L6 29l13-12zM29 13L16 30l12-11z' fill='%23150907'/%3E%3Ccircle cx='23' cy='10' r='6' fill='%23e03a22' stroke='%23150907' stroke-width='2'/%3E%3C/svg%3E">
<!--
${lic}
-->
<style>${fonts}
${css}</style></head>
<body><canvas id="gl"></canvas><div id="boot"><b>RUST COMETS</b><i><u></u></i></div><noscript>This game needs JavaScript.</noscript><script>${js}</script></body></html>
`;
writeFileSync(hedef, html); console.log(hedef, (html.length / 1024).toFixed(0) + ' KB', /https?:\/\/(?!www\.w3\.org|scripts\.sil\.org|openfontlicense|github\.com)[^"'\s)]+/.exec(html.replace(/<!--[\s\S]*?-->/, ''))?.[0] || 'dış adres yok');
