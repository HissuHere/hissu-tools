# Landing page (`tools.hissu.me`)

Job: in ten seconds, show what the tools do and get the install command copied.

## Signature element: the page behaves like your desktop
A drawn Linux window in the hero. Drag across it to snip; the snip drops into a
clipboard panel beside it, where you can pin or paste it into a note. Runs in the
browser; nothing is uploaded. Keyboard users get a "Take a snip" button.
This is the one bold thing. Everything else stays quiet.

## Layout (left aligned)
1. Floating bar: mark, Tools, Setup, Docs, Changelog, theme, GitHub
2. Hero: headline beside the snip demo
3. "See it working": one tab per tool, with real screenshots that open larger
4. Looks: switch between real screenshots of the styles
5. Setup in 3 steps with commands to copy, then updates and removal
6. Shortcuts, documentation cards, what is ready and what is not
7. Privacy, questions, closing call, footer

Documentation pages are built from `docs/*.md`. The install command changes from "from
source" to the one-line installer once `released` is true.

## Content
- Only real screenshots, light and dark (`site/shots/make.sh`).
- Never show an unbuilt tool as working.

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
- Motion: a short entrance on load; some pictures slide in once; the setup line fills with the
  scroll. Nothing loops. Reduced motion shows everything finished.
- A skeleton only where something is loading (the demo script), never on a timer.
- Works at 360px: the panel goes under the window.
- Say plainly that it is an early version.

## Carried over from LocalDrop and EveryHandle
- A version pill in the hero linking to `/changelog`
- FAQ answers copied word for word into `index.html`, for no-JavaScript visitors and
  FAQPage structured data
- JSON-LD, full meta tags and a 1200×630 `og-image`
- `sitemap.xml`, `robots.txt`, `llms.txt`
- Self-hosted, preloaded fonts and a light/dark toggle
- Privacy and Terms pages; Privacy stays in step with `privacy.md`

## Still to do
Version and downloads from GitHub releases.
