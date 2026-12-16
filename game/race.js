// One race: builds the stage, runs physics in fixed steps, renders road + sprites with PixiJS.
import { Container, Graphics, Sprite, Texture, Rectangle } from 'pixi.js';
import { Track, SEG, ROAD_W, UNITS_PER_M, HORIZON, project, rng } from '../engine/track.js';
import { keys } from '../engine/input.js';
import { setEngine, sfx } from '../engine/audio.js';
import { SIZES, SHOPS, PEOPLE, CARS } from '../stages/index.js';
import { FINE, LADDER, makeEntry, vehicleName, RIVAL_CAUGHT } from './fines.js';

const FOV = 100, CAM_H = 1750, DRAW = 260, CENTRIFUGAL = 0.3;
const CAM_DEPTH = 1 / Math.tan((FOV / 2) * Math.PI / 180);
const PLAYER_Z = CAM_H * CAM_DEPTH * 1.1;   // rider sits a little further ahead of the camera: smaller, and the road ahead stays visible
const VEHICLES = {
  scooter: { label: 'Scooter', top: 78, maxSpeed: SEG * 55, accel: 1 / 4.5, brake: 1 / 1.4, grip: 1.15, frames: 'player_scooter' },
  bike: { label: 'Bike', top: 98, maxSpeed: SEG * 66, accel: 1 / 5.5, brake: 1 / 1.7, grip: 0.95, frames: 'player_bike' },
};
const RIVALS = { rahul: { name: 'Reel Rahul', pace: 0.9 }, dev: { name: '10-Minute Dev', pace: 0.86 }, mathew: { name: 'Uncle Mathew', pace: 0.8 } };
const LEAN = ['l2', 'l1', 'c', 'r1', 'r2'];
// Collision half-widths in road units (1 = half the road). Measured from the sprites themselves in the
// constructor, so what you hit is exactly what you see (the old fixed values were 2-3x wider than the art).
let W_RIDER = 0.06, W_CAR = 0.14, W_AUTO = 0.125, W_PED = 0.06, W_ELE_SIDE = 0.45, W_ELE_FRONT = 0.2;
const POLICE_LOCK = 1.5, POLICE_ZONE = 36, HELMET_TIME = 10, SHIELD_SEGS = 9;

export class Race {
  constructor(app, sheet, stage, vehicleId, hooks = {}) {
    this.app = app; this.sheet = sheet; this.cfg = stage; this.veh = VEHICLES[vehicleId]; this.hooks = hooks;
    this.tex = sheet.textures; this.frames = sheet.data.frames;
    this.root = new Container(); app.stage.addChild(this.root);
    this.sky = new Graphics(); this.hills = new Graphics(); this.road = new Graphics();
    this.world = new Container(); this.world.sortableChildren = true;
    this.fx = new Graphics();
    this.root.addChild(this.sky, this.hills, this.road, this.world, this.fx);
    this.pool = []; this.poolUsed = 0;
    this.playerSprite = new Sprite(); this.root.addChild(this.playerSprite);
    const hw = (key, h) => this.halfWidth(key, h);
    W_RIDER = hw(`riders/${this.veh.frames}_c`, SIZES.rider) * 0.95;
    W_CAR = hw('traffic/car_white', SIZES.car) * 0.95;
    W_AUTO = hw('traffic/autorickshaw', SIZES['traffic/autorickshaw']) * 0.95;
    W_PED = hw('people/man_shirt_idle', SIZES.person) * 0.9;
    if (this.frames['munnar/elephant_walk0']) {
      W_ELE_SIDE = hw('munnar/elephant_walk0', SIZES.elephant) * 0.9; W_ELE_FRONT = hw('munnar/elephant_front', SIZES.elephant) * 0.9;
    }
    this.build();
    this.position = 0; this.speed = 0; this.playerX = 0; this.steer = 0; this.skyOffset = 0;
    this.time = 0; this.running = false; this.finished = false; this.shake = 0; this.flash = 0;
    this.events = [];
    this.challan = 0; this.report = []; this.sold = []; this.helmetT = 0; this.lock = 0; this.lastSegIdx = 0;
    this.cropCache = new Map();
  }

