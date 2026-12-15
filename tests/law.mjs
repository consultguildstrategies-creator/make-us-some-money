// Logic tests for step 4: cameras, hiding, police, helmet, pedestrian reports, ladder, endings, report.
// usage: npm run build && node tests/law.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const OUT = 'tests/out'; mkdirSync(OUT, { recursive: true });
const PORT = 4174;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${PORT}/`); await page.waitForSelector('#title.on');
const checks = []; const ok = (n, p, i = '') => { checks.push(p); console.log(p ? 'PASS' : 'FAIL', n, i); };

// helper installed in the page: fresh race, frozen ticker, manual stepping
await page.evaluate(() => {
  window.T = {
    fresh(v = 'scooter') { const M = window.__MUSM; const r = M.start('thrissur', v); M.state.paused = true; r.running = true;
      for (const k in M.keys) M.keys[k] = false; r.peds.forEach((p) => (p.armed = false)); return r; },
    clearNear(r, i0, n = 80) { const S = r.track.segments; for (let i = i0 - 20; i < i0 + n; i++) { S[i].cars.length = 0; S[i].peds.length = 0; } r.cars = r.cars.filter((c) => S[c.seg.index].cars.includes(c)); },
    at(r, segIdx, x, speedPct) { r.position = segIdx * 200 - 881; r.lastSegIdx = Math.floor((r.position + 881) / 200); r.playerX = x; r.speed = r.veh.maxSpeed * speedPct; },
    run(r, sec, hold = true, keepX = null) { const sp = r.speed; for (let t = 0; t < sec; t += 1 / 60) { if (hold) r.speed = sp; if (keepX !== null) r.playerX = keepX; r.update(1 / 60); if (r.finished) break; } },
    types(r) { return r.events.map((e) => e.type); },
  };
});

// 1. AI camera, nothing to hide behind -> fined
let res = await page.evaluate(() => { const r = T.fresh(), c = r.cameras[1]; T.clearNear(r, c.index);
  T.at(r, c.index - 20, 0, 0.5); T.run(r, 1.2); return { ch: r.challan, rep: r.report[0], ev: T.types(r) }; });
ok('camera fines ₹500', res.ch === 500 && res.rep.source === 'camera', JSON.stringify(res.rep).slice(0, 160));

// 2. AI camera with an auto right beside you on the camera side -> hidden
res = await page.evaluate(() => { const r = T.fresh(), c = r.cameras[2]; T.clearNear(r, c.index);
  T.at(r, c.index - 20, -0.3, 0.5);
  const car = { z: r.position + 881 + 60, offset: 0.2, key: 'traffic/autorickshaw', h: 1.85, w: 0.3, speed: r.speed };
  car.seg = r.track.find(car.z); car.seg.cars.push(car); r.cars.push(car);
  T.run(r, 1.2); return { ch: r.challan, ev: T.types(r) }; });
ok('hiding behind an auto avoids the camera', res.ch === 0 && res.ev.includes('camHidden'), res.ev.join(','));

// 3. helmet pick-up -> camera sees a helmet
res = await page.evaluate(() => { const r = T.fresh(), h = r.helmets[0]; T.clearNear(r, h.index, 400);
  T.at(r, h.index - 10, h.h.offset, 0.4); T.run(r, 1.0);
  const c = r.cameras.find((c) => c.index > h.index + 20); T.clearNear(r, c.index);
  T.at(r, c.index - 10, 0, 0.5); T.run(r, 0.8); return { ch: r.challan, ev: T.types(r), ht: r.helmetT }; });
ok('helmet pick-up gives camera immunity', res.ch === 0 && res.ev.includes('helmet') && res.ev.includes('camHelmet'), res.ev.join(','));

// 4. police: slow and close -> photo; fast -> escaped
res = await page.evaluate(() => { const r = T.fresh(), p = r.police[0]; T.clearNear(r, p.index);
  T.at(r, p.index - 30, p.side * 0.7, 0.12); T.run(r, 3); return { ch: r.challan, src: r.report[0] && r.report[0].source }; });
ok('police photographs a slow rider', res.ch === 500 && res.src === 'police', JSON.stringify(res));
res = await page.evaluate(() => { const r = T.fresh(), p = r.police[1]; T.clearNear(r, p.index);
  T.at(r, p.index - 30, p.side * 0.7, 1.0); T.run(r, 1.5); return { ch: r.challan, ev: T.types(r) }; });
ok('police misses a fast rider', res.ch === 0 && res.ev.includes('policeEscaped'), res.ev.join(','));
res = await page.evaluate(() => { const r = T.fresh(), p = r.police[2]; T.clearNear(r, p.index);
  T.at(r, p.index - 30, -p.side * 0.9, 0.12); T.run(r, 4); return { ch: r.challan }; });
ok('police misses a rider on the far side', res.ch === 0, JSON.stringify(res));

// 5. pedestrian hit -> report
res = await page.evaluate(() => { const r = T.fresh(), i = 1500; T.clearNear(r, i);
  const p = { seg: i, z: i * 200, offset: 0, who: 'man_mundu', mode: 'cross', dir: 1, t: 0, armed: false, state: 'walk', speed: 0 };
  r.track.segments[i].peds.push(p); r.peds.push(p);
  T.at(r, i - 15, 0, 0.5); T.run(r, 1.2, false); return { ch: r.challan, rep: r.report[0] }; });
ok('pedestrian hit is reported', res.ch === 500 && res.rep && res.rep.source === 'ped' && /headmaster/.test(res.rep.by), res.rep && res.rep.by);

// 6. ladder -> house sold ends the race, result screen with SOLD helmet
res = await page.evaluate(() => { const r = T.fresh(); for (let k = 0; k < 16; k++) r.fine('camera', { cam: 50 + k });
  window.__MUSM.state.paused = false; return { ch: r.challan, sold: r.sold, fin: r.finished, house: r.houseSold, ladders: T.types(r).filter((t) => t === 'ladder').length }; });
ok('ladder sells 5 things and ends at the house', res.ladders === 5 && res.house && res.fin && res.ch === 8000, res.sold.join(' > '));
await page.waitForSelector('#result.on', { timeout: 8000 });
const sold = await page.evaluate(() => ({ img: document.querySelector('#res-trophy').src, line: document.querySelector('#res-line').textContent, n: document.querySelectorAll('#report article').length }));
ok('house-sold ending shows SOLD helmet + report', /trophy_sold/.test(sold.img) && sold.n === 16, sold.line);
await page.screenshot({ path: `${OUT}/law_result_house.png` });

// 7. clean fast finish -> gold helmet; fined finish -> plain helmet
res = await page.evaluate(() => { const r = T.fresh('bike'); r.cars = []; r.track.segments.forEach((s) => { s.cars = s.cars.filter((c) => c.rival); s.peds = []; });
  r.cameras = []; r.police = []; r.rivals.forEach((rv) => (rv.pace = 0.5));
  T.at(r, 60, 0, 1); window.__MUSM.keys.gas = true; T.run(r, 200, false, 0); window.__MUSM.keys.gas = false; window.__MUSM.state.paused = false; return { fin: r.finished, rank: r.finalRank }; });
await page.waitForSelector('#result.on', { timeout: 8000 });
let img = await page.evaluate(() => document.querySelector('#res-trophy').src);
ok('clean 1st place earns the gold helmet', res.fin && res.rank === 1 && /trophy_gold/.test(img), JSON.stringify(res));
await page.screenshot({ path: `${OUT}/law_result_gold.png` });
res = await page.evaluate(() => { const r = T.fresh('scooter'); for (let k = 0; k < 5; k++) r.fine(['camera', 'police', 'ped'][k % 3], { cam: 61, who: 'woman_saree' });
  r.position = r.finishZ - 1200; window.__MUSM.keys.gas = true; T.run(r, 5, false, 0); window.__MUSM.keys.gas = false; window.__MUSM.state.paused = false; return { fin: r.finished, ch: r.challan }; });
await page.waitForSelector('#result.on', { timeout: 8000 });
img = await page.evaluate(() => document.querySelector('#res-trophy').src);
ok('fined finish earns the plain helmet', res.fin && /trophy_plain/.test(img), JSON.stringify(res));
await page.screenshot({ path: `${OUT}/law_result_plain.png` });
const save = await page.evaluate(() => localStorage.getItem('musm.v1'));
ok('best result saved in this browser', !!save && save.includes('thrissur'), save);

// 8. live visuals: a fine toast + ladder stamp during play, and the pause screen report
await page.evaluate(() => { const M = window.__MUSM; const r = M.start('thrissur', 'scooter'); });
await page.waitForTimeout(2800);
await page.evaluate(() => { const r = window.__MUSM.state.race; r.fine('camera', { cam: 77 }); });
await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/law_toast.png` });
await page.evaluate(() => { const r = window.__MUSM.state.race; r.fine('police', {}); });
await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/law_stamp.png` });
ok('ladder stamp shows at ₹1,000', await page.isVisible('#stampbox.on'));
await page.waitForTimeout(1800); await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/law_pause.png` });
ok('pause shows the crime report', (await page.locator('#pause-report article').count()) === 2);

ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.kill();
console.log(`\n${checks.filter(Boolean).length}/${checks.length} checks passed`);
process.exit(checks.every(Boolean) ? 0 : 1);
