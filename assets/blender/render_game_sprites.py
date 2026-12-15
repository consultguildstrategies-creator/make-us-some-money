"""Render every game sprite to /home/claude/art/sprites/<group>/<name>.png
usage: python3 render_game_sprites.py [-- group ...]"""
import sys, os, math
sys.path.insert(0, "/home/claude/art")
import bpy
from assets_v1 import *
from render_lib import shoot

OUT = "/home/claude/art/sprites"
only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def want(g): return not only or g in only
def path(g, n): os.makedirs(f"{OUT}/{g}", exist_ok=True); return f"{OUT}/{g}/{n}.png"

LEANS = [("l2", -16), ("l1", -8), ("c", 0), ("r1", 8), ("r2", 16)]

RIDERS = {
    # id: (vehicle fn, vehicle colour, kit person, recolour map, extras)
    "player_scooter": (scooter, "C0392B", "Ppl_Man_Shirt", {"_Top": "E8731A"}, ()),
    "player_bike":    (bike,    "1F4E9C", "Ppl_Man_Shirt", {"_Top": "E8731A"}, ()),
    "rahul":          (bike,    "2D2D33", "Ppl_Student",   {"_Top": "D6336C"}, ("phone",)),
    "dev":            (scooter, "2E8B57", "Ppl_Man_Shirt", {"_Top": "F2C14E", "_Lower": "3B3F46"}, ("box",)),
    "mathew":         (scooter, "9AA0A6", "Ppl_Elder",     {}, ("bald",)),
}

def put_helmet(c, rig):
    """Kit helmet on the rider's head (helmet pick-up frames)."""
    from render_lib import bbox_of
    h = kit_append("Props", "Prop_Helmet")
    hl, hh = bbox_of(list(h.all_objects)); size = max(hh - hl)
    piv = empty("helm"); piv.location = ((hl + hh) / 2)
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.scene.objects if o.name in h.all_objects and o.parent is None]:
        o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
    s = 0.40 / size; piv.scale = (s, s, s)
    # hide the hair so it can't poke through the shell
    for o in c.all_objects:
        if o and o.type == 'MESH' and any(m and m.name.endswith('_Hair') for m in o.data.materials): o.hide_render = True
    x0 = rig.data.bones[0].head_local.x
    piv.location = (x0, 0.0, 1.80); piv.rotation_euler = (0, 0, math.pi)   # person rest space, facing -Y
    bone_parent(piv, rig, "head")

def rider_combo(key, helmet=False):
    fn, col, person, rec, extras = RIDERS[key]
    reset(samples=12)
    v = fn(col)
    c, rig = seat_rider(person, v, windhair=("bald" not in extras) and not helmet)
    if helmet: put_helmet(c, rig)
    if rec: recolor(c, rec)
    if "box" in extras:   # food-delivery box on the back seat
        bx = mat("Dlv_Box", "F28C28", 0.6); box((0, -0.62, 1.10), (0.46, 0.42, 0.44), bx, v, 0.03)
        text("10 MIN", (0, -0.835, 1.12), 0.1, mat("Ink", "111111"), v)
    if "phone" in extras: # phone on a handlebar mount, filming
        box((0.0, 0.60, 1.20), (0.09, 0.02, 0.16), mat("Ph", "15171A", 0.3), v, 0.01)
    return v

if want("riders"):
    for key in RIDERS:
        v = rider_combo(key)
        for nm, lean in LEANS:
            v.rotation_euler = (0, math.radians(lean), math.radians(-lean*0.4))
            shoot(path("riders", f"{key}_{nm}"), (0, 1, 0), (300, 420), elev=0.28, fill=1.25)

if want("helmet"):
    for key in ("player_scooter", "player_bike"):
        v = rider_combo(key, helmet=True)
        for nm, lean in LEANS:
            v.rotation_euler = (0, math.radians(lean), math.radians(-lean*0.4))
            shoot(path("riders", f"{key}_helmet_{nm}"), (0, 1, 0), (300, 420), elev=0.28, fill=1.25)