  // ------------------------------------------------------------------ build stage
  build() {
    const c = this.cfg, r = rng(c.seed), t = new Track();
    const need = c.km * 1000 * UNITS_PER_M / SEG;
    t.addRoad(0, 40, 0, 0, 0);
    for (let i = 0; t.segments.length < need; i++) { const p = c.track[i % c.track.length]; t.addRoad(...p); }
    this.finishIndex = t.segments.length;
    t.addRoad(0, DRAW + 60, 0, 0, 0);              // run-out beyond the finish line
    this.track = t; const S = t.segments, N = this.finishIndex;
    const add = (i, key, offset, h, extra = {}) => S[Math.max(0, Math.min(S.length - 1, i))].sprites.push({ key, offset, h, ...extra });

    // ads for hoardings and Metro pillar panels (public/ads, built by tools/make_ads.mjs)
    const adList = this.hooks.ads || [];
    const pool = (slot) => adList.filter((a) => a.slots.includes(slot) && (!c.adPool || c.adPool.some((p) => a.id.startsWith(p)))).map((a) => a.id);
    const boardAds = pool('billboard'); this.pillarAds = pool('pillar');
    const nextAd = (() => { let k = 0; return () => (boardAds.length ? `ads/${boardAds[k++ % boardAds.length]}_wide` : null); })();
    this.nextBoardAd = nextAd;
    // scenery: town (shops, palms, poles, lamps) or ghat road (tea estates, eucalyptus, rocks, chevrons on bends)
    const kind = c.scenery.kind || 'town';
    if (kind === 'ghat') this.buildGhat(S, N, r, add);
    if (kind === 'kochi') this.buildKochi(S, N, r, add);
    const townEnd = kind === 'kochi' ? Math.floor(N * c.scenery.mgRoadFrac) : N + DRAW;
    if (kind !== 'ghat') for (let i = 30; i < townEnd; i++) {
      if (i % c.scenery.shopsEvery === 0) {
        const side = r() < 0.5 ? -1 : 1, kind = SHOPS[Math.floor(r() * SHOPS.length)];
        add(i, `props/shop_${kind}`, side * (1.55 + r() * 0.2), SIZES.shop, { solid: true });
      }
      if (i % c.scenery.palmsEvery === 3) add(i, 'props/palm', (r() < 0.5 ? -1 : 1) * (2.3 + r() * 1.2), SIZES['props/palm'] * (0.85 + r() * 0.3), { flip: r() < 0.5 });
      if (i % c.scenery.polesEvery === 11) add(i, 'props/ksebpole', -1.28, SIZES['props/ksebpole'], { solid: true });
      if (i % c.scenery.lampsEvery === 6) add(i, 'props/streetlamp', 1.25, SIZES['props/streetlamp'], { flip: true, solid: true });
    }
    // Rent24 billboards, alternating sides, set back behind the footpath
    this.billboards = [];
    for (let i = 120, k = 0; i < N; i += c.scenery.billboardsEvery || 330, k++) {
      const side = (k % 2 && !S[i].waterL) ? -1 : 1;                 // never stand a billboard in the backwaters
      add(i, 'props/billboard_blank', side * 2.25, SIZES.billboard, { solid: true, ad: nextAd() });
      this.billboards.push(i);
    }
    for (let k = 0; k < c.scenery.busStops; k++) add(Math.floor(200 + r() * (Math.min(N, townEnd) - 400)), 'props/busstop', -1.55, SIZES['props/busstop'], { solid: true });

    // AI cameras (always on the right kerb, arm over the road) - the fine logic arrives in step 4
    this.cameras = [];
    for (let k = 0; k < c.aiCameras; k++) {
      const i = Math.floor(260 + (k + r() * 0.6) * (N - 400) / c.aiCameras);
      add(i, 'props/aicam_R', 1.32, SIZES['props/aicam_R'], { solid: true }); this.cameras.push({ index: i, no: 40 + Math.floor(r() * 59) });
    }
    // traffic police: officer with a phone camera beside a parked jeep
    this.police = [];
    for (let k = 0; k < c.police; k++) {
      const i = Math.floor(500 + (k + 0.3 + r() * 0.4) * (N - 800) / c.police), side = k % 2 ? -1 : 1;
      add(i, 'traffic/police_jeep_parked', side * 1.6, SIZES['traffic/police_jeep_parked'], { flip: side < 0, solid: true });
      add(i - 6, 'police/officer_photo', side * 1.12, SIZES.officer, { flip: side < 0 });
      this.police.push({ index: i - 6, side, t: 0, done: false });
    }
    // police checkpost near the top of the ghat: booth + officer waving you down (counts as a police zone)
    if (c.checkpost) {
      const i = N - c.checkpost;
      add(i + 4, 'munnar/checkpost', 1.7, SIZES.checkpost, { solid: true });
      add(i, 'police/officer_stop', 1.1, SIZES.officer);
      this.police.push({ index: i, side: 1, t: 0, done: false, checkpost: true });
    }
    // wild elephants crossing (Munnar). Honking at one ends the game.
    this.elephants = [];
    for (let k = 0; k < (c.elephants || 0); k++) {
      const i = Math.floor(700 + (k + 0.25 + r() * 0.5) * (N - 1200) / c.elephants), dir = k % 2 ? -1 : 1;
      add(i - 90, 'munnar/elephant_sign', 1.35, SIZES.elephantSign, { solid: true });
      add(i - 90, 'munnar/elephant_sign', -1.35, SIZES.elephantSign, { solid: true });
      const herd = 1 + Math.floor(r() * 3);                 // 1-3 elephants: an adult, sometimes with calves
      for (let h = 0; h < herd; h++) {
        const e = { seg: i + h * 3, z: (i + h * 3) * SEG, offset: -dir * (1.35 + h * 0.45), dir, state: 'wait', t: 0,
          standT: 1.8 + r() * 1.2, scale: h ? 0.55 + r() * 0.15 : 1 };
        this.elephants.push(e); S[e.seg].elephants = (S[e.seg].elephants || []); S[e.seg].elephants.push(e);
      }
    }
    // police interceptor chases: start behind you at these fractions of the stage
    this.chases = (c.chases || []).map((f) => ({ at: Math.floor(N * f), state: 'wait', gap: 0, t: 0 }));
    this.chase = null;
    // helmet pick-ups lying on the road
    this.helmets = [];
    for (let k = 0; k < (c.helmets || 4); k++) {
      const i = Math.floor(350 + (k + 0.2 + r() * 0.6) * (N - 600) / (c.helmets || 4));
      const h = { key: 'props/helmet_pickup', offset: -0.6 + r() * 1.2, h: SIZES['props/helmet_pickup'], pickup: true, taken: false };
      S[i].sprites.push(h); this.helmets.push({ index: i, h });
    }
    // and one shortly before every second AI camera: grab it, or hide behind traffic
    this.cameras.forEach((cam, k) => {
      if (k % 2) return;
      const i = cam.index - 45 - Math.floor(r() * 20);
      const h = { key: 'props/helmet_pickup', offset: -0.55 + r() * 0.8, h: SIZES['props/helmet_pickup'], pickup: true, taken: false };
      S[i].sprites.push(h); this.helmets.push({ index: i, h });
    });
    // start / finish banners are drawn as road decals (see renderSegment)

    // pedestrians: roadside walkers/idlers, phone reporters, and crossers that step out as you approach
    this.peds = [];
    const pk = () => PEOPLE[Math.floor(r() * PEOPLE.length)];
    for (let k = 0; k < c.peds.roadside; k++) {
      const i = Math.floor(60 + r() * (N - 60)), side = r() < 0.5 ? -1 : 1;
      this.peds.push({ seg: i, z: i * SEG, offset: side * (1.12 + r() * 0.35), who: pk(), mode: r() < 0.6 ? 'idle' : 'walkpath', dir: side, t: r() * 4 });
    }
    for (let k = 0; k < c.peds.reporters; k++) {
      const i = Math.floor(80 + r() * (N - 80)), side = r() < 0.5 ? -1 : 1;
      this.peds.push({ seg: i, z: i * SEG, offset: side * (1.1 + r() * 0.2), who: pk(), mode: 'phone', dir: side, t: 0 });
    }
    for (let k = 0; k < c.peds.crossing; k++) {
      const i = Math.floor(200 + (k + r() * 0.8) * (N - 300) / c.peds.crossing), dir = r() < 0.5 ? 1 : -1;
      this.peds.push({ seg: i, z: i * SEG, offset: -dir * 1.25, who: pk(), mode: 'cross', dir, t: 0, armed: true, speed: 0.38 + r() * 0.2 });
    }
    for (const p of this.peds) S[p.seg].peds.push(p);
    // Marine Drive joggers: run along the walkway (and sometimes the road edge) in the same direction as you
    if (c.joggers) {
      const from = this.marineStart || 200;
      for (let k = 0; k < c.joggers; k++) {
        const i = Math.floor(from + r() * (N - from - 50)), onRoad = r() < 0.35;
        const p = { seg: i, z: i * SEG, offset: -(onRoad ? 0.82 + r() * 0.1 : 1.12 + r() * 0.15),   // waterfront walkway is on the left who: `jogger${1 + Math.floor(r() * 3)}`,
          mode: 'jog', dir: 1, t: r() * 4, speed: SEG * (5 + r() * 3) };
        this.peds.push(p); S[i].peds.push(p);
      }
    }

    // traffic (same direction) + rivals
    this.cars = [];
    for (let k = 0; k < c.traffic; k++) {
      const key = CARS[Math.floor(r() * CARS.length)], auto = key.includes('auto');
      const z = Math.floor(r() * N) * SEG + 2000;
      this.cars.push({ z, offset: (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.45), key, h: auto ? SIZES['traffic/autorickshaw'] : SIZES.car,
        w: auto ? W_AUTO : W_CAR, speed: this.veh.maxSpeed * (auto ? 0.3 + r() * 0.15 : 0.38 + r() * 0.2) });
    }
    // one slow 'shield' vehicle waiting before every AI camera: tuck in on its left to hide from the camera
    for (const cam of this.cameras) {
      const auto = r() < 0.6, key = auto ? 'traffic/autorickshaw' : CARS[Math.floor(r() * 3)];
      this.cars.push({ z: (cam.index - 70) * SEG, offset: 0.5, key, h: auto ? SIZES['traffic/autorickshaw'] : SIZES.car,
        w: auto ? W_AUTO : W_CAR, speed: 0, wake: this.veh.maxSpeed * 0.42, shield: true });
    }
    this.rivals = c.rivals.map((id, k) => ({ id, name: RIVALS[id].name, rival: true, z: PLAYER_Z + 500 + k * 320,
      offset: [-0.66, 0.66, 0.4][k], key: `riders/${id}`, h: SIZES.rider, w: W_RIDER, speed: 0, lean: 'c',
      pace: RIVALS[id].pace, finished: false }));
    for (const car of [...this.cars, ...this.rivals]) { car.seg = t.find(car.z); car.seg.cars.push(car); }
  }

