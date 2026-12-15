import sys; sys.path.insert(0, "/home/claude/art")
import bpy, math
from assets_v1 import *
from render_lib import shoot, bbox_of
for side, rz, cd in (("L", math.pi/2, (-0.9, 1, 0)), ("R", -math.pi/2, (0.9, 1, 0))):
    reset(samples=14, sun=(32, -10, 25)); c = kit_append("StreetKit", "St_BusStop")
    lo, hi = bbox_of(list(c.all_objects)); ctr = (lo + hi) / 2
    box((ctr.x, ctr.y, 0.01), (hi.x - lo.x + 0.8, hi.y - lo.y + 0.8, 0.02), mat("Pad", "BFB094", 0.9), None, 0.0)
    piv = empty("piv"); piv.location = (ctr.x, ctr.y, 0); bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.parent is None and o is not piv and not o.is_shadow_catcher and o.type not in ('LIGHT', 'CAMERA'):
            o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
    piv.rotation_euler = (0, 0, rz)
    shoot(f"/home/claude/art/sprites/props/busstop_{side}.png", cd, (360, 280), elev=0.38, fill=2.0)
print("DONE")
