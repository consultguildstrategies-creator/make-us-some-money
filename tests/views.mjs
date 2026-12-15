// Visual spot checks: hill crest clipping, shield auto before a camera, police lock meter, helmet on.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4175, OUT = 'tests/out';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
await p.evaluate(() => window.__MUSM.start('thrissur', 'scooter')); await p.waitForTimeout(2700);
const shot = async (name, fn, wait = 400) => {
  await p.evaluate(fn); await p.waitForTimeout(wait); await p.screenshot({ path: `${OUT}/view_${name}.png` });
};
const crest = `(() => { const S = window.__MUSM.state.race.track.segments; let best = 0, bi = 0;
  for (let i = 400; i < 7000; i++) { const d = S[i].p2.world.y - S[i + 60].p2.world.y; if (d > best && S[i].p2.world.y - S[i-60].p2.world.y > 0) { best = d; bi = i; } } return bi; })()`;
await shot('crest', `(() => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false; const i = ${crest} - 25; r.position = i * 200; r.speed = 0; r.playerX = 0; })()`);
await shot('shield', `(() => { const r = window.__MUSM.state.race; const c = r.cameras[3]; r.position = (c.index - 40) * 200; r.speed = r.veh.maxSpeed * 0.42; r.playerX = -0.1;
  const car = r.cars.find((x) => x.shield && Math.abs(x.z / 200 - (c.index - 70)) < 200); if (car) { car.z = (c.index - 34) * 200; car.speed = r.speed; car.wake = 0; } })()`, 900);
await shot('police', `(() => { const r = window.__MUSM.state.race; const po = r.police[1]; po.done = false; po.t = 0; r.position = (po.index - 30) * 200; r.speed = r.veh.maxSpeed * 0.1; r.playerX = po.side * 0.7; })()`, 900);
await shot('helmet', `(() => { const r = window.__MUSM.state.race; r.helmetT = 8; r.position += 4000; r.speed = r.veh.maxSpeed * 0.5; })()`, 500);
console.log('errors:', errs.length ? errs : 'none');
await b.close(); server.kill();
