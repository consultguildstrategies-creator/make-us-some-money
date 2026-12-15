"""Munnar stage assets (new): wild elephant, elephant warning sign, eucalyptus, rocks, police checkpost."""
import bpy, math
from mathutils import Vector
from assets_v1 import *
from assets_v1 import _fin

def pivot(name, loc, parent):
    e = empty(name); e.location = loc; e.parent = parent; return e

def elephant(legs=(0, 0, 0, 0), ears=0.0, trunk="down", root_name="Elephant"):
    """Faces -Y. legs: swing degrees for FL, FR, BL, BR (about X). ears: extra spread in degrees.
    trunk: 'down' (relaxed), 'swing' (walking), 'up' (angry, raised)."""
    root = empty(root_name)
    skin = mat("El_Skin", "7A7472", 0.85); skin2 = mat("El_Skin2", "6A6462", 0.9)
    ear_in = mat("El_EarIn", "9A8580", 0.85); tusk = mat("El_Tusk", "F2EBD9", 0.4)
    eye = mat("El_Eye", "141010", 0.3); toe = mat("El_Toe", "CFC6B8", 0.6)
    sph((0, 0.15, 1.85), 1.0, skin, root, (0.85, 1.75, 0.95))                 # body
    sph((0, -0.95, 2.25), 1.0, skin, root, (0.8, 0.7, 0.75))                  # shoulders hump
    head = sph((0, -1.75, 2.35), 0.72, skin, root, (0.95, 0.9, 1.05))
    for s, (x, y) in zip((-1, 1), ((-0.62, -1.55), (0.62, -1.55))):
        ep = pivot("ear", (x, y, 2.45), root)
        e = sph((s * 0.38, 0.05, -0.05), 1.0, skin2, None, (0.07, 0.62, 0.78)); e.parent = ep
        e2 = sph((s * 0.37, -0.01, -0.05), 1.0, ear_in, None, (0.05, 0.5, 0.64)); e2.parent = ep
        ep.rotation_euler = (0, 0, math.radians(-s * (25 + ears)))
        sph((s * 0.42, -2.28, 2.55), 0.06, eye, root)
    for s in (-1, 1):                                                         # tusks
        bpy.ops.mesh.primitive_cone_add(radius1=0.07, depth=0.75, location=(s * 0.3, -2.5, 1.75), vertices=12,
                                        rotation=(math.radians(-115), 0, math.radians(s * 8)))
        _fin(bpy.context.object, tusk, root, 0)
    # trunk: chain of tapering segments
    if trunk == "up":
        pts = [(0, -2.35, 2.2), (0, -2.75, 2.35), (0, -3.0, 2.75), (0, -3.0, 3.2), (0, -2.8, 3.55), (0, -2.55, 3.7)]
    elif trunk == "swing":
        pts = [(0, -2.35, 2.2), (0, -2.55, 1.75), (0.05, -2.65, 1.25), (0.15, -2.62, 0.8), (0.25, -2.5, 0.45), (0.32, -2.3, 0.3)]
    else:
        pts = [(0, -2.35, 2.2), (0, -2.55, 1.75), (0, -2.62, 1.25), (0, -2.6, 0.8), (0, -2.52, 0.45), (0, -2.4, 0.25)]
    for k in range(len(pts) - 1):
        r = 0.24 - k * 0.032
        rod(pts[k], pts[k + 1], r, skin, root); sph(pts[k + 1], r, skin, root)
    # legs (pivot at the hip so they can swing)
    for (x, y), sw in zip(((-0.5, -1.0), (0.5, -1.0), (-0.5, 1.1), (0.5, 1.1)), legs):
        lp = pivot("leg", (x, y, 1.45), root)
        l = cyl((0, 0, -0.72), 0.3, 1.45, skin, None, verts=20); l.parent = lp
        f = cyl((0, 0, -1.38), 0.33, 0.14, skin2, None, verts=20); f.parent = lp
        for t in (-0.15, 0, 0.15):
            n = sph((t, -0.3, -1.38), 0.06, toe, None); n.parent = lp
        lp.rotation_euler = (math.radians(sw), 0, 0)
    rod((0, 1.85, 2.0), (0, 2.1, 1.1), 0.035, skin, root)                    # tail
    sph((0, 2.12, 1.0), 0.07, mat("El_Tuft", "2A2523", 0.8), root)
    return root