  // Kochi: MG Road under the Metro (pillars in the median), then Marine Drive along the backwaters
  buildKochi(S, N, r, add) {
    const sc = this.cfg.scenery, split = Math.floor(N * sc.mgRoadFrac);
    this.marineStart = split;
    for (let i = 60; i < split; i++) {
      S[i].median = true;
      if (i % sc.pillarEvery === 0) {
        const n = i / sc.pillarEvery, withAd = n % 2 === 0 && this.pillarAds.length;
        add(i, withAd ? 'kochi/metro_pillar_ad' : 'kochi/metro_pillar', 0, SIZES.metroPillar,
          { solid: true, onRoad: true, hitW: 0.1, ad: withAd ? `ads/${this.pillarAds[(n / 2) % this.pillarAds.length]}_tall` : undefined });
      }
      // MG Road skyline: high-rises behind the shops
      if (i % 47 === 20) { const t = `kochi/tower${1 + Math.floor(r() * 3)}`; add(i, t, (r() < 0.5 ? -1 : 1) * (5.5 + r() * 3.5), SIZES[t], { tower: true }); }   // well behind the shops
    }
    add(split + 20, 'kochi/marine_sign', 1.5, SIZES.marineSign, { solid: true });
    for (let i = split; i < N + DRAW; i++) {
      S[i].waterL = true;
      if (i % 9 === 4) add(i, 'props/palm', 1.9 + r() * 1.5, SIZES['props/palm'] * (0.85 + r() * 0.3), { flip: r() < 0.5 });
      if (i % 13 === 0) add(i, 'props/streetlamp', 1.25, SIZES['props/streetlamp'], { flip: true, solid: true });
      if (i % 85 === 30) add(i, 'kochi/fishing_net', -(2.6 + r() * 1.4), SIZES.fishingNet, { flip: r() < 0.5 });
      if (i % 60 === 10) add(i, 'props/ksebpole', 1.55, SIZES['props/ksebpole'], { solid: true });
      if (i % 70 === 35) { const t = `kochi/tower${1 + Math.floor(r() * 3)}`; add(i, t, 5 + r() * 3.5, SIZES[t], { tower: true }); }   // Marine Drive skyline
    }
    // extra hoardings on the right side of Marine Drive (these carry the partner ads)
    const gap = Math.floor((N - split) / (sc.marineBoards + 1));
    for (let k = 1; k <= sc.marineBoards; k++) add(split + k * gap, 'props/billboard_blank', 2.3, SIZES.billboard, { solid: true, ad: this.nextBoardAd() });
  }

  buildGhat(S, N, r, add) {
    const c = this.cfg, sc = c.scenery, side = () => (r() < 0.5 ? -1 : 1);
    for (let i = 30; i < N + DRAW; i++) {
      const cv = S[i].curve;
      if (i % sc.teaEvery === 0) add(i, 'props/tea_bushes', side() * (1.55 + r() * 2.2), SIZES['props/tea_bushes'] * (0.9 + r() * 0.5), { flip: r() < 0.5 });
      if (i % sc.treesEvery === 4) add(i, `munnar/eucalyptus${1 + Math.floor(r() * 2)}`, side() * (2.1 + r() * 2.0), SIZES.eucalyptus * (0.8 + r() * 0.4), { flip: r() < 0.5 });
      if (i % sc.rocksEvery === 17) add(i, 'munnar/rocks', side() * (1.6 + r() * 0.6), SIZES.rocks * (0.8 + r() * 0.6), { solid: true, flip: r() < 0.5 });
      // chevron boards on the outside of every sharp bend (arrows point into the turn)
      if (Math.abs(cv) >= 3 && i % 7 === 0 && !(c.checkpost && Math.abs(i - (N - c.checkpost)) < 70)) add(i, 'props/chevron', (cv > 0 ? -1 : 1) * 1.3, SIZES['props/chevron'], { solid: true, flip: cv > 0 });
      if (sc.shopsEvery && i % sc.shopsEvery === 0) add(i, 'props/shop_teastall', (i % 2 ? -1 : 1) * 1.6, SIZES.shop, { solid: true });
      if (sc.polesEvery && i % sc.polesEvery === 11) add(i, 'props/ksebpole', -1.28, SIZES['props/ksebpole'], { solid: true });
    }
  }

  // ------------------------------------------------------------------ helpers
  emit(type, data = {}) { const e = { type, t: this.time, ...data }; this.events.push(e); this.hooks.onEvent && this.hooks.onEvent(e, this); }
  get trackLength() { return this.track.length; }
  get finishZ() { return this.finishIndex * SEG; }
  get kmDone() { return Math.max(0, Math.min(this.cfg.km, this.position / UNITS_PER_M / 1000)); }
  get kmh() { return Math.round((this.speed / this.veh.maxSpeed) * this.veh.top); }
  rank() { return 1 + this.rivals.filter((rv) => rv.z > this.position + PLAYER_Z).length; }

