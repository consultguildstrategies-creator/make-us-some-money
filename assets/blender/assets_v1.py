"""AI Camera Love (formerly Make Us Some Money) - game assets v1 (Blender 5.x, bpy).
New assets only; Rent24 Blender Kit files are appended read-only, never modified.
Conventions: vehicles face +Y, wheels on z=0; camera for 'rear' views sits at -Y.
"""
import bpy, math, os, sys
from mathutils import Vector, Euler

KIT = os.environ.get("R24KIT", "/mnt/user-data/uploads/Blender commons/Rent24_Blender_Kit")
POPPINS = "/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf"
D = bpy.data

# ---------------------------------------------------------------- scene
def reset(sun=(28, -12, 20), samples=20):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.use_freestyle = True; sc.render.line_thickness_mode = 'ABSOLUTE'; sc.render.line_thickness = 1.1
    fs = sc.view_layers[0].freestyle_settings
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("L")
    if ls.linestyle is None: ls.linestyle = D.linestyles.new("LS")
    ls.linestyle.color = (0.08, 0.06, 0.06)
    col = D.collections.new("nofs"); sc.collection.children.link(col)
    ls.select_by_collection = True; ls.collection = col; ls.collection_negation = 'EXCLUSIVE'
    w = D.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 0.95, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    bpy.ops.object.light_add(type='SUN', rotation=tuple(math.radians(a) for a in sun))
    bpy.context.object.data.energy = 4.5; bpy.context.object.data.angle = math.radians(8)
    bpy.ops.mesh.primitive_plane_add(size=200); p = bpy.context.object; p.is_shadow_catcher = True
    p.location.z = -0.001; nofs(p)
    return sc

def nofs(o):
    col = D.collections["nofs"]
    for c in list(o.users_collection): c.objects.unlink(o)
    col.objects.link(o)

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4 for x in c)

def mat(name, hexcol, rough=0.5, metal=0.0, coat=0.0, emit=None, es=0.0):
    m = D.materials.get(name)
    if m: return m
    m = D.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(hexcol), 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1); b.inputs['Emission Strength'].default_value = es
    return m

def _fin(o, m, parent, bev, smooth=True):
    if m: o.data.materials.append(m)
    if bev:
        md = o.modifiers.new("b", "BEVEL"); md.width = bev; md.segments = 3
    if smooth and hasattr(o.data, "polygons"):
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o

def box(loc, size, m, parent=None, bev=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object
    o.scale = (size[0]/2, size[1]/2, size[2]/2); bpy.ops.object.transform_apply(scale=True)
    return _fin(o, m, parent, bev)

def sph(loc, r, m, parent=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(location=loc, radius=r, segments=24, ring_count=12)
    o = bpy.context.object; o.scale = scale; bpy.ops.object.transform_apply(scale=True)
    return _fin(o, m, parent, 0)

def rod(a, b, r, m, parent=None, verts=16):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a+b)/2, vertices=verts)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return _fin(o, m, parent, 0)

def cyl(loc, r, depth, m, parent=None, rot=(0, 0, 0), verts=24, bev=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    return _fin(bpy.context.object, m, parent, bev)

def tyre(loc, r, w, parent, rim_m, tyre_m):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=(0, math.pi/2, 0), major_radius=r-w*0.5,
                                     minor_radius=w*0.5, major_segments=32, minor_segments=12)
    _fin(bpy.context.object, tyre_m, parent, 0)
    cyl(loc, r-w*0.8, w*0.8, rim_m, parent, rot=(0, math.pi/2, 0))

def text(body, loc, size, m, parent=None, rot=(math.pi/2, 0, 0), font=POPPINS):
    bpy.ops.object.text_add(location=loc, rotation=rot); o = bpy.context.object
    o.data.body = body; o.data.size = size; o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'
    o.data.extrude = 0.002; o.data.font = D.fonts.load(font, check_existing=True)
    o.data.materials.append(m)
    if parent: o.parent = parent
    nofs(o); return o

def empty(name):
    e = D.objects.new(name, None); bpy.context.scene.collection.objects.link(e); return e

