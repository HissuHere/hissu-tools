#!/bin/sh
# Install or upgrade Hissu Tools for your user only. No password needed.
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
data="${XDG_DATA_HOME:-${HOME:?}/.local/share}"
app="${data:?}/hissu-tools"
uuid="hissu-tools@hissu.me"
ext="${data:?}/gnome-shell/extensions/${uuid:?}"

fail() {
    echo "$1 Nothing was installed." >&2
    exit 1
}
command -v gjs >/dev/null || fail "gjs is needed (sudo apt install gjs)."
command -v gnome-shell >/dev/null || fail "Only GNOME is supported so far."
version=$(gnome-shell --version | sed 's/[^0-9]*\([0-9]*\).*/\1/')
[ "$version" = 50 ] || fail "GNOME 50 is needed, found $version."
gjs -c "imports.gi.versions.Adw = '1'; imports.gi.Adw;" >/dev/null 2>&1 ||
    fail "libadwaita is needed (sudo apt install gir1.2-adw-1)."
gjs -c "imports.gi.versions.Soup = '3.0'; imports.gi.Soup;" >/dev/null 2>&1 ||
    echo "Note: updates need libsoup (sudo apt install gir1.2-soup-3.0)."
command -v tesseract >/dev/null ||
    echo "Note: copying text from the screen needs Tesseract (sudo apt install tesseract-ocr)."

# Build the new copy beside the old one and swap at the end, so a failed copy leaves the old one.
new="${app:?}/.new"
mkdir -p "$app" "${data:?}/gnome-shell/extensions" "$data/applications" "$data/icons/hicolor/scalable/apps"
rm -rf -- "${new:?}"
mkdir -p "$new/extension"
cp -r "$src/app" "$src/core" "$src/packaging" "$new/"
cp -r "$src/adapters/gnome/$uuid/." "$new/extension/"
cp -r "$src/core" "$new/extension/"
for part in app core packaging; do
    rm -rf -- "${app:?}/${part:?}"
    mv "$new/$part" "$app/$part"
done
rm -rf -- "${ext:?}"
mv "$new/extension" "$ext"
rmdir "$new"

cp "$src/brand/logo.svg" "$data/icons/hicolor/scalable/apps/me.hissu.Tools.svg"
sed "s|@APPDIR@|$app|" "$src/packaging/me.hissu.Tools.desktop" > "$data/applications/me.hissu.Tools.desktop"

# A running shell does not see a new extension until the next login, so set the switch directly.
gjs -m "$app/packaging/set-enabled.js" "$uuid" on

echo "Installed. Log out and back in, then open Hissu Tools."
