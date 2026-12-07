# Install, update, remove

## What you need
- GNOME 50 (for example Ubuntu 26.04), on Wayland.
- `gjs`, libadwaita and libsoup. Ubuntu desktop normally has them. If something is missing:
  ```sh
  sudo apt install gjs gir1.2-adw-1 gir1.2-soup-3.0 openssh-client curl
  ```

- To copy text from the screen, also Tesseract (optional):
  ```sh
  sudo apt install tesseract-ocr
  ```

Updating from an earlier version does not add it; run the command yourself.

On other desktops and older GNOME versions the installer says so and changes nothing.

## Install
**One command:**
```sh
curl -fsSL https://github.com/HissuHere/hissu-tools/releases/latest/download/install.sh | sh
```
The script downloads the release, checks its signature and installs it. Prefer to read it
first? Download it, open it, then run `sh install.sh`.

**From the source code:**
```sh
git clone https://github.com/HissuHere/hissu-tools.git
cd hissu-tools
./packaging/install.sh
```

Then:
1. **Log out and back in.** GNOME only loads new extensions at login.
2. Open **Hissu Tools** from your apps.
3. On the welcome screen, tick the tools you want. If your desktop already uses a key (such
   as Super+V), you are asked before it is changed.

Everything goes into your home folder. No password is needed.

## Update
You are told when a new version is out. Open **Hissu Tools → General → Updates**, press
**Check**, then **Update**, then log out and back in. Settings and history are kept.

You can also run the install command again. Installed from source? `git pull && ./packaging/install.sh` works too.

## Remove
```sh
curl -fsSL https://github.com/HissuHere/hissu-tools/releases/latest/download/install.sh | sh -s -- uninstall
```
Add `--purge` at the end to delete your settings and clipboard history too. Shortcuts taken
from your desktop are given back. Log out and back in to finish.

The same thing without the internet: `~/.local/share/hissu-tools/packaging/uninstall.sh`.

## Where things are
| What | Folder |
| --- | --- |
| App | `~/.local/share/hissu-tools/` |
| GNOME extension | `~/.local/share/gnome-shell/extensions/hissu-tools@hissu.me/` |
| Settings and snippets | `~/.config/hissu-tools/` |
| Remembered window places | `~/.local/share/hissu-tools/positions.json` |
| Clipboard history | `~/.local/share/hissu-tools/history/` |

## Problems
| Problem | What to do |
| --- | --- |
| "The tools are not running yet" | Log out and back in. If it stays, run `gnome-extensions info hissu-tools@hissu.me`. |
| A shortcut does nothing | Open Hissu Tools. An orange shortcut is taken; click it. |
| Another clipboard extension is installed | Switch it off, or both save what you copy. |
| A tool was switched off by itself | It failed twice. Press **Try again** next to it, and please report it. |
| The desktop misbehaves | `gnome-extensions disable hissu-tools@hissu.me` |
| Where are the error messages? | `journalctl --user -b /usr/bin/gnome-shell \| grep -i hissu` |