# ---------------------------------------------------------------- kit access (read-only append)
def kit_append(blend, coll):
    with D.libraries.load(f"{KIT}/{blend}.blend", link=False) as (s, d):
        d.collections = [coll]; d.actions = list(s.actions)
    c = d.collections[0]; bpy.context.scene.collection.children.link(c)
    for o in list(c.all_objects):
        if o.type == 'ARMATURE':
            for pb in o.pose.bones: pb.rotation_mode = 'XYZ'
            x0 = o.data.bones[0].head_local.x
            hold = empty(c.name + "_Holder"); o.parent = hold; o.location = (-x0, 0, 0)
            c["holder"] = hold.name
        if o.type == 'FONT':
            o.data.font = D.fonts.load(POPPINS, check_existing=True); nofs(o)
        if o.type == 'MESH' and any(m and m.name == 'Ppl_Eye' for m in o.data.materials):
            nofs(o)   # tiny eyes read better without outline
    return c

def rig_of(c): return [o for o in c.all_objects if o.type == 'ARMATURE'][0]
def ctrl(c):
    """Transform handle for an appended rigged asset (compensates the kit's build x offset)."""
    return D.objects[c["holder"]] if "holder" in c else rig_of(c)

def play(rig, action, frame):
    a = D.actions[action]; rig.animation_data_create()
    rig.animation_data.action = a
    try: rig.animation_data.action_slot = a.slots[0]
    except Exception: pass
    bpy.context.scene.frame_set(frame)

def recolor(c, mapping):
    """mapping: material-name-suffix -> hex. Makes copies so the kit material stays untouched."""
    for o in c.all_objects:
        if o.type != 'MESH': continue
        for i, m in enumerate(o.data.materials):
            if not m: continue
            for suf, hx in mapping.items():
                if m.name.endswith(suf):
                    nm = D.materials.get(m.name + "_" + hx) or m.copy()
                    nm.name = m.name + "_" + hx
                    nm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb(hx), 1)
                    o.data.materials[i] = nm

# ---------------------------------------------------------------- vehicles (new)
def scooter(body_hex='C0392B', plate='KL 08 R 24'):
    root = empty("Scooter")
    body = mat("Sc_Body_"+body_hex, body_hex, 0.3, coat=0.6); dark = mat("Sc_Dark", "17171A", 0.6)
    chrome = mat("Sc_Chrome", "B8BCC2", 0.25, 0.8); tyr = mat("Sc_Tyre", "0B0B0B", 0.9)
    tail = mat("Sc_Tail", "FF1A0A", 0.3, emit="FF1A0A", es=6); ind = mat("Sc_Ind", "FF9A00", 0.3, emit="FF9A00", es=2)
    pl = mat("Sc_Plate", "F2F2EC", 0.6); ink = mat("Ink", "111111", 0.6)
    tyre((0, -0.55, 0.25), 0.25, 0.13, root, chrome, tyr); tyre((0, 0.66, 0.25), 0.25, 0.12, root, chrome, tyr)
    box((0, -0.38, 0.56), (0.36, 0.95, 0.36), body, root, 0.12)            # rear cowl
    box((0, -0.62, 0.42), (0.20, 0.35, 0.10), dark, root, 0.03)             # rear mudguard
    box((0, 0.13, 0.31), (0.30, 0.70, 0.06), dark, root, 0.02)              # floorboard
    box((0, 0.55, 0.64), (0.36, 0.12, 0.62), body, root, 0.06, (math.radians(-12), 0, 0))
    box((0, 0.66, 0.42), (0.16, 0.26, 0.09), body, root, 0.04)              # front mudguard
    box((0, -0.30, 0.79), (0.30, 0.80, 0.10), dark, root, 0.05)             # seat
    box((0, -0.86, 0.63), (0.22, 0.03, 0.07), tail, root, 0.01)
    for s in (-1, 1): box((s*0.13, -0.85, 0.63), (0.06, 0.03, 0.05), ind, root, 0.01)
    box((0, -0.78, 0.72), (0.26, 0.10, 0.04), chrome, root, 0.01)           # grab rail
    box((0, -0.885, 0.44), (0.25, 0.01, 0.11), pl, root, 0.005)
    text(plate, (0, -0.892, 0.44), 0.055, ink, root)
    rod((0, 0.62, 0.35), (0, 0.50, 1.02), 0.03, chrome, root)
    box((0, 0.50, 1.03), (0.24, 0.16, 0.12), body, root, 0.04)              # headset
    rod((-0.34, 0.47, 1.06), (0.34, 0.47, 1.06), 0.016, chrome, root)
    for s in (-1, 1):
        rod((s*0.27, 0.47, 1.06), (s*0.36, 0.47, 1.06), 0.026, dark, root)
        rod((s*0.20, 0.50, 1.06), (s*0.27, 0.52, 1.25), 0.008, chrome, root)
        sph((s*0.28, 0.52, 1.28), 0.05, dark, root, (1.2, 0.35, 0.8))
    root["seat"] = (0, -0.25, 0.84); root["grip"] = (0.31, 0.47, 1.06); root["foot"] = (0.13, 0.15, 0.34)
    return root

