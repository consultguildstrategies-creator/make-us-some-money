"""Kochi stage assets (new): Chinese fishing net, Marine Drive sign. Joggers/metro use kit people + assets_v1."""
import bpy, math
from assets_v1 import *
from assets_v1 import _fin

def fishing_net():
    """Cheenavala: cantilevered wooden frame with a square net hanging over the water. Front faces -Y."""
    root = empty("FishingNet")
    wood = mat("Fn_Wood", "6B4A2B", 0.85); wood2 = mat("Fn_Wood2", "8A6239", 0.85); rope = mat("Fn_Rope", "3A2F25", 0.8)
    stone = mat("Fn_Stone", "7D7870", 0.9); netm = mat("Fn_Net", "2E2A26", 0.8)
    box((0, 1.2, 0.4), (2.2, 1.6, 0.8), stone, root, 0.05)                    # stone platform
    pivot = (0, 1.2, 1.4)
    tip = (0, -4.5, 5.2)                                                      # boom tip out over the water
    for dx in (-0.25, 0.25): rod((pivot[0] + dx, pivot[1], pivot[2]), (tip[0] + dx * 0.3, tip[1], tip[2]), 0.09, wood, root)
    rod((0, 1.6, 0.8), (0, 3.2, 3.8), 0.08, wood2, root)                     # counter-weight arm
    for k in range(4): sph((0, 3.2 - k * 0.1, 3.8 - k * 0.35), 0.22, stone, root)   # hanging stones
    # four spreader poles from the tip, holding the net corners
    corners = [(-2.6, -6.6, 2.2), (2.6, -6.6, 2.2), (-2.6, -2.4, 2.2), (2.6, -2.4, 2.2)]
    for c in corners:
        rod(tip, c, 0.05, wood2, root)
    for a, b in ((0, 1), (2, 3), (0, 2), (1, 3)): rod(corners[a], corners[b], 0.02, rope, root)
    # the net: a sagging grid turned into a mesh of strings with a wireframe modifier
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=14, y_subdivisions=12, size=1, location=(0, -4.5, 2.2))
    g = bpy.context.object; g.scale = (5.2, 4.2, 1); bpy.ops.object.transform_apply(scale=True)
    for v in g.data.vertices:
        d = (v.co.x / 2.6) ** 2 + (v.co.y / 2.1) ** 2
        v.co.z -= 1.2 * max(0, 1 - d)                                          # sag in the middle
    w = g.modifiers.new("w", "WIREFRAME"); w.thickness = 0.03
    _fin(g, netm, root, 0, smooth=False)
    rod(tip, (0, -4.5, 1.0), 0.015, rope, root)                               # centre rope
    return root

def marine_sign():
    """'MARINE DRIVE · KOCHI' gantry board over the footpath. Front faces -Y."""
    root = empty("MarineSign")
    post = mat("Ac_Galv", "A2A6AA", 0.35, 0.8); blue = mat("Ms_Blue", "1F5FA8", 0.4, emit="1F5FA8", es=0.3)
    white = mat("Ac_White", "EDEDEA", 0.4); wave = mat("Ms_Wave", "6FC3E8", 0.4)
    for x in (-1.6, 1.6): rod((x, 0.05, 0), (x, 0.05, 3.6), 0.07, post, root)
    box((0, 0, 3.5), (3.8, 0.06, 1.2), blue, root, 0.03); box((0, 0.02, 3.5), (3.9, 0.04, 1.3), white, root, 0.03)
    text("MARINE DRIVE", (0, -0.05, 3.7), 0.42, white, root)
    text("KOCHI · Walkway & Backwaters", (0, -0.05, 3.22), 0.17, white, root)
    box((0, -0.04, 2.98), (3.8, 0.02, 0.12), wave, root, 0.005)
    return root

# ---------------------------------------------------------------- swappable ad faces
def ad_face(name, loc, w, h, parent, rot=(math.pi / 2, 0, 0)):
    """Plain light panel where the game lays the ad picture on top. Named so its corners can be measured."""
    face = mat("Ad_Face", "F4F1E8", 0.6, emit="F4F1E8", es=0.25)
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = (w, h, 1); bpy.ops.object.transform_apply(scale=True); o.name = name
    o.data.materials.append(face); o.parent = parent; nofs(o)
    return o

