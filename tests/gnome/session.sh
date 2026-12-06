#!/bin/sh
# Runs inside tests/run.sh: installs into the temporary folder, starts a headless
# GNOME Shell and drives it. Your own session is not touched.
set -eu
sh "$ROOT/packaging/install.sh"
gsettings set org.gnome.shell enabled-extensions "['hissu-tools@hissu.me']"
gsettings set org.gnome.shell welcome-dialog-last-shown-version '999'
gsettings set org.gnome.desktop.interface enable-animations false
gsettings set org.gnome.desktop.interface color-scheme "'${SCHEME:-default}'"

# Stands in for gnome-session, which a headless shell does not have.
gjs -m "$ROOT/tests/gnome/session-manager.js" &
manager=$!

gnome-shell --headless --unsafe-mode --virtual-monitor "${MONITOR:-1280x800}" --wayland-display=hissu-test \
    >"$WORK/shell.log" 2>&1 &
shell=$!
trap 'kill $shell $manager ${client:-} 2>/dev/null || true; wait $shell 2>/dev/null || true' EXIT
gdbus wait --session --timeout 60 me.hissu.Tools.Shell || { cat "$WORK/shell.log"; exit 1; }

export WAYLAND_DISPLAY=hissu-test GDK_BACKEND=wayland
gjs -m "$ROOT/tests/gnome/client.js" "$WORK/client.txt" >"$WORK/client.log" 2>&1 &
client=$!
gjs -m "${DRIVE:-$ROOT/tests/gnome/drive.js}"

# Uninstall gives the desktop its keys back and leaves nothing behind.
sh "$ROOT/packaging/uninstall.sh" --purge
case $(gsettings get org.gnome.shell.keybindings toggle-message-tray) in
    *"<Super>v"*) ;;
    *) echo "FAIL uninstall did not restore Super+V"; exit 1 ;;
esac
for left in "$XDG_DATA_HOME/hissu-tools" "$XDG_CONFIG_HOME/hissu-tools" \
    "$XDG_DATA_HOME/gnome-shell/extensions/hissu-tools@hissu.me" "$XDG_DATA_HOME/applications/me.hissu.Tools.desktop"; do
    [ ! -e "$left" ] || { echo "FAIL uninstall left $left"; exit 1; }
done
echo "uninstall: ok"
