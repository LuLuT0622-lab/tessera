"""Bundle the app into one self-contained HTML file (for quick preview / offline copy).
Usage: python3 tools/bundle.py <output.html>
"""
import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / "tessera.html"

html = (ROOT / "index.html").read_text(encoding="utf-8")
css = (ROOT / "styles.css").read_text(encoding="utf-8")
icons_js = (ROOT / "icons.js").read_text(encoding="utf-8")
seasons_js = (ROOT / "seasons.js").read_text(encoding="utf-8")
js = (ROOT / "app.js").read_text(encoding="utf-8")
icon64 = "data:image/png;base64," + base64.b64encode((ROOT / "icons/favicon-64.png").read_bytes()).decode()
icon192 = "data:image/png;base64," + base64.b64encode((ROOT / "icons/icon-192.png").read_bytes()).decode()

html = html.replace('<link rel="stylesheet" href="styles.css">', f"<style>\n{css}\n</style>")
html = html.replace('<script src="icons.js"></script>', f"<script>\n{icons_js}\n</script>")
html = html.replace('<script src="seasons.js"></script>', f"<script>\n{seasons_js}\n</script>")
html = html.replace('<script src="app.js"></script>', f"<script>\n{js}\n</script>")
html = re.sub(r'\s*<link rel="manifest"[^>]*>', "", html)
html = re.sub(r'\s*<link rel="shortcut icon"[^>]*>', "", html)
html = re.sub(r'\s*<link rel="apple-touch-icon"[^>]*>', "", html)
html = html.replace("icons/favicon-64.png?v=5", icon64).replace("icons/icon-192.png?v=5", icon192)
html = html.replace("icons/favicon-64.png?v=4", icon64).replace("icons/icon-192.png?v=4", icon192)
html = html.replace("icons/favicon-64.png", icon64).replace("icons/icon-192.png", icon192)

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding="utf-8")
print("written", out, len(html), "bytes")
