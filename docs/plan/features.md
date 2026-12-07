# Features in 1.0

Targets, not promises. "Built in" means the desktop already does much of it, so we
integrate or stay out of the way. Every cell needs checking in stage 1.

| Tool | GNOME | KDE | Cinnamon / Xfce | Default shortcut (Windows style) |
| --- | --- | --- | --- | --- |
| Clipboard history, pins, search, images | Extension | Built in, extend | App | Super+V |
| Paste as plain text | Yes | Yes | Yes | Super+Shift+V |
| Text snippets | Built (pick from a list) | To prove | Likely | Super+Shift+X |
| Snip, annotate, blur | Yes | Built in, extend | Yes | Super+Shift+S |
| Screen recording, GIF | Yes | Yes | Yes | Super+Shift+R |
| Copy text from screen (OCR) | Yes | Yes | Yes | Super+Shift+T |
| Colour picker | Yes | Yes | Yes | Super+Shift+C |
| Emoji and symbols | Yes | Built in | Yes | Super+. |
| Snap layouts | Extension | Built in, extend | To prove | Super+Z |
| Keep on top, remember positions | Built | Built in | To prove | Super+Ctrl+T |
| Launcher and calculator | Built | Built in | Yes | Alt+Space |
| Space to preview a file | Sushi exists, integrate | To prove | To prove | Space |
| Bulk rename, resize, convert | Right-click menu | Right-click menu | Right-click menu | none |
| Keep awake | Yes | Yes | Yes | none |
| Key remapping | Needs a system service | Needs a system service | Needs a system service | none |
| Send to phone (LocalDrop) | Yes | Yes | Yes | none |

Some of these shortcuts may already belong to the desktop (Super+V and Alt+Space are likely
cases). The Windows preset asks before it replaces a desktop default.

## Built so far (GNOME 50 only)
Built and tested in a headless GNOME: clipboard history, paste as plain text, snip and mark
up, copy text from screen (English, needs Tesseract), colour picker, emoji and symbols, snap layouts, keep on top, keep awake, a top bar
icon with a menu, text snippets, launcher and calculator, remember window positions, Windows and
Mac shortcut styles, screenshot folder and names, and export and import.
Built but not tested: screen recording (opens GNOME's own recorder).

Not built: GIF, file preview, bulk file tools, key remapping, send to
phone. Snippets are picked from a list; typing a short word that grows into a snippet is not
built, because the shell cannot watch typing safely. The launcher finds apps and does sums;
it does not search files.

## Customising
- On/off switch per tool
- Rebindable shortcuts with clash warnings
- Built: Windows style and Mac style presets; Custom shows when keys are your own
- Built: glass, gradient, solid or match-GNOME style; light or dark; six colour themes or two
  colours of your own; corner roundness; see-through amount; animations; popup size and position

Still planned from the list below: add-ons.
- Built: screenshot folder and file names; export and import settings
- Add-ons from others, with a clear list of what each can access
