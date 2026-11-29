"""Eigene Modelle für „Haven, 2126“ – headless in Blender erzeugt und als GLB exportiert.

    /opt/tools/blender-4.5.9-linux-x64/blender -b -P dream/blender/models.py -- <ausgabe-ordner>

Erzeugt vehicles-v3.glb (Flugautos, Sky-Bus, Müllauto, Lieferwagen) und props.glb (Bank, Rollstuhl, Laterne, Fahrradständer, Pflanzkübel).
Jedes Modell ist ein eigenes Wurzelobjekt mit Namen; die Welt (world/traffic.ts, world/props.ts) klont sie.
Weiche Formen über Subdivision + Bevel, Materialien als Principled BSDF (glTF-kompatibel).
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0, transmission=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    if transmission:
        b.inputs['Transmission Weight'].default_value = transmission
    return m


def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


M = {}
def mats():
    M['white'] = mat('paint_white', srgb('#f2f0ec'), 0.25, 0.1)
    M['pearl'] = mat('paint_pearl', srgb('#e8e4f2'), 0.2, 0.3)
    M['coral'] = mat('paint_coral', srgb('#ff8a6b'), 0.25, 0.15)
    M['mint'] = mat('paint_mint', srgb('#8fd6c2'), 0.25, 0.15)
    M['sky'] = mat('paint_sky', srgb('#7fb2ff'), 0.25, 0.15)
    M['lemon'] = mat('paint_lemon', srgb('#ffd86b'), 0.25, 0.15)
    M['plum'] = mat('paint_plum', srgb('#6b4a8f'), 0.25, 0.2)
    M['green'] = mat('paint_green', srgb('#3f8f5a'), 0.35, 0.1)
    M['orange'] = mat('paint_orange', srgb('#ff8a1f'), 0.35, 0.1)
    M['glass'] = mat('glass_dark', srgb('#1c2633'), 0.04, 0.2)
    M['chrome'] = mat('chrome', srgb('#c9ccd2'), 0.12, 1.0)
    M['dark'] = mat('dark_metal', srgb('#2a2d33'), 0.45, 0.6)
    M['rubber'] = mat('rubber', srgb('#1b1b1d'), 0.8, 0.0)
    M['wood'] = mat('wood', srgb('#b5814f'), 0.6, 0.0)
    M['glow'] = mat('glow_cyan', srgb('#a8f0ff'), 0.3, 0.0, emit=srgb('#8fe8ff'), emit_strength=6.0)
    M['glowwarm'] = mat('glow_warm', srgb('#fff0cf'), 0.3, 0.0, emit=srgb('#ffe3a8'), emit_strength=5.0)
    M['glowpink'] = mat('glow_pink', srgb('#ffc0dc'), 0.3, 0.0, emit=srgb('#ff9ccb'), emit_strength=5.0)
    M['glowwhite'] = mat('glow_white', srgb('#ffffff'), 0.3, 0.0, emit=srgb('#f4f8ff'), emit_strength=8.0)
    M['glowred'] = mat('glow_red', srgb('#ff4a5c'), 0.3, 0.0, emit=srgb('#ff3048'), emit_strength=6.0)
    M['silver'] = mat('paint_silver', srgb('#c3c8cf'), 0.18, 0.85)
    M['graphite'] = mat('paint_graphite', srgb('#3a3e45'), 0.22, 0.7)
    M['deepblue'] = mat('paint_deepblue', srgb('#1f3d6b'), 0.2, 0.6)
    M['champagne'] = mat('paint_champagne', srgb('#d8c7a6'), 0.2, 0.75)
    M['pearlwhite'] = mat('paint_pearlwhite', srgb('#f4f4f2'), 0.15, 0.25)
    M['seat'] = mat('fabric_seat', srgb('#4a4f63'), 0.9, 0.0)
    M['leaf'] = mat('leaf', srgb('#4f9a3a'), 0.8, 0.0)
    M['soil'] = mat('soil', srgb('#4a3625'), 0.95, 0.0)


def obj_from(bm, name, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(material)
    return o


def shade_smooth(o, angle=40):
    for p in o.data.polygons: p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        pass


def add_mod(o, kind, **kw):
    m = o.modifiers.new(kind.lower(), kind)
    for k, v in kw.items(): setattr(m, k, v)
    return m


def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)


def blob(name, size, loc, material, subdiv=2, squash=None):
    """weiche Grundform: Würfel → Subdivision (Catmull-Clark), ergibt Kapsel/Tropfen"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if squash:
        for v in o.data.vertices:
            v.co = squash(v.co)
    add_mod(o, 'SUBSURF', levels=subdiv, render_levels=subdiv)
    apply_mods(o)
    o.data.materials.append(material)
    shade_smooth(o, 60)
    return o


