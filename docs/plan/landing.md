# Landing page (`tools.hissu.me`)

Job: in ten seconds, show what the tools do and get the install command copied.

## Signature element: the page behaves like your desktop
A drawn Linux window in the hero. Drag across it to snip; the snip drops into a
clipboard panel beside it, where you can pin or paste it into a note. Runs in the
browser; nothing is uploaded. Keyboard users get a "Take a snip" button.
This is the one bold thing. Everything else stays quiet.

## Layout (left aligned)
1. Floating bar: mark, Tools, Setup, Desktops, Changelog, theme, GitHub
2. Hero: "Clipboard, snipping and window tools for Linux" beside the snip demo
3. Four feature sections, text and picture alternating: clipboard, capture, windows, quick access
4. Files, system and sharing in one short row
5. Customising: tool switches with shortcuts
6. Setup in 3 steps, with updates underneath
7. Desktop tabs: GNOME, KDE Plasma, Cinnamon and Xfce
8. Privacy (two columns), questions, closing call, footer

The install command takes the hero buttons' place once `released` is true.

## Dynamic parts
- Version and download links from GitHub releases, with the last answer cached.
- `/changelog` built from `CHANGELOG.md`.
- The tool list and desktop table from one data file shared with the app.
- The visitor's distro is only guessed to order downloads; all stay visible.

## Look
| Name | Hex | Use |
| --- | --- | --- |
| Pine | `#0E5A4B` | brand, buttons |
| Marigold | `#FFB627` | the selection and highlights only |
| Light grey | `#F5F5F5` | light page |
| Dark grey | `#161616` | dark page |
| Ink | `#1C1C1C` | text |

Type: **Bricolage Grotesque** for headings and **Instrument Sans** for reading, the same pair as
LocalDrop, self-hosted. Light and dark.

## Review against the defaults
- A black terminal hero was rejected as the stock "Linux" look; the hero is a desktop to snip.
- Avoided Ubuntu orange (trademark tie) and the blue and violet that lead other sites.
- Marigold marks selections only, a family touch with hissu-web.
- The first build was called sloppy: one long tool list and a 16-row table. Replaced with
  feature sections and desktop tabs.
- Following unslop: one accent, hairline borders, one icon set, no glows or blobs, weights
  up to 650, plain headlines without full stops, nothing loops except the loading skeleton.

## Rules
- No invented testimonials, user counts or logo walls.
- Motion: a short entrance on load; each feature picture plays once when it comes into view; the
  setup line fills with the scroll. Nothing loops. Reduced motion shows everything finished.
- A skeleton only where something is loading (the demo script), never on a timer.
- Works at 360px: the panel goes under the window.
- Until 1.0 ships, the page says it is not built yet and hides the install command.

## Carried over from LocalDrop and EveryHandle
- A version pill in the hero linking to `/changelog`
- FAQ answers copied word for word into `index.html`, for no-JavaScript visitors and
  FAQPage structured data
- JSON-LD, full meta tags and a 1200×630 `og-image`
- `sitemap.xml`, `robots.txt`, `llms.txt`
- Self-hosted, preloaded fonts and a light/dark toggle
- Privacy and Terms pages; Privacy stays in step with `privacy.md`

## Still to do
Feature clips, version and downloads from GitHub releases, `install.sh`.
