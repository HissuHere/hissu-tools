#!/bin/sh
# Build the files of a release: release.sh <private key> [output folder]
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
key="${1:?usage: release.sh <private key> [output folder]}"
out="${2:-$src/dist}"
version=$(sed -n "s/^export const VERSION = '\(.*\)';/\1/p" "$src/core/version.js")
repo=$(sed -n "s/^export const REPO = '\(.*\)';/\1/p" "$src/core/version.js")
public=$(ssh-keygen -y -f "$key" | cut -d' ' -f1,2)
grep -qF "$public" "$src/packaging/allowed_signers" ||
    { echo "This key is not in packaging/allowed_signers. Run packaging/make-key.sh first." >&2; exit 1; }

mkdir -p "$out"
# Whole folders are packed, so new files ship without changing this script.
tar -C "$src" --transform 's,^,hissu-tools/,' --owner=0 --group=0 --sort=name \
    -czf "$out/hissu-tools.tar.gz" adapters app core packaging brand/logo.svg LICENSE NOTICE.md
# ssh-keygen asks before replacing an old signature, so sign through a pipe.
ssh-keygen -q -Y sign -f "$key" -n hissu-tools < "$out/hissu-tools.tar.gz" > "$out/hissu-tools.tar.gz.sig"
sed -e "s|@REPO@|$repo|" -e "s|@KEY@|$public|" "$src/packaging/bootstrap.sh" > "$out/install.sh"
# Release notes: this version's part of the changelog.
awk -v v="$version" '/^## /{on = ($2 == v)} on && !/^## /' "$src/CHANGELOG.md" > "$out/notes.md"
echo "Version $version built in $out"