if want("traffic"):
    for coll in ("Veh_Car_White", "Veh_Car_Red", "Veh_Car_Silver", "Veh_AutoRickshaw"):
        reset(samples=12); c = kit_append("Vehicles", coll)
        r = ctrl(c); r.rotation_euler = (0, 0, math.pi/2)        # kit faces +X -> +Y
        bpy.context.view_layer.update()
        shoot(path("traffic", coll.replace("Veh_", "").lower()), (0, 1, 0), (320, 300), elev=0.28, fill=2.2)
    reset(samples=12); j = police_jeep()
    shoot(path("traffic", "police_jeep"), (0, 1, 0), (320, 320), elev=0.28, fill=2.2)
    j.rotation_euler = (0, 0, math.radians(-35))
    shoot(path("traffic", "police_jeep_parked"), (0, 1, 0), (360, 320), elev=0.28, fill=2.2)

PEOPLE = ["Ppl_Man_Shirt", "Ppl_Man_Mundu", "Ppl_Woman_Saree", "Ppl_Woman_Churidar", "Ppl_Student", "Ppl_Elder"]
if want("people"):
    for p in PEOPLE:
        reset(samples=12); c = kit_append("People", p); r = rig_of(c); hd = ctrl(c)
        walk = "P_WalkSkirt" if p in ("Ppl_Man_Mundu", "Ppl_Woman_Saree") else "P_Walk"
        short = p.replace("Ppl_", "").lower()
        hd.rotation_euler = (0, 0, math.pi/2)                        # walking +X (crossing the road)
        for i, f in enumerate((1, 7, 13, 19)):
            play(r, walk, f); shoot(path("people", f"{short}_walk{i}"), (0, 1, 0), (170, 260), elev=0.12, fill=2.4)
        hd.rotation_euler = (0, 0, 0)                                # facing the road / camera
        play(r, "P_Idle", 1); shoot(path("people", f"{short}_idle"), (0, 1, 0), (170, 260), elev=0.12, fill=2.4)
        play(r, "P_Phone", 12); shoot(path("people", f"{short}_phone"), (0, 1, 0), (170, 260), elev=0.12, fill=2.4)
        play(r, "P_Point", 20); shoot(path("people", f"{short}_point"), (0, 1, 0), (200, 260), elev=0.12, fill=2.4)

if want("police"):
    reset(samples=14); c, r = police_officer()
    play(r, "P_Phone", 12); shoot(path("police", "officer_photo"), (0, 1, 0), (180, 270), elev=0.12, fill=2.4)
    play(r, "P_Hail", 14); shoot(path("police", "officer_stop"), (0, 1, 0), (220, 270), elev=0.12, fill=2.4)
    play(r, "P_Idle", 1); shoot(path("police", "officer_idle"), (0, 1, 0), (180, 270), elev=0.12, fill=2.4)

def trophy(variant):
    reset(samples=24); c, r = police_officer()
    r.animation_data_clear() if r.animation_data else None
    for b, e in {"upper_arm.L": (-55, 0, 18), "upper_arm.R": (-55, 0, -18),
                 "forearm.L": (-35, 0, -20), "forearm.R": (-35, 0, 20), "head": (6, 0, 0)}.items():
        r.pose.bones[b].rotation_euler = tuple(math.radians(a) for a in e)
    h = kit_append("Props", "Prop_Helmet")
    hc = {"gold": "D4AF37", "plain": "F2F2F2", "sold": "E8731A"}[variant]
    for o in h.all_objects:
        if o.type == 'MESH':
            for i, m in enumerate(o.data.materials):
                if m and ("Shell" in m.name or "Helmet" in m.name or i == 0):
                    nm = m.copy(); b = nm.node_tree.nodes['Principled BSDF']
                    b.inputs['Base Color'].default_value = (*srgb(hc), 1)
                    if variant == "gold": b.inputs['Metallic'].default_value = 0.9; b.inputs['Roughness'].default_value = 0.25
                    o.data.materials[i] = nm
    bpy.context.view_layer.update()
    from render_lib import bbox_of
    hroots = [o for o in h.objects if o.parent is None]
    hl, hh = bbox_of(list(h.all_objects)); hc_ = (hl + hh) / 2
    piv = empty("hpiv"); piv.location = hc_
    bpy.context.view_layer.update()
    for o in hroots:
        o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
    piv.scale = (0.36, 0.36, 0.36)
    piv.location = Vector((0, -0.36, 1.22))    # held in front of the chest
    if variant == "sold":
        tag = mat("Sold_Tag", "FFF3C4", 0.6); red = mat("Sold_Red", "C0262D", 0.5)
        box((0.16, -0.62, 1.00), (0.30, 0.01, 0.16), tag, None, 0.01, (0, 0, math.radians(-12)))
        text("SOLD", (0.16, -0.63, 1.00), 0.1, red, None, rot=(math.pi/2, 0, math.radians(-12)))
    shoot(path("ui", f"trophy_{variant}"), (0.25, 1, 0), (420, 560), elev=0.05, fill=1.9, lens=55)

