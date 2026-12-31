"""Generate PWA icons (run: python3 tools/make_icons.py)."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
OUT.mkdir(exist_ok=True)

TOP = (52, 199, 89)
BOTTOM = (36, 160, 70)


def gradient(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        c = tuple(int(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3))
        d.line([(0, y), (size, y)], fill=c)
    return img


def draw_glyph(img, size, scale):
    """A 3x3 grid of day cells, most of them 'checked'."""
    d = ImageDraw.Draw(img, "RGBA")
    grid = size * scale
    gap = grid * 0.08
    cell = (grid - gap * 2) / 3
    ox = (size - grid) / 2
    oy = (size - grid) / 2
    filled = {(0, 0), (1, 0), (2, 0), (0, 1), (2, 1), (0, 2), (1, 2)}
    r = cell * 0.28
    for row in range(3):
        for col in range(3):
            x = ox + col * (cell + gap)
            y = oy + row * (cell + gap)
            fill = (255, 255, 255, 255) if (col, row) in filled else (120, 214, 140, 255)
            d.rounded_rectangle([x, y, x + cell, y + cell], radius=r, fill=fill)


def make(size, maskable=False, name=None):
    ss = size * 4  # supersample
    img = gradient(ss).convert("RGBA")
    draw_glyph(img, ss, 0.46 if maskable else 0.56)
    if not maskable:
        mask = Image.new("L", (ss, ss), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, ss - 1, ss - 1], radius=ss * 0.22, fill=255)
        img.putalpha(mask)
    img = img.resize((size, size), Image.LANCZOS)
    img.save(OUT / (name or f"icon-{size}.png"))


for s in (192, 512):
    make(s)
make(512, maskable=True, name="icon-maskable-512.png")
make(180, maskable=True, name="apple-touch-icon.png")
make(64, name="favicon-64.png")
print("icons written to", OUT)