def bike(body_hex='1F4E9C', plate='KL 07 B 24'):
    """Commuter motorcycle."""
    root = empty("Bike")
    body = mat("Bk_Body_"+body_hex, body_hex, 0.3, coat=0.6); dark = mat("Sc_Dark", "17171A", 0.6)
    chrome = mat("Sc_Chrome", "B8BCC2", 0.25, 0.8); tyr = mat("Sc_Tyre", "0B0B0B", 0.9)
    eng = mat("Bk_Engine", "4A4D52", 0.4, 0.6)
    tail = mat("Sc_Tail", "FF1A0A", 0.3, emit="FF1A0A", es=6); ind = mat("Sc_Ind", "FF9A00", 0.3, emit="FF9A00", es=2)
    pl = mat("Sc_Plate", "F2F2EC", 0.6); ink = mat("Ink", "111111", 0.6)
    tyre((0, -0.68, 0.30), 0.30, 0.12, root, chrome, tyr); tyre((0, 0.72, 0.30), 0.30, 0.10, root, chrome, tyr)
    box((0, 0.20, 0.88), (0.34, 0.55, 0.24), body, root, 0.10)              # tank
    box((0, -0.30, 0.86), (0.28, 0.62, 0.09), dark, root, 0.04)             # seat
    box((0, -0.62, 0.80), (0.22, 0.30, 0.12), body, root, 0.05)             # tail cowl
    box((0, -0.80, 0.72), (0.18, 0.12, 0.06), dark, root, 0.02)
    box((0, -0.88, 0.62), (0.16, 0.04, 0.06), tail, root, 0.01)
    for s in (-1, 1):
        rod((s*0.08, -0.84, 0.66), (s*0.18, -0.84, 0.66), 0.01, dark, root)
        box((s*0.19, -0.84, 0.66), (0.05, 0.04, 0.04), ind, root, 0.01)
    box((0, -0.90, 0.48), (0.24, 0.01, 0.11), pl, root, 0.005)
    text(plate, (0, -0.907, 0.48), 0.055, ink, root)
    rod((0, -0.86, 0.56), (0, -0.70, 0.62), 0.03, dark, root)               # plate bracket
    box((0, -0.05, 0.50), (0.30, 0.45, 0.30), eng, root, 0.05)              # engine
    rod((0.14, -0.10, 0.36), (0.17, -0.85, 0.50), 0.045, chrome, root)      # silencer
    for s in (-1, 1): rod((s*0.06, -0.68, 0.30), (s*0.08, -0.15, 0.62), 0.025, dark, root)  # swingarm/shocks
    rod((0, 0.74, 0.30), (0, 0.55, 1.05), 0.035, chrome, root)              # fork
    box((0, 0.60, 1.02), (0.22, 0.14, 0.14), dark, root, 0.04)              # headlamp housing
    rod((-0.36, 0.48, 1.08), (0.36, 0.48, 1.08), 0.016, chrome, root)
    for s in (-1, 1):
        rod((s*0.28, 0.48, 1.08), (s*0.37, 0.48, 1.08), 0.026, dark, root)
        rod((s*0.20, 0.50, 1.08), (s*0.27, 0.52, 1.27), 0.008, chrome, root)
        sph((s*0.28, 0.52, 1.30), 0.05, dark, root, (1.2, 0.35, 0.8))
        box((s*0.12, 0.00, 0.40), (0.06, 0.18, 0.03), chrome, root, 0.01)   # footpegs
    root["seat"] = (0, -0.25, 0.92); root["grip"] = (0.32, 0.48, 1.08); root["foot"] = (0.13, 0.0, 0.42)
    return root