if want("trophy"):
    for v in ("gold", "plain", "sold"): trophy(v)

if want("props"):
    for side in ("R", "L"):
        reset(samples=14); ai_camera_pole(side)
        shoot(path("props", f"aicam_{side}"), (0, 1, 0), (240, 440), elev=0.10, fill=2.0)
    for coll, res in (("St_Palm", (260, 440)), ("St_KSEBPole", (160, 440)), ("St_StreetLamp", (160, 400)),
                      ("St_BusStop", (300, 260)), ("St_Cone", (90, 110))):
        reset(samples=12, sun=(8, -4, 0)); kit_append("StreetKit", coll)
        shoot(path("props", coll.replace("St_", "").lower()), (0, 1, 0), res, elev=0.10, fill=2.2)
    for coll in ("St_Shop_TeaStall", "St_Shop_Mobile", "St_Shop_Bakery", "St_Shop_Medicals", "St_Shop_Closed"):
        for side, rz, cd in (("L", math.pi/2, (-0.9, 1, 0)), ("R", -math.pi/2, (0.9, 1, 0))):
            reset(samples=14, sun=(32, -10, 25)); c = kit_append("StreetKit", coll)
            from render_lib import bbox_of
            lo, hi = bbox_of(list(c.all_objects)); ctr = (lo + hi) / 2
            # concrete pad flush with the ground, a little bigger than the footprint: the building visibly sits on it
            pad = mat("Pad", "BFB094", 0.9)
            box((ctr.x, ctr.y, 0.01), (hi.x - lo.x + 0.9, hi.y - lo.y + 0.9, 0.02), pad, None, 0.0)
            piv = empty("piv"); piv.location = (ctr.x, ctr.y, 0)
            bpy.context.view_layer.update()
            for o in bpy.context.scene.objects:
                if o.parent is None and o is not piv and not o.is_shadow_catcher and o.type not in ('LIGHT', 'CAMERA'):
                    o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
            piv.rotation_euler = (0, 0, rz)
            # camera height/angle close to the in-game view (higher, looking down the road)
            shoot(path("props", f"{coll.replace('St_Shop_', 'shop_').lower()}_{side}"), cd, (340, 320), elev=0.38, fill=2.0)
    reset(samples=12); tea_bushes(); shoot(path("props", "tea_bushes"), (0, 1, 0), (360, 200), elev=0.30, fill=1.8)
    reset(samples=12); chevron_barrier(); shoot(path("props", "chevron"), (0, 1, 0), (360, 160), elev=0.15, fill=1.9)
    reset(samples=12); metro_pillar(); shoot(path("props", "metro_pillar"), (0, 1, 0), (300, 340), elev=0.05, fill=1.8)
    reset(samples=14); h = kit_append("Props", "Prop_Helmet")
    shoot(path("props", "helmet_pickup"), (0.5, 1, 0), (160, 140), elev=0.35, fill=2.0)
if want("billboards"):
    for ad in ADS:
        for side, rz, cd in (("L", math.pi/2, (-1.1, 1, 0)), ("R", -math.pi/2, (1.1, 1, 0))):
            reset(samples=14, sun=(10, -4, 0)); bb = billboard(ad, "/home/claude/art/rent24_black.png")
            bb.rotation_euler = (0, 0, rz)
            shoot(path("props", f"billboard_{ad}_{side}"), cd, (420, 330), elev=0.10, fill=1.9)
print("DONE")
