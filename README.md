<img src="brand/logo.svg" width="72" alt="Hissu Tools logo">

# Hissu Tools

Windows-style comforts for Linux: clipboard history, snipping, snap layouts, emoji and more.
Free and open source.

> Runs on GNOME 50 (Ubuntu 26.04). Please report anything that looks wrong.

![The settings window](docs/images/tools.png)

## Install
One line, no password:
```sh
curl -fsSL https://github.com/HissuHere/hissu-tools/releases/latest/download/install.sh | sh
```
**Log out and back in**, then open **Hissu Tools**.

From the source code instead:
```sh
git clone https://github.com/HissuHere/hissu-tools.git
cd hissu-tools
./packaging/install.sh
```
Remove it with `curl -fsSL https://github.com/HissuHere/hissu-tools/releases/latest/download/install.sh | sh -s -- uninstall`.
More, including updates and problems: [Install guide](docs/install.md).

## What you get
| Tool | Shortcut |
| --- | --- |
| Clipboard history with search, pins and pictures | Super+V |
| Paste as plain text | Super+Shift+V |
| Text snippets | Super+Shift+X |
| Emoji and symbols | Super+. |
| Snip, then draw, highlight or blur | Super+Shift+S |
| Copy text from the screen (needs Tesseract) | Super+Shift+T |
| Colour picker | Super+Shift+C |
| Snap layouts | Super+Z |
| Keep a window on top | Super+Ctrl+T |
| Launcher and calculator | Alt+Space |
| Remember window positions (off until you switch it on) | none |
| Keep awake, top bar icon, signed updates | none |

Screen recording (Super+Shift+R) opens GNOME's recorder.

Every tool can be switched off and every shortcut changed. Choose glass, gradient or solid
looks, colours, corners and animations. Pick Windows or Mac style shortcuts, set where
snips are saved, and export or import your settings.

![The appearance page](docs/images/appearance.png)

## Roadmap
GIF, file preview and bulk file tools, key remapping, send to phone,
add-ons, and KDE, Cinnamon and Xfce. See [features](docs/plan/features.md).

## Privacy
No accounts and no tracking. Clipboard history stays on your computer. The only network use
is the update check, which you can switch off. [Details](docs/plan/privacy.md).

## Docs
- [Install, update, remove](docs/install.md)
- [Using the tools](docs/usage.md)
- [Updates and releases](docs/updates.md)
- [Development](docs/development.md)
- [Roadmap](docs/plan/roadmap.md)

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Third-party material](NOTICE.md)

## Licence
GPL-3.0-or-later. Copyright (c) 2026 Hasnain Amer.

Hissu Tools is not affiliated with Canonical or Microsoft.
