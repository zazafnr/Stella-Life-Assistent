#!/usr/bin/env python3
"""Bereitet die Rocketbox-Figuren für die Traumwelt auf.

    python3 dream/tools/people.py            # alle aus scenarios/people.json
    python3 dream/tools/people.py --preview  # zusätzlich Hautton-Vorschau nach .cache/preview/

Liest .cache/people/<base>.glb (node tools/assets.mjs people), färbt die Haut auf den gewünschten Ton um
(Kopf- und Körpertextur, nur Hautpixel, Schattierung bleibt), verkleinert die Texturen und schreibt
site/public/assets/dream/people/<base>[-s<ton>].glb. Geometrie (meshopt) bleibt unverändert.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DREAM = os.path.dirname(HERE)
SRC = os.path.join(DREAM, '.cache', 'people')
OUT = os.path.join(DREAM, '..', 'site', 'public', 'assets', 'dream', 'people')

# Hauttöne von hell nach dunkel (sRGB), dazwischen linear
PALETTE = [(0.0, (236, 200, 176)), (0.25, (222, 172, 135)), (0.45, (196, 140, 100)), (0.6, (166, 112, 76)),
           (0.75, (126, 82, 56)), (0.88, (92, 58, 40)), (1.0, (64, 40, 28))]

# Zielgrößen der Texturen (längste Kante)
SIZES = {'body_color': 1024, 'body_normal': 512, 'head_color': 1024, 'head_normal': 512, 'opacity_color': 512}


def tone_rgb(t):
    for (a, ca), (b, cb) in zip(PALETTE, PALETTE[1:]):
        if a <= t <= b:
            k = (t - a) / (b - a)
            return np.array([ca[i] + (cb[i] - ca[i]) * k for i in range(3)], dtype=np.float32)
    return np.array(PALETTE[-1][1], dtype=np.float32)


def read_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl, _ = struct.unpack('<II', b[off:off + 8])
    return j, bytearray(b[off + 8:off + 8 + bl])


def write_glb(path, j, binary):
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    binary = bytes(binary) + b'\0' * ((4 - len(binary) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(binary), 0x004E4942)); f.write(binary)


def skin_mask(rgb):
    """weiche Maske für Hautpixel (Farbton rötlich-orange, mittlere Sättigung)"""
    x = rgb / 255.0
    mx, mn = x.max(-1), x.min(-1)
    v = mx; s = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0)
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    h = np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) % 360
    hue_ok = np.clip(1 - np.abs(((h + 180) % 360 - 180) - 18) / 22, 0, 1)  # um 18° ± 22°
    sat_ok = np.clip((s - 0.1) / 0.1, 0, 1) * np.clip((0.78 - s) / 0.12, 0, 1)
    val_ok = np.clip((v - 0.18) / 0.15, 0, 1)
    red_ok = (r > g) & (g >= b * 0.85)
    return hue_ok * sat_ok * val_ok * red_ok


def source_skin(head_rgb):
    m = skin_mask(head_rgb)
    w = m > 0.6
    if w.sum() < 50:
        return None
    return np.median(head_rgb[w], axis=0)


def recolor(rgb, src, dst):
    m = skin_mask(rgb)[..., None]
    # mehr Abstand zum Ziel → etwas weichere Übergänge; Verhältnis je Kanal erhält Schattierung und Details
    ratio = dst / np.maximum(src, 1)
    out = rgb * (1 - m) + np.clip(rgb * ratio, 0, 255) * m
    return out


def process(base, tone, preview=False):
    j, binary = read_glb(os.path.join(SRC, base + '.glb'))
    imgs = j.get('images', [])
    decoded = {}
    for i, im in enumerate(imgs):
        bv = j['bufferViews'][im['bufferView']]
        data = bytes(binary[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])
        decoded[i] = Image.open(io.BytesIO(data)); decoded[i].load()
    kind = {}
    for i, im in enumerate(imgs):
        n = im.get('name', '').lower()
        kind[i] = next((k for k in SIZES if k in n), 'body_color')
    src = None
    if tone is not None:
        head = next((i for i in decoded if kind[i] == 'head_color'), None)
        if head is not None:
            src = source_skin(np.asarray(decoded[head].convert('RGB'), dtype=np.float32))
    dst = tone_rgb(tone) if tone is not None else None
    new_bytes = {}
    for i, img in decoded.items():
        k = kind[i]
        if dst is not None and src is not None and k in ('head_color', 'body_color'):
            mode = img.mode
            arr = np.asarray(img.convert('RGBA'), dtype=np.float32)
            arr[..., :3] = recolor(arr[..., :3], src, dst)
            img = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA')
            if mode == 'RGB': img = img.convert('RGB')
        size = SIZES[k]
        if max(img.size) > size:
            sc = size / max(img.size)
            img = img.resize((max(1, round(img.width * sc)), max(1, round(img.height * sc))), Image.LANCZOS)
        buf = io.BytesIO()
        q = 82 if 'color' in k else 88
        img.save(buf, 'WEBP', quality=q, method=6)
        new_bytes[imgs[i]['bufferView']] = buf.getvalue()
        if preview and k == 'head_color':
            os.makedirs(os.path.join(DREAM, '.cache', 'preview'), exist_ok=True)
            img.convert('RGB').save(os.path.join(DREAM, '.cache', 'preview', f'{base}-{tone}.jpg'))

    # Binärteil neu packen: alle Bereiche in Puffer 0 (bufferViews + meshopt-Daten) in alter Reihenfolge, Bilder ersetzt
    ranges = []  # (alter Offset, Länge, Ersatz oder None, Setter)
    for vi, bv in enumerate(j['bufferViews']):
        if bv['buffer'] == 0:
            ranges.append((bv.get('byteOffset', 0), bv['byteLength'], new_bytes.get(vi), ('bv', vi)))
        ext = bv.get('extensions', {}).get('EXT_meshopt_compression')
        if ext and ext['buffer'] == 0:
            ranges.append((ext.get('byteOffset', 0), ext['byteLength'], None, ('mo', vi)))
    ranges.sort(key=lambda r: r[0])
    out = bytearray()
    for off, ln, rep, (t, vi) in ranges:
        while len(out) % 4: out.append(0)
        data = rep if rep is not None else binary[off:off + ln]
        new_off = len(out)
        out += data
        if t == 'bv':
            j['bufferViews'][vi]['byteOffset'] = new_off
            j['bufferViews'][vi]['byteLength'] = len(data)
        else:
            j['bufferViews'][vi]['extensions']['EXT_meshopt_compression']['byteOffset'] = new_off
    j['buffers'][0]['byteLength'] = len(out)
    name = base + (f'-s{round(tone * 100)}' if tone is not None else '')
    os.makedirs(OUT, exist_ok=True)
    write_glb(os.path.join(OUT, name + '.glb'), j, out)
    return name, (None if src is None else src.round().tolist())


def main():
    preview = '--preview' in sys.argv
    people = json.load(open(os.path.join(DREAM, 'scenarios', 'people.json')))
    done = {}
    for pid, p in people.items():
        if pid == '_': continue
        if p['base'].startswith('h-'): continue  # MPFB-Figuren: dream/blender/people_mpfb.py
        key = (p['base'], p['skin'])
        if key in done: continue
        name, src = process(p['base'], p['skin'], preview)
        done[key] = name
        size = os.path.getsize(os.path.join(OUT, name + '.glb')) // 1024
        print(f'{name:34s} {size:5d} KB  Hautquelle {src}')
    keep = {n + '.glb' for n in done.values()}
    for f in os.listdir(OUT):
        if f.endswith('.glb') and f not in keep and not f.startswith('h-'): os.remove(os.path.join(OUT, f))
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024
    print(f'{len(done)} Dateien, {total / 1024:.1f} MB')


if __name__ == '__main__':
    main()
