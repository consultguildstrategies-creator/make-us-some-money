"""Blank ad hoardings + pillar ad panels (with measured face rectangles) and Kochi high-rises."""
import sys, os, math, json
sys.path.insert(0, "/home/claude/art")
import bpy
from bpy_extras.object_utils import world_to_camera_view
from assets_v1 import *
from assets_kochi import *
from render_lib import shoot
P = "/home/claude/art/sprites"
SUN = (22, -8, 15)

def face_rect(face, png):
    """Pixel rectangle of the ad face in the rendered image, saved next to it as <png>.face.json."""
    sc = bpy.context.scene; cam = sc.camera; W, H = sc.render.resolution_x, sc.render.resolution_y
    pts = [world_to_camera_view(sc, cam, face.matrix_world @ Vector(v.co)) for v in face.data.vertices]
    xs = [p.x * W for p in pts]; ys = [(1 - p.y) * H for p in pts]
    json.dump({"face": [min(xs), min(ys), max(xs), max(ys)]}, open(png + ".face.json", "w"))

reset(samples=14, sun=SUN); bb, f = billboard_blank()
png = f"{P}/props/billboard_blank.png"; shoot(png, (0, 1, 0), (440, 330), elev=0.08, fill=1.7); face_rect(f, png)
reset(samples=14, sun=SUN); mp, f = metro_pillar_ad()
png = f"{P}/kochi/metro_pillar_ad.png"; shoot(png, (0, 1, 0), (360, 420), elev=0.02, fill=1.6); face_rect(f, png)
for k in (1, 2, 3):
    reset(samples=14, sun=(35, -10, 25)); tower(k)
    shoot(f"{P}/kochi/tower{k}.png", (0.35, 1, 0), (300, 560) if k != 2 else (360, 480), elev=0.12, fill=1.5)
print("DONE")
