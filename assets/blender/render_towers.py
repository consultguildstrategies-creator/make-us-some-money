"""Kochi high-rises, drawn straight-on with an orthographic camera: flat bottom edge, no perspective lean."""
import sys, math
sys.path.insert(0, "/home/claude/art")
import bpy
from assets_v1 import *
from assets_kochi import tower
from render_lib import bbox_of
for k in (1, 2, 3):
    reset(samples=14, sun=(12, -6, 10))          # sun nearly overhead: the shadow stays under the podium
    tower(k); lo, hi = bbox_of([o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.is_shadow_catcher])
    W, H = hi.x - lo.x, hi.z - lo.z
    bpy.ops.object.camera_add(location=((lo.x + hi.x) / 2, lo.y - 60, (lo.z + hi.z) / 2 + 4), rotation=(math.radians(86), 0, 0))
    cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, H) * 1.08
    sc = bpy.context.scene; sc.camera = cam
    aspect = W / H; sc.render.resolution_y = 600; sc.render.resolution_x = max(120, int(600 * aspect * 1.08))
    sc.render.filepath = f"/home/claude/art/sprites/kochi/tower{k}.png"; bpy.ops.render.render(write_still=True)
print("DONE")
