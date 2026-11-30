"""Menschen für „Haven, 2126“ mit MPFB (MakeHuman Plugin for Blender, Assets CC0) – headless in Blender erzeugt, als GLB exportiert.

    blender -b -P dream/blender/people_mpfb.py -- <ausgabe-ordner> [nur-diese-id ...]

Voraussetzung: MPFB-Extension installiert und das Paket makehuman_system_assets_cc0.zip über MPFB geladen (mpfb.load_pack).
Jede Figur: Körper (Proxy, niedrigere Auflösung), Haut, Augen, Brauen, Wimpern, Haare, Kleidung, Schuhe, Spiel-Skelett.
Die Knochen werden auf die Rocketbox-Namen (Bip01_…) umbenannt, damit dream/src/people/rig.ts unverändert funktioniert.
"""
import bpy, sys, os, math, json

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.environ.get('TEMP', '/tmp'), 'mpfb-out')
_ARGS = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []
ONLY = [a for i, a in enumerate(_ARGS) if not a.startswith('--') and (i == 0 or _ARGS[i - 1] != '--cast')]

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.assetservice import AssetService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService
from bl_ext.user_default.mpfb.services.exportservice import ExportService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

DATA = AssetService.get_user_data_dir() if hasattr(AssetService, 'get_user_data_dir') else None

# Spiel-Skelett (MPFB game_engine) → Rocketbox-Namen, die rig.ts erwartet
RENAME = {
    'pelvis': 'Bip01_Pelvis', 'spine_01': 'Bip01_Spine', 'spine_02': 'Bip01_Spine1', 'spine_03': 'Bip01_Spine2', 'neck_01': 'Bip01_Neck', 'head': 'Bip01_Head',
    'clavicle_l': 'Bip01_L_Clavicle', 'upperarm_l': 'Bip01_L_UpperArm', 'lowerarm_l': 'Bip01_L_Forearm', 'hand_l': 'Bip01_L_Hand', 'middle_01_l': 'Bip01_L_Finger2',
    'clavicle_r': 'Bip01_R_Clavicle', 'upperarm_r': 'Bip01_R_UpperArm', 'lowerarm_r': 'Bip01_R_Forearm', 'hand_r': 'Bip01_R_Hand', 'middle_01_r': 'Bip01_R_Finger2',
    'thigh_l': 'Bip01_L_Thigh', 'calf_l': 'Bip01_L_Calf', 'foot_l': 'Bip01_L_Foot', 'ball_l': 'Bip01_L_Toe0',
    'thigh_r': 'Bip01_R_Thigh', 'calf_r': 'Bip01_R_Calf', 'foot_r': 'Bip01_R_Foot', 'ball_r': 'Bip01_R_Toe0',
}

# Besetzung: id → Aussehen (gender 0=w 1=m, age 0..1 mit 0.5 ≈ 25 J., 1 ≈ 90 J., Herkunft afr/asi/kauk), Haut, Haare (+Farbe),
# Kleidung (Aufdrucke werden beim Umfärben geglättet), Farben: (hell/Oberteil, dunkel/Hose) im ruhigen Stil 2126
C = dict(white='#f2f1ee', cream='#ece4d6', sand='#cbb89b', stone='#9a948a', grey='#c9ccd1', graphite='#363a40', navy='#2a3a55',
         sage='#8fa58f', mist='#dde6ee', black='#1d1f23', clay='#b9876a', olive='#6b7353')
