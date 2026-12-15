// Quick screenshots: node tests/shots.mjs <outprefix> [w h]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const [pre = 'shot', W = 1280, H = 720] = process.argv.slice(2);
const PORT = 4177, OUT = 'tests/out';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const mobile = +W < 1000;
const p = await b.newPage({ viewport: { width: +W, height: +H }, isMobile: mobile, hasTouch: mobile });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#title.on');
await p.screenshot({ path: `${OUT}/${pre}_title.png` });
await p.evaluate(() => window.__MUSM.start('thrissur', 'scooter')); await p.waitForTimeout(2800);
await p.screenshot({ path: `${OUT}/${pre}_start.png` });
for (const [n, f] of [['ride', 'r.cameras[1].index - 60'], ['cam', 'r.cameras[3].index - 22'], ['shops', '700'], ['bill', '(r.billboards && r.billboards[1]) ? r.billboards[1] - 40 : 1500']]) {
  await p.evaluate((f) => { const M = window.__MUSM, r = M.state.race; for (const k in M.keys) M.keys[k] = false; r.position = eval(f) * 200 - 1300; r.speed = 0; r.playerX = 0.05; r.helmetT = 9; }, f);
  await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${pre}_${n}.png` });
}
console.log('errors:', errs.join(' | ') || 'none');
await b.close(); server.kill();
