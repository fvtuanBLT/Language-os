import re, json, sys
from PIL import Image
src = open(sys.argv[1], encoding='utf8').read()
pal = json.loads(re.search(r'PALETTE: Record<string, string> = (\{.*?\});', src, re.S).group(1))
layers = {}
for m in re.finditer(r"'([\w.]+)': \{ x: (\d+), y: (\d+), rows: \[(.*?)\]\s*\}", src, re.S):
    layers[m.group(1)] = (int(m.group(2)), int(m.group(3)), re.findall(r'"([^"]*)"', m.group(4)))
order = ['tail.a', 'ears.normal', 'base', 'paws.rest', 'eyes.happy', 'mouth.smile']
for size, name, pad in [(512, 'icon-512.png', 0.03), (192, 'icon-192.png', 0.03), (180, 'apple-touch-icon.png', 0.03)]:
    im = Image.new('RGB', (size, size), '#EDE7FF')
    px = int(size * (1 - 2 * pad) / 48)
    off = (size - 48 * px) // 2
    for n in order:
        x0, y0, rows = layers[n]
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch != '.' and ch in pal:
                    c = tuple(int(pal[ch][i:i+2], 16) for i in (1, 3, 5))
                    for dy in range(px):
                        for dx in range(px):
                            im.putpixel((off + (x0 + x) * px + dx, off + (y0 + y) * px + dy), c)
    im.save(f'{sys.argv[2]}/{name}')
print(sorted(layers)[:5], len(layers))
