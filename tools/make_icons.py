"""Generate PWA icons from the marble mosaic source image (run: python3 tools/make_icons.py)."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(__file__).resolve().parent / "source-icon.jpeg"
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

# The marble squircle sits around (389..1609, 389..1609) on a 2000x2000 dark slate background.
# Crop slightly inside the edge to eliminate any outer dark shadow halo.
TILE_BOX = (393, 393, 1606, 1606)
MASKABLE_BOX = (240, 240, 1760, 1760)
CORNER_RATIO = 0.21
CREAM_BG = (242, 237, 225)  # #f2ede1 matching marble edge


def rounded_mask(size, radius_ratio=CORNER_RATIO):
    ss = size * 4
    mask = Image.new("L", (ss, ss), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, ss - 1, ss - 1],
        radius=ss * radius_ratio,
        fill=255,
    )
    return mask.resize((size, size), Image.LANCZOS)


src = Image.open(SRC).convert("RGB")
cropped = src.crop(TILE_BOX)

for size, name in ((64, "favicon-64.png"), (192, "icon-192.png"), (512, "icon-512.png")):
    tile = cropped.resize((size, size), Image.LANCZOS).convert("RGBA")
    tile.putalpha(rounded_mask(size))
    tile.save(OUT / name)

# Maskable icon: keep the full marble tile inside the 80% safe zone on original dark slate.
maskable = src.crop(MASKABLE_BOX).resize((512, 512), Image.LANCZOS)
maskable.save(OUT / "icon-maskable-512.png")

# Apple touch icon: opaque warm cream square so iOS corner-clipping never shows dark corners.
apple_bg = Image.new("RGB", (180, 180), CREAM_BG)
apple_tile = cropped.resize((180, 180), Image.LANCZOS).convert("RGBA")
apple_tile.putalpha(rounded_mask(180))
apple_bg.paste(apple_tile, (0, 0), apple_tile)
apple_bg.save(OUT / "apple-touch-icon.png")

# Multi-size favicon.ico at repo root so browsers reliably pick up the marble icon.
ico_src = cropped.resize((256, 256), Image.LANCZOS).convert("RGBA")
ico_src.putalpha(rounded_mask(256))
ico_src.save(
    ROOT / "favicon.ico",
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
)

print("icons written to", OUT, "and", ROOT / "favicon.ico")
