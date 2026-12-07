#!/bin/sh
# Retake the website's screenshots (needs GNOME 50 and python3-pil). Your desktop is not touched.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
keep=$(mktemp -d)
trap 'rm -rf -- "${keep:?}"' EXIT
for scheme in default prefer-dark; do
    MONITOR=2560x1600 SCHEME=$scheme DRIVE="$root/site/shots/drive.js" KEEP="$keep" \
        sh "$root/tests/run.sh" >"$keep/$scheme.log" 2>&1 || { cat "$keep/$scheme.log"; exit 1; }
    grep -q 'shots: done' "$keep/$scheme.log" || { cat "$keep/$scheme.log"; exit 1; }
done
mkdir -p "$root/site/public/shots"
# Lossless WebP: the same pixels as PNG in about half the size.
python3 -I -c '
import pathlib, sys
from PIL import Image
for png in pathlib.Path(sys.argv[1]).glob("*.png"):
    if png.stem.endswith(("-light", "-dark")):
        Image.open(png).save(pathlib.Path(sys.argv[2], png.stem + ".webp"), lossless=True, method=6)
' "$keep" "$root/site/public/shots"
echo "Updated site/public/shots"
