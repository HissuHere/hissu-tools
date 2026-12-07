# Using Hissu Tools

All shortcuts can be changed or switched off on the **Tools** page.

| Tool | Shortcut | How it works |
| --- | --- | --- |
| Clipboard history | Super+V | Click an item, or choose it with the arrows and press Enter, to paste it |
| Paste as plain text | Super+Shift+V | Pastes the clipboard without formatting |
| Text snippets | Super+Shift+X | Choose a snippet to paste it; type to search |
| Emoji and symbols | Super+. | Type to search; click or Enter adds; Esc closes |
| Snip and mark up | Super+Shift+S | Take the shot, then press **Mark Up** on the notice |
| Screen recording | Super+Shift+R | Opens GNOME's recorder |
| Copy text from screen | Super+Shift+T | Drag a box over text; the text is copied |
| Colour picker | Super+Shift+C | Click a pixel; its colour code is copied |
| Snap layouts | Super+Z | Pick where the current window goes |
| Keep on top | Super+Ctrl+T | Press again to undo |
| Launcher and calculator | Alt+Space | Type an app name or a sum |
| Remember window positions | none | Off until you switch it on |
| Keep awake | none | A switch in Quick Settings; it turns off when the screen locks |

## Clipboard window
- Type to search. **Ctrl+P** pins the chosen item, **Delete** removes it.
- **Pinned** items stay at the top and never expire.
- **Pause** stops saving. **Clear all** keeps pinned items.
- Items that password managers mark as secret are not saved. Not every app marks them.
- Defaults: 100 items, 30 days. Change this on the **Clipboard** page.

## Emoji and symbols
While the window is open, the keyboard belongs to it, as in the Windows and GNOME pickers.
- **Type** to search.
- **Arrows and Enter** add the highlighted one. A click does the same.
- The window stays open, so you can add several.
- **Esc**, or a click outside, closes it. Then you are typing in your app again.

## Text snippets
Text you paste often, such as an address or a reply. Press **Super+Shift+X** (or open the
**Snippets** tab in the clipboard window), type to search, and press Enter. The snippet is
pasted where you were typing. It is not added to the clipboard history.
- Add, change and delete snippets on the **Snippets** page of the settings. Choose **Edit** in
  the snippets window to get there.
- `{date}` becomes today's date (2026-12-06) and `{time}` the time now (14:30).
- You can keep 200 snippets of up to 20,000 letters each.
- Snippets are picked from a list with Super+Shift+X.

## Launcher and calculator
Press **Alt+Space** and start typing.
- **An app name** lists the matching apps. Enter opens the first, or use the arrows.
- **A sum** shows the answer. Enter copies it. It understands `+ - * / ^ %`, brackets,
  `15%`, `10% of 50`, `5!`, `pi`, `e` and `sqrt`, `abs`, `round`, `floor`, `ceil`, `sin`,
  `cos`, `tan`, `ln`, `log`, `min`, `max`, `pow`. Angles are in radians.
- GNOME uses Alt+Space for the window menu. The welcome screen asks before taking it, and
  you can pick other keys on the **Tools** page.

## Remember window positions
Off until you switch it on, because it moves windows. When on, the first window of an app
opens where you left it last time, on a screen that still exists. A maximised window
opens maximised. Extra windows of the same app, dialogs and pop-ups are left alone.
The places are kept in `~/.local/share/hissu-tools/positions.json`.

## Copy text from screen
Press **Super+Shift+T** and drag a box over text in a picture, video or app. The text is
copied, ready to paste. **Esc** cancels.
- It needs Tesseract: `sudo apt install tesseract-ocr`. Then open the Hissu Tools settings,
  or log out and back in. Until then the tool is greyed out there.
- English only for now.
- A box packed with text can take ten seconds or more. It stops after a minute.
- Reading is not perfect. Check numbers and names before you rely on them.
- The reading happens on your computer. The picture of the box is deleted straight after.

## Mark-up window
Pen, arrow, box, highlight, text and blur (keys **1** to **6**). **Ctrl+Z** undoes, **Ctrl+C**
copies, **Ctrl+S** saves a copy. The original screenshot is not changed, so share the copy
when you have blurred something.

## Screenshots
On the **General** page, choose the folder snips are saved in and what they are called.
`{date}` and `{time}` are filled in, and a name that exists gets `(2)` added, so nothing is
overwritten. Leave it alone and GNOME's own folder and name are used. This changes snips only,
not the screen recorder.

## Shortcut style
On the **General** page, choose **Windows style** (the default) or **Mac style**, where the
Super key stands in for Command. **Custom** appears when you have changed keys yourself.
Choosing a style replaces the keys of the tools it covers. Keys the desktop already uses
are marked on the **Tools** page.

| Tool | Windows style | Mac style |
| --- | --- | --- |
| Clipboard history | Super+V | Super+Shift+V |
| Paste as plain text | Super+Shift+V | Super+Alt+Shift+V |
| Snip and mark up | Super+Shift+S | Super+Shift+4 |
| Screen recording | Super+Shift+R | Super+Shift+5 |
| Copy text from screen | Super+Shift+T | Super+Shift+T |
| Colour picker | Super+Shift+C | Super+Shift+C |
| Emoji and symbols | Super+. | Ctrl+Super+Space |
| Snap layouts | Super+Z | Ctrl+Super+F |
| Keep on top | Super+Ctrl+T | Super+Alt+T |
| Text snippets | Super+Shift+X | Super+Shift+X |
| Launcher and calculator | Alt+Space | Super+Space |

## Export and import
**General**, then **Backup**. Export writes your settings and snippets to one file. Import
reads such a file and, after you confirm, replaces your settings and snippets with it.
The clipboard history is never included. Only the settings that Hissu Tools knows are read,
and keys that do not look like shortcuts are ignored.

## Top bar icon
Opens the tools and settings. Closing the settings window stops nothing. Hide the icon on
the **General** page.

## Appearance
Glass, gradient, solid or plain GNOME; light or dark; six colour themes or two colours of
your own; corner roundness, see-through, animations and popup size.
