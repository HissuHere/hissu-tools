# Landing page (`tools.hissu.me`)

Job: in ten seconds, show what the tools do and get the install command copied.

## Signature element: the page behaves like your screen
Two things, both about snipping.
- The hero demo plays a short story once when it comes into view: a pointer drags out a snip
  (key caps show Super Shift S), the screen flashes, "Screenshot copied" appears, then Super V
  opens the clipboard, the pointer pins the snip and pastes it. Any touch of the demo stops the
  story and it is yours: drag over the note, or press "Take a snip". Runs in the browser;
  nothing is uploaded.
- The sweep: scrolling drags a screenshot selection (marigold dashes, handles and a size
  readout) out from the headline, and what it covers turns pine. The hero text is drawn twice,
  on paper and on pine; the demo once, above both. Only on wide, tall screens with motion
  allowed. Elsewhere the page is plain.
Everything else stays quiet. Only built tools are shown working.

## Layout (left aligned)
1. Floating bar: mark, Tools, Setup, Docs, Changelog, theme, GitHub
2. Hero: headline beside the snip demo
3. "See it working": one tab per tool, with real screenshots that open larger
4. Looks: switch between real screenshots of the styles
5. Setup in 3 steps with commands to copy, then updates and removal
6. Shortcuts, documentation cards, what you get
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
| Light grey | `#F3F5F5` | light page, cool tint |
| Dark grey | `#0E1214` | dark page, cool tint |
| Ink | `#12171A` | text |

Type: **Bricolage Grotesque** for headings and **Instrument Sans** for reading, the same pair as
LocalDrop, self-hosted. Light and dark.

The top of the page, the pine colour sweep and the closing band follow LocalDrop's site (own code, nothing copied).

## Review against the defaults
- A black terminal hero was rejected as the stock "Linux" look; the hero is a desktop to snip.
- Dark theme was a flat `#161616` with a mint accent, which read as generic. Now cool-tinted greys, and the accent in dark is a pale grey-green, not mint.
- The site opens light, as LocalDrop does. The choice is remembered.
- Avoided Ubuntu orange (trademark tie) and the blue and violet that lead other sites.
- Marigold marks selections only, a family touch with hissu-web.
- The first build was called sloppy: one long tool list and a 16-row table. Replaced with
  feature sections and desktop tabs.
- A soft pine glow and a dot grid sit behind the top, as on LocalDrop. Nothing else glows.
- Following unslop: one accent, hairline borders, one icon set, no glows or blobs, weights
  up to 650, plain headlines without full stops, nothing loops except the loading skeleton.

## Rules
- No invented testimonials, user counts or logo walls.
- Motion: the hero story plays once, the sweep follows the scroll, screenshots slide in when a
  tab is picked and tilt a little toward the mouse, key caps press once when the shortcuts come
  into view, the setup line fills with the scroll, and the closing selection draws itself once.
  Nothing loops. No fade-up on every section. Reduced motion shows everything finished: the
  story's end state appears at once, there is no sweep, no tilt.
- A skeleton only where something is loading (the demo script), never on a timer.
- Works at 360px: the panel goes under the window.
- No "early", "untested" or "planned" labels on the page. Show only what is built, and say nothing about the rest.
- Never animate a tool that is not built (launcher, calculator, text from the screen, GIF, snippets, file tools, key remapping, send to phone).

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
