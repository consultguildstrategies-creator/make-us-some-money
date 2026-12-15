// Hitboxes match the art: riding just beside a car is safe, overlapping it is a bump.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4181;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
const res = []; const ok = (n, v, i = '') => { res.push(v); console.log(v ? 'PASS' : 'FAIL', n, i); };
for (const veh of ['scooter', 'bike']) {
  const out = await p.evaluate((veh) => {
    const M = window.__MUSM, r = M.start('thrissur', veh); M.state.paused = true; r.running = true;
    const car = r.cars.find((c) => !c.shield && c.key.includes('car_white')) || r.cars[0];
    const trial = (gap) => {
      // park the car 40 m ahead in a clear stretch, ride straight at it with the given lateral gap (centre to centre)
      for (const s of r.track.segments) { s.cars = s.cars.filter((c) => c === car); s.peds = []; s.sprites = s.sprites.filter((x) => !x.pickup); }
      r.rivals.forEach((rv) => { rv.z = 1e9; }); r.cars = [car];
      r.position = 2000 * 200; r.speed = r.veh.maxSpeed * 0.7; r.playerX = 0; r.helmetT = 0;
      car.offset = gap; car.speed = 0; car.z = r.position + 1300 + 40 * 400; car.seg.cars.splice(car.seg.cars.indexOf(car), 1); car.seg = r.track.find(car.z); car.seg.cars.push(car);
      let bumped = false; r.hooks.onEvent = (e) => { if (e.type === 'bumpVehicle') bumped = true; };
      M.keys.gas = true; for (let i = 0; i < 240; i++) { r.playerX = 0; r.update(1 / 60); } M.keys.gas = false;
      return bumped;
    };
    const wR = r.halfWidth(`riders/${r.veh.frames}_c`, 1.72), wC = car.w;
    const overlapping = trial((wR + wC) * 0.5), beside = trial(wR + wC + 0.03);
    return { wR: +wR.toFixed(3), wC: +wC.toFixed(3), beside, overlapping, dbg: [r.speed|0, r.position|0, car.z|0, r.finished] };
  }, veh);
  await p.evaluate(() => { window.__MUSM.state.paused = false; });
  ok(`${veh}: riding just beside a car is safe`, !out.beside, `rider half-width ${out.wR}, car ${out.wC}`);
  ok(`${veh}: overlapping a car bumps`, out.overlapping, JSON.stringify(out.dbg));
}
await b.close(); server.kill(); process.exit(res.every(Boolean) ? 0 : 1);
