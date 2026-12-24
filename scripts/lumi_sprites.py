"""Luni's pixel layers (48x48): drawn procedurally, previewed as PNG, frozen into src/lib/sprites.ts.

Usage (from mobile/):  python scripts/lumi_sprites.py preview.png src/lib/sprites.ts
Needs Pillow for the preview. Edit shapes / PAL here, look at the PNG, then regenerate.
"""
import json, math, sys
from PIL import Image, ImageDraw

W = H = 48
PAL = {
    'o': '#33245C',  # outline (deep violet ink)
    'g': '#A891F0',  # body
    'G': '#806AD0',  # body shadow
    'h': '#DCD2FF',  # body highlight
    'c': '#F6EDD6',  # belly
    'C': '#E4D3AA',  # belly shadow
    'k': '#1B1A18',  # eye / line
    'w': '#FFFFFF',  # eye shine
    'p': '#F2A0A6',  # blush
    'm': '#6B2A2A',  # mouth inside
    't': '#E8707A',  # tongue
    'v': '#6A55C0',  # ear vein
    'y': '#FFD25E',  # bud glow
    'Y': '#FFF2B5',  # bud core
}


def blank():
    return [['.'] * W for _ in range(H)]


def put(g, x, y, ch):
    if 0 <= x < W and 0 <= y < H:
        g[y][x] = ch


def ellipse(g, cx, cy, rx, ry, ch, shade=None):
    """Filled ellipse; shade(x,y,dx,dy)->char overrides ch."""
    for y in range(H):
        for x in range(W):
            dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1:
                put(g, x, y, shade(x, y, dx, dy) if shade else ch)


def outline(g):
    """Ink outline around every opaque pixel (4-neighbour)."""
    add = []
    for y in range(H):
        for x in range(W):
            if g[y][x] == '.':
                for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + ax, y + ay
                    if 0 <= nx < W and 0 <= ny < H and g[ny][nx] not in '.o':
                        add.append((x, y))
                        break
    for x, y in add:
        g[y][x] = 'o'
    return g


def leaf(g, rx, ry, angle_deg, length, width):
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)
    for y in range(H):
        for x in range(W):
            px, py = x + 0.5 - rx, y + 0.5 - ry
            t = (px * ux + py * uy) / length
            d = -px * uy + py * ux
            if 0 <= t <= 1:
                half = width * math.sin(math.pi * min(1, t * 1.15)) ** 0.8 / 2
                if abs(d) <= half:
                    put(g, x, y, 'v' if abs(d) < 0.55 and 0.15 < t < 0.85 else ('h' if d < -half * 0.45 else 'g'))
    return g


def body_shade(x, y, dx, dy):
    if dx * 0.55 + dy * 0.85 > 0.62:
        return 'G'
    if dx * -0.6 + dy * -0.8 > 0.72:
        return 'h'
    return 'g'


def base():
    g = blank()
    # feet
    for fx in (18.5, 29.5):
        ellipse(g, fx, 43.2, 3.2, 2.2, 'G')
    ellipse(g, 24, 29.5, 15.5, 14, 'g', body_shade)
    ellipse(g, 24, 35.2, 8.6, 6.6, 'c', lambda x, y, dx, dy: 'C' if dy > 0.55 else 'c')
    outline(g)
    # blush
    for bx in (12, 34):
        for x in range(bx, bx + 3):
            put(g, x, 31, 'p')
        put(g, bx + 1, 30, 'p')
    return g


def ears(perked):
    g = blank()
    if perked:
        leaf(g, 17.5, 18, -112, 15, 7)
        leaf(g, 30.5, 18, -68, 15, 7)
    else:
        leaf(g, 16.5, 19, -135, 14, 7)
        leaf(g, 31.5, 19, -45, 14, 7)
    return outline(g)