  // ------------------------------------------------------------------ update (fixed 1/60 s)
  update(dt) {
    this.time += dt;
    const v = this.veh, seg = this.track.find(this.position + PLAYER_Z), pct = this.speed / v.maxSpeed;
    const dx = dt * 2 * pct * v.grip;
    if (this.running && !this.finished) {
      if (keys.left) this.playerX -= dx; else if (keys.right) this.playerX += dx;
      this.playerX -= dx * pct * seg.curve * CENTRIFUGAL;
      if (keys.gas) this.speed += v.maxSpeed * v.accel * dt;
      else if (keys.brake) this.speed -= v.maxSpeed * v.brake * dt;
      else this.speed -= v.maxSpeed * 0.18 * dt;
      if (keys.horn && !this._horn) { sfx.horn(); this.emit('horn'); this.onHorn(); } this._horn = keys.horn;
    } else this.speed -= v.maxSpeed * 0.5 * dt;
    // steering lean (for sprite frame)
    const want = this.running ? (keys.left ? -1 : keys.right ? 1 : 0) : 0;
    this.steer += (want - this.steer) * Math.min(1, dt * 8);

    // solid things standing on the road itself (Kochi Metro pillars in the median)
    for (const sp of seg.sprites) {
      if (sp.onRoad && overlap(this.playerX, W_RIDER, sp.offset, sp.hitW) && this.speed > v.maxSpeed * 0.05) {
        this.speed = v.maxSpeed / 8; this.playerX += this.playerX < sp.offset ? -0.06 : 0.06;
        this.shake = 0.35; sfx.bump(); this.emit('crash', { what: sp.key }); break;
      }
    }
    // off the tarmac: footpath drag and solid scenery
    if (Math.abs(this.playerX) > 1) {
      if (this.speed > v.maxSpeed * 0.35) this.speed -= v.maxSpeed * 1.4 * dt;
      for (const sp of seg.sprites) {
        if (!sp.solid) continue;
        const sw = this.spriteWidthOffset(sp);
        if (overlap(this.playerX, W_RIDER, sp.offset, sw)) {
          this.speed = v.maxSpeed / 6; this.playerX *= 0.92;
          this.shake = 0.3; sfx.bump(); this.emit('crash', { what: sp.key }); break;
        }
      }
    }
    this.playerX = Math.max(-2.2, Math.min(2.2, this.playerX));
    this.speed = Math.max(0, Math.min(v.maxSpeed, this.speed));

    // vehicles in our segment (short cooldown so one contact = one bump)
    this.bumpCool = Math.max(0, (this.bumpCool || 0) - dt);
    for (const car of (this.bumpCool > 0 ? [] : seg.cars)) {
      if (this.speed > car.speed && overlap(this.playerX, W_RIDER, car.offset, car.w)) {
        this.speed = car.speed * (car.rival ? 0.85 : 0.6); this.position = car.z - PLAYER_Z - 40;
        this.playerX += (this.playerX < car.offset ? -0.14 : 0.14); this.bumpCool = 0.7;
        this.shake = 0.25; sfx.bump(); this.emit(car.rival ? 'bumpRival' : 'bumpVehicle', { who: car.rival ? car.name : car.key }); break;
      }
    }

    this.position = Math.min(this.position + dt * this.speed, this.trackLength - PLAYER_Z - SEG * 2);
    this.skyOffset += 0.0006 * seg.curve * pct;
    this.updateCars(dt); this.updatePeds(dt, seg); this.updateElephants(dt); this.updateChase(dt);
    if (this.running && !this.finished) this.checkLaw(dt);
    if (this.helmetT > 0) this.helmetT -= dt;
    if (this.shake > 0) this.shake -= dt; if (this.flash > 0) this.flash -= dt;

    if (!this.finished && this.position + PLAYER_Z >= this.finishZ) {
      this.finished = true; this.finalRank = this.rank(); this.emit('finish', { rank: this.finalRank, houseSold: false });
    }
    setEngine(this.speed / v.maxSpeed, this.running);
  }

  // ---------------------------------------------------------------- the law
  checkLaw(dt) {
    const pz = this.position + PLAYER_Z, idx = Math.floor(pz / SEG), prev = this.lastSegIdx; this.lastSegIdx = idx;
    const segs = this.track.segments;
    if (idx - prev > 40 || idx < prev) return;           // teleport/reset guard: only real riding counts
    // helmet pick-ups
    const ps = segs[idx];
    for (const sp of ps.sprites) if (sp.pickup && !sp.taken && Math.abs(this.playerX - sp.offset) < 0.2) {
      sp.taken = true; this.helmetT = HELMET_TIME; sfx.beep(true); this.emit('helmet');
    }
    // AI cameras: fined when you pass under one, unless a car/auto between you and the pole hides you
    for (const cam of this.cameras) {
      if (cam.index > prev && cam.index <= idx) {
        const shield = this.shieldAt(pz);
        if (this.helmetT > 0) this.emit('camHelmet');
        else if (shield) this.emit('camHidden', { v: vehicleName(shield.key) });
        else this.fine('camera', { cam: cam.no });
      }
      for (const rv of this.rivals) {                 // rivals get caught too (for laughs, no fine)
        const ri = Math.floor(rv.z / SEG);
        if (!rv['cam' + cam.index] && ri >= cam.index && ri - cam.index < 3 && Math.abs(ri - idx) < 120) {
          rv['cam' + cam.index] = true; if (Math.random() < 0.6) this.emit('rivalCaught', { id: rv.id });
        }
      }
    }
    // traffic police: stay inside the officer's range for 1.5 s and he gets his photo
    let locking = 0;
    for (const po of this.police) {
      if (po.done) continue;
      const inZone = idx >= po.index - POLICE_ZONE && idx <= po.index + 1 && Math.abs(this.playerX - po.side * 1.12) < 1.15;
      po.t = inZone ? po.t + dt : Math.max(0, po.t - dt * 2);
      if (idx > po.index + 1) { if (po.t > 0) this.emit('policeEscaped'); po.done = true; po.t = 0; }
      if (po.t >= POLICE_LOCK) {
        po.done = true;
        if (this.helmetT > 0) this.emit('policeHelmet'); else this.fine('police', {});
      }
      locking = Math.max(locking, po.t / POLICE_LOCK);
    }
    this.lock = locking;
  }

