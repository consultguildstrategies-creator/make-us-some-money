"""Render Munnar stage sprites into /home/claude/art/sprites/{munnar,props}."""
import sys, os, math
sys.path.insert(0, "/home/claude/art")
import bpy
from assets_v1 import *
from assets_munnar import *
from render_lib import shoot

OUT = "/home/claude/art/sprites"
only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def want(g): return not only or g in only
def path(g, n): os.makedirs(f"{OUT}/{g}", exist_ok=True); return f"{OUT}/{g}/{n}.png"

WALK = [(22, -22, -22, 22), (8, -8, -8, 8), (-22, 22, 22, -22), (-8, 8, 8, -8)]
if want("elephant"):
    for i, legs in enumerate(WALK):                 # side view, walking towards +X (crossing the road)
        reset(samples=16); e = elephant(legs=legs, trunk="swing"); e.rotation_euler = (0, 0, math.pi / 2)
        shoot(path("munnar", f"elephant_walk{i}"), (0, 1, 0), (420, 300), elev=0.12, fill=1.5)
    reset(samples=16); e = elephant(trunk="down")    # standing in the road, facing the rider
    shoot(path("munnar", "elephant_front"), (0, 1, 0), (320, 340), elev=0.12, fill=1.5)
    reset(samples=20); e = elephant(legs=(-25, -25, 6, 6), ears=55, trunk="up")   # angry: ears out, trunk up, charging
    shoot(path("munnar", "elephant_charge"), (0, 1, 0), (360, 400), elev=0.06, fill=1.4)
if want("props"):
    reset(samples=16); elephant_sign(); shoot(path("munnar", "elephant_sign"), (0, 1, 0), (260, 300), elev=0.08, fill=1.9)
    for k in (1, 2):
        reset(samples=12); eucalyptus(k); shoot(path("munnar", f"eucalyptus{k}"), (0, 1, 0), (240, 440), elev=0.06, fill=1.7)
    reset(samples=12); rocks(); shoot(path("munnar", "rocks"), (0, 1, 0), (360, 200), elev=0.25, fill=1.7)
    for side, rz, cd in (("L", math.pi / 2, (-0.9, 1, 0)), ("R", -math.pi / 2, (0.9, 1, 0))):
        reset(samples=14, sun=(32, -10, 25)); c = checkpost(); c.rotation_euler = (0, 0, rz)
        shoot(path("munnar", f"checkpost_{side}"), cd, (360, 320), elev=0.3, fill=1.8)
print("DONE")