# ---------------------------------------------------------------- seated rider (kit person, posed)
RIDER_POSE = {
    # bone: XYZ euler degrees (pose space) - tuned by side-view test renders
    "thigh.L": (-80, 0, 0), "thigh.R": (-80, 0, 0),
    "shin.L": (70, 0, 0), "shin.R": (70, 0, 0),
    "spine": (16, 0, 0), "neck": (-8, 0, 0), "head": (-10, 0, 0),
    "upper_arm.L": (-62, 0, 12), "upper_arm.R": (-62, 0, -12),
    "forearm.L": (-8, 0, 0), "forearm.R": (-8, 0, 0),
}

def seat_rider(person, veh, pose=None, hip_drop=-0.06, fwd=0.16, windhair=True):
    c = kit_append("People", person); rig = rig_of(c)
    rig.animation_data_clear() if rig.animation_data else None
    for b, (x, y, z) in (pose or RIDER_POSE).items():
        rig.pose.bones[b].rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)))
    sx, sy, sz = veh["seat"]
    h = ctrl(c)
    h.rotation_euler = (0, 0, math.pi)                    # kit people face -Y; riders face +Y
    h.location = (sx, sy + fwd, sz - 0.95 + hip_drop)
    h.parent = veh
    if windhair: add_windhair(c, rig)
    return c, rig

def bone_parent(o, rig, bone):
    """Parent o (placed in the person's rest space) to a bone so it follows the pose."""
    from mathutils import Matrix
    b = rig.data.bones[bone]
    o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bone
    o.matrix_parent_inverse = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()

def add_windhair(c, rig):
    """Hair streaming back in the wind - the visual cue that there is no helmet."""
    hm = [m for o in c.all_objects if o.type == 'MESH' for m in o.data.materials if m and m.name.endswith('_Hair')]
    hm = hm[0] if hm else mat("Hair", "1A1512", 0.6)
    bpy.context.view_layer.update()
    x0 = rig.data.bones[0].head_local.x
    # build in the person's rest space (faces -Y, so 'back' is +Y), then parent to head bone
    for i, (x, z, a) in enumerate([(-0.08, 1.80, -14), (0.0, 1.84, 0), (0.08, 1.80, 14), (-0.05, 1.74, -8), (0.05, 1.74, 8), (0.0, 1.77, 0)]):
        bpy.ops.mesh.primitive_cone_add(radius1=0.05, depth=0.24, location=(x0 + x, 0.17, z), vertices=10,
                                        rotation=(math.radians(-100 - (i % 3) * 6), 0, math.radians(a)))
        o = _fin(bpy.context.object, hm, None, 0)
        bone_parent(o, rig, 'head')
        for col in list(o.users_collection): col.objects.unlink(o)
        c.objects.link(o)