  shieldAt(pz) {
    // the camera sits on the right kerb; a car/auto to your right and level with you blocks its view
    const segs = this.track.segments, i0 = Math.floor(pz / SEG);
    for (let d = -SHIELD_SEGS; d <= SHIELD_SEGS; d++) {
      for (const car of segs[(i0 + d + segs.length) % segs.length].cars) {
        if (car.rival) continue;
        if (car.offset > this.playerX && car.offset - this.playerX < 0.75) return car;
      }
    }
    return null;
  }

  fine(source, info) {
    if (this.finished) return;
    this.challan += FINE; this.flash = 0.25; sfx.shutter();
    const entry = makeEntry(this.report.length + 1, source, info, this.cfg.id, this.time);
    this.report.push(entry); this.emit('fine', { entry, total: this.challan });
    for (const step of LADDER) {
      if (this.challan >= step.at && !this.sold.includes(step.item)) {
        this.sold.push(step.item); this.emit('ladder', { step });
        if (step.final) { this.finished = true; this.houseSold = true; this.finalRank = this.rank(); this.speed = 0;
          this.emit('finish', { rank: this.finalRank, houseSold: true }); }
      }
    }
  }

  // half the visible (solid) width of a sprite, in road units, for a given world height in metres
  halfWidth(key, hM) {
    const f = this.frames[key]; if (!f) return 0.1;
    return (hM * UNITS_PER_M * (f.frame.w / f.frame.h) * (f.solidW || 1)) / ROAD_W / 2;
  }

  spriteWidthOffset(sp) {
    const f = this.frames[sp.key]; if (!f) return 0.2;
    const hUnits = sp.h * UNITS_PER_M, wUnits = hUnits * (f.frame.w / f.frame.h) * (f.solidW || 1);
    return (wUnits / ROAD_W) * 0.5;
  }

  updateCars(dt) {
    const T = this.track;
    for (const car of [...this.cars, ...this.rivals]) {
      const old = car.seg;
      if (car.rival) this.rivalAI(car, dt);
      if (car.wake && car.z - (this.position + PLAYER_Z) < 90 * SEG) { car.speed = car.wake; car.wake = 0; }
      car.z += dt * car.speed;
      if (!car.rival && car.z > this.finishZ + DRAW * SEG * 0.5) car.z -= (this.finishZ - 4000);   // recycle traffic
      if (car.rival && car.z >= this.finishZ && !car.finished) { car.finished = true; }
      car.seg = T.find(car.z);
      if (car.seg !== old) { old.cars.splice(old.cars.indexOf(car), 1); car.seg.cars.push(car); }
    }
  }

  rivalAI(rv, dt) {
    const v = this.veh, started = this.running;
    // rubber band: ease off when far ahead of the player, push when far behind (keeps the race close)
    const gap = (rv.z - (this.position + PLAYER_Z)) / SEG;
    const band = gap > 40 ? 0.86 : gap > 15 ? 0.94 : gap < -40 ? 1.08 : 1;
    let target = started ? v.maxSpeed * rv.pace * band * (rv.finished ? 0.4 : 1) : 0;
    // rivals also brake for hairpins and wait for elephants
    const segsAll = this.track.segments;
    for (let i = 0; i < 30; i++) {
      const s2 = segsAll[(rv.seg.index + i) % segsAll.length];
      if (Math.abs(s2.curve) >= 6) target = Math.min(target, v.maxSpeed * 0.6);
      for (const e of (s2.elephants || [])) if ((e.state === 'walk' || e.state === 'stand') && Math.abs(e.offset - rv.offset) < 0.8) target = 0;
    }
    rv.speed += (target - rv.speed) * Math.min(1, dt * (started ? 0.55 : 3));
    // avoid slower vehicles ahead by drifting to the freer side
    let dir = 0; const look = 25, segs = this.track.segments;
    for (let i = 1; i < look && !dir; i++) {
      const s = segs[(rv.seg.index + i) % segs.length];
      for (const o of s.cars) {
        if (o === rv || o.speed >= rv.speed) continue;
        if (overlap(rv.offset, W_RIDER * 1.6, o.offset, o.w)) { dir = rv.offset > o.offset ? 1 : -1; if (Math.abs(rv.offset + dir * 0.4) > 0.85) dir = -dir; }
      }
      for (const p of s.peds) if (p.mode === 'cross' && p.state === 'walk' && overlap(rv.offset, W_RIDER * 2, p.offset, W_PED)) dir = rv.offset > p.offset ? 1 : -1;
      for (const sp of s.sprites) if (sp.onRoad && overlap(rv.offset, W_RIDER * 2, sp.offset, sp.hitW)) dir = rv.offset >= sp.offset ? 1 : -1;
    }
    rv.offset = Math.max(-0.85, Math.min(0.85, rv.offset + dir * dt * 0.9));
    const l = dir * 2; rv.lean = l <= -2 ? 'l2' : l >= 2 ? 'r2' : 'c';
  }

  updatePeds(dt, playerSeg) {
    const segs = this.track.segments, pz = this.position + PLAYER_Z, moved = [];
    for (let n = 0; n < DRAW; n++) {
      const s = segs[(playerSeg.index + n) % segs.length];
      for (const p of s.peds) {
        p.t += dt;
        if (p.mode === 'jog' && p.state !== 'hit') { p.z += p.speed * dt; if (Math.floor(p.z / SEG) !== p.seg) moved.push([s, p]); }
        if (p.mode === 'cross' && p.armed && p.z - pz < 55 * SEG) { p.armed = false; p.state = 'walk'; }
        if (p.state === 'walk') { p.offset += p.dir * p.speed * dt; if (Math.abs(p.offset) > 1.3) p.state = 'done'; }
        if (p.state === 'hit') { p.fly += dt; continue; }
        // collisions with the player
        if (s === playerSeg && p.state !== 'done' && p.state !== 'hit' && overlap(this.playerX, W_RIDER, p.offset, W_PED)) {
          p.state = 'hit'; p.fly = 0; p.flyDir = this.playerX > p.offset ? -1 : 1;
          this.speed *= 0.55; this.shake = 0.35; sfx.hit(); this.emit('pedHit', { who: p.who, ped: p });
          if (this.helmetT <= 0) this.fine('ped', { who: p.who });
        }
      }
    }
    for (const [s, p] of moved) {
      s.peds.splice(s.peds.indexOf(p), 1); p.seg = Math.floor(p.z / SEG);
      if (p.seg < segs.length) segs[p.seg].peds.push(p); else p.state = 'done';
    }
  }

