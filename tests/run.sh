#!/bin/sh
# All automatic tests. Nothing outside a temporary folder is read or changed.
#   tests/run.sh          unit tests and the headless GNOME tests
#   tests/run.sh unit     unit and update tests only
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
work=$(mktemp -d /tmp/hissu-test.XXXXXX)
trap 'rm -rf -- "${work:?}"' EXIT
mkdir -p "$work/home" "$work/config" "$work/data" "$work/cache" "$work/run" "$work/shots"
chmod 700 "$work/run"

# A clean environment, so the real desktop (and snap-packaged editors) cannot leak in.
private() {
    env -i PATH=/usr/local/bin:/usr/bin:/bin HOME="$work/home" LANG=C.UTF-8 \
        XDG_CONFIG_HOME="$work/config" XDG_DATA_HOME="$work/data" XDG_CACHE_HOME="$work/cache" \
        XDG_RUNTIME_DIR="$work/run" XDG_DATA_DIRS=/usr/share/ubuntu:/usr/share/gnome:/usr/local/share:/usr/share \
        XDG_CURRENT_DESKTOP=ubuntu:GNOME XDG_SESSION_TYPE=wayland ROOT="$root" WORK="$work" DRIVE="${DRIVE:-}" SCHEME="${SCHEME:-default}" MONITOR="${MONITOR:-}" "$@"
}

private GSETTINGS_BACKEND=memory gjs -m "$root/tests/unit.js"
private GSETTINGS_BACKEND=memory sh "$root/tests/update.sh"
[ "${1:-}" = unit ] && exit 0

status=0
private timeout 240 dbus-run-session -- sh "$root/tests/gnome/session.sh" || status=$?
if [ -n "${KEEP:-}" ]; then
    mkdir -p "$KEEP"
    cp -r "$work/shots/." "$work"/*.log "$KEEP/"
fi
exit $status
