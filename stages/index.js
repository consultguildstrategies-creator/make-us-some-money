// One config object per stage. The engine reads these in game/race.js.
// Sprite names refer to frames in public/assets/atlas*.json. Sizes are world heights in metres.

export const SIZES = {
  'props/palm': 8.5, 'props/ksebpole': 9, 'props/streetlamp': 7, 'props/aicam_R': 7.4, 'props/aicam_L': 7.4,
  'props/busstop': 2.7, 'props/cone': 0.7, 'props/chevron': 1.3, 'props/metro_pillar': 10.5, 'props/tea_bushes': 1.4,
  'props/helmet_pickup': 0.45, shop: 3.6, billboard: 6.6,
  car: 1.55, 'traffic/autorickshaw': 1.85, 'traffic/police_jeep': 2.25, 'traffic/police_jeep_parked': 2.25,
  person: 1.72, officer: 1.85, rider: 1.72,
  metroPillar: 11.5, marineSign: 4.6, fishingNet: 7.5, 'kochi/tower1': 76, 'kochi/tower2': 52, 'kochi/tower3': 88,
  checkpost: 3.4, elephantSign: 3.4, eucalyptus: 11, rocks: 1.7, elephant: 3.1,
};

export const SHOPS = ['teastall', 'mobile', 'bakery', 'medicals', 'closed'];
export const PEOPLE = ['man_shirt', 'man_mundu', 'woman_saree', 'woman_churidar', 'student', 'elder'];
export const CARS = ['traffic/car_white', 'traffic/car_red', 'traffic/car_silver', 'traffic/autorickshaw', 'traffic/autorickshaw'];

export const STAGES = [
  {
    id: 'thrissur', n: 1, name: 'Thrissur Town', km: 4, built: true, seed: 2401,
    blurb: 'Learn the rules. Lots of AI cameras, traffic police at junctions.',
    palette: { skyTop: 0x5aa7ef, skyBottom: 0xd9ecfb, hills: 0x5f9a6a, hills2: 0x7cb37f,
      grass: [0x4c8f3a, 0x478836], road: [0x5d5e63, 0x58595e], kerb: [0x1c1c1e, 0xf2f2f2],
      lane: 0xf4f4ef, path: [0xc9b99a, 0xc1b192] },
    // track pieces: [enter, hold, leave, curve, hill(m)]
    track: [[20, 60, 20, 0, 0], [30, 80, 30, 2.5, 0], [25, 60, 25, 0, 4], [30, 90, 30, -3, 0], [20, 100, 20, 0, -4],
      [40, 80, 40, 4, 0], [25, 50, 25, -2, 6], [30, 120, 30, 0, -6], [30, 80, 30, -4, 0], [20, 60, 20, 2, 0],
      [30, 140, 30, 0, 3], [40, 100, 40, 3, -3], [30, 90, 30, -2.5, 0], [20, 200, 20, 0, 0]],
    scenery: { shopsEvery: 9, palmsEvery: 7, polesEvery: 26, lampsEvery: 13, busStops: 6, billboardsEvery: 330 },
    traffic: 50, peds: { crossing: 26, roadside: 140, reporters: 30 },
    aiCameras: 9, police: 3, helmets: 10, adPool: ['rent24'],
    rivals: ['rahul', 'dev', 'mathew'],
  },
  {
    id: 'kochi', n: 2, name: 'Kochi · MG Road to Marine Drive', km: 5, built: true, seed: 5021,
    blurb: 'Metro pillars in the middle of MG Road, joggers on Marine Drive, and a police jeep on your tail.',
    palette: { skyTop: 0x4f9be0, skyBottom: 0xd6e9f7, hills: 0x6c9c86, hills2: 0x8db6a0,
      grass: [0x5a8f45, 0x55893f], road: [0x5b5c61, 0x56575c], kerb: [0x1c1c1e, 0xf2f2f2],
      lane: 0xf4f4ef, path: [0xc2b49a, 0xbbad92], water: [0x2f7fa8, 0x2b789f], seawall: 0x9c968a },
    track: [[20, 80, 20, 0, 0], [30, 90, 30, 2, 0], [20, 70, 20, 0, 2], [30, 100, 30, -2.5, 0], [20, 120, 20, 0, -2],
      [40, 90, 40, 3, 0], [30, 140, 30, 0, 0], [30, 90, 30, -3, 0], [20, 160, 20, 0, 1], [30, 80, 30, 2, -1]],
    scenery: { kind: 'kochi', mgRoadFrac: 0.6, pillarEvery: 34, shopsEvery: 8, palmsEvery: 11, polesEvery: 30, lampsEvery: 15,
      busStops: 4, billboardsEvery: 300, marineBoards: 3 },
    traffic: 46, peds: { crossing: 16, roadside: 100, reporters: 24 }, joggers: 34,
    aiCameras: 7, police: 2, helmets: 10, chases: [0.3, 0.72],
    rivals: ['rahul', 'dev', 'mathew'],
  },
  {
    id: 'munnar', n: 3, name: 'Munnar Ghat Road', km: 6, built: true, seed: 6011,
    blurb: 'Hairpin bends, mist and tea estates. Wild elephants cross here. Do NOT honk.',
    palette: { skyTop: 0x9fb8c8, skyBottom: 0xe2e8ea, hills: 0x5d7f6a, hills2: 0x86a08f,
      grass: [0x3f7f3a, 0x3a7735], road: [0x55575c, 0x505257], kerb: [0xf2c814, 0x1c1c1e],
      lane: 0xf4f4ef, path: [0x8a7a5c, 0x837456], fog: 0xdfe6e8, fogDensity: 3 },
    // ghat road: climbing hairpins [enter, hold, leave, curve, hill(m)]
    track: [[20, 60, 20, 0, 6], [12, 30, 12, 7, 5], [20, 50, 20, 0, 4], [12, 30, 12, -7, 5], [25, 70, 25, 2.5, 3],
      [10, 26, 10, 8, 4], [20, 60, 20, -3, -3], [12, 30, 12, -7.5, 5], [30, 90, 30, 1.5, -4], [12, 28, 12, 7, 4],
      [25, 80, 25, -2, -6], [12, 34, 12, -6.5, 3], [30, 120, 30, 0, -12]],
    scenery: { kind: 'ghat', teaEvery: 3, treesEvery: 11, rocksEvery: 45, shopsEvery: 160, polesEvery: 40, busStops: 1, billboardsEvery: 520 },
    traffic: 26, peds: { crossing: 8, roadside: 70, reporters: 16 },
    aiCameras: 5, police: 2, helmets: 10, checkpost: 300, elephants: 7, adPool: ['rent24'],
    rivals: ['rahul', 'dev', 'mathew'],
  },
];