H = dict(black='#1b1714', dark='#3a2a20', brown='#5a3f2c', auburn='#7a3a24', blond='#b89a6a', grey='#a9a6a2', silver='#d2d0cc')
PEOPLE = {
    'h-amani': dict(gender=0.0, age=0.5, muscle=0.6, weight=0.42, height=0.6, race=(1, 0, 0), skin='young_african_female', hair='ponytail01', hc='black', brows='eyebrow002', clothes=[('female_sportsuit01', 'white', 'graphite'), ('shoes05', None, None)]),
    'h-lukas': dict(gender=1.0, age=0.52, muscle=0.55, weight=0.5, height=0.6, race=(0, 0, 1), skin='young_caucasian_male', hair='short02', hc='brown', brows='eyebrow004', clothes=[('male_casualsuit06', 'white', 'sand', 'jeans'), ('shoes05', None, None)]),
    'h-kenji': dict(gender=1.0, age=0.7, muscle=0.5, weight=0.55, height=0.5, race=(0, 1, 0), skin='middleage_asian_male', hair='short01', hc='black', brows='eyebrow006', clothes=[('male_casualsuit01', 'grey', 'graphite', 'mono'), ('shoes03', None, None)]),
    'h-mei': dict(gender=0.0, age=0.48, muscle=0.45, weight=0.4, height=0.45, race=(0, 1, 0), skin='young_asian_female', hair='long01', hc='black', brows='eyebrow001', clothes=[('male_casualsuit06', 'sage', 'stone', 'jeans'), ('shoes05', None, None)]),
    'h-kofi': dict(gender=1.0, age=0.68, muscle=0.6, weight=0.55, height=0.65, race=(1, 0, 0), skin='middleage_african_male', hair='short04', hc='black', brows='eyebrow007', clothes=[('male_casualsuit05', 'sand', 'graphite'), ('shoes04', None, None)]),
    'h-ruth': dict(gender=0.0, age=0.88, muscle=0.35, weight=0.5, height=0.4, race=(0, 0, 1), skin='old_caucasian_female', hair='bob01', hc='silver', brows='eyebrow003', clothes=[('female_elegantsuit01', 'white', 'mist'), ('shoes03', None, None)]),
    'h-lena': dict(gender=0.0, age=0.5, muscle=0.5, weight=0.45, height=0.55, race=(0, 0, 1), skin='young_caucasian_female', hair='braid01', hc='blond', brows='eyebrow001', clothes=[('female_sportsuit01', 'sage', 'graphite'), ('shoes05', None, None)]),
    'h-tayo': dict(gender=1.0, age=0.5, muscle=0.6, weight=0.45, height=0.7, race=(1, 0, 0), skin='young_african_male', hair='afro01', hc='black', brows='eyebrow005', clothes=[('male_casualsuit01', 'mist', 'navy', 'mono'), ('shoes06', None, None)]),
    'h-sofia': dict(gender=0.0, age=0.7, muscle=0.45, weight=0.5, height=0.5, race=(0.2, 0, 0.8), skin='middleage_caucasian_female', hair='bob02', hc='auburn', brows='eyebrow002', clothes=[('female_elegantsuit01', 'sand', 'white'), ('shoes04', None, None)]),
    'h-hiro': dict(gender=1.0, age=0.9, muscle=0.4, weight=0.45, height=0.4, race=(0, 1, 0), skin='old_asian_male', hair='short03', hc='grey', brows='eyebrow008', clothes=[('male_casualsuit03', 'white', 'grey'), ('shoes03', None, None)]),
}


# Rocketbox bleibt für: Kinder, Berufskleidung, Helm, Kopftuch (dafür gibt es im CC0-Paket keine Teile)
KEEP_BASE = ('gardener-', 'construction-', 'delivery-', 'medical-', 'male-child', 'female-child', 'chef-')
EAST_ASIAN = ('korean', 'japanese', 'chinese', 'vietnamese', 'thai', 'filipin', 'taiwan')
SOUTH_ASIAN = ('indian', 'pakistan', 'bangladesh', 'sri lank', 'nepal')
AGE_WORDS = [('twenties', 0.52), ('mid thirties', 0.58), ('thirty', 0.56), ('thirties', 0.57), ('forty', 0.65), ('forties', 0.66), ('fifty', 0.75), ('fifties', 0.76),
             ('sixty', 0.84), ('sixties', 0.85), ('seventy', 0.92), ('seventies', 0.93), ('eighty', 0.97)]