def cyl(name, r, depth, loc, material, rot=(0, 0, 0), verts=24, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.active_object; o.name = name
    if bevel:
        add_mod(o, 'BEVEL', width=bevel, segments=2); apply_mods(o)
    o.data.materials.append(material)
    shade_smooth(o)
    return o


def box(name, size, loc, material, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        add_mod(o, 'BEVEL', width=bevel, segments=3); apply_mods(o)
    o.data.materials.append(material)
    shade_smooth(o)
    return o


def torus(name, R, r, loc, material, rot=(0, 0, 0), scale=(1, 1, 1), seg=48, minor=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=seg, minor_segments=minor)
    o = bpy.context.active_object; o.name = name
    o.scale = scale; bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    shade_smooth(o)
    return o


def group(name, parts):
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    for p in parts:
        p.parent = root
    return root


# ── Fahrzeuge ── (Blender: z oben, −y vorne; der glTF-Export dreht nach y-oben)
def shaped(name, size, loc, material, fn, cuts=4, subdiv=2):
    """Würfel mit Unterteilung → Form über fn(co) → Subdivision: kontrollierte, glatte Karosserieformen"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    o = bpy.context.active_object; o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.subdivide(number_cuts=cuts)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in o.data.vertices:
        v.co = fn(v.co)
    o.location = loc
    bpy.ops.object.transform_apply(location=True)
    add_mod(o, 'SUBSURF', levels=subdiv, render_levels=subdiv)
    apply_mods(o)
    o.data.materials.append(material)
    shade_smooth(o, 60)
    return o


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def flying_car(name, paint):
    """Flugauto 2126 wie im Zielbild: sportliches Coupé, dunkle Glaskuppel, vier große senkrechte Leuchtringe als „Räder“
    in Radkästen, LED-Leisten vorne/hinten. Blender: −y vorne, z oben."""
    L, W, H = 4.7, 2.0, 1.05
    def body_fn(c):
        f = clamp((-c.y - 0.4) / 1.95)          # Bug: lange, flache Haube
        r = clamp((c.y - 1.5) / 0.85)           # Heck
        x = c.x * (1 - 0.14 * f * f - 0.05 * r)
        z = c.z
        if z > 0: z = z * (1 - 0.82 * f ** 1.3) - 0.05 * r
        else: z = z * 0.8 + 0.18 * f * f
        # Radkästen: unten an den Rädern eingezogen
        for wy in (-1.45, 1.45):
            d = abs(c.y - wy)
            if d < 0.55 and z < 0.05 and abs(c.x) > 0.6:
                z += (0.55 - d) * 0.5
        return Vector((x, c.y, z))
    body = shaped(name + '_body', (W, L, H), (0, 0, 0.72), paint, body_fn, cuts=6, subdiv=1)
    def canopy_fn(c):
        f = clamp((-c.y + 0.2) / 1.1)   # vorne flacher (Windschutzscheibe)
        r = clamp((c.y - 0.5) / 0.8)
        return Vector((c.x * (1 - 0.22 * clamp(c.z / 0.3)), c.y, max(c.z * (1 - 0.6 * f - 0.4 * r), -0.05)))
    canopy = shaped(name + '_canopy', (1.62, 2.6, 0.9), (0, 0.1, 1.2), M['glass'], canopy_fn, cuts=4, subdiv=1)
    parts = [body, canopy]
    # Räder: senkrechte Ringe (Achse quer), dunkle Scheibe innen, cyan Leuchtring außen
    for i, (sx, sy) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        x, y = sx * 0.9, sy * 1.45
        parts.append(cyl(name + f'_disc{i}', 0.36, 0.22, (x, y, 0.42), M['dark'], rot=(0, math.radians(90), 0), verts=32, bevel=0.03))
        parts.append(torus(name + f'_glow{i}', 0.38, 0.045, (x + sx * 0.08, y, 0.42), M['glow'], rot=(0, math.radians(90), 0), seg=32, minor=6))
        parts.append(torus(name + f'_rim{i}', 0.42, 0.05, (x + sx * 0.04, y, 0.42), M['chrome'], rot=(0, math.radians(90), 0), seg=32, minor=6))
    parts.append(box(name + '_lightF', (1.5, 0.05, 0.04), (0, -2.3, 0.62), M['glowwhite'], 0.02))
    parts.append(box(name + '_lightR', (1.8, 0.05, 0.06), (0, 2.34, 0.98), M['glowred'], 0.02))
    for s in (-1, 1):
        parts.append(box(name + f'_trim{s}', (0.02, 2.2, 0.03), (s * 1.0, 0.0, 0.78), M['glow'], 0.01))
    parts.append(box(name + '_under', (1.1, 2.4, 0.03), (0, 0, 0.22), M['glow'], 0.01))
    return group(name, parts)


def sky_bus():
    n = 'skybus'
    body = blob(n + '_body', (2.6, 12.0, 2.6), (0, 0, 1.6), M['white'], 3,
                squash=lambda c: Vector((c.x, c.y, c.z * (0.85 if c.z < 0 else 1.0))))
    band = blob(n + '_windows', (2.66, 10.6, 1.0), (0, 0, 2.05), M['glass'], 2)
    front = blob(n + '_front', (2.2, 1.4, 1.6), (0, -5.6, 1.9), M['glass'], 3)
    stripe = box(n + '_stripe', (2.68, 10.0, 0.14), (0, 0, 1.15), M['glowpink'], 0.04)
    pads = [torus(n + f'_pad{i}', 0.55, 0.08, (s * 0.9, y, 0.15), M['glow'], scale=(1, 1, 0.5)) for i, (s, y) in enumerate([(-1, -3.8), (1, -3.8), (-1, 3.8), (1, 3.8)])]
    return group(n, [body, band, front, stripe, *pads])


def garbage_truck():
    n = 'garbagetruck'
    cab = blob(n + '_cab', (2.5, 2.3, 2.6), (0, -3.0, 1.7), M['white'], 2)
    wind = blob(n + '_windshield', (2.2, 0.8, 1.2), (0, -4.0, 2.3), M['glass'], 2)
    body = box(n + '_body', (2.6, 5.2, 2.9), (0, 0.8, 1.85), M['green'], 0.25)
    stripe = box(n + '_stripe', (2.64, 5.0, 0.3), (0, 0.8, 1.2), M['orange'], 0.05)
    hopper = box(n + '_hopper', (2.4, 1.1, 2.0), (0, 3.75, 1.4), M['dark'], 0.15)
    leaf = box(n + '_leafpanel', (2.0, 0.12, 1.2), (0, 4.3, 2.2), M['white'], 0.04)
    pads = [box(n + f'_pad{i}', (0.6, 1.4, 0.25), (s * 1.0, y, 0.32), M['dark'], 0.08) for i, (s, y) in enumerate([(-1, -2.8), (1, -2.8), (-1, 2.4), (1, 2.4)])]
    glows = [box(n + f'_glow{i}', (0.5, 1.2, 0.05), (s * 1.0, y, 0.18), M['glow'], 0.02) for i, (s, y) in enumerate([(-1, -2.8), (1, -2.8), (-1, 2.4), (1, 2.4)])]
    lights = [box(n + '_lightF', (2.0, 0.05, 0.1), (0, -4.15, 1.2), M['glowwarm'], 0.02)]
    return group(n, [cab, wind, body, stripe, hopper, leaf, *pads, *glows, *lights])


def delivery_van():
    n = 'van'
    body = blob(n + '_body', (2.1, 5.0, 2.4), (0, 0, 1.55), M['sky'], 2,
                squash=lambda c: Vector((c.x, c.y, c.z - (0.25 if (c.y < -0.3 and c.z > 0.3) else 0))))
    wind = blob(n + '_windshield', (1.9, 0.9, 0.9), (0, -2.25, 1.95), M['glass'], 2)
    door = box(n + '_door', (0.04, 1.6, 1.7), (1.06, 0.6, 1.45), M['white'], 0.02)
    pads = [box(n + f'_pad{i}', (0.5, 1.2, 0.2), (s * 0.82, y, 0.32), M['dark'], 0.06) for i, (s, y) in enumerate([(-1, -1.6), (1, -1.6), (-1, 1.6), (1, 1.6)])]
    glows = [box(n + f'_glow{i}', (0.4, 1.0, 0.05), (s * 0.82, y, 0.2), M['glow'], 0.02) for i, (s, y) in enumerate([(-1, -1.6), (1, -1.6), (-1, 1.6), (1, 1.6)])]
    return group(n, [body, wind, door, *pads, *glows])


# ── Kleinkram ──
def bench():
    n = 'bench'
    parts = []
    for i in range(5):
        parts.append(box(n + f'_seat{i}', (1.8, 0.09, 0.035), (0, -0.2 + i * 0.1, 0.46), M['wood'], 0.012))
    for i in range(3):
        parts.append(box(n + f'_back{i}', (1.8, 0.035, 0.09), (0, 0.27, 0.62 + i * 0.12), M['wood'], 0.012, rot=(math.radians(-12), 0, 0)))
    for s in (-1, 1):
        parts.append(box(n + f'_leg{s}', (0.06, 0.55, 0.44), (s * 0.75, 0.0, 0.22), M['dark'], 0.015))
        parts.append(box(n + f'_backleg{s}', (0.05, 0.05, 0.5), (s * 0.75, 0.27, 0.65), M['dark'], 0.01, rot=(math.radians(-12), 0, 0)))
    return group(n, parts)


def wheelchair():
    n = 'wheelchair'
    parts = []
    for s in (-1, 1):
        parts.append(torus(n + f'_wheel{s}', 0.3, 0.022, (s * 0.31, 0.05, 0.31), M['rubber'], rot=(0, math.radians(90), 0)))
        parts.append(torus(n + f'_rim{s}', 0.27, 0.008, (s * 0.34, 0.05, 0.31), M['chrome'], rot=(0, math.radians(90), 0)))
        for k in range(6):
            a = k * math.pi / 3
            parts.append(cyl(n + f'_spoke{s}{k}', 0.004, 0.52, (s * 0.31, 0.05, 0.31), M['chrome'], rot=(a, 0, 0), verts=6))
        parts.append(cyl(n + f'_caster{s}', 0.06, 0.03, (s * 0.22, -0.38, 0.06), M['rubber'], rot=(0, math.radians(90), 0)))
        parts.append(cyl(n + f'_post{s}', 0.012, 0.5, (s * 0.24, -0.36, 0.3), M['chrome'], verts=8))
        parts.append(cyl(n + f'_backpost{s}', 0.012, 0.55, (s * 0.24, 0.18, 0.7), M['chrome'], rot=(math.radians(-8), 0, 0), verts=8))
    parts.append(box(n + '_seat', (0.46, 0.44, 0.05), (0, -0.08, 0.48), M['seat'], 0.02))
    parts.append(box(n + '_back', (0.46, 0.04, 0.4), (0, 0.19, 0.74), M['seat'], 0.02, rot=(math.radians(-8), 0, 0)))
    parts.append(box(n + '_foot', (0.4, 0.16, 0.02), (0, -0.46, 0.1), M['dark'], 0.01))
    return group(n, parts)


def lamp():
    """moderne Laterne: schlanker weißer Mast, Ringleuchte oben (warm), Lichtpunkt am Fuß"""
    n = 'lamp'
    pole = cyl(n + '_pole', 0.05, 4.6, (0, 0, 2.3), M['white'], verts=20)
    ring_ = torus(n + '_ring', 0.42, 0.06, (0, 0, 4.7), M['white'])
    glow = torus(n + '_light', 0.42, 0.035, (0, 0, 4.64), M['glowwarm'])
    cap = cyl(n + '_cap', 0.09, 0.08, (0, 0, 4.64), M['white'], verts=16)
    base = cyl(n + '_base', 0.13, 0.22, (0, 0, 0.11), M['white'], verts=20, bevel=0.03)
    foot = torus(n + '_footlight', 0.15, 0.015, (0, 0, 0.23), M['glow'])
    return group(n, [pole, ring_, glow, cap, base, foot])


def bike_rack():
    n = 'bikerack'
    parts = [torus(n + f'_loop{i}', 0.38, 0.025, (i * 0.7 - 1.4, 0, 0.38), M['chrome'], rot=(math.radians(90), 0, 0), scale=(1, 1, 1)) for i in range(5)]
    return group(n, parts)


def planter():
    """weißer, abgerundeter Pflanzkübel mit Lichtleiste und üppigen Pflanzen"""
    n = 'planter'
    pot = shaped(n + '_pot', (1.7, 0.85, 0.62), (0, 0, 0.31), M['white'], lambda c: Vector((c.x, c.y, c.z)), cuts=2, subdiv=2)
    strip = box(n + '_strip', (1.62, 0.78, 0.025), (0, 0, 0.02), M['glow'], 0.01)
    soil = box(n + '_soil', (1.45, 0.62, 0.05), (0, 0, 0.56), M['soil'], 0.01)
    leaves = []
    for i in range(9):
        leaves.append(blob(n + f'_leaf{i}', (0.5, 0.42, 0.55), ((i % 3) * 0.5 - 0.5, (i // 3) * 0.22 - 0.22, 0.78 + (i % 2) * 0.12), M['leaf'], 2))
    for i in range(4):
        leaves.append(blob(n + f'_hang{i}', (0.24, 0.16, 0.45), ((i % 2) * 1.1 - 0.55, (i // 2) * 0.9 - 0.45, 0.42), M['leaf'], 2))
    return group(n, [pot, strip, soil, *leaves])


def picnic_blanket():
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.01))
    o = bpy.context.active_object; o.name = 'blanket'; o.scale = (2.0, 1.6, 1)
    bpy.ops.object.transform_apply(scale=True)
    add_mod(o, 'SUBSURF', levels=2); apply_mods(o)
    o.data.materials.append(mat('blanket', srgb('#e8a3a3'), 0.95))
    return group('blanket_root', [o])


def export(path, roots):
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        r.select_set(True)
        for c in r.children_recursive: c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_draco_mesh_compression_enable=False, export_materials='EXPORT')


def main():
    os.makedirs(OUT, exist_ok=True)
    reset(); mats()
    cars = [flying_car('car_silver', M['silver']), flying_car('car_white', M['pearlwhite']), flying_car('car_graphite', M['graphite']),
            flying_car('car_blue', M['deepblue']), flying_car('car_champagne', M['champagne']), flying_car('car_silver2', M['silver'])]
    others = [sky_bus(), garbage_truck(), delivery_van()]
    for i, r in enumerate(cars + others):
        r.location = (i * 16, 0, 0)  # beim Export nebeneinander; Welt setzt Position neu
    export(os.path.join(OUT, 'vehicles-v3.glb'), cars + others)
    reset(); mats()
    props = [bench(), wheelchair(), lamp(), bike_rack(), planter(), picnic_blanket()]
    for i, r in enumerate(props):
        r.location = (i * 4, 0, 0)
    export(os.path.join(OUT, 'props-v3.glb'), props)
    print('fertig', OUT)


main()