# ---------------------------------------------------------------- police
def police_officer(name="Ppl_Man_Shirt"):
    c = kit_append("People", name)
    recolor(c, {"_Top": "B59A62", "_Lower": "A8915E"})    # khaki
    rig = rig_of(c)
    cap = mat("Pol_Cap", "8C7A4A", 0.6); band = mat("Pol_Band", "1C2C6B", 0.5); belt = mat("Pol_Belt", "3A2A1A", 0.5)
    brass = mat("Pol_Brass", "D4AF37", 0.3, 0.8)
    h = rig.pose.bones["head"]
    bpy.context.view_layer.update()
    # cap: crown + navy band + peak, parented to head bone
    for o, b in ((cyl((0, 0.01, 1.86), 0.155, 0.08, band), "head"), (cyl((0, 0.01, 1.92), 0.165, 0.06, cap), "head"),
                 (box((0, -0.14, 1.83), (0.22, 0.12, 0.015), D.materials["Ppl_Eye"] if "Ppl_Eye" in D.materials else belt, bev=0.005, rot=(math.radians(-10), 0, 0)), "head"),
                 (cyl((0, -0.145, 1.88), 0.02, 0.01, brass, rot=(math.pi/2, 0, 0)), "head"),
                 (cyl((0, 0, 1.06), 0.195, 0.05, belt), "hips"), (box((0, -0.13, 1.06), (0.07, 0.01, 0.045), brass, bev=0.004), "hips")):
        bone_parent(o, rig, b)
        for col in list(o.users_collection): col.objects.unlink(o)
        c.objects.link(o)
    return c, rig

def police_jeep():
    root = empty("PoliceJeep")
    wht = mat("Pj_White", "F1F1EE", 0.35, coat=0.5); blu = mat("Pj_Blue", "1F3A93", 0.4); red = mat("Pj_Red", "C0262D", 0.4)
    glass = mat("Pj_Glass", "1E2A33", 0.1); dark = mat("Sc_Dark", "17171A", 0.6); tyr = mat("Sc_Tyre", "0B0B0B", 0.9)
    chrome = mat("Sc_Chrome", "B8BCC2", 0.25, 0.8)
    lb = mat("Pj_LightBlue", "2B6BFF", 0.2, emit="2B6BFF", es=8); lr = mat("Pj_LightRed", "FF2020", 0.2, emit="FF2020", es=8)
    tail = mat("Sc_Tail", "FF1A0A", 0.3, emit="FF1A0A", es=6); ink = mat("Ink", "111111", 0.6); pl = mat("Sc_Plate", "F2F2EC", 0.6)
    for x in (-0.72, 0.72):
        for y in (-1.25, 1.35): tyre((x, y, 0.36), 0.36, 0.26, root, chrome, tyr)
    box((0, 0.05, 0.85), (1.70, 4.10, 0.75), wht, root, 0.08)               # body
    box((0, -0.35, 1.62), (1.62, 2.90, 0.85), wht, root, 0.08)              # cabin
    box((0, 1.70, 0.95), (1.60, 0.70, 0.35), wht, root, 0.08)               # bonnet
    for s in (-1, 1): box((s*0.82, -0.35, 1.68), (0.04, 2.6, 0.55), glass, root, 0.02)
    box((0, -1.81, 1.70), (1.40, 0.04, 0.55), glass, root, 0.02)            # rear window
    box((0, 1.13, 1.70), (1.45, 0.04, 0.55), glass, root, 0.02)
    for s in (-1, 1): box((s*0.86, 0.05, 0.95), (0.02, 3.9, 0.16), blu, root, 0.005)   # side stripe
    box((0, -2.02, 0.95), (1.66, 0.02, 0.16), blu, root, 0.005)
    box((0, -2.03, 0.75), (1.66, 0.02, 0.06), red, root, 0.005)
    text("POLICE", (0, -2.05, 1.25), 0.26, blu, root)
    box((0, -2.05, 0.52), (0.52, 0.02, 0.13), pl, root, 0.005); text("KL 01 P 100", (0, -2.065, 0.52), 0.075, ink, root)
    for s in (-1, 1): box((s*0.70, -2.04, 1.05), (0.16, 0.03, 0.28), tail, root, 0.01)
    box((0, -2.05, 0.42), (1.7, 0.12, 0.12), dark, root, 0.03)              # bumper
    box((0, -0.3, 2.10), (1.10, 0.30, 0.12), dark, root, 0.03)              # lightbar
    box((-0.28, -0.3, 2.19), (0.48, 0.26, 0.10), lr, root, 0.03); box((0.28, -0.3, 2.19), (0.48, 0.26, 0.10), lb, root, 0.03)
    text("POLICE", (0.861, 0.3, 1.25), 0.3, blu, root, rot=(math.pi/2, 0, math.pi/2))
    text("POLICE", (-0.861, 0.3, 1.25), 0.3, blu, root, rot=(math.pi/2, 0, -math.pi/2))
    return root