  // ------------------------------------------------------------------ police interceptor chase (Kochi)
  // A jeep starts CHASE_START metres behind you. It drives at a steady pace just under your top speed:
  // keep the throttle open and dodge cleanly and you pull away; crash or slow down and it closes in.
  updateChase(dt) {
    if (!this.chases || !this.chases.length) return;
    if (this.finished) { if (this.chase) { this.chase = null; sfx.siren && sfx.siren(false); } return; }
    const pi = Math.floor((this.position + PLAYER_Z) / SEG), v = this.veh;
    if (!this.chase) {
      const c = this.chases.find((x) => x.state === 'wait' && pi >= x.at);
      if (c && this.running) { c.state = 'on'; c.gap = 55; c.t = 0; this.chase = c; sfx.siren && sfx.siren(true); this.emit('chaseStart'); }
      return;
    }
    const c = this.chase; c.t += dt;
    const jeepSpeed = v.maxSpeed * 0.9;                                   // m/s gap change = your speed - jeep speed
    c.gap += ((this.speed - jeepSpeed) * dt) / SEG / 2;                    // in metres (1 segment = 0.5 m)
    if (c.gap <= 0) {                                                     // pulled alongside: photo + challan
      c.state = 'caught'; this.chase = null; sfx.siren && sfx.siren(false);
      if (this.helmetT > 0) this.emit('chaseHelmet'); else { this.fine('police', { chase: true }); this.emit('chaseCaught'); }
      // the jeep overtakes and drives off ahead with lights on
      const car = { z: this.position + PLAYER_Z + SEG * 6, offset: this.playerX > 0 ? this.playerX - 0.35 : this.playerX + 0.35,
        key: 'traffic/police_jeep', h: SIZES['traffic/police_jeep'], w: W_CAR * 1.15, speed: v.maxSpeed * 1.15, chaser: true };
      car.seg = this.track.find(car.z); car.seg.cars.push(car); this.cars.push(car);
    } else if (c.gap > 120 || c.t > 26) {
      c.state = 'escaped'; this.chase = null; sfx.siren && sfx.siren(false); this.emit('chaseEscaped');
    }
  }

  // ------------------------------------------------------------------ elephants
  activeElephant(maxSegs = 140) {
    const pz = this.position + PLAYER_Z;
    return this.elephants.find((e) => (e.state === 'walk' || e.state === 'stand') && e.z > pz - SEG * 4 && e.z - pz < maxSegs * SEG);
  }

  onHorn() {
    if (this.finished || this.elephantAttack) return;
    const e = this.activeElephant();
    if (!e) return;
    // you honked at a wild elephant
    e.state = 'charge'; e.t = 0; this.elephantAttack = e; this.running = false;
    sfx.trumpet ? sfx.trumpet() : sfx.hit();
    this.emit('elephantAngry');
  }

  updateElephants(dt) {
    if (!this.elephants.length) return;
    const pz = this.position + PLAYER_Z, pi = Math.floor(pz / SEG);
    for (const e of this.elephants) {
      e.t += dt;
      if (e.state === 'wait' && e.z - pz < 170 * SEG) { e.state = 'walk'; e.t = 0; if (e.scale === 1) this.emit('elephantAhead'); }
      if (e.state === 'walk') {
        e.offset += e.dir * 0.42 * dt;                     // crossing the road at a steady walk
        if (!e.stood && Math.abs(e.offset) < 0.12) { e.state = 'stand'; e.t = 0; e.stood = true; }
        if (Math.sign(e.offset) === e.dir && Math.abs(e.offset) > 1.6) e.state = 'gone';
      } else if (e.state === 'stand' && e.t > e.standT) { e.state = 'walk'; e.t = 0; }
      else if (e.state === 'charge') {
        // runs at the rider; the camera shakes; then it is over
        e.z = Math.max(pz + SEG * 2, e.z - dt * SEG * 60); e.offset += (this.playerX - e.offset) * Math.min(1, dt * 3);
        this.shake = 0.5; this.speed = Math.max(0, this.speed - this.veh.maxSpeed * 2 * dt);
        if (e.t > 1.7 && !this.finished) {
          this.finished = true; this.finalRank = this.rank(); this.speed = 0;
          this.emit('finish', { rank: this.finalRank, elephant: true });
        }
      }
      // move between segment buckets as z changes
      const si = Math.floor(e.z / SEG);
      if (si !== e.seg) {
        const a = this.track.segments[e.seg].elephants; a.splice(a.indexOf(e), 1);
        e.seg = si; const b = this.track.segments[si]; (b.elephants = b.elephants || []).push(e);
      }
      // riding into an elephant: it does not move, you do
      if ((e.state === 'walk' || e.state === 'stand') && si === pi && overlap(this.playerX, W_RIDER, e.offset, (e.state === 'walk' ? W_ELE_SIDE : W_ELE_FRONT) * (e.scale || 1))) {
        this.speed = 0; this.position -= SEG * 3; this.shake = 0.4; sfx.bump();
        if (!e.bumped) { e.bumped = true; this.emit('elephantBump'); }
      }
    }
  }

  // ------------------------------------------------------------------ render
  spr(key, x, y, hPx, z, opts = {}) {
    let tex = this.tex[key]; if (!tex) return null;
    const f = this.frames[key];
    let ax = f.anchor.x, ay = f.anchor.y;
    if (opts.clip !== undefined && y > opts.clip) {           // partly hidden behind a hill crest: crop the bottom
      const top = y - ay * hPx, q = (opts.clip - top) / hPx;
      if (q <= 0.02) return null;
      const qq = Math.ceil(q * 24) / 24, ck = key + '|' + qq;
      let ct = this.cropCache.get(ck);
      if (!ct) { const fr = tex.frame; ct = new Texture({ source: tex.source, frame: new Rectangle(fr.x, fr.y, fr.width, Math.max(1, Math.floor(fr.height * qq))) }); this.cropCache.set(ck, ct); }
      tex = ct; y = top; ay = 0; hPx = hPx * qq;
    }
    let s = this.pool[this.poolUsed];
    if (!s) { s = new Sprite(); this.pool.push(s); this.world.addChild(s); }
    this.poolUsed++;
    s.texture = tex; s.visible = true; s.anchor.set(ax, ay);
    const k = hPx / tex.height; s.scale.set(opts.flip ? -k : k, k);
    s.position.set(x, y); s.zIndex = z; s.rotation = opts.rot || 0; s.alpha = opts.alpha ?? 1; s.tint = opts.tint ?? 0xffffff;
    return s;
  }

