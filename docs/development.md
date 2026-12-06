# Development

## Where things stand (December 2026)
Version 0.1.0 is written and passes its tests in a headless GNOME 50. It is not released.
**Development is not finished.**

Next, in order:
1. Linux: use it on a real desktop and fix what shows up (see "Not yet checked" below).
2. Make the signing key and publish the first release ([updates](updates.md)).
3. Build the tools still missing in [features](plan/features.md): GIF, copy text from the
   screen, file tools, key remapping, send to phone, add-ons.
4. KDE, Cinnamon and Xfce.

Anywhere, including Windows: the website (`node site/serve.mjs`) and docs. The app cannot be
run or tested on Windows, so app changes made there are untested until checked on Linux.

## Layout
| Folder | What |
| --- | --- |
| `core/` | Settings, history, safe mode, looks, updates, icons. Shared |
| `app/` | Settings app, welcome screen, mark-up editor (GTK4, libadwaita) |
| `adapters/gnome/` | GNOME Shell extension: popups, shortcuts, top bar icon |
| `packaging/` | Installer, uninstaller, release and key scripts |
| `tests/` | Unit, update and headless desktop tests |
| `site/` | Website |

Plain GJS, no build step. See [architecture](plan/architecture.md).

## Tests
```sh
tests/run.sh          # everything
tests/run.sh unit     # unit and update tests only
KEEP=shots tests/run.sh               # keep screenshots
SCHEME=prefer-dark tests/run.sh       # dark style
```
They run in temporary folders and a private headless GNOME Shell. Your desktop is not touched.
CI runs the unit and update tests; run the full set on a GNOME 50 machine.

Look at the screenshots after any change to how things look.

The website's screenshots are retaken with `site/shots/make.sh`.

## Trying a change on your desktop
Run `./packaging/install.sh`, then log out and back in. GNOME keeps the old extension code
until you do.

## Things that bite
- GNOME Shell has no `URL` object.
- GNOME accepts a shortcut grab for a key it already uses, then runs its own action.
- A texture put on the clipboard from GJS offers no format; use PNG bytes.
- Setting `css_classes` on a window removes GTK's own classes.
- In headless tests, create the virtual keyboard and pointer before apps start.

## Adding a tool
Add it to `core/modules.js`, handle it in `extension.js`, add a line icon pair in `core/icons/`,
a test in `tests/`, and a line in `CHANGELOG.md`.

## Not yet checked
Several monitors, display scaling, right-to-left layout, screen readers, full disk, very large
pictures, pasting into terminals and X11 apps, screen recording, long daily use.