def tail(phase):
    g = blank()
    pts = []
    for i in range(16):
        t = i / 15
        pts.append((37.5 + 6.5 * math.sin(t * 1.9) + phase * t * 1.2, 38 - 10 * t))
    for (x, y) in pts:
        ellipse(g, x, y, 1.7, 1.7, 'G')
    bx, by = pts[-1]
    ellipse(g, bx - 0.3, by - 2.6, 2.7, 3.0, 'y', lambda x, y, dx, dy: 'Y' if dx * dx + dy * dy < 0.3 else 'y')
    return outline(g)


PAWS = {
    'rest': [(9.5, 35), (38.5, 35)],
    'waveA': [(7.5, 25), (38.5, 35)],
    'waveB': [(5.5, 20), (38.5, 35)],
    'cheer': [(7.5, 21), (40.5, 21)],
    'cupEar': [(10.5, 21), (38.5, 35)],
}


def paws(name):
    g = blank()
    for x, y in PAWS[name]:
        ellipse(g, x, y, 3.0, 2.6, 'g', lambda x, y, dx, dy: 'G' if dy > 0.3 else 'g')
    return outline(g)


EYES_L, EYES_R, EY = 18, 30, 26


def eyes(kind):
    g = blank()
    for cx in (EYES_L, EYES_R):
        if kind in ('open', 'half', 'sad', 'look'):
            ellipse(g, cx, EY, 2.4, 3.4, 'k')
            ox = 1 if kind == 'look' else 0
            put(g, cx - 1 + ox, EY - 2, 'w'); put(g, cx + ox, EY - 2, 'w'); put(g, cx - 1 + ox, EY - 1, 'w')
            put(g, cx + ox, EY + 1, 'w') if kind != 'sad' else None
            if kind == 'half':
                for y in range(EY - 4, EY):
                    for x in range(cx - 3, cx + 3):
                        if g[y][x] != '.':
                            g[y][x] = 'g'
                for x in range(cx - 3, cx + 2):
                    put(g, x, EY - 1, 'k')
            if kind == 'sad':
                d = -1 if cx == EYES_L else 1
                for i in range(4):
                    put(g, cx - 2 + i, EY - 5 - (i if d < 0 else 3 - i) // 2, 'k')
        elif kind == 'closed':
            for x in range(cx - 2, cx + 3):
                put(g, x, EY + 1, 'k')
            put(g, cx - 3, EY, 'k'); put(g, cx + 3, EY, 'k')
        elif kind == 'happy':
            for i, x in enumerate(range(cx - 3, cx + 4)):
                put(g, x, EY - abs(3 - i) + 1, 'k')
    return g


MX, MY = 24, 31


def mouth(kind):
    g = blank()
    if kind == 'closed':
        for x in (MX - 2, MX + 1):
            put(g, x, MY, 'k')
        put(g, MX - 1, MY + 1, 'k'); put(g, MX, MY + 1, 'k')
    elif kind == 'small':
        for x in range(MX - 1, MX + 1):
            put(g, x, MY, 'm'); put(g, x, MY + 1, 'm')
    elif kind == 'mid':
        for y in range(MY, MY + 3):
            for x in range(MX - 2, MX + 2):
                put(g, x, y, 't' if y == MY + 2 and MX - 1 <= x <= MX else 'm')
    elif kind == 'wide':
        for y in range(MY - 1, MY + 4):
            for x in range(MX - 3, MX + 3):
                corner = (y in (MY - 1, MY + 3)) and x in (MX - 3, MX + 2)
                if not corner:
                    put(g, x, y, 't' if y >= MY + 2 and MX - 2 <= x <= MX + 1 else 'm')
    elif kind == 'round':
        for y in range(MY - 1, MY + 3):
            for x in range(MX - 2, MX + 2):
                corner = y in (MY - 1, MY + 2) and x in (MX - 2, MX + 1)
                if not corner:
                    put(g, x, y, 't' if y == MY + 1 and MX - 1 <= x <= MX else 'm')
    elif kind == 'smile':
        for i, x in enumerate(range(MX - 3, MX + 3)):
            put(g, x, MY + (1 if 1 <= i <= 4 else 0), 'k')
        put(g, MX - 1, MY + 2, 't'); put(g, MX, MY + 2, 't')
    elif kind == 'frown':
        for i, x in enumerate(range(MX - 2, MX + 2)):
            put(g, x, MY + (0 if 1 <= i <= 2 else 1), 'k')
    return g


def trim(g):
    ys = [y for y in range(H) if any(c != '.' for c in g[y])]
    xs = [x for x in range(W) if any(g[y][x] != '.' for y in range(H))]
    if not ys:
        return {'x': 0, 'y': 0, 'rows': []}
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    return {'x': x0, 'y': y0, 'rows': [''.join(g[y][x0:x1 + 1]) for y in range(y0, y1 + 1)]}


LAYERS = {
    'base': base(),
    'ears.normal': ears(False), 'ears.perked': ears(True),
    'tail.a': tail(0), 'tail.b': tail(1),
    **{f'paws.{k}': paws(k) for k in PAWS},
    **{f'eyes.{k}': eyes(k) for k in ('open', 'half', 'closed', 'happy', 'sad', 'look')},
    **{f'mouth.{k}': mouth(k) for k in ('closed', 'small', 'mid', 'wide', 'round', 'smile', 'frown')},
}


def comp(names):
    g = blank()
    for n in names:
        for y in range(H):
            for x in range(W):
                if LAYERS[n][y][x] != '.':
                    g[y][x] = LAYERS[n][y][x]
    return g


def frame(ears_='normal', tail_='a', paws_='rest', eyes_='open', mouth_='closed'):
    return comp([f'tail.{tail_}', f'ears.{ears_}', 'base', f'paws.{paws_}', f'eyes.{eyes_}', f'mouth.{mouth_}'])


POSES = [
    ('idle', frame()),
    ('blink', frame(eyes_='closed')),
    ('talk mid', frame(paws_='waveA', mouth_='mid')),
    ('talk wide', frame(paws_='waveB', tail_='b', mouth_='wide')),
    ('talk round', frame(mouth_='round')),
    ('listening', frame(ears_='perked', paws_='cupEar', eyes_='look')),
    ('thinking', frame(eyes_='half', mouth_='small', tail_='b')),
    ('happy', frame(ears_='perked', paws_='cheer', eyes_='happy', mouth_='smile')),
    ('encourage', frame(paws_='waveA', eyes_='open', mouth_='smile')),
    ('sad', frame(eyes_='sad', mouth_='frown')),
]


def render(path, scale=8):
    cols = 5
    rows = math.ceil(len(POSES) / cols)
    img = Image.new('RGB', (cols * W * scale, rows * (H * scale + 24)), '#F7F5F0')
    d = ImageDraw.Draw(img)
    for i, (name, g) in enumerate(POSES):
        ox, oy = (i % cols) * W * scale, (i // cols) * (H * scale + 24)
        for y in range(H):
            for x in range(W):
                if g[y][x] != '.':
                    d.rectangle([ox + x * scale, oy + y * scale, ox + (x + 1) * scale - 1, oy + (y + 1) * scale - 1], fill=PAL[g[y][x]])
        d.text((ox + 8, oy + H * scale + 4), name, fill='#1B1A18')
    img.save(path)


def emit(path):
    out = ['// Generated pixel layers for Luni (48×48). Palette keys → colours; "." = transparent.',
           '// Generated by scripts/lumi_sprites.py: edit the script and regenerate, not these grids.', '',
           f'export const PALETTE: Record<string, string> = {json.dumps(PAL, indent=2)};', '',
           'export const SIZE = 48;', '',
           'export const LAYERS = {']
    for name, g in LAYERS.items():
        t = trim(g)
        rows = ',\n    '.join(json.dumps(r) for r in t['rows'])
        out.append(f"  '{name}': {{ x: {t['x']}, y: {t['y']}, rows: [\n    {rows},\n  ] }},")
    out += ['} as const;', '', 'export type LayerName = keyof typeof LAYERS;', '']
    open(path, 'w', encoding='utf8', newline='\n').write('\n'.join(out))


if __name__ == '__main__':
    render(sys.argv[1])
    if len(sys.argv) > 2:
        emit(sys.argv[2])
