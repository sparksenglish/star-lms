/** Builds the installable STAR app for Cloudflare Pages into dist/ (node tools/build.mjs).
 * The screens are the same files as the Apps Script app (app/*.html); only the frame changes:
 * - Styles are inlined; the App files are joined into app.js once (no more "code" request or fingerprint checks).
 * - Server calls go to the new server with app/api.js (fetch, time limits, course content kept on the device).
 * - Manifest, icons and a service worker make it installable and open fast. */
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), APP = join(ROOT, 'app'), OUT = join(ROOT, 'dist');
const API = process.env.STAR_API || 'https://star-lms-api.se-learning-development.workers.dev';
const BETA = process.env.STAR_BETA === '1';   // the beta site (beta.star-lms.pages.dev): new screens for trainers to try first
const read = f => readFileSync(join(APP, f), 'utf8').replace(/\r/g, '');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

// app.js: every App file between its start and end lines, in the AppFiles order, wrapped as startApp(B)
const man = JSON.parse(read('AppFiles.html').replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
const parts = man.files.map(([nm]) => {
  const L = read(nm + '.html').split('\n'), h = L.findIndex(l => l.trim() === '/* STAR app file ' + nm + ' */'), e = L.findIndex((l, i) => i > h && l.trim() === '/* end of ' + nm + ' */');
  if (h < 0 || e < 0) throw new Error(nm + ': start or end line missing');
  return L.slice(h + 1, e).join('\n');
});
// No stacking: a top-level function may be declared once. A second declaration in a later file would silently replace the first.
{ const seen = {}, dup = [];
  parts.forEach((t, i) => { for (const m of t.matchAll(/^function ([A-Za-z0-9_$]+)\(/gm)) { if (seen[m[1]]) dup.push(m[1] + ' (' + seen[m[1]] + ' and ' + man.files[i][0] + ')'); else seen[m[1]] = man.files[i][0]; } });
  if (dup.length) throw new Error('Function declared twice: ' + dup.join(', ') + '. Replace the old one instead of adding a new one.'); }
const appJs = 'window.startApp=function(B){\n' + parts.join('\n') + '\n};\n';
const build = createHash('sha256').update(appJs + read('Index.html') + read('Styles.html') + read('api.js')).digest('hex').slice(0, 8);
writeFileSync(join(OUT, 'app.js'), appJs);
writeFileSync(join(OUT, 'api.js'), read('api.js'));

// index.html
let html = read('Index.html');
const swap = (from, to) => { if (!html.includes(from)) throw new Error('Index.html changed: ' + from.slice(0, 60)); html = html.replace(from, to); };
swap("<?!= include_('Styles') ?>", read('Styles.html') + `
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1f5a3c">
<title>STAR LMS · Sparks Teacher Academic Readiness</title>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<script>window.STAR_API=${JSON.stringify(API)};window.STAR_BUILD=${JSON.stringify(build)};${BETA ? 'window.STAR_BETA=true;' : ''}</script>
<script src="/api.js?v=${build}"></script>
<script src="/app.js?v=${build}"></script>`);
swap('const APP_URL=<?!= JSON.stringify(appUrl) ?>;', 'const APP_URL=location.origin+"/";');
// the Google frame's callApi is replaced by api.js (same name, same replies)
html = html.replace(/function callApi\(action,data\)\{return new Promise\(\(ok,no\)=>\{[\s\S]*?\.api\(\{action,token:window\.TOKEN\|\|null,data:data\|\|\{\},build:[^\n]*\n/, '');
if (/google\.script\.run/.test(html)) throw new Error('Index.html: the old callApi was not replaced');
swap('let APP_BUILD=null;', 'let APP_BUILD=window.STAR_BUILD;');
swap('let CODE=callApi("code",{});', 'let CODE=Promise.resolve(null);');
swap('</body>', `<script>if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));</script>\n</body>`);
writeFileSync(join(OUT, 'index.html'), html);
// 27 Dec 2026 (audit): security headers. Inline scripts are allowed by their sha256 hash only.
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const apiOrigin = (() => { try { return new URL(API).origin; } catch (e) { return ''; } })();
const CSP = [
  "default-src 'self'",
  `script-src 'self' https://cdn.jsdelivr.net ${hashes.join(' ')}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "frame-src 'self' https:",
  `connect-src 'self' ${apiOrigin} https://www.googleapis.com https://*.googleusercontent.com https://drive.google.com https://cdn.jsdelivr.net`,
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"
].join('; ');
const SEC = `  X-Content-Type-Options: nosniff\n  X-Frame-Options: SAMEORIGIN\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: ${CSP}\n`;

cpSync(join(ROOT, 'static'), OUT, { recursive: true });
writeFileSync(join(OUT, 'sw.js'), readFileSync(join(ROOT, 'static', 'sw.js'), 'utf8').replace('__BUILD__', build));
// sw.js must never be cached for a year: Cloudflare joins matching rules, so the long cache is only for api.js and app.js.
writeFileSync(join(OUT, '_headers'), `/*\n${SEC}/index.html\n  Cache-Control: no-cache\n/\n  Cache-Control: no-cache\n/sw.js\n  Cache-Control: no-cache\n/api.js\n  Cache-Control: public, max-age=31536000, immutable\n/app.js\n  Cache-Control: public, max-age=31536000, immutable\n`);
console.log('Built dist/ (build ' + build + ', ' + parts.length + ' app files, server ' + API + (BETA ? ', BETA' : '') + ')');
