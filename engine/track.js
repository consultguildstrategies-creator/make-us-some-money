// Pseudo-3D road: segment list built from eased pieces (after Jake Gordon's "Javascript Racer").
export const SEG = 200;          // length of one road slice (world units)
export const ROAD_W = 2000;      // half-width of the road; lateral offset -1..+1 spans the tarmac
export const UNITS_PER_M = 400;
export const HORIZON = 0.4;      // horizon height as a fraction of the screen (lower = see more road ahead)  // 1 metre = 400 units (road is 10 m wide)

const ease = {
  in: (a, b, p) => a + (b - a) * p * p,
  inOut: (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5),
};

export class Track {
  constructor() { this.segments = []; }
  get length() { return this.segments.length * SEG; }
  lastY() { const s = this.segments; return s.length ? s[s.length - 1].p2.world.y : 0; }

  addSegment(curve, y) {
    const n = this.segments.length;
    this.segments.push({
      index: n, curve,
      p1: { world: { y: this.lastY(), z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} },
      sprites: [], cars: [], peds: [], stripe: Math.floor(n / 3) % 2,
    });
  }

  // enter/hold/leave in segments; curve -6..6; hill in metres
  addRoad(enter, hold, leave, curve = 0, hillM = 0) {
    const startY = this.lastY(), endY = startY + hillM * UNITS_PER_M, total = enter + hold + leave;
    for (let i = 0; i < enter; i++) this.addSegment(ease.in(0, curve, i / enter), ease.inOut(startY, endY, i / total));
    for (let i = 0; i < hold; i++) this.addSegment(curve, ease.inOut(startY, endY, (enter + i) / total));
    for (let i = 0; i < leave; i++) this.addSegment(ease.inOut(curve, 0, i / leave), ease.inOut(startY, endY, (enter + hold + i) / total));
  }

  find(z) {
    const n = this.segments.length;
    return this.segments[((Math.floor(z / SEG) % n) + n) % n];
  }
}

export function project(p, camX, camY, camZ, camDepth, w, h) {
  p.camera.x = -camX;                       // road centreline is x=0 in world
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = camDepth / p.camera.z;
  p.screen.x = Math.round(w / 2 + p.screen.scale * p.camera.x * w / 2);
  p.screen.y = Math.round(h * HORIZON - p.screen.scale * p.camera.y * h / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * w / 2);
}

// Seeded random so every run of a stage has the same layout
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
