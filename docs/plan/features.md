# Features in 1.0

Targets, not promises. "Built in" means the desktop already does much of it, so we
integrate or stay out of the way. Every cell needs checking in stage 1.

| Tool | GNOME | KDE | Cinnamon / Xfce | Default shortcut (Windows style) |
| --- | --- | --- | --- | --- |
| Clipboard history, pins, search, images | Extension | Built in, extend | App | Super+V |
| Paste as plain text | Yes | Yes | Yes | Super+Shift+V |
| Text snippets | To prove | To prove | Likely | typed keyword |
| Snip, annotate, blur | Yes | Built in, extend | Yes | Super+Shift+S |
| Screen recording, GIF | Yes | Yes | Yes | Super+Shift+R |
| Copy text from screen (OCR) | Yes | Yes | Yes | Super+Shift+T |
| Colour picker | Yes | Yes | Yes | Super+Shift+C |
| Emoji and symbols | Yes | Built in | Yes | Super+. |
| Snap layouts | Extension | Built in, extend | To prove | Super+Z |
| Keep on top, remember positions | Extension | Built in | To prove | Super+Ctrl+T |
| Launcher and calculator | Yes | Built in | Yes | Alt+Space |
| Space to preview a file | Sushi exists, integrate | To prove | To prove | Space |
| Bulk rename, resize, convert | Right-click menu | Right-click menu | Right-click menu | none |
| Keep awake | Yes | Yes | Yes | none |
| Key remapping | Needs a system service | Needs a system service | Needs a system service | none |
| Send to phone (LocalDrop) | Yes | Yes | Yes | none |

Some of these shortcuts may already belong to the desktop (Super+V and Alt+Space are likely
cases). The Windows preset asks before it replaces a desktop default.

## Built so far (GNOME 50 only)
Built and tested in a headless GNOME: clipboard history, paste as plain text, snip and mark
up, colour picker, emoji and symbols, snap layouts, keep on top, keep awake, and a top bar
icon with a menu.
Built but not tested: screen recording (opens GNOME's own recorder).

Not built: text snippets, GIF, copy text from screen, remember positions, launcher and
calculator, file preview, bulk file tools, key remapping, send to phone.

## Customising
- On/off switch per tool
- Rebindable shortcuts with clash warnings
- Presets: Windows style, Mac style, Custom
- Built: glass, gradient, solid or match-GNOME style; light or dark; six colour themes or two
  colours of your own; corner roundness; see-through amount; animations; popup size and position

Still planned from the list below: Mac and Custom presets, screenshot folder and names,
export and import, add-ons.
- Screenshot folder and file names; history length
- Export and import settings
- Add-ons from others, with a clear list of what each can access
