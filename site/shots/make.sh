#!/bin/sh
# Retake the website's screenshots (needs GNOME 50). Your desktop is not touched.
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
for file in "$keep"/*-light.png "$keep"/*-dark.png; do
    cp "$file" "$root/site/public/shots/"
done
echo "Updated site/public/shots"