  // lay an ad picture onto the blank face of a hoarding / pillar panel (face rect comes from the atlas)
  adOverlay(baseKey, adKey, x, y, hPx, z, alpha) {
    const f = this.frames[baseKey], tex = this.tex[adKey]; if (!f || !f.face || !tex) return;
    const fw = f.frame.w, fh = f.frame.h, k = hPx / fh, left = x - f.anchor.x * fw * k, top = y - f.anchor.y * fh * k;
    const [u0, v0, u1, v1] = f.face;
    let s = this.pool[this.poolUsed];
    if (!s) { s = new Sprite(); this.pool.push(s); this.world.addChild(s); }
    this.poolUsed++;
    s.texture = tex; s.visible = true; s.anchor.set(0, 0); s.rotation = 0; s.tint = 0xffffff; s.alpha = alpha;
    s.position.set(left + u0 * fw * k, top + v0 * fh * k);
    s.scale.set(((u1 - u0) * fw * k) / tex.width, ((v1 - v0) * fh * k) / tex.height); s.zIndex = z;
  }

  render() {
    const W = this.app.screen.width, H = this.app.screen.height, P = this.cfg.palette;
    const segs = this.track.segments, len = segs.length;
    const base = this.track.find(this.position), bp = (this.position % SEG) / SEG;
    const pseg = this.track.find(this.position + PLAYER_Z), pp = ((this.position + PLAYER_Z) % SEG) / SEG;
    const playerY = lerp(pseg.p1.world.y, pseg.p2.world.y, pp);
    const shx = this.shake > 0 ? (Math.random() - 0.5) * 10 : 0, shy = this.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
    this.root.position.set(shx, shy);

    this.drawBackground(W, H, P, playerY);
    const g = this.road; g.clear();
    let maxy = H, x = 0, dx = -(base.curve * bp);
    for (let n = 0; n < DRAW; n++) {
      const s = segs[(base.index + n) % len];
      s.looped = s.index < base.index; s.clip = maxy;
      const camZ = this.position - (s.looped ? this.trackLength : 0);
      project(s.p1, this.playerX * ROAD_W - x, playerY + CAM_H, camZ, CAM_DEPTH, W, H);
      project(s.p2, this.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, CAM_DEPTH, W, H);
      x += dx; dx += s.curve; s.visible = false;
      if (s.p1.camera.z <= CAM_DEPTH || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) continue;
      s.fog = P.fog ? 1 - Math.exp(-Math.pow((n / DRAW) * P.fogDensity, 2)) : 0;   // 0 = clear, 1 = fully fogged
      s.fogA = 1 - s.fog * 0.92;
      s.visible = true; this.drawSegment(g, W, s, P); maxy = s.p1.screen.y;
    }

    // sprites far -> near
    this.poolUsed = 0; let z = 0;
    for (let n = DRAW - 1; n > 0; n--) {
      const s = segs[(base.index + n) % len]; if (!s.p1.screen.scale) continue;
      const sc = s.p1.screen.scale, unit = sc * W / 2;
      if (s.p1.camera.z <= CAM_DEPTH) continue;
      for (const sp of s.sprites) {
        if (sp.taken) continue;
        const sx = s.p1.screen.x + unit * sp.offset * ROAD_W;
        let hPx = sp.h * UNITS_PER_M * unit, y = s.p1.screen.y;
        if (sp.pickup) { hPx = Math.max(hPx, 14); y -= (0.15 + Math.sin(this.time * 5) * 0.06) * UNITS_PER_M * unit; }
        const base = this.spr(sp.key, sx, y, hPx, z++, { flip: sp.flip, clip: s.clip, alpha: s.fogA ?? 1 });
        if (sp.ad && base && !(y > s.clip)) this.adOverlay(sp.key, sp.ad, sx, y, hPx, z++, s.fogA ?? 1);
      }
      for (const p of s.peds) {
        if (p.state === 'done' && p.mode === 'cross') continue;
        const sx = s.p1.screen.x + unit * p.offset * ROAD_W, hPx = SIZES.person * UNITS_PER_M * unit;
        let key, flip = false, rot = 0, yy = s.p1.screen.y, xx = sx;
        if (p.mode === 'jog' && p.state !== 'hit') key = `kochi/${p.who}_${Math.floor(p.t * 7) % 4}`;
        else if (p.state === 'walk' || p.mode === 'walkpath') { key = `people/${p.who}_walk${Math.floor(p.t * 6) % 4}`; flip = p.mode === 'cross' ? p.dir < 0 : p.dir > 0; }
        else if (p.mode === 'phone') key = `people/${p.who}_phone`;
        else key = `people/${p.who}_idle`;
        if (p.state === 'hit') { key = p.mode === 'jog' ? `kochi/${p.who}_0` : `people/${p.who}_idle`; rot = p.flyDir * p.fly * 9; xx += p.flyDir * p.fly * W * 1.4; yy -= Math.sin(Math.min(p.fly * 3, Math.PI)) * H * 0.45 + p.fly * p.fly * 200; }
        if (p.state === 'hit' && p.fly > 1.2) continue;
        this.spr(key, xx, yy, hPx, z++, { flip, rot, clip: p.state === 'hit' ? undefined : s.clip, alpha: s.fogA ?? 1 });
      }
      for (const e of (s.elephants || [])) {
        if (e.state === 'wait' || e.state === 'gone') continue;
        const pc = (e.z % SEG) / SEG, sy = lerp(s.p1.screen.y, s.p2.screen.y, pc);
        const u = lerp(s.p1.screen.scale, s.p2.screen.scale, pc) * W / 2;
        const sx = lerp(s.p1.screen.x, s.p2.screen.x, pc) + u * e.offset * ROAD_W;
        const key = e.state === 'charge' ? 'munnar/elephant_charge' : e.state === 'stand' ? 'munnar/elephant_front' : `munnar/elephant_walk${Math.floor(e.t * 3) % 4}`;
        this.spr(key, sx, sy, SIZES.elephant * (e.scale || 1) * UNITS_PER_M * u, z++, { flip: e.state === 'walk' && e.dir < 0, clip: s.clip, alpha: s.fogA });
      }
      for (const car of s.cars) {
        const pc = (car.z % SEG) / SEG, sy = lerp(s.p1.screen.y, s.p2.screen.y, pc);
        const scl = lerp(s.p1.screen.scale, s.p2.screen.scale, pc), u = scl * W / 2;
        const sx = lerp(s.p1.screen.x, s.p2.screen.x, pc) + u * car.offset * ROAD_W, hPx = car.h * UNITS_PER_M * u;
        this.spr(car.rival ? `${car.key}_${car.lean}` : car.key, sx, sy, hPx, z++, { clip: s.clip, alpha: s.fogA ?? 1 });
      }
    }
    for (let i = this.poolUsed; i < this.pool.length; i++) this.pool[i].visible = false;

    // player
    const pscale = CAM_DEPTH / PLAYER_Z, pu = pscale * W / 2;
    const camY = lerp(pseg.p1.camera.y, pseg.p2.camera.y, pp);
    const bounce = this.speed > 0 ? Math.sin(this.time * 30) * 1.2 * (this.speed / this.veh.maxSpeed) : 0;
    const py = H * HORIZON - pscale * camY * H / 2 + bounce;
    const lean = this.steer < -0.6 ? 'l2' : this.steer < -0.2 ? 'l1' : this.steer > 0.6 ? 'r2' : this.steer > 0.2 ? 'r1' : 'c';
    const key = `riders/${this.veh.frames}${this.helmetT > 0 && (this.helmetT > 2 || Math.floor(this.time * 8) % 2) ? '_helmet' : ''}_${lean}`, f = this.frames[key];
    this.playerSprite.texture = this.tex[key]; this.playerSprite.anchor.set(f.anchor.x, f.anchor.y);
    const ph = SIZES.rider * UNITS_PER_M * pu;            // true scale at the rider's distance
    this.playerSprite.scale.set(ph / this.tex[key].height);
    this.playerSprite.position.set(W / 2, py);

    this.fx.clear();
    if (this.flash > 0) this.fx.rect(0, 0, W, H).fill({ color: 0xffffff, alpha: Math.min(0.85, this.flash * 3) });
  }

