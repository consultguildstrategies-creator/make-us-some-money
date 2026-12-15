// Challans, the sell-off ladder and the (funny, English) Crime Report.
export const FINE = 500;
export const DL_LINE = 'Rent24 transferred the challan to your Driving Licence.';

export const LADDER = [
  { at: 1000, item: 'Phone', icon: '📱', text: 'Sold your phone. AI Camera still has your photos.' },
  { at: 2500, item: 'Gold chain', icon: '📿', text: "Amma's chain is gone. She hasn't been told yet." },
  { at: 4000, item: 'Your own bike', icon: '🏍️', text: 'Sold your bike to pay for riding a rented one.' },
  { at: 6000, item: 'Land', icon: '🌴', text: '5 cents of land sold. The broker is the real winner.' },
  { at: 8000, item: 'House', icon: '🏠', text: 'HOUSE SOLD. Challan paid. Keralam AI Camera thanks you.', final: true },
];

const WITNESS = {
  man_shirt: 'LIC agent on his way to a meeting',
  man_mundu: 'Retired headmaster in a mundu',
  woman_saree: 'Aunty returning from the temple',
  woman_churidar: 'Bank officer on her lunch break',
  student: 'Engineering student (filming for reels)',
  elder: 'Grandfather with suspiciously good eyesight',
};

const EXCUSES = [
  'My hair needed oxygen.',
  'The helmet was in the dickey. It is safe there.',
  'I was only going till the next junction.',
  'Helmet ruins the hairstyle. Hairstyle is my identity.',
  "My cousin's friend's uncle is in the police.",
  'It was too hot. Climate change, sir.',
  'I wear my helmet in my heart.',
  'Rented vehicle, rented rules.',
  'I was going slowly. In my mind.',
  'The AI is biased against handsome people.',
  'I am a tourist. In my own state.',
  'Helmet makes my head look small in photos.',
  'I was coming back from buying a helmet.',
  'Wind in the hair is a fundamental right.',
];

const REMARKS = {
  camera: [
    'Face clearly visible. Thank you for your cooperation.',
    'Confidence 99.8%. Smile rated 7/10.',
    'Image saved in 4K. Will be used as training data.',
    'The camera has added you to its favourites.',
    'Picture uploaded before you finished blinking.',
    'Your best angle, according to the algorithm.',
  ],
  police: [
    'Officer took 3 photos. Kept the best one for his WhatsApp status.',
    'Officer said "cheese". You said "cheese". Bad decision.',
    'Officer has been waiting all day for exactly you.',
    'Officer zoomed in on your hairstyle. Approved. Fined anyway.',
  ],
  ped: [
    'Witness filed a complaint, an affidavit and a WhatsApp forward.',
    'Witness says: "I taught your father. I\'m calling your mother."',
    'Witness will inform the whole family group by evening.',
    'Witness is fine. Witness is very, very angry.',
    'Witness remembered your number plate, your face and your grandfather.',
  ],
};

export const RIVAL_CAUGHT = {
  rahul: ['Reel Rahul got caught. He asked the camera to like and subscribe.', 'Reel Rahul caught on camera. He is calling it a collab.'],
  dev: ['10-Minute Dev got caught. Delivery still on time.', '10-Minute Dev caught. He charged the camera a delivery fee.'],
  mathew: ['Uncle Mathew got caught. He waved at the camera.', 'Uncle Mathew caught. "No helmet since 1987," he says proudly.'],
};

export const HIDE_LINES = [
  'Hidden behind the {v}! The AI camera saw only a {v}.',
  'Camera blocked by a {v}. Smart. Slightly illegal, but smart.',
];
export const HELMET_LINE = 'Helmet ON for 10 seconds. The cameras see a law-abiding citizen. They are confused.';

export const PLACES = {
  thrissur: ['Swaraj Round', 'MG Road', 'Shakthan Nagar', 'Round North', 'Round South', 'Paliyam Road', 'Patturaikkal Junction', 'near the tea stall', 'outside the medical shop', 'at the bus stop'],
  kochi: ['MG Road', 'Marine Drive', 'Jos Junction', 'Shanmugham Road'],
  munnar: ['Ghat Road', 'Tea estate bend', 'Checkpost', 'Hairpin 7'],
};

const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];

export function vehicleName(key) {
  if (key.includes('auto')) return 'autorickshaw';
  if (key.includes('jeep')) return 'police jeep (bold)';
  return 'car';
}

export function makeEntry(n, source, info, stageId, time) {
  const mm = Math.floor(time / 60), ss = Math.floor(time % 60).toString().padStart(2, '0');
  const by = source === 'camera' ? `AI Camera #${info.cam || n}` : source === 'police' ? 'Traffic Police (phone camera, 48 MP)'
    : `${WITNESS[info.who] || 'A pedestrian'} (after being hit)`;
  return {
    n, source, time: `${mm}:${ss}`, place: pick(PLACES[stageId] || ['Somewhere in Kerala']), by,
    offence: source === 'ped' ? 'Riding without helmet. Also, hitting a pedestrian.' : 'Riding without helmet.',
    statement: pick(EXCUSES), remark: pick(REMARKS[source]), fine: FINE, status: DL_LINE,
  };
}

export function trophyFor(result) {
  if (result.houseSold) return { img: 'trophy_sold', line: 'No house, no problem. Helmet is free. Next time, DL cut.' };
  if (result.rank === 1 && result.challan <= 1000) return { img: 'trophy_gold', line: 'Very good. Next time wear this one. Otherwise, DL cut.' };
  return { img: 'trophy_plain', line: `₹${result.challan.toLocaleString('en-IN')} collected. Next time, DL cut.` };
}

export const SAFETY_LINE = 'Every Rent24 ride comes with a helmet. Use it.';