def billboard_blank():
    """Same 6 x 3 m hoarding as before, with an empty face for swappable ads."""
    root = empty("Billboard")
    steel = mat("Bb_Steel", "5E6368", 0.4, 0.7); frame = mat("Bb_Frame", "2A2C30", 0.4, 0.5); conc = mat("Ac_Conc", "8E8A84", 0.9)
    lamp = mat("Bb_Lamp", "FFF4C8", 0.3, emit="FFF4C8", es=2)
    for x in (-1.6, 1.6):
        box((x, 0.25, 1.6), (0.28, 0.28, 3.2), steel, root, 0.02); box((x, 0.25, 0.12), (0.7, 0.7, 0.24), conc, root, 0.02)
    box((0, 0.12, 4.5), (6.3, 0.18, 3.3), frame, root, 0.03)
    box((0, 0.6, 2.95), (6.0, 0.9, 0.08), steel, root, 0.01)
    for x in (-2.0, 0.0, 2.0):
        rod((x, 0.2, 6.15), (x, -0.55, 6.35), 0.03, steel, root); box((x, -0.6, 6.3), (0.4, 0.2, 0.1), lamp, root, 0.02)
    return root, ad_face("AdFace", (0, 0.01, 4.5), 6.0, 3.0, root)

def metro_pillar_ad():
    """Metro pillar + deck with a lit 3:4 ad panel strapped to the side facing traffic."""
    root = metro_pillar()
    frame = mat("Bb_Frame", "2A2C30", 0.4, 0.5)
    box((0, -0.92, 4.2), (2.55, 0.08, 3.35), frame, root, 0.02)          # banner frame, wider than the pillar
    return root, ad_face("AdFace", (0, -0.97, 4.2), 2.4, 3.2, root)

# ---------------------------------------------------------------- Kochi high-rises
def _windows_mat(name, glass, frame, rows, cols, lit=0.0):
    """Facade material: brick-texture grid gives rows of windows and frames."""
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.0; br.squash = 1.0
    br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = 0.22 / max(rows, cols)
    br.inputs['Brick Width'].default_value = 1.0 / cols; br.inputs['Row Height'].default_value = 1.0 / rows
    br.inputs['Color1'].default_value = (*srgb(glass), 1); br.inputs['Color2'].default_value = (*srgb(glass), 1)
    br.inputs['Mortar'].default_value = (*srgb(frame), 1)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    # project facades with object x (or y) and z so each face gets the grid
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); comb = nt.nodes.new('ShaderNodeCombineXYZ'); mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'ADD'
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector']); nt.links.new(sep.outputs['X'], mx.inputs[0]); nt.links.new(sep.outputs['Y'], mx.inputs[1])
    nt.links.new(mx.outputs[0], comb.inputs['X']); nt.links.new(sep.outputs['Z'], comb.inputs['Y'])
    nt.links.new(comb.outputs['Vector'], br.inputs['Vector'])
    nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.25; b.inputs['Metallic'].default_value = 0.3
    if lit:
        nt.links.new(br.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = lit
    return m

def tower(kind=1):
    root = empty("Tower")
    if kind == 1:                     # blue glass office tower with a crown
        w, d, h = 16, 16, 62
        box((0, 0, h / 2), (w, d, h), _windows_mat("Tw_Glass1", "3F7FB8", "D6DCE2", 20, 6), root, 0.1)
        box((0, 0, h + 1.5), (w * 0.7, d * 0.7, 3), mat("Tw_Crown", "D6DCE2", 0.4), root, 0.1)
        rod((0, 0, h + 3), (0, 0, h + 12), 0.25, mat("Ac_Galv", "A2A6AA", 0.35, 0.8), root)
    elif kind == 2:                   # cream apartment block with balconies
        w, d, h = 20, 14, 48
        box((0, 0, h / 2), (w, d, h), _windows_mat("Tw_Apt", "6B8DA6", "EFE6D2", 16, 8), root, 0.1)
        bal = mat("Tw_Bal", "E4D8BE", 0.6)
        for k in range(1, 16):
            box((0, -d / 2 - 0.5, k * 3.0), (w * 0.92, 1.0, 0.25), bal, root, 0.02)
        box((0, 0, h + 1.2), (6, 6, 2.4), mat("Tw_Tank", "9AA3A9", 0.6), root, 0.1)
    else:                             # slim teal-glass tower, stepped top
        w, d, h = 12, 12, 76
        box((0, 0, h / 2), (w, d, h), _windows_mat("Tw_Glass3", "2E8C8C", "CFD8D8", 26, 4), root, 0.1)
        box((0, 0, h + 3), (w * 0.75, d * 0.75, 6), _windows_mat("Tw_Glass3b", "2E8C8C", "CFD8D8", 2, 3), root, 0.1)
        box((0, 0, h + 7), (w * 0.4, d * 0.4, 2), mat("Tw_Crown", "D6DCE2", 0.4), root, 0.1)
    box((0, 0, 0.6), (w + 4, d + 4, 1.2), mat("Pad", "BFB094", 0.9), root, 0.0)    # podium on the ground
    return root
