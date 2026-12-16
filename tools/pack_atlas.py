"""Pack rendered sprites into WebP atlas pages + PixiJS spritesheet JSON.
usage: python3 tools/pack_atlas.py <sprites_dir> <out_dir>
Each frame gets an anchor at the bottom-centre of its solid (non-shadow) pixels, i.e. its ground contact.
"""
import sys, os, json, glob
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
PAGE = 2048; PAD = 2
GROUPS = ["riders", "traffic", "people", "police", "props", "munnar", "kochi"]
SCALE = {"riders": 1.0, "traffic": 1.0, "people": 0.85, "police": 0.85, "props": 1.0, "munnar": 1.0, "kochi": 1.0}

def load(f, scale):
    im = Image.open(f).convert("RGBA")
    a = im.getchannel("A")
    a = a.point(lambda v: 0 if v < 24 else v)           # drop faint shadow-catcher haze
    from PIL import ImageDraw                            # and the 1-px denoiser fringe at the image border
    d = ImageDraw.Draw(a); w, h = a.size; d.rectangle((0, 0, w-1, h-1), outline=0, width=2)
    im.putalpha(a)
    box = a.point(lambda v: 255 if v > 24 else 0).getbbox()
    im = im.crop(box)
    solid = im.getchannel("A").point(lambda v: 255 if v > 220 else 0).getbbox() or (0, 0, im.width, im.height)
    ax = ((solid[0] + solid[2]) / 2) / im.width
    ay = solid[3] / im.height
    sw = (solid[2] - solid[0]) / im.width                # solid width fraction (for world sizing)
    # ad face rectangle (from <png>.face.json), normalised to the cropped frame, so the game can lay an ad on it
    face = None
    if os.path.exists(f + ".face.json"):
        x0, y0, x1, y1 = json.load(open(f + ".face.json"))["face"]
        face = [round((x0 - box[0]) / im.width, 4), round((y0 - box[1]) / im.height, 4), round((x1 - box[0]) / im.width, 4), round((y1 - box[1]) / im.height, 4)]
    load.face = face
    if scale != 1.0:
        im = im.resize((max(1, round(im.width*scale)), max(1, round(im.height*scale))), Image.LANCZOS)
    return im, ax, ay, sw

items = []
for g in GROUPS:
    for f in sorted(glob.glob(f"{SRC}/{g}/*.png")):
        im, ax, ay, sw = load(f, SCALE[g])
        items.append((f"{g}/{os.path.splitext(os.path.basename(f))[0]}", im, ax, ay, sw, load.face))
items.sort(key=lambda t: -t[1].height)

pages, frames = [], []
x = y = rowh = 0; page = None
def newpage():
    global x, y, rowh, page
    page = Image.new("RGBA", (PAGE, PAGE), (0, 0, 0, 0)); pages.append(page); x = y = rowh = 0
newpage()
for name, im, ax, ay, sw, face in items:
    if x + im.width + PAD > PAGE: x = 0; y += rowh + PAD; rowh = 0
    if y + im.height + PAD > PAGE: newpage()
    page.alpha_composite(im, (x, y))
    frames.append((len(pages)-1, name, x, y, im.width, im.height, ax, ay, sw, face))
    x += im.width + PAD; rowh = max(rowh, im.height)

os.makedirs(OUT, exist_ok=True)
index = []
for pi, pg in enumerate(pages):
    used = max(fr[3] + fr[5] for fr in frames if fr[0] == pi)
    pg = pg.crop((0, 0, PAGE, min(PAGE, ((used + 3)//4)*4)))
    fn = f"atlas{pi}.webp"; pg.save(f"{OUT}/{fn}", "WEBP", quality=88, method=4)
    data = {"frames": {}, "meta": {"image": fn, "format": "RGBA8888", "size": {"w": pg.width, "h": pg.height}, "scale": "1"}}
    for p, name, fx, fy, fw, fh, ax, ay, sw, face in frames:
        if p != pi: continue
        data["frames"][name] = {"frame": {"x": fx, "y": fy, "w": fw, "h": fh}, "rotated": False, "trimmed": False,
                                "spriteSourceSize": {"x": 0, "y": 0, "w": fw, "h": fh}, "sourceSize": {"w": fw, "h": fh},
                                "anchor": {"x": round(ax, 4), "y": round(ay, 4)}, "solidW": round(sw, 4)}
        if face: data["frames"][name]["face"] = face
    json.dump(data, open(f"{OUT}/atlas{pi}.json", "w"))
    index.append(f"atlas{pi}.json")
json.dump(index, open(f"{OUT}/atlases.json", "w"))
# UI images (trophies) as standalone WebP
for f in sorted(glob.glob(f"{SRC}/ui/*.png")):
    im, *_ = load(f, 1.0); im.save(f"{OUT}/{os.path.splitext(os.path.basename(f))[0]}.webp", "WEBP", quality=90)
print(len(frames), "frames,", len(pages), "pages ->", OUT)
# menu previews of the two player vehicles
for v in ("scooter", "bike"):
    im, *_ = load(f"{SRC}/riders/player_{v}_c.png", 1.0)
    im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox()); im.save(f"{OUT}/pick_{v}.webp", "WEBP", quality=90)
