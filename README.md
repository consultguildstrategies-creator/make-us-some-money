# AI Camera Love

*(formerly "Make Us Some Money"; the repository keeps its old name so the link does not change)*

A Rent24 browser racing game (Road Rash style) played while customers wait for a vehicle.
Ride a scooter or a bike without a helmet through Thrissur, Kochi and Munnar; AI cameras,
police and pedestrians who report you each cost a ₹500 government challan.

Status: **Stage 1 playable with all rules (step 4)**: AI cameras (hide beside a car/auto), traffic police
(1.5 s photo lock), pedestrian reports, helmet pick-ups (10 s immunity), the challan ladder (phone → chain →
bike → land → house; house sold ends the race), the Crime Report and the police-officer helmet trophy.
Stages 2 and 3 are not built yet. Nothing is published; GitHub Pages deploy runs only after a push.

## Run
```
npm install
npm run dev        # local dev server
npm run build      # production build in dist/
npm test           # headless smoke test; also: node tests/law.mjs, node tests/views.mjs (needs Chrome; set CHROME=/path/to/chrome)
```

## Layout
| Folder | What |
|---|---|
| `engine/` | Pseudo-3D road (`track.js`), input (keys + touch), Web Audio synth |
| `game/` | `main.js` (boot, menus, HUD, toasts, results), `race.js` (stage build, physics, AI, the law, rendering), `fines.js` (ladder, Crime Report text, trophies) |
| `stages/` | One config per stage: length, track pieces, palette, scenery, traffic, pedestrians, cameras, police |
| `public/assets/` | Sprite atlas (WebP + PixiJS JSON), trophy images, menu previews |
| `assets/blender/` | Blender build + render scripts for every sprite (regenerate the art) |
| `tools/pack_atlas.py` | Packs rendered PNGs into the atlas; anchors each frame at its ground contact |
| `tests/law.mjs` | Rule tests: camera fine, hiding, helmet, police, pedestrian report, ladder, all three endings |
| `tests/munnar.mjs` | Munnar: elephant crossing, horn = game over, checkpost, full bot ride |
| `tests/phone_ui.mjs` | Phone landscape menus/results fit or scroll |
| `tests/views.mjs` | Visual spot checks (hill crest, shield vehicle, police, helmet) |
| `tests/smoke.mjs` | Playwright: menus, bot drive to the finish on both vehicles, screenshots, FPS, phone layout |
| `tests/law.mjs` | Rules: camera fine, hiding, helmet, police lock/escape, pedestrian report, ladder, all three endings, save |
| `tests/munnar.mjs` | Munnar: elephant crossing, horn = game over, checkpost, full bot ride |
| `tests/phone_ui.mjs` | Phone landscape menus/results fit or scroll |
| `tests/views.mjs` | Visual spot checks: hill crest, shield auto, police, helmet on |
| `.github/workflows/deploy.yml` | Vite build → GitHub Pages |

## Art pipeline
1. `python3 assets/blender/render_game_sprites.py` (Blender 5.x as the `bpy` module, Cycles CPU).
   Uses the Rent24 Blender Kit (read-only) for traffic, people, shops, palms, poles and the helmet;
   new assets (scooter, bike, seated riders, police, jeep, AI camera pole, Munnar/Kochi props) are built in `assets_v1.py`.
2. `python3 tools/pack_atlas.py <sprites dir> public/assets`

## Rules
- No Rent24 prices, rates or deposit amounts anywhere. The ₹500 challan is the government fine and is fine to show.
- No outside network calls (strict Content-Security-Policy); progress will be saved in localStorage only.
- Do not publish without the owner's explicit yes.