def elephant_sign():
    root = empty("ElephantSign")
    post = mat("Ac_Galv", "A2A6AA", 0.35, 0.8); yel = mat("Ac_YellowGlow", "FFD60A", 0.35, emit="FFD60A", es=0.9)
    ink = mat("Ink", "111111", 0.6); red = mat("Ac_RedBand", "D7263D", 0.4, emit="D7263D", es=0.4)
    for x in (-0.6, 0.6): rod((x, 0.05, 0), (x, 0.05, 2.6), 0.05, post, root)
    box((0, 0, 2.55), (1.9, 0.05, 1.5), yel, root, 0.02); box((0, 0.02, 2.55), (2.0, 0.04, 1.6), ink, root, 0.02)
    box((0, -0.03, 3.1), (1.9, 0.02, 0.36), red, root, 0.005)
    text("ELEPHANTS CROSSING", (0, -0.05, 3.1), 0.2, mat("Ac_White", "EDEDEA", 0.4), root)
    text("DO NOT HONK", (0, -0.05, 2.65), 0.32, ink, root)
    text("They remember. Forever.", (0, -0.05, 2.2), 0.2, ink, root)
    return root

def eucalyptus(seed=1):
    import random; r = random.Random(seed)
    root = empty("Eucalyptus"); bark = mat("Eu_Bark", "CFC7B8", 0.7); bark2 = mat("Eu_Bark2", "8C7F6E", 0.8)
    g1 = mat("Eu_Leaf", "4E7D3A", 0.8); g2 = mat("Eu_Leaf2", "6B9447", 0.8)
    rod((0, 0, 0), (0.15, 0, 7.5), 0.22, bark, root); rod((0.15, 0, 7.5), (0.1, 0, 10.5), 0.12, bark2, root)
    for k in range(16):
        a = r.random() * 6.28; h = 5.5 + r.random() * 5.5; d = 0.5 + r.random() * 1.4
        rod((0.1, 0, h - 0.8), (math.cos(a) * d * 0.7, math.sin(a) * d * 0.7, h), 0.06, bark2, root)
        sph((math.cos(a) * d, math.sin(a) * d, h + 0.2), 1.0 + r.random() * 0.7, g1 if k % 2 else g2, root, (1.0, 1.0, 0.75))
    return root

def rocks(seed=2):
    import random; r = random.Random(seed)
    root = empty("Rocks"); m1 = mat("Rk_1", "5E5A55", 0.9); m2 = mat("Rk_2", "6E6962", 0.9); moss = mat("Rk_Moss", "4E6E32", 0.9)
    for k in range(6):
        x = (k - 2.5) * 0.9 + r.random() * 0.4; s_ = 0.6 + r.random() * 0.8
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=s_, location=(x, r.random() * 0.6, s_ * 0.4),
                                              rotation=(r.random(), r.random(), r.random()))
        o = bpy.context.object; o.scale = (1.15, 0.9, 0.7); bpy.ops.object.transform_apply(scale=True)
        _fin(o, m1 if k % 2 else m2, root, 0, smooth=False)
    sph((0.3, -0.1, 0.95), 0.45, moss, root, (1.6, 1.0, 0.3))
    return root

def checkpost():
    """Forest/police checkpost booth with a raised red-white boom barrier. Front faces -Y."""
    root = empty("Checkpost")
    wall = mat("Cp_Wall", "EDE6D2", 0.7); blue = mat("Cp_Blue", "1F3A93", 0.4); roof = mat("Cp_Roof", "8A2E24", 0.7)
    glass = mat("Pj_Glass", "1E2A33", 0.1); white = mat("Ac_White", "EDEDEA", 0.4); red = mat("Cp_Red", "D7263D", 0.4)
    post = mat("Ac_Galv", "A2A6AA", 0.35, 0.8); pad = mat("Pad", "BFB094", 0.9)
    box((0, 0, 0.01), (3.6, 3.2, 0.02), pad, root, 0.0)
    box((0, 0.2, 1.3), (2.4, 2.2, 2.6), wall, root, 0.04)
    box((0, 0.2, 2.75), (2.9, 2.7, 0.3), roof, root, 0.05)
    box((0, -0.92, 1.55), (1.6, 0.04, 0.9), glass, root, 0.02)
    box((0, -0.93, 2.3), (2.3, 0.04, 0.42), blue, root, 0.01)
    text("CHECK POST", (0, -0.96, 2.3), 0.26, white, root)
    box((0, -0.93, 0.55), (2.3, 0.04, 0.18), blue, root, 0.01)
    # boom barrier: pivot post beside the booth, arm raised at 75 degrees, pointing over the road (+X)
    box((1.6, -0.6, 0.55), (0.35, 0.35, 1.1), post, root, 0.03)
    for k in range(8):
        a = math.radians(75); x0 = 1.6 + k * 0.5 * math.cos(a); z0 = 1.1 + k * 0.5 * math.sin(a)
        rod((x0, -0.6, z0), (x0 + 0.5 * math.cos(a), -0.6, z0 + 0.5 * math.sin(a)), 0.06, red if k % 2 else white, root)
    return root
