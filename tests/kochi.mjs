// Kochi: Metro pillars (solid, in the median), Marine Drive water + joggers, police interceptor chase.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4185, OUT = 'tests/out';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, bypassCSP: true });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const res = []; const ok = (n, v, i = '') => { res.push(v); console.log(v ? 'PASS' : 'FAIL', n, i); };
await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
await p.click('#btn-play');
ok('stage 2 card is playable', await p.evaluate(() => [...document.querySelectorAll('#stages .card')][1].className.indexOf('locked') < 0));
const ev = (f, a) => p.evaluate(f, a);
await ev(() => window.__MUSM.start('kochi', 'scooter')); await p.waitForTimeout(2900);
const info = await ev(() => { const r = window.__MUSM.state.race; return { pillars: r.track.segments.filter((s) => s.sprites.some((x) => x.onRoad)).length,
  joggers: r.peds.filter((q) => q.mode === 'jog').length, chases: r.chases.length, water: r.track.segments.filter((s) => s.waterL).length, mar: r.marineStart }; });
ok('metro pillars, joggers, water, 2 chases', info.pillars > 50 && info.joggers > 20 && info.water > 1000 && info.chases === 2, JSON.stringify(info));
// view: MG Road under the Metro
await ev(() => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false; r.position = 900 * 200; r.speed = 0; r.playerX = 0.45; });
await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/ko_metro.png` });
// pillar collision: ride straight down the median
const hit = await ev(() => { const M = window.__MUSM, r = M.state.race; M.state.paused = true;
  const i = r.track.segments.findIndex((s, k) => k > 1200 && s.sprites.some((x) => x.onRoad));
  r.position = (i - 60) * 200 - 1600; r.speed = r.veh.maxSpeed * 0.7; r.playerX = 0; let crash = false;
  r.hooks.onEvent = (e) => { if (e.type === 'crash' && /metro/.test(e.what)) crash = true; };
  M.keys.gas = true; for (let k = 0; k < 120; k++) { r.playerX = 0; r.update(1 / 60); } M.keys.gas = false;
  const crash1 = crash; crash = false;
  r.position = (i + 40) * 200 - 1600; const i2 = r.track.segments.findIndex((s, k) => k > i + 50 && s.sprites.some((x) => x.onRoad));
  r.position = (i2 - 60) * 200 - 1600; r.speed = r.veh.maxSpeed * 0.7;
  M.keys.gas = true; for (let k = 0; k < 120; k++) { r.playerX = 0.4; r.update(1 / 60); } M.keys.gas = false;
  M.state.paused = false; return [crash1, crash]; });
ok('riding into a Metro pillar crashes', hit[0]); ok('riding beside the pillars is safe', !hit[1]);
// view: Marine Drive
await ev(() => window.__MUSM.start('kochi', 'bike')); await p.waitForTimeout(2900);
await ev(() => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false; r.position = (r.marineStart + 80) * 200; r.speed = 0; r.playerX = 0.2; });
await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/ko_marine.png` });
// chase: starts, closes in when you stop, catches -> fine
const ch = await ev(async () => { const M = window.__MUSM, r = M.state.race; r.position = r.chases[0].at * 200 - 1600 + 400; r.speed = r.veh.maxSpeed * 0.5;
  await new Promise((z) => setTimeout(z, 400)); return { on: !!r.chase }; });
ok('chase starts with siren HUD', ch.on && await p.isVisible('#chase.on'));
await p.screenshot({ path: `${OUT}/ko_chase.png` });
const caught = await ev(async () => { const M = window.__MUSM, r = M.state.race; for (let k = 0; k < 100 && r.chase; k++) { r.speed = 0; await new Promise((z) => setTimeout(z, 100)); }
  return { fined: r.report.some((e) => /interceptor/.test(e.by)), chase: !!r.chase }; });
ok('stopping lets the jeep catch you (₹500, interceptor in report)', caught.fined && !caught.chase);
await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/ko_caught.png` });
// escape: second chase, ride at full speed with a clean road
const esc = await ev(async () => { const M = window.__MUSM, r = M.state.race; M.state.paused = true;
  for (const s of r.track.segments) { s.cars = s.cars.filter((c) => c.rival); s.peds = []; s.sprites = s.sprites.filter((x) => !x.onRoad); }
  r.cars = []; r.position = r.chases[1].at * 200 - 1600 + 100; r.speed = r.veh.maxSpeed; let out = null;
  r.hooks.onEvent = (e) => { if (e.type === 'chaseEscaped') out = 'escaped'; if (e.type === 'chaseCaught') out = 'caught'; };
  M.keys.gas = true; for (let k = 0; k < 60 * 30 && !out; k++) { r.playerX = 0.1; r.update(1 / 60); } M.keys.gas = false; M.state.paused = false; return out; });
ok('full throttle on a clean road escapes the jeep', esc === 'escaped', esc);
// full ride with a bot
await ev(() => window.__MUSM.start('kochi', 'scooter')); await p.waitForTimeout(2900);
const t0 = Date.now(); let last;
while (Date.now() - t0 < 420000) {
  last = await ev(() => {
    const M = window.__MUSM, r = M.state.race, k = M.keys, segs = r.track.segments, base = r.track.find(r.position + 1600).index;
    let threat = null;
    for (let i = 1; i < 36; i++) { const s = segs[(base + i) % segs.length];
      for (const c of s.cars) if (Math.abs(c.offset - r.playerX) < 0.3) threat = c.offset;
      for (const q of s.peds) if (q.state !== 'hit' && Math.abs(q.offset - r.playerX) < 0.2 && Math.abs(q.offset) < 1) threat = q.offset;
      for (const x of s.sprites) if (x.onRoad && Math.abs(x.offset - r.playerX) < 0.25) threat = x.offset; }
    let target = 0.45; if (threat !== null) target = threat > r.playerX ? threat - 0.4 : threat + 0.4;
    if (Math.abs(target) < 0.2) target = 0.45;
    target = Math.max(-0.8, Math.min(0.8, target));
    k.left = r.playerX > target + 0.05; k.right = r.playerX < target - 0.05; k.gas = true;
    return { km: r.kmDone, fin: r.finished, rank: r.rank(), ch: r.challan, fps: window.__fps, ev: [...new Set(r.events.map((e) => e.type))].join(',') };
  });
  if (last.fin) break; await p.waitForTimeout(300);
}
ok('bot finishes Kochi', last.fin, `km=${last.km.toFixed(2)} rank=${last.rank} challan=${last.ch} events=${last.ev}`);
ok('fps', (last.fps || 0) > 18, `${(last.fps || 0).toFixed(1)} fps (software GL)`);
ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); server.kill(); process.exit(res.every(Boolean) ? 0 : 1);
