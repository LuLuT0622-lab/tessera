"""Generate PWA icons from the navy segmented-check source image (run: python3 tools/make_icons.py)."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(__file__).resolve().parent / "source-icon.jpeg"
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

# Dark navy (#101528) squircle spans roughly (200..1798, 200..1798) on a 2000x2000 #f2f2f2 canvas.
# Crop slightly inside the anti-aliased edge so there is zero white halo around the rounded corners.
TILE_BOX = (204, 204, 1795, 1795)
CORNER_RATIO = 0.215
NAVY_BG = (16, 21, 40)  # #101528 matching the tile body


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

# Maskable icon: center the 420x420 rounded tile on a solid #101528 square so the checkmark sits inside the 80% safe zone.
maskable_bg = Image.new("RGB", (512, 512), NAVY_BG)
maskable_tile = cropped.resize((420, 420), Image.LANCZOS).convert("RGBA")
maskable_tile.putalpha(rounded_mask(420))
maskable_bg.paste(maskable_tile, (46, 46), maskable_tile)
maskable_bg.save(OUT / "icon-maskable-512.png")

# Apple touch icon: opaque #101528 square so iOS corner-clipping never reveals white corners.
apple_bg = Image.new("RGB", (180, 180), NAVY_BG)
apple_tile = cropped.resize((180, 180), Image.LANCZOS).convert("RGBA")
apple_tile.putalpha(rounded_mask(180))
apple_bg.paste(apple_tile, (0, 0), apple_tile)
apple_bg.save(OUT / "apple-touch-icon.png")

# Multi-size favicon.ico at repo root so browsers reliably pick up the new icon.
ico_src = cropped.resize((256, 256), Image.LANCZOS).convert("RGBA")
ico_src.putalpha(rounded_mask(256))
ico_src.save(
    ROOT / "favicon.ico",
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
)

print("icons written to", OUT, "and", ROOT / "favicon.ico")