  drawSegment(g, W, s, P) {
    const a = s.p1.screen, b = s.p2.screen, st = s.stripe;
    if (s.fog > 0.01) P = fogged(P, s.fog);
    g.rect(0, b.y, W, a.y - b.y).fill(P.grass[st]);
    if (s.waterL && P.water) {                                       // backwaters to the left of the walkway
      const e1 = a.x - a.w * 1.5, e2 = b.x - b.w * 1.5;
      quad(g, 0, a.y, e1, a.y, e2, b.y, 0, b.y, P.water[st]);
      quad(g, e1, a.y, a.x - a.w * 1.32, a.y, b.x - b.w * 1.32, b.y, e2, b.y, P.seawall);
    }
    const pw1 = a.w * 1.32, pw2 = b.w * 1.32;                       // footpath
    quad(g, a.x - pw1, a.y, a.x + pw1, a.y, b.x + pw2, b.y, b.x - pw2, b.y, P.path[st]);
    const k1 = a.w * 1.06, k2 = b.w * 1.06;                         // kerb
    quad(g, a.x - k1, a.y, a.x + k1, a.y, b.x + k2, b.y, b.x - k2, b.y, P.kerb[st]);
    quad(g, a.x - a.w, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x - b.w, b.y, P.road[st]);
    if (s.index === this.finishIndex || s.index === 40) {                // finish / start line chequers
      const n = 12;
      for (let i = 0; i < n; i++) {
        const t1 = -1 + (2 * i) / n, t2 = -1 + (2 * (i + 1)) / n;
        quad(g, a.x + a.w * t1, a.y, a.x + a.w * t2, a.y, b.x + b.w * t2, b.y, b.x + b.w * t1, b.y, (i + (s.index & 1)) % 2 ? 0x111111 : 0xffffff);
      }
    } else if (s.median) {                                            // raised Metro median, yellow/black kerb
      const m1 = a.w * 0.09, m2 = b.w * 0.09;
      quad(g, a.x - m1, a.y, a.x + m1, a.y, b.x + m2, b.y, b.x - m2, b.y, st ? 0xf2c814 : 0x1c1c1e);
      const n1 = a.w * 0.06, n2 = b.w * 0.06;
      quad(g, a.x - n1, a.y, a.x + n1, a.y, b.x + n2, b.y, b.x - n2, b.y, 0x9a958c);
    } else if (st === 0) {
      const l1 = a.w * 0.025, l2 = b.w * 0.025;                     // centre dashes
      quad(g, a.x - l1, a.y, a.x + l1, a.y, b.x + l2, b.y, b.x - l2, b.y, P.lane);
    }
  }

  drawBackground(W, H, P, playerY) {
    if (this._bgW !== W || this._bgH !== H) {
      this._bgW = W; this._bgH = H; const g = this.sky; g.clear();
      const bands = 24;
      for (let i = 0; i < bands; i++) g.rect(0, (H * (HORIZON + 0.12) * i) / bands, W, H * (HORIZON + 0.12) / bands + 1).fill(mix(P.skyTop, P.skyBottom, i / (bands - 1)));
      g.rect(0, H * (HORIZON + 0.1), W, H).fill(P.grass[0]);
      const h = this.hills; h.clear();
      for (const [col, amp, base, f1, f2, ph] of [[P.hills2, 0.10, HORIZON + 0.02, 3, 7, 1.3], [P.hills, 0.07, HORIZON + 0.06, 5, 11, 0.2]]) {
        h.moveTo(0, H);
        for (let i = 0; i <= 3 * W; i += 12) {
          const u = i / (3 * W) * Math.PI * 2;
          h.lineTo(i, H * (base - amp * (0.6 + 0.4 * Math.sin(u * f1 + ph)) - 0.03 * Math.sin(u * f2)));
        }
        h.lineTo(3 * W, H); h.closePath(); h.fill(col);
      }
    }
    const off = ((this.skyOffset % 1) + 1) % 1;
    this.hills.position.set(-off * 2 * W, -playerY / UNITS_PER_M * 0.6);
  }

  destroy() { setEngine(0, false); sfx.siren && sfx.siren(false); this.root.destroy({ children: true }); }
}

// palette with every road colour pulled toward the fog colour (cached in 16 steps)
const fogCache = new Map();
function fogged(P, f) {
  const q = Math.round(f * 16) / 16, k = P; let m = fogCache.get(k); if (!m) { m = new Map(); fogCache.set(k, m); }
  let out = m.get(q); if (out) return out;
  const fm = (c) => mix(c, P.fog, q);
  out = { ...P, grass: P.grass.map(fm), road: P.road.map(fm), kerb: P.kerb.map(fm), path: P.path.map(fm), lane: fm(P.lane), water: P.water && P.water.map(fm), seawall: P.seawall && fm(P.seawall) };
  m.set(q, out); return out;
}
function overlap(x1, w1, x2, w2) { return Math.abs(x1 - x2) < (w1 + w2); }
function lerp(a, b, t) { return a + (b - a) * t; }
function quad(g, x1, y1, x2, y2, x3, y3, x4, y4, color) { g.poly([x1, y1, x2, y2, x3, y3, x4, y4]).fill(color); }
function mix(c1, c2, t) {
  const r = (c1 >> 16) + (((c2 >> 16) - (c1 >> 16)) * t), g = ((c1 >> 8) & 255) + ((((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t),
    b = (c1 & 255) + (((c2 & 255) - (c1 & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
export { VEHICLES, PLAYER_Z };