def cast_people(cast_path, people_path):
    cast = json.load(open(cast_path, encoding='utf-8'))
    peo = json.load(open(people_path, encoding='utf-8'))
    out = {}
    for c in cast:
        pid, look, style = c['id'], c['look'], c['style'].lower()
        base = peo.get(pid, {}).get('base', '')
        if not base or base.startswith(KEEP_BASE) or base.startswith('h-'): continue
        if look['age'] == 'child' or look['hair'] == 'hijab' or 'helmet' in (look.get('props') or []) or 'hijab' in look['outfit'] or 'headscarf' in look['outfit']: continue
        male = 'female' not in base
        # Alter
        age = {'teen': 0.4, 'senior': 0.9}.get(look['age'], 0.55)
        if look['age'] == 'adult':
            for w, a in AGE_WORDS:
                if w in style: age = a
        # Herkunft aus Beschreibung und Hautton
        t = look['skin']
        if any(w in style for w in EAST_ASIAN): race = (0.0, 1.0, 0.0); kind = 'asian'
        elif any(w in style for w in SOUTH_ASIAN): race = (0.25, 0.45, 0.3); kind = 'asian' if t < 0.6 else 'african'
        elif t >= 0.75: race = (1.0, 0.0, 0.0); kind = 'african'
        elif t >= 0.5: race = (0.45, 0.1, 0.45); kind = 'african' if t > 0.6 else 'caucasian'
        else: race = (min(0.3, t * 0.4), 0.0, 1 - min(0.3, t * 0.4)); kind = 'caucasian'
        agek = 'old' if age >= 0.85 else 'middleage' if age >= 0.64 else 'young'
        skin = f'{agek}_{kind}_{"male" if male else "female"}'
        build = look['build']
        weight, muscle = {'slim': (0.35, 0.45), 'average': (0.5, 0.5), 'curvy': (0.62, 0.45), 'heavy': (0.8, 0.5), 'athletic': (0.45, 0.78)}[build]
        height = max(0.05, min(0.95, (look['height'] - (1.76 if male else 1.64)) / 0.45 + 0.5))
        hair = {'short': 'short02' if male else 'bob01', 'buzz': 'short01', 'long': 'long01', 'bun': 'ponytail01', 'curly': 'short04' if male else 'bob02',
                'afro': 'afro01', 'braids': 'braid01', 'bald': None, 'ponytail': 'ponytail01'}[look['hair']]
        o = look['outfit'].lower()
        c0, c1 = look['colors'][0], look['colors'][1]
        if not male and ('dress' in o or 'skirt' in o): cloth = ('female_elegantsuit01', c0, c1)
        elif 'suit' in o or 'blazer' in o or 'coat' in o or 'turtleneck' in o: cloth = ('male_elegantsuit01' if male else 'female_elegantsuit01', c0, c1)
        elif not male and ('legging' in o or 'track' in o or 'running' in o or 'sport' in o): cloth = ('female_sportsuit01', c0, c1)
        elif 'jacket' in o or 'vest' in o or 'windbreaker' in o: cloth = ('male_casualsuit05', c0, c1, 'denim')
        elif 'shirt' in o and 't-shirt' not in o and 'tee' not in o: cloth = ('male_casualsuit03', c0, c1, 'denim')
        elif 'blue jeans' in o or o.endswith(' jeans') and 'black' not in o and 'baggy' not in o: cloth = ('male_casualsuit06', c0, c1, 'jeans')
        else: cloth = ('male_casualsuit06', c0, c1, 'denim')
        shoes = 'shoes04' if 'boots' in o else 'shoes03' if cloth[0].endswith('elegantsuit01') and 'sneaker' not in o else 'shoes06' if 'light' in o else 'shoes05'
        brows = f'eyebrow{(sum(map(ord, pid)) % 12) + 1:03d}'
        out['m-' + pid] = dict(gender=1.0 if male else 0.0, age=age, muscle=muscle, weight=weight, height=height, race=race, skin=skin,
                               hair=hair, hc=look['hairColor'], brows=brows, clothes=[cloth, (shoes, None, None)])
    return out


def hex_lin(h):
    # Texturpixel liegen in Blender als sRGB vor (nicht linear): Farbe daher direkt als sRGB-Wert schreiben
    h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def base_image(obj):
    for m in obj.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and any(l.to_socket.name == 'Base Color' for l in m.node_tree.links if l.from_node == n):
                return n.image
    return None


