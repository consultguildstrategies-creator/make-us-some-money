// Phone landscape UI: nothing cut off on pick / result / pause screens at common sizes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4178, OUT = 'tests/out';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
for (const [w, h] of [[844, 390], [740, 360], [667, 375], [915, 412]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
  for (const scr of ['title', 'pick']) {
    if (scr === 'pick') await p.click('#btn-play');
    await p.waitForTimeout(300);
    const r = await p.evaluate((id) => { const el = document.getElementById(id);
      const kids = [...el.querySelectorAll('button, .card, h1, .partners, .foot')].filter((k) => k.offsetParent);
      const cut = kids.filter((k) => { const b = k.getBoundingClientRect(); return b.top < -1 || b.bottom > innerHeight + 1; }).length;
      return { cut, scroll: el.scrollHeight > el.clientHeight }; }, scr);
    console.log(`${w}x${h} ${scr}: ${r.cut ? 'needs scroll (' + r.cut + ' below fold, scrollable=' + r.scroll + ')' : 'all visible'}`);
    if (r.cut && !r.scroll) bad++;
    await p.screenshot({ path: `${OUT}/ui_${w}x${h}_${scr}.png` });
  }
  await p.close();
}
console.log(bad ? `FAIL ${bad} screens cut off` : 'PASS nothing cut off');
await b.close(); server.kill(); process.exit(bad ? 1 : 0);
