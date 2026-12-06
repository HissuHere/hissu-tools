# Architecture

```
  Settings app (GTK4 + libadwaita)        GNOME extension (popups, shortcuts)
            |            \________ D-Bus ________/        |
            |                                             |
            +--------- core/ (settings, history, safe mode, looks)
                 settings.json on disk, watched by both
```

## Stack (decided in stage 1, 6 December 2026)
JavaScript on GJS everywhere: GTK4 and libadwaita for the app, a GNOME Shell extension for
the desktop parts, one shared `core/` folder. This replaces the Rust and Tauri proposal.

- Ubuntu 26.04 already ships everything it needs. No build step and no extra packages.
- Windows and popups are native GTK and GNOME Shell, not a web view.
- KDE would need its own adapter either way. `core/` uses only GLib and Gio, apart from
  `core/clash.js`, which reads GNOME's settings.

## What was proven on GNOME 50.1, Wayland
Tested in a headless GNOME Shell with simulated keys (`tests/run.sh`), not yet on a real screen.

| Need | Result |
| --- | --- |
| Notice copies while another app is focused | Works from an extension (`Meta.Selection`) |
| Global shortcuts | Work with `global.display.grab_accelerator` |
| Clashing shortcuts | GNOME accepts the grab and then runs its own action, so we check its settings and other extensions first |
| Screenshot | GNOME's own screenshot tool; the extension hears `screenshot-taken` |
| Paste into the focused app | A virtual keyboard sends Ctrl+V |
| Blur behind popups | `Shell.BlurEffect`; it is square, so it sits just inside the round corners |
| Popup backgrounds | An SVG drawn per size (two soft pools of colour); CSS gradients in the shell allow only two flat stops |
| Screen recording | Not testable: the headless shell has no screencast service |

No `xdg-desktop-portal` was needed.

## Updates
`core/update.js` downloads the newest GitHub release, checks its signature and runs its
installer. See [updates](../updates.md).

## How it stays safe
- **Modules.** Each tool has an entry in `core/modules.js` and its own switch.
- **Safe mode.** A tool that fails twice is switched off and you are told.
- **One writer.** Only the extension writes clipboard history.
- **Private files.** History and settings are readable only by your user.
- **Settings.** Versioned; damaged or older files are backed up.

## Not built yet
Capability checks beyond screen recording, a versioned app to extension protocol, add-ons.