def restyle_clothes(obj, light, dark, ao_path=None, mode='two'):
    """Kleidung auf zwei ruhige Farben umfärben: Pixel in zwei Gruppen (hell/dunkel), Schattierung aus der Helligkeit relativ
    zur Gruppe und aus der AO-Textur. Bunte Aufdrucke (Logos) werden geglättet."""
    import numpy as np
    img = base_image(obj)
    if img is None: return
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[..., :3]
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-4)
    valid = px[..., 3] > 0.5
    # Gruppen auf einer weichgezeichneten, verkleinerten Fassung bilden (kleine Flecken/Aufdrucke verschwinden, Kleidungsstücke bleiben)
    f = 8
    hs, ws = h // f, w // f
    small = rgb[:hs * f, :ws * f].reshape(hs, f, ws, f, 3).mean((1, 3))
    k = 3
    pad = np.pad(small, ((k, k), (k, k), (0, 0)), mode='edge')
    cs = pad.cumsum(0).cumsum(1)
    cs = np.pad(cs, ((1, 0), (1, 0), (0, 0)))
    n = 2 * k + 1
    blur = (cs[n:, n:] - cs[:-n, n:] - cs[n:, :-n] + cs[:-n, :-n]) / (n * n)
    flat = blur.reshape(-1, 3)
    cent = flat[np.linspace(0, len(flat) - 1, 3).astype(int)].copy()
    order = np.argsort(flat @ np.array([0.2126, 0.7152, 0.0722]))
    cent = flat[order[[len(order) // 10, len(order) // 2, len(order) * 9 // 10]]].copy()
    for _ in range(12):
        dist = ((flat[:, None, :] - cent[None]) ** 2).sum(-1)
        lbl = dist.argmin(1)
        for j in range(3):
            if (lbl == j).any(): cent[j] = flat[lbl == j].mean(0)
    clum = cent @ np.array([0.2126, 0.7152, 0.0722])
    darkest = int(np.argmin(clum))
    # Gruppen gleichen Farbtons gehören zum selben Stoff (dunkle und ausgewaschene Jeans): zur dunklen Gruppe zählen
    chroma = cent / np.maximum(cent.sum(1, keepdims=True), 1e-4)
    dark_set = {darkest}
    for j in range(3):
        if j == darkest: continue
        score = np.abs(chroma[j] - chroma[darkest]).sum() * 2 + abs(math.log(max(clum[j], 1e-3) / max(clum[darkest], 1e-3))) * 0.3
        if score < 0.45 and clum[j] < 0.35: dark_set.add(j)
    small_lab = (~np.isin(lbl, list(dark_set))).reshape(hs, ws)
    lab = np.zeros((h, w), dtype=bool)
    lab[:hs * f, :ws * f] = np.repeat(np.repeat(small_lab, f, 0), f, 1)
    c0 = lum[valid & ~lab].mean() if (valid & ~lab).any() else 0.1
    c1 = lum[valid & lab].mean() if (valid & lab).any() else 0.5
    logo = sat > np.percentile(sat[valid], 85) + 0.1
    ref = np.where(lab, c1, c0)
    shade = np.clip((lum / np.maximum(ref, 1e-3)) ** 0.35, 0.78, 1.1)  # sanft: keine hellen Abnutzungsflecken
    shade[logo] = 1.0
    if ao_path and os.path.exists(ao_path):
        ao = bpy.data.images.load(ao_path)
        if tuple(ao.size) == (w, h):
            a = np.array(ao.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., 0]
            shade *= 0.7 + 0.3 * a
    if mode == 'mono':
        lab[:] = True; light = dark
        shade = np.clip((lum / max(lum[valid].mean(), 1e-3)) ** 0.35, 0.78, 1.1)
    col = np.where(lab[..., None], np.array(hex_lin(C.get(light, light)), dtype=np.float32), np.array(hex_lin(C.get(dark, dark)), dtype=np.float32))
    new = np.clip(col * shade[..., None], 0, 1)
    if mode in ('jeans', 'denim'):
        # Denim bleibt Denim (leicht entsättigt), nur das Oberteil wird umgefärbt
        smallsat = (blur.max(-1) - blur.min(-1)) / np.maximum(blur.max(-1), 1e-4)
        bluish = ((blur[..., 2] > blur[..., 0] * 1.25) & (smallsat > 0.2))
        # ausgewaschene Stellen liegen inmitten von Denim: Maske ausdehnen und Löcher darin schließen
        for _ in range(6):
            g = bluish.copy()
            g[1:] |= bluish[:-1]; g[:-1] |= bluish[1:]; g[:, 1:] |= bluish[:, :-1]; g[:, :-1] |= bluish[:, 1:]
            bluish = g
        for _ in range(4):
            g = bluish.copy()
            g[1:] &= bluish[:-1]; g[:-1] &= bluish[1:]; g[:, 1:] &= bluish[:, :-1]; g[:, :-1] &= bluish[:, 1:]
            bluish = g
        denim = np.zeros((h, w), dtype=bool)
        denim[:hs * f, :ws * f] = np.repeat(np.repeat(bluish, f, 0), f, 1)
        grey = lum[..., None]
        keep = np.clip(rgb * 0.8 + grey * 0.2, 0, 1)
        if mode == 'denim':
            # Denim in der Unterteil-Farbe färben (Stoffstruktur bleibt), Rest in der Oberteil-Farbe
            dl = lum[valid & denim].mean() if (valid & denim).any() else 0.2
            keep = np.clip(np.array(hex_lin(C.get(dark, dark)), dtype=np.float32) * np.clip((lum / max(dl, 1e-3)) ** 0.45, 0.75, 1.2)[..., None], 0, 1)
        new = np.where(denim[..., None], keep, np.clip(np.array(hex_lin(C.get(light, light)), dtype=np.float32) * np.clip((lum / max(lum[valid & ~denim].mean() if (valid & ~denim).any() else 0.5, 1e-3)) ** 0.35, 0.8, 1.1)[..., None], 0, 1))
    px[..., :3] = new
    img.pixels[:] = px.ravel()
    img.pack()


# Gesichtsformen aus den eingebauten MakeHuman-Ausdruckszielen, unter den Namen, die rig.ts (Rocketbox) erwartet
FACE = {'eye-left-closure': 'AK_09_EyeBlinkLeft', 'eye-right-closure': 'AK_10_EyeBlinkRight', 'mouth-open': 'AA_VI_10_aa',
        'mouth-pursing': 'AA_VI_13_O', 'mouth-retraction': 'AA_VI_11_E', 'mouth-corner-puller': 'AK_44_MouthSmileLeft'}


def add_face_targets(body, race):
    import bl_ext.user_default.mpfb as _mpfb
    kind = ['african', 'asian', 'caucasian'][max(range(3), key=lambda i: race[i])]
    root = os.path.join(os.path.dirname(_mpfb.__file__), 'data', 'targets', 'expression', 'units', kind)
    for src, name in FACE.items():
        path = os.path.join(root, src + '.target.gz')
        if os.path.exists(path):
            TargetService.load_target(body, path, weight=0.0, name=name)


def keep_only_face_keys(body):
    """Körperformen (Größe, Statur …) fest in die Grundform einbacken, nur die Gesichtsformen bleiben als Morphs"""
    import numpy as np
    me = body.data
    if not me.shape_keys: return
    kb = me.shape_keys.key_blocks
    n = len(me.vertices)
    get = lambda k: (lambda a: (k.data.foreach_get('co', a), a.reshape(n, 3))[1])(np.empty(n * 3, dtype=np.float64))
    basis = get(kb[0])
    final = basis.copy()
    faces = set(FACE.values())
    for k in kb[1:]:
        if k.name not in faces and k.value != 0:
            final += (get(k) - basis) * k.value
    for k in kb[1:]:
        if k.name in faces:
            co = final + (get(k) - basis)
            k.data.foreach_set('co', co.ravel())
    kb[0].data.foreach_set('co', final.ravel())
    me.vertices.foreach_set('co', final.ravel())
    for k in list(kb)[::-1]:
        if k.name != kb[0].name and k.name not in faces:
            body.shape_key_remove(k)
    me.update()
    print('GESICHT', [k.name for k in me.shape_keys.key_blocks])


def fit_rig(body, rig):
    """Skelett an den Körper anpassen: Knochenanfang/-ende in den Schwerpunkt der Gelenk-Würfel (Vertexgruppe joint-…),
    mit allen Formschlüsseln (Größe, Statur, Alter) eingerechnet. MPFB lässt sonst die Standardpositionen stehen."""
    import numpy as np
    me = body.data
    n = len(me.vertices)
    basis = np.empty(n * 3, dtype=np.float64); me.vertices.foreach_get('co', basis); basis = basis.reshape(n, 3)
    pos = basis.copy()
    if me.shape_keys:
        for kb in me.shape_keys.key_blocks[1:]:
            if kb.mute or kb.value == 0: continue
            co = np.empty(n * 3, dtype=np.float64); kb.data.foreach_get('co', co)
            pos += (co.reshape(n, 3) - basis) * kb.value
    mw = np.array(body.matrix_world)
    pos = pos @ mw[:3, :3].T + mw[:3, 3]
    groups = {g.index: g.name for g in body.vertex_groups if g.name.startswith('joint-')}
    acc = {}
    for v in me.vertices:
        for ge in v.groups:
            name = groups.get(ge.group)
            if name and ge.weight > 0.5:
                a = acc.setdefault(name, [np.zeros(3), 0]); a[0] += pos[v.index]; a[1] += 1
    cent = {k: a[0] / a[1] for k, a in acc.items() if a[1]}
    import bl_ext.user_default.mpfb as _mpfb
    spec = json.load(open(os.path.join(os.path.dirname(_mpfb.__file__), 'data', 'rigs', 'standard', 'rig.game_engine.json')))
    inv = rig.matrix_world.inverted()
    from mathutils import Vector
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    moved = 0
    for eb in rig.data.edit_bones:
        s = spec.get(eb.name)
        if not s: continue
        for end in ('head', 'tail'):
            c = cent.get(s.get(end, {}).get('cube_name', ''))
            if c is not None:
                setattr(eb, end, inv @ Vector(c)); moved += 1
    bpy.ops.object.mode_set(mode='OBJECT')
    print('SKELETT angepasst', moved, 'Enden aus', len(cent), 'Gelenken')


def restyle_hair(obj, color):
    import numpy as np
    img = base_image(obj)
    if img is None: return
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    m = px[..., 3] > 0.3
    ref = lum[m].mean() if m.any() else 0.3
    shade = np.clip((lum / max(ref, 1e-3)) ** 0.8, 0.35, 1.6)
    px[..., :3] = np.clip(np.array(hex_lin(H.get(color, color)), dtype=np.float32) * shade[..., None], 0, 1)
    img.pixels[:] = px.ravel()
    img.pack()


def asset(sub, name, ext):
    p = AssetService.find_asset_absolute_path(f'{name}/{name}.{ext}', asset_subdir=sub)
    if not p:
        raise FileNotFoundError(f'{sub}/{name}.{ext}')
    return p


def build(pid, d):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    macro = {
        'gender': d['gender'], 'age': d['age'], 'muscle': d['muscle'], 'weight': d['weight'], 'height': d['height'],
        'proportions': 0.6, 'cupsize': 0.5, 'firmness': 0.5,
        'race': {'african': d['race'][0], 'asian': d['race'][1], 'caucasian': d['race'][2]},
    }
    body = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
    add_face_targets(body, d['race'])
    # Körperform (Makro-Ziele als Formschlüssel) zuerst fest einbacken, Hilfsgeometrie behalten: Das Skelett wird sonst an der
    # Grundform ohne Größe/Statur ausgerichtet und liegt neben dem Körper (Gelenke = falsche Drehpunkte)
    ExportService.bake_modifiers_remove_helpers(body, bake_masks=False, bake_subdiv=False, remove_helpers=False)
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True); bpy.context.view_layer.objects.active = body
    lowest = min((body.matrix_world @ v.co).z for v in body.data.vertices)
    body.location.z -= lowest
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)
    fit_rig(body, ObjectService.find_object_of_type_amongst_nearest_relatives(body, 'Skeleton'))
    HumanService.set_character_skin(asset('skins', d['skin'], 'mhmat'), body, skin_type='GAMEENGINE')
    eyes = AssetService.find_asset_absolute_path('low-poly/low-poly.mhclo', asset_subdir='eyes')
    HumanService.add_mhclo_asset(eyes, body, asset_type='Eyes', subdiv_levels=0, material_type='GAMEENGINE')
    HumanService.add_mhclo_asset(asset('eyebrows', d['brows'], 'mhclo'), body, asset_type='Eyebrows', subdiv_levels=0, material_type='GAMEENGINE')
    HumanService.add_mhclo_asset(asset('eyelashes', 'eyelashes01', 'mhclo'), body, asset_type='Eyelashes', subdiv_levels=0, material_type='GAMEENGINE')
    if d['hair']:
        HumanService.add_mhclo_asset(asset('hair', d['hair'], 'mhclo'), body, asset_type='Hair', subdiv_levels=0, material_type='GAMEENGINE')
    for c, light, dark, *m in d['clothes']:
        HumanService.add_mhclo_asset(asset('clothes', c, 'mhclo'), body, asset_type='Clothes', subdiv_levels=0, material_type='GAMEENGINE')
        if light:
            obj = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.endswith(c))
            restyle_clothes(obj, light, dark, asset('clothes', c, 'mhclo').replace('.mhclo', '_ao.png'), m[0] if m else 'two')
    if d['hair']:
        restyle_hair(next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.endswith(d['hair'])), d['hc'])
    # Formen (Makro-Ziele) einbacken, verdeckte Körperteile und Hilfsgeometrie entfernen
    ExportService.bake_modifiers_remove_helpers(body, bake_masks=True, bake_subdiv=False, remove_helpers=True)
    keep_only_face_keys(body)
    # Transparenz: nur Haare, Brauen, Wimpern ausgeschnitten (alphaTest), alles andere deckend
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        cut = any(k in o.name.lower() for k in ('eyebrow', 'eyelash', d['hair'] or 'eyelash'))
        for m in o.data.materials:
            if not m or not m.use_nodes: continue
            bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not bsdf: continue
            if not cut:
                for l in list(bsdf.inputs['Alpha'].links): m.node_tree.links.remove(l)
                bsdf.inputs['Alpha'].default_value = 1.0
            m.blend_method = 'CLIP' if cut else 'OPAQUE'
            if hasattr(m, 'surface_render_method'): m.surface_render_method = 'DITHERED'
    rig = ObjectService.find_object_of_type_amongst_nearest_relatives(body, 'Skeleton')
    # Skelett und Körper müssen übereinanderliegen (Gelenke = Drehpunkte). Prüfen über Fußgelenk vs. Fußsohle.
    bpy.context.view_layer.update()
    sole = min((body.matrix_world @ v.co).z for v in body.data.vertices)
    ankle = min((rig.matrix_world @ rig.data.bones[n].head_local).z for n in ('foot_l', 'foot_r'))
    print('PRUEFUNG', pid, 'Knöchel', round(ankle, 3))
    for b in rig.data.bones:
        if b.name in RENAME:
            old = b.name
            b.name = RENAME[old]
    rig.name = pid
    return body, rig


