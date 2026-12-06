#!/bin/sh
# Release, one-line install, online update and uninstall, with a throwaway key and a
# web server on this computer. Run through tests/run.sh, which gives it empty folders.
set -eu
data="${XDG_DATA_HOME:?}"
site="${WORK:?}/site"
copy="$WORK/src"
mkdir -p "$site" "$copy"
passed=0
ok() { passed=$((passed + 1)); }
die() { echo "FAIL update: $1"; exit 1; }
installed() { sed -n "s/^export const VERSION = '\(.*\)';/\1/p" "$data/hissu-tools/core/version.js"; }

cp -r "$ROOT/adapters" "$ROOT/app" "$ROOT/core" "$ROOT/packaging" "$ROOT/brand" "$ROOT/LICENSE" \
    "$ROOT/NOTICE.md" "$ROOT/CHANGELOG.md" "$copy/"
printf '# test\n' > "$copy/packaging/allowed_signers"
sh "$copy/packaging/make-key.sh" "$WORK/key" >/dev/null
sh "$copy/packaging/make-key.sh" "$WORK/key" >/dev/null 2>&1 && die "a key was overwritten"
ok

python3 -m http.server 8765 --bind 127.0.0.1 --directory "$site" >"$WORK/server.log" 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for _ in 1 2 3 4 5 6 7 8 9 10; do
    curl -fs http://127.0.0.1:8765/ >/dev/null 2>&1 && break
    sleep 0.5
done

feed() {
    printf '{"tag_name":"v%s","body":"notes","assets":[%s,%s]}' "$1" \
        '{"name":"hissu-tools.tar.gz","browser_download_url":"http://127.0.0.1:8765/hissu-tools.tar.gz"}' \
        '{"name":"hissu-tools.tar.gz.sig","browser_download_url":"http://127.0.0.1:8765/hissu-tools.tar.gz.sig"}' \
        > "$site/latest.json"
}
update() { gjs -m "$ROOT/tests/update.js" "$data/hissu-tools/packaging/allowed_signers" 2>"$WORK/update.log"; }
oneline() { HISSU_DOWNLOAD=http://127.0.0.1:8765 sh < "$site/install.sh" >"$WORK/install.log" 2>&1; }
build() { sh "$copy/packaging/release.sh" "$WORK/key" "$site" >/dev/null; }

# 1. The one-line installer.
build
oneline || die "one-line install: $(cat "$WORK/install.log")"
first=$(installed)
[ -n "$first" ] || die "nothing installed"
ok

# 2. Nothing newer.
feed "$first"
update && die "updated to the same version"
ok

# 3. A new release, with a file that did not exist before.
sed -i "s/^export const VERSION = .*/export const VERSION = '9.0.0';/" "$copy/core/version.js"
echo '// added later' > "$copy/core/brand-new.js"
build
cp "$site/hissu-tools.tar.gz" "$WORK/good.tar.gz"

# 3a. Damaged archive.
printf 'x' >> "$site/hissu-tools.tar.gz"
feed 9.0.0
update && die "installed a damaged archive"
grep -q 'signature' "$WORK/update.log" || die "wrong reason: $(cat "$WORK/update.log")"
oneline && die "installer took a damaged archive"
[ "$(installed)" = "$first" ] || die "damaged archive changed the install"
cp "$WORK/good.tar.gz" "$site/hissu-tools.tar.gz"
ok

# 3b. Signed by someone else.
ssh-keygen -q -t ed25519 -N '' -f "$WORK/other"
ssh-keygen -q -Y sign -f "$WORK/other" -n hissu-tools < "$site/hissu-tools.tar.gz" > "$site/hissu-tools.tar.gz.sig"
update && die "installed with a stranger's signature"
oneline && die "installer took a stranger's signature"
[ "$(installed)" = "$first" ] || die "stranger's release changed the install"
ok

# 3c. A properly signed archive passed off as a different version.
build
feed 9.9.9
update && die "version in the feed was trusted"
ok

# 3d. The real one.
feed 9.0.0
update || die "update: $(cat "$WORK/update.log")"
[ "$(installed)" = 9.0.0 ] || die "version is $(installed)"
[ -f "$data/hissu-tools/core/brand-new.js" ] || die "new file missing from app"
[ -f "$data/gnome-shell/extensions/hissu-tools@hissu.me/core/brand-new.js" ] || die "new file missing from extension"
[ ! -e "$data/hissu-tools/.new" ] || die "staging folder left behind"
ok

# 4. Uninstall from the installed copy, without the source folder.
sh "$data/hissu-tools/packaging/uninstall.sh" >/dev/null || die "uninstall"
[ ! -e "$data/hissu-tools/app" ] || die "app left"
[ ! -e "$data/gnome-shell/extensions/hissu-tools@hissu.me" ] || die "extension left"
ok
echo "update: $passed checks passed"
