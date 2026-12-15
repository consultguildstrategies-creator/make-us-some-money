// Munnar stage: renders, fog, hairpins, elephant crossing, horn = game over, checkpost, full ride.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4180, OUT = 'tests/out';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const res = []; const ok = (n, v, i = '') => { res.push(v); console.log(v ? 'PASS' : 'FAIL', n, i); };
await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
await p.click('#btn-play'); await p.screenshot({ path: `${OUT}/mun_pick.png` });
ok('stage 3 card is playable', await p.evaluate(() => [...document.querySelectorAll('#stages .card')][2].className.indexOf('locked') < 0));
const go = (f) => p.evaluate((f) => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false; eval(f); }, f);
await p.evaluate(() => window.__MUSM.start('munnar', 'bike')); await p.waitForTimeout(2800);
await p.screenshot({ path: `${OUT}/mun_start.png` });
ok('7+ elephants (herds), checkpost, cameras', await p.evaluate(() => { const r = window.__MUSM.state.race; return r.elephants.length >= 7 && r.police.some((x) => x.checkpost) && r.cameras.length === 5; }), await p.evaluate(() => window.__MUSM.state.race.elephants.length + ' elephants'));
// hairpin view
await go(`const i = r.track.segments.findIndex((s, k) => k > 300 && Math.abs(s.curve) >= 7); r.position = (i - 40) * 200; r.speed = 0; r.playerX = 0;`);
await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/mun_hairpin.png` });
// elephant crossing: ride up to it and wait
await go(`const e = r.elephants[0]; r.position = e.z - 1300 - 160 * 200; r.speed = 0; r.playerX = 0.3;`);
await p.waitForTimeout(600);
ok('warning: elephant ahead, don\'t horn', await p.isVisible('#elewarn.on'));
await go(`const e = r.elephants[0]; r.position = e.z - 1300 - 40 * 200;`);
for (let k = 0; k < 40; k++) { if (await p.evaluate(() => Math.abs(window.__MUSM.state.race.elephants[0].offset) < 0.35)) break; await p.waitForTimeout(250); }
await p.screenshot({ path: `${OUT}/mun_elephant.png` });
ok('elephant is out on the road, crossing', await p.evaluate(() => { const e = window.__MUSM.state.race.elephants[0]; return ['walk', 'stand'].includes(e.state) && Math.abs(e.offset) < 0.5; }));
// honk -> charge -> game over
await p.evaluate(() => { window.__MUSM.keys.horn = true; }); await p.waitForTimeout(150);
await p.evaluate(() => { window.__MUSM.keys.horn = false; }); await p.waitForTimeout(700);
await p.screenshot({ path: `${OUT}/mun_charge.png` });
ok('horn makes it charge', await p.evaluate(() => window.__MUSM.state.race.elephants[0].state === 'charge'));
await p.waitForTimeout(3200); await p.screenshot({ path: `${OUT}/mun_gameover.png` });
ok('game over screen', (await p.isVisible('#result.on')) && (await p.textContent('#res-title')).includes('Elephant'));
// horn when no elephant is near does nothing
await p.evaluate(() => window.__MUSM.start('munnar', 'scooter')); await p.waitForTimeout(2800);
await p.evaluate(() => { window.__MUSM.keys.horn = true; }); await p.waitForTimeout(150); await p.evaluate(() => { window.__MUSM.keys.horn = false; });
await p.waitForTimeout(500);
ok('horn far from elephants is harmless', await p.evaluate(() => !window.__MUSM.state.race.finished));
// checkpost view
await go(`const po = r.police.find((x) => x.checkpost); r.position = (po.index - 22) * 200 - 1300; r.speed = 0; r.playerX = 0.3;`);
await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/mun_checkpost.png` });
// full ride with a simple bot (brakes into hairpins, never honks)
await p.evaluate(() => window.__MUSM.start('munnar', 'scooter')); await p.waitForTimeout(2800);
const t0 = Date.now(); let last;
while (Date.now() - t0 < 480000) {
  last = await p.evaluate(() => {
    const M = window.__MUSM, r = M.state.race, k = M.keys, segs = r.track.segments, base = r.track.find(r.position + 1600).index;
    let threat = null, bend = 0;
    for (let i = 1; i < 40; i++) { const s = segs[(base + i) % segs.length]; bend = Math.max(bend, Math.abs(s.curve));
      for (const c of s.cars) if (Math.abs(c.offset - r.playerX) < 0.45) threat = c.offset;
      for (const e of (s.elephants || [])) if (e.state === 'walk' || e.state === 'stand') threat = e.offset;
      for (const q of s.peds) if (q.state === 'walk' && Math.abs(q.offset - r.playerX) < 0.3) threat = q.offset; }
    const cur = segs[base].curve; let target = -cur * 0.08;
    if (threat !== null) target = threat > r.playerX ? threat - 0.7 : threat + 0.7;
    target = Math.max(-0.8, Math.min(0.8, target));
    k.left = r.playerX > target + 0.06; k.right = r.playerX < target - 0.06;
    const fast = r.speed > r.veh.maxSpeed * (bend >= 6 ? 0.55 : 0.85);
    k.gas = !fast; k.brake = fast && bend >= 6;
    return { km: r.kmDone, fin: r.finished, rank: r.rank(), ch: r.challan, fps: window.__fps, el: r.elephantAttack ? 1 : 0 };
  });
  if (last.fin) break; await p.waitForTimeout(300);
}
ok('bot finishes Munnar without honking', last.fin && !last.el, `km=${last.km.toFixed(2)} rank=${last.rank} challan=${last.ch}`);
ok('fps', (last.fps || 0) > 18, `${(last.fps || 0).toFixed(1)} fps (software GL)`);
ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); server.kill(); process.exit(res.every(Boolean) ? 0 : 1);