# ---------------------------------------------------------------- AI camera pole
def ai_camera_pole(side='R'):
    """side R: pole on the right kerb, arm reaching left (-X) over the road."""
    root = empty("AICam"); s = -1 if side == 'R' else 1
    galv = mat("Ac_Galv", "A2A6AA", 0.35, 0.8); conc = mat("Ac_Conc", "8E8A84", 0.9); white = mat("Ac_White", "EDEDEA", 0.4)
    dark = mat("Sc_Dark", "17171A", 0.6); red = mat("Ac_Red", "FF0505", 0.2, emit="FF0505", es=10)
    panel = mat("Ac_Panel", "10184A", 0.15, 0.3); yel = mat("Ac_Yellow", "FFC60D", 0.5); ink = mat("Ink", "111111", 0.6)
    redink = mat("Ac_RedInk", "B5080A", 0.5)
    box((0, 0, 0.15), (0.6, 0.6, 0.3), conc, root, 0.02)
    rod((0, 0, 0.3), (0, 0, 6.0), 0.08, galv, root)
    rod((0, 0, 5.7), (s*2.0, 0, 5.7), 0.05, galv, root); rod((0, 0, 5.1), (s*0.8, 0, 5.68), 0.03, galv, root)
    for x in (s*1.9, s*0.9):
        box((x, -0.05, 5.45), (0.26, 0.52, 0.22), white, root, 0.04)
        rod((x, -0.31, 5.45), (x, -0.36, 5.45), 0.07, dark, root)
        sph((x+0.08, -0.33, 5.53), 0.018, red, root)
        box((x, -0.05, 5.6), (0.30, 0.60, 0.02), white, root, 0.005)
    box((-s*0.15, 0, 6.15), (0.9, 0.6, 0.04), panel, root, 0.01, (math.radians(-30), 0, 0))
    # bright, slightly self-lit yellow board (retro-reflective look) so it reads from far away
    glow = mat("Ac_YellowGlow", "FFD60A", 0.35, emit="FFD60A", es=0.9)
    red = mat("Ac_RedBand", "D7263D", 0.4, emit="D7263D", es=0.4)
    box((0, -0.10, 3.40), (1.70, 0.05, 1.85), glow, root, 0.02); box((0, -0.08, 3.40), (1.80, 0.04, 1.95), ink, root, 0.02)
    box((0, -0.13, 4.13), (1.70, 0.02, 0.36), red, root, 0.01)                      # red header band
    text("AI CAMERA", (0, -0.15, 4.13), 0.3, mat("Ac_White", "EDEDEA", 0.4), root)
    text("SMILE\nPLEASE", (0, -0.15, 3.62), 0.34, ink, root)
    text("₹500 PER SMILE", (0, -0.15, 3.08), 0.24, redink, root)
    text("with love, Keralam", (0, -0.15, 2.78), 0.15, ink, root)
    return root

# ---------------------------------------------------------------- Munnar / Kochi props
def tea_bushes(rows=3, per=5):
    root = empty("TeaBushes"); g1 = mat("Tea_G1", "2F7D32", 0.8); g2 = mat("Tea_G2", "3E9440", 0.8)
    import random; rnd = random.Random(4)
    for r in range(rows):
        for i in range(per):
            sph((i*0.95 + (r % 2)*0.45, r*1.1, 0.45), 0.55, g1 if (i+r) % 2 else g2, root,
                (1.0, 0.85, 0.75 + rnd.random()*0.12))
    return root

