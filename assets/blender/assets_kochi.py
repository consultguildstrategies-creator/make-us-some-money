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
