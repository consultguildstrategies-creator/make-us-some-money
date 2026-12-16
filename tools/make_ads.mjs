// Builds the ad artwork shown on billboards and Metro pillar panels from ads/ads.json + ads/logos/.
// usage: node tools/make_ads.mjs      -> public/ads/<id>_wide.webp (2:1 billboards), <id>_tall.webp (3:4 pillars), ads.json
// Change an ad: edit ads/ads.json (and drop a logo in ads/logos), run this, rebuild. No Blender needed.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname), OUT = `${ROOT}/public/ads`;
const cfg = JSON.parse(readFileSync(`${ROOT}/ads/ads.json`, 'utf8'));
mkdirSync(OUT, { recursive: true });
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const font = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf';
const fontM = '/usr/share/fonts/truetype/google-fonts/Poppins-Medium.ttf';

function page(ad, tall) {
  const W = tall ? 900 : 1600, H = tall ? 1200 : 800;
  const logo = `file://${ROOT}/ads/logos/${ad.logo}`;
  const long = (ad.headline || '').length > 11;                 // shrink long names so they always fit
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:B;src:url(file://${font})} @font-face{font-family:M;src:url(file://${fontM})}
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{background:${ad.bg};color:${ad.ink};font-family:B;display:flex;${tall ? 'flex-direction:column;justify-content:center;' : ''}align-items:center;
    box-sizing:border-box;border:${tall ? 26 : 30}px solid ${ad.accent};padding:${tall ? '50px 46px' : '40px 70px'};gap:${tall ? 30 : 60}px}
  .logo{${tall ? 'height:520px' : 'height:560px'};flex:none;display:flex;align-items:center;justify-content:center}
  .logo img{max-height:100%;max-width:${tall ? 700 : 560}px}
  .card{background:#fff;border-radius:40px;padding:${tall ? 30 : 34}px;height:calc(100% - ${tall ? 60 : 200}px);display:flex;align-items:center}
  .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:${tall ? 18 : 22}px;${tall ? 'text-align:center;align-items:center' : ''}}
  h1{margin:0;font-size:${tall ? (long ? 92 : 130) : (long ? 96 : 140)}px;line-height:.95;letter-spacing:1px}
  h2{margin:0;font-family:M;font-size:${tall ? 64 : 66}px;color:${ad.accent};line-height:1.1;${ad.bg === '#FBF7EC' ? 'color:#111;background:' + ad.accent + ';padding:4px 18px;border-radius:10px;align-self:' + (tall ? 'center' : 'flex-start') : ''}}
  p{margin:0;font-family:M;font-size:${tall ? 50 : 52}px;line-height:1.2;opacity:.92}
  .foot{font-size:${tall ? 44 : 48}px;opacity:.85;margin-top:6px}
  </style></head><body><div class="logo">${ad.logoCard ? `<div class="card"><img src="${logo}"></div>` : `<img src="${logo}">`}</div><div class="txt">
  <h1>${esc(ad.headline)}</h1><h2>${esc(ad.sub)}</h2>${tall ? '' : `<p>${esc(ad.tag)}</p>`}${ad.foot ? `<div class="foot">${esc(ad.foot)}</div>` : ''}
  </div></body></html>`;
}

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const list = [];
for (const ad of cfg.ads) {
  for (const tall of [false, true]) {
    if (tall && !ad.slots.includes('pillar')) continue;
    const W = tall ? 900 : 1600, H = tall ? 1200 : 800;
    const p = await b.newPage({ viewport: { width: W, height: H } });
    const html = `${OUT}/_tmp.html`; writeFileSync(html, page(ad, tall));
    await p.goto(`file://${html}`); await p.waitForTimeout(300);
    const png = `${OUT}/_tmp.png`; await p.screenshot({ path: png }); await p.close();
    const name = `${ad.id}_${tall ? 'tall' : 'wide'}`;
    // 800 / 600 px is plenty on screen and keeps each ad small
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${png}').convert('RGB'); im=im.resize((${tall ? 450 : 800},${tall ? 600 : 400}), Image.LANCZOS); im.save('${OUT}/${name}.webp','WEBP',quality=88)`]);
  }
  list.push({ id: ad.id, slots: ad.slots });
}
writeFileSync(`${OUT}/ads.json`, JSON.stringify(list));
execFileSync('rm', ['-f', `${OUT}/_tmp.html`, `${OUT}/_tmp.png`]);
await b.close();
console.log('ads:', list.map((a) => a.id).join(', '));