def chevron_barrier(n=4):
    root = empty("Chevron"); yel = mat("Ch_Yellow", "FFC60D", 0.5); blk = mat("Ink", "111111", 0.6); post = mat("Ac_Galv", "A2A6AA", 0.35, 0.8)
    for i in range(n):
        x = i*1.2
        for s in (-1, 1): rod((x+s*0.35, 0, 0), (x+s*0.35, 0, 0.9), 0.03, post, root)
        box((x, -0.03, 0.75), (1.0, 0.04, 0.45), yel, root, 0.01)
        for k in (-1, 0, 1):
            bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.18, depth=0.02, location=(x+k*0.3, -0.06, 0.75),
                                            rotation=(math.pi/2, 0, math.radians(90)))
            o = bpy.context.object; o.rotation_euler = (math.pi/2, math.radians(-90), 0); _fin(o, blk, root, 0)
    return root

def metro_pillar():
    root = empty("MetroPillar"); conc = mat("Mp_Conc", "C9C5BD", 0.85); conc2 = mat("Mp_Conc2", "B3AEA4", 0.85)
    cyl((0, 0, 4.0), 0.9, 8.0, conc, root, verts=32)
    box((0, 0, 8.4), (3.2, 2.0, 0.9), conc2, root, 0.08)                    # pier cap
    box((0, 0, 9.3), (10.0, 4.0, 0.9), conc, root, 0.05)                    # viaduct slice
    return root

# ---------------------------------------------------------------- Rent24 billboard
ADS = {
    "taxi":   ("RENT24 TAXI", "Need a ride? We drive.\nYou keep your hair."),
    "laptop": ("LAPTOP RENTAL", "Work from anywhere.\nEven from a traffic block."),
    "scooter": ("SCOOTER & BIKE RENTAL", "Helmet included.\nSeriously, wear it."),
    "web":    ("rent24now.com", "Rent it. Ride it.\nWear the helmet."),
}

def image_plane(path, loc, height, parent=None, rot=(math.pi/2, 0, 0)):
    img = D.images.load(path, check_existing=True)
    w = height * img.size[0] / img.size[1]
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = (w, height, 1); bpy.ops.object.transform_apply(scale=True)
    m = D.materials.new("Img_" + os.path.basename(path)); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 0.6
    o.data.materials.append(m)
    if parent: o.parent = parent
    nofs(o); return o

def billboard(ad, logo):
    """6 x 3 m roadside hoarding on two steel legs; front faces -Y. No prices anywhere."""
    head, tag = ADS[ad]
    root = empty("Billboard")
    steel = mat("Bb_Steel", "5E6368", 0.4, 0.7); panel = mat("Bb_Panel", "FBF7EC", 0.55); frame = mat("Bb_Frame", "2A2C30", 0.4, 0.5)
    yel = mat("Bb_Yellow", "FFC60D", 0.5); ink = mat("Ink", "111111", 0.6); conc = mat("Ac_Conc", "8E8A84", 0.9)
    lamp = mat("Bb_Lamp", "FFF4C8", 0.3, emit="FFF4C8", es=2)
    for x in (-1.6, 1.6):
        box((x, 0.25, 1.6), (0.28, 0.28, 3.2), steel, root, 0.02)           # legs
        box((x, 0.25, 0.12), (0.7, 0.7, 0.24), conc, root, 0.02)
    box((0, 0.12, 4.5), (6.3, 0.18, 3.3), frame, root, 0.03)              # frame/back
    box((0, 0.0, 4.5), (6.0, 0.06, 3.0), panel, root, 0.01)               # face
    box((0, -0.035, 3.12), (6.0, 0.02, 0.24), yel, root, 0.005)           # yellow foot band
    box((0, 0.6, 2.95), (6.0, 0.9, 0.08), steel, root, 0.01)              # catwalk
    for x in (-2.0, 0.0, 2.0):
        rod((x, 0.2, 6.15), (x, -0.55, 6.35), 0.03, steel, root)
        box((x, -0.6, 6.3), (0.4, 0.2, 0.1), lamp, root, 0.02)
    image_plane(logo, (-2.05, -0.04, 4.55), 2.2, root)
    big = 0.72 if len(head) < 14 else 0.5
    text(head, (0.85, -0.045, 5.25), big, ink, root)
    text(tag, (0.85, -0.045, 4.05), 0.46, ink, root)
    text("rent24now.com", (2.0, -0.045, 3.12), 0.2, ink, root)
    return root
