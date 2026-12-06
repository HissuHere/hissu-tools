#!/bin/sh
# The one-line installer. release.sh fills in the repository and key.
set -eu

# Everything is inside main, so a half-downloaded script does nothing.
main() {
    # "sh -s -- uninstall" removes it; add --purge to delete settings and history too.
    if [ "${1:-}" = uninstall ]; then
        script="${XDG_DATA_HOME:-${HOME:?}/.local/share}/hissu-tools/packaging/uninstall.sh"
        [ -f "$script" ] || { echo "Hissu Tools is not installed here. Nothing was changed." >&2; exit 1; }
        shift
        exec sh "$script" "$@"
    fi
    base="${HISSU_DOWNLOAD:-https://github.com/@REPO@/releases/latest/download}"
    for tool in curl tar ssh-keygen; do
        command -v "$tool" >/dev/null || { echo "$tool is needed. Nothing was installed." >&2; exit 1; }
    done
    work=$(mktemp -d)
    trap 'rm -rf -- "${work:?}"' EXIT
    echo "Downloading Hissu Tools..."
    curl -fsSL -o "$work/hissu-tools.tar.gz" "$base/hissu-tools.tar.gz"
    curl -fsSL -o "$work/hissu-tools.tar.gz.sig" "$base/hissu-tools.tar.gz.sig"
    echo 'releases namespaces="hissu-tools" @KEY@' > "$work/signers"
    ssh-keygen -Y verify -f "$work/signers" -I releases -n hissu-tools \
        -s "$work/hissu-tools.tar.gz.sig" < "$work/hissu-tools.tar.gz" >/dev/null 2>&1 ||
        { echo "The signature does not match. Nothing was installed." >&2; exit 1; }
    tar -xzf "$work/hissu-tools.tar.gz" -C "$work"
    sh "$work/hissu-tools/packaging/install.sh"
}

main "$@"
