#!/bin/sh
# Remove Hissu Tools. Add --purge to also delete settings and clipboard history.
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
data="${XDG_DATA_HOME:-${HOME:?}/.local/share}"
config="${XDG_CONFIG_HOME:-${HOME:?}/.config}"
uuid="hissu-tools@hissu.me"
app="${data:?}/hissu-tools"
purge="${1:-}"

# Both run before anything is deleted: this script may be the installed copy.
gjs -m "$src/packaging/set-enabled.js" "$uuid" off
gjs -m "$src/app/restore.js"

rm -rf -- "${data:?}/gnome-shell/extensions/${uuid:?}"
rm -f -- "$data/applications/me.hissu.Tools.desktop" "$data/icons/hicolor/scalable/apps/me.hissu.Tools.svg"
for part in app core packaging backdrops; do
    rm -rf -- "${app:?}/${part:?}"
done
rm -f -- "$app/theme.css" "$app/update.json"
if [ "$purge" = "--purge" ]; then
    rm -rf -- "${app:?}" "${config:?}/hissu-tools"
    echo "Removed, including settings and history."
else
    echo "Removed. Settings and history are kept (use --purge to delete them)."
fi
echo "Log out and back in to finish."
