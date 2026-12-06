#!/bin/sh
# Run ONCE, by the maintainer. Makes the release signing key.
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
key="${1:-${HOME:?}/.config/hissu-tools-release/signing-key}"
[ ! -e "$key" ] || { echo "A key already exists at $key. Nothing was changed." >&2; exit 1; }
mkdir -p "$(dirname "$key")"
chmod 700 "$(dirname "$key")"
ssh-keygen -q -t ed25519 -N '' -C 'hissu-tools releases' -f "$key"
echo "releases namespaces=\"hissu-tools\" $(cut -d' ' -f1,2 "$key.pub")" >> "$src/packaging/allowed_signers"
cat <<DONE
Made $key
1. Commit packaging/allowed_signers (public, safe to share).
2. Add the PRIVATE key as the GitHub secret SIGNING_KEY:
     gh secret set SIGNING_KEY < "$key"
3. Back the private key up somewhere safe. Never commit it.
   If it is lost, people have to reinstall by hand to get updates again.
DONE
