// One config object per stage. The engine reads these in game/race.js.
// Sprite names refer to frames in public/assets/atlas*.json. Sizes are world heights in metres.

export const SIZES = {
  'props/palm': 8.5, 'props/ksebpole': 9, 'props/streetlamp': 7, 'props/aicam_R': 6.6, 'props/aicam_L': 6.6,
  'props/busstop': 2.7, 'props/cone': 0.7, 'props/chevron': 1.3, 'props/metro_pillar': 10.5, 'props/tea_bushes': 1.4,
  'props/helmet_pickup': 0.45, shop: 3.6, billboard: 6.6,
  car: 1.55, 'traffic/autorickshaw': 1.85, 'traffic/police_jeep': 2.25, 'traffic/police_jeep_parked': 2.25,
  person: 1.72, officer: 1.85, rider: 1.72,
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
    aiCameras: 9, police: 3, helmets: 10,
    rivals: ['rahul', 'dev', 'mathew'],
  },
  { id: 'kochi', n: 2, name: 'Kochi · MG Road to Marine Drive', km: 5, built: false,
    blurb: 'Police jeep chases you. Jogging tourists. Metro pillars.' },
  { id: 'munnar', n: 3, name: 'Munnar Ghat Road', km: 6, built: false,
    blurb: 'Hairpin bends, fog, tea estates and a checkpost at the top.' },
];
