"""Front-facing roadside buildings: flat bottom edge that sits on the ground line in the pseudo-3D road.
(Angled renders never line up with the road's ground plane, which made shops look tilted and floating.)"""
import sys, os, math
sys.path.insert(0, "/home/claude/art")
import bpy
from assets_v1 import *
from assets_munnar import checkpost
from render_lib import shoot, bbox_of
P = "/home/claude/art/sprites"
def pad_under(objs, margin=0.5):
    lo, hi = bbox_of(objs); c = (lo + hi) / 2
    box((c.x, c.y, 0.01), (hi.x - lo.x + margin, hi.y - lo.y + margin, 0.02), mat("Pad", "BFB094", 0.9), None, 0.0)
def front(path, res, elev=0.14, fill=1.8):
    shoot(path, (0, 1, 0), res, elev=elev, fill=fill)
SUN = (22, -8, 15)
for coll in ("St_Shop_TeaStall", "St_Shop_Mobile", "St_Shop_Bakery", "St_Shop_Medicals", "St_Shop_Closed"):
    reset(samples=14, sun=SUN); c = kit_append("StreetKit", coll); pad_under(list(c.all_objects))
    front(f"{P}/props/{coll.replace('St_Shop_', 'shop_').lower()}.png", (340, 320))
reset(samples=14, sun=SUN); c = kit_append("StreetKit", "St_BusStop"); pad_under(list(c.all_objects), 0.4)
front(f"{P}/props/busstop.png", (360, 260))
reset(samples=14, sun=SUN); checkpost(); front(f"{P}/munnar/checkpost.png", (360, 320))
for ad in ADS:
    reset(samples=14, sun=SUN); billboard(ad, "/home/claude/art/rent24_black.png")
    front(f"{P}/props/billboard_{ad}.png", (440, 330), elev=0.08, fill=1.7)
print("DONE")
