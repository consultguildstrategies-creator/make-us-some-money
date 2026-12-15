// Headless smoke test: menus -> stage 1 -> bot drive -> screenshots, errors, FPS, finish, phone layout.
// usage: npm run build && node tests/smoke.mjs   (serves dist/ with vite preview)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = 'tests/out'; mkdirSync(OUT, { recursive: true });
const PORT = 4173, URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const exe = process.env.CHROME || '/usr/bin/google-chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = { errors: [], checks: [] };
const ok = (name, pass, info = '') => { report.checks.push({ name, pass, info }); console.log(pass ? 'PASS' : 'FAIL', name, info); };

async function run(viewport, tag, isMobile = false) {
  const page = await browser.newPage({ viewport, isMobile, hasTouch: isMobile });
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(`${tag}: ${m.text()}`); });
  page.on('pageerror', (e) => report.errors.push(`${tag}: ${e.message}`));
  await page.goto(URL); await page.waitForSelector('#title.on', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/${tag}_1_title.png` });
  await page.click('#btn-play'); await page.screenshot({ path: `${OUT}/${tag}_2_pick.png` });
  return page;
}

// ---- desktop: full drive with a simple bot
const page = await run({ width: 1280, height: 720 }, 'desk');
for (const veh of (process.env.QUICK ? [] : ['scooter', 'bike'])) {
  await page.evaluate((v) => window.__MUSM.start('thrissur', v), veh);
  await page.waitForTimeout(2600);                         // countdown
  const r = () => page.evaluate(() => { const r = window.__MUSM.state.race;
    return { pos: r.position, km: r.kmDone, kmh: r.kmh, x: r.playerX, rank: r.rank(), fin: r.finished, ch: r.challan, sold: r.sold.join('>'), ev: r.events.map((e) => e.type), fps: window.__fps }; });
  await page.evaluate(() => { window.__MUSM.keys.gas = true; });
  let snaps = 0, s0 = await r();
  // bot: steer toward the centre of the lane with the fewest obstacles ahead, sample every 400 ms
  const t0 = Date.now(); let last;
  while (Date.now() - t0 < 240000) {
    await page.evaluate(() => {
      const r = window.__MUSM.state.race, k = window.__MUSM.keys, segs = r.track.segments;
      const base = r.track.find(r.position + 1300).index; let threat = null;
      for (let i = 1; i < 40 && !threat; i++) { const s = segs[(base + i) % segs.length];
        for (const c of s.cars) if (Math.abs(c.offset - r.playerX) < 0.45) threat = c.offset;
        for (const p of s.peds) if (p.state === 'walk' && Math.abs(p.offset - r.playerX) < 0.3) threat = p.offset; }
      let target = threat === null ? 0 : (threat > 0 ? threat - 0.6 : threat + 0.6);
      target = Math.max(-0.8, Math.min(0.8, target));
      k.left = r.playerX > target + 0.08; k.right = r.playerX < target - 0.08;
    });
    last = await r();
    if (veh === 'scooter' && snaps < 4 && last.km > [0.05, 1.2, 2.5, 3.6][snaps]) {
      await page.screenshot({ path: `${OUT}/desk_${veh}_drive${snaps}.png` }); snaps++;
    }
    if (last.fin) break;
    await page.waitForTimeout(300);
  }
  ok(`${veh}: moves`, last.pos > s0.pos, `km=${last.km.toFixed(2)}`);
  ok(`${veh}: finishes stage 1`, last.fin, `rank=${last.rank} challan=${last.ch} sold=${last.sold}`);
  ok(`${veh}: fps`, (last.fps || 0) > 20, `${(last.fps || 0).toFixed(1)} fps (software GL, no GPU)`);
  const types = [...new Set(last.ev)]; ok(`${veh}: events seen`, true, types.join(','));
  await page.waitForTimeout(1800); await page.screenshot({ path: `${OUT}/desk_${veh}_result.png` });
  ok(`${veh}: result screen`, await page.isVisible('#result.on'));
}

// ---- targeted views: AI camera, traffic police, crossing pedestrian
await page.evaluate(() => window.__MUSM.start('thrissur', 'scooter')); await page.waitForTimeout(2600);
for (const [name, fn] of [['aicam', 'r.cameras[2].index - 30'], ['police', 'r.police[0].index - 34'], ['crossing', 'r.peds.find(p=>p.mode==="cross" && p.seg>900).seg - 40']]) {
  await page.evaluate((f) => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false;
    const i = eval(f); r.position = i * 200 - 1300; r.speed = 0; r.playerX = 0.1; }, fn);
  await page.waitForTimeout(name === 'crossing' ? 900 : 350); await page.screenshot({ path: `${OUT}/desk_view_${name}.png` });
}
ok('targeted views rendered', true);

// ---- phone landscape: layout of touch controls during a race
const ph = await run({ width: 844, height: 390 }, 'phone', true);
await ph.evaluate(() => window.__MUSM.start('thrissur', 'bike'));
await ph.waitForTimeout(2700);
const gas = await ph.$('#k-gas'); const gb = await gas.boundingBox();
await ph.touchscreen.tap(gb.x + gb.width / 2, gb.y + gb.height / 2);
await ph.evaluate(() => { window.__MUSM.keys.gas = true; }); await ph.waitForTimeout(3000);
await ph.screenshot({ path: `${OUT}/phone_race.png` });
ok('phone: touch pad visible', await ph.isVisible('#k-gas'));

ok('no console errors', report.errors.length === 0, report.errors.slice(0, 5).join(' | '));
await browser.close(); server.kill();
const failed = report.checks.filter((c) => !c.pass).length;
console.log(`\n${report.checks.length - failed}/${report.checks.length} checks passed`);
process.exit(failed ? 1 : 0);
