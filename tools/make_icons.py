"""Generate PWA icons (run: python3 tools/make_icons.py).
A dark tile with a 3x3 mosaic of coloured tesserae."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
OUT.mkdir(exist_ok=True)

TOP = (44, 44, 56)
BOTTOM = (18, 18, 24)
TILES = [
    (52, 199, 89), (48, 176, 199), (0, 122, 255),
    (255, 149, 0), (70, 70, 84), (88, 86, 214),
    (255, 204, 0), (255, 45, 85), (175, 82, 222),
]


def gradient(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        d.line([(0, y), (size, y)], fill=tuple(int(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))
    return img


def draw_glyph(img, size, scale):
    d = ImageDraw.Draw(img)
    grid = size * scale
    gap = grid * 0.09
    cell = (grid - gap * 2) / 3
    ox = oy = (size - grid) / 2
    for i, color in enumerate(TILES):
        row, col = divmod(i, 3)
        x = ox + col * (cell + gap)
        y = oy + row * (cell + gap)
        d.rounded_rectangle([x, y, x + cell, y + cell], radius=cell * 0.26, fill=color + (255,))


def make(size, maskable=False, name=None):
    ss = size * 4
    img = gradient(ss).convert("RGBA")
    draw_glyph(img, ss, 0.5 if maskable else 0.6)
    if not maskable:
        mask = Image.new("L", (ss, ss), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, ss - 1, ss - 1], radius=ss * 0.22, fill=255)
        img.putalpha(mask)
    img.resize((size, size), Image.LANCZOS).save(OUT / (name or f"icon-{size}.png"))


for s in (192, 512):
    make(s)
make(512, maskable=True, name="icon-maskable-512.png")
make(180, maskable=True, name="apple-touch-icon.png")
make(64, name="favicon-64.png")
print("icons written to", OUT)
