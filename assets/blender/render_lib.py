import bpy, math
from mathutils import Vector
def bbox_of(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(v) for o in objs if o.type in ('MESH','FONT','CURVE') and not o.hide_render for v in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi
def all_objs():
    return [o for o in bpy.context.scene.objects if not o.is_shadow_catcher and o.type != 'LIGHT' and o.type != 'CAMERA']
def shoot(path, direction=(0,1,0), res=(360,400), elev=0.3, lens=50, objs=None, fill=2.6):
    lo, hi = bbox_of(objs or all_objs()); ctr = (lo+hi)/2; size = max(hi-lo)
    d = Vector(direction).normalized(); dist = size*fill + 1.5
    loc = ctr - d*dist + Vector((0,0,dist*elev))
    cam = bpy.context.scene.camera
    if cam is None:
        bpy.ops.object.camera_add(); cam = bpy.context.object; bpy.context.scene.camera = cam
    cam.location = loc; cam.data.lens = lens
    cam.rotation_euler = (ctr-loc).to_track_quat('-Z','Y').to_euler()
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
