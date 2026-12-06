<img src="brand/logo.svg" width="72" alt="Hissu Tools logo">

# Hissu Tools

Handy everyday tools for Linux: clipboard history, snipping, window layouts and more.
Free and open source.

> **The app is not built yet.** This repository holds the plan, the brand and a website. Nothing can be installed today.

## What it will do
| Group | Tools |
| --- | --- |
| Capture | Screenshot and annotate, blur, recording, GIF, copy text from screen, colour picker |
| Clipboard | History, search, pins, images, plain-text paste, snippets |
| Windows | Snap layouts, keep on top, remembered positions |
| Quick access | Launcher, calculator, emoji and symbols |
| Files | Press Space to preview, bulk rename, resize and convert images |
| System | Keep awake, key remapping |
| Sharing | Send to your phone with LocalDrop (optional) |

Every tool can be switched off. Every shortcut can be changed.

## Setup (planned)
```sh
curl -fsSL https://tools.hissu.me/install.sh | sh
```
Log out and back in once, then follow the welcome screen. A `.deb`, `.rpm` or AppImage
can be downloaded instead if you prefer not to run a script.

## Where it will run (planned)
GNOME, KDE Plasma, Cinnamon and Xfce, on Ubuntu, Fedora, Debian, Arch and relatives.

## Website
```sh
node site/serve.mjs
```
Then open http://localhost:5200. See [the handoff note](docs/HANDOFF.md) for current status.

## The plan
- [Roadmap](docs/plan/roadmap.md)
- [Features](docs/plan/features.md)
- [Architecture](docs/plan/architecture.md)
- [Setup and updates](docs/plan/setup-and-updates.md)
- [Privacy](docs/plan/privacy.md)
- [Landing page](docs/plan/landing.md)

## Help out
See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [CHANGELOG.md](CHANGELOG.md).

## Licence
GPL-3.0-or-later. Copyright (c) 2026 Hasnain Amer.

Hissu Tools is not affiliated with Canonical or Microsoft.