def shrink_textures():
    for img in bpy.data.images:
        if img.size[0] == 0: continue
        lim = 512 if any(k in img.name.lower() for k in ('eyebrow', 'eyelash', 'eye', 'hair', 'bob', 'short', 'long', 'braid', 'ponytail', 'afro')) else 1024
        w, h = img.size
        if max(w, h) > lim:
            k = lim / max(w, h)
            img.scale(max(1, int(w * k)), max(1, int(h * k)))
            img.pack()


def export(pid, rig, path):
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    for c in rig.children_recursive: c.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_skins=True, export_morph=True, export_morph_normal=False, export_animations=False, export_materials='EXPORT', export_image_format='WEBP')


def main():
    global PEOPLE
    os.makedirs(OUT, exist_ok=True)
    if '--cast' in sys.argv:
        here = os.path.dirname(os.path.abspath(__file__))
        PEOPLE = cast_people(sys.argv[sys.argv.index('--cast') + 1], os.path.join(here, '..', 'scenarios', 'people.json'))
        print('BESETZUNG', len(PEOPLE), sorted(PEOPLE))
    for pid, d in PEOPLE.items():
        if ONLY and pid not in ONLY: continue
        body, rig = build(pid, d)
        if '--blend' in sys.argv:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, pid + '.blend'))
        shrink_textures()
        export(pid, rig, os.path.join(OUT, pid + '.glb'))
        print('fertig', pid)


main()
