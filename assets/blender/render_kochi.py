"""Render Kochi stage sprites into /home/claude/art/sprites/kochi."""
import sys, os, math
sys.path.insert(0, "/home/claude/art")
import bpy
from assets_v1 import *
from assets_kochi import *
from render_lib import shoot

OUT = "/home/claude/art/sprites/kochi"; os.makedirs(OUT, exist_ok=True)
only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def want(g): return not only or g in only

# joggers: kit people seen from behind, running away up the walkway (tourist colours)
JOG = [("Ppl_Man_Shirt", "jogger1", {"_Top": "2EC4B6", "_Lower": "22252B"}), ("Ppl_Student", "jogger2", {"_Top": "FF5A5F"}),
       ("Ppl_Woman_Churidar", "jogger3", {"_Top": "F2C14E"})]
if want("joggers"):
    for person, name, rec in JOG:
        reset(samples=12); c = kit_append("People", person); recolor(c, rec); r = rig_of(c); hd = ctrl(c)
        hd.rotation_euler = (0, 0, math.pi)                  # faces +Y: we see their back
        for i, f in enumerate((1, 7, 13, 19)):
            play(r, "P_Walk", f)
            # a bit of extra lean so it reads as a jog
            r.pose.bones["spine"].rotation_euler.x += math.radians(10)
            shoot(f"{OUT}/{name}_{i}.png", (0, 1, 0), (170, 260), elev=0.14, fill=2.4)
if want("props"):
    reset(samples=14); fishing_net(); shoot(f"{OUT}/fishing_net.png", (0.35, 1, 0), (420, 360), elev=0.12, fill=1.4)
    reset(samples=14); marine_sign(); shoot(f"{OUT}/marine_sign.png", (0, 1, 0), (320, 280), elev=0.06, fill=1.9)
    reset(samples=14); metro_pillar(); shoot(f"{OUT}/metro_pillar.png", (0, 1, 0), (360, 420), elev=0.02, fill=1.6)
print("DONE")
