# Working on Hissu Tools

Linux desktop tools, one app, many modules. Status: early development, GNOME 50 only. Read `docs/development.md` first.
Plan lives in `docs/plan/`.

## House rules
- Commit straight to `main`; commit and push only when asked. No `Co-Authored-By` trailer.
- Ask before installing software.
- Write user-facing text plainly: short sentences, no jargon.
- No unrequested extras. Check every UI change visually.
- Never commit secrets or signing keys.

## Map
| Area | Where |
| --- | --- |
| Shared core (settings, history, modules, looks, icons) | `core/` |
| Tests | `tests/` |
| Settings app and welcome screen | `app/` |
| Desktop adapters (GNOME extension; KDE later) | `adapters/` |
| Website | `site/` |
| Installer, uninstaller, release scripts | `packaging/` |
| Logo and colours | `brand/` |

## Checking work
Build and test on Linux (GNOME 50). Say plainly what was not tested.

`tests/run.sh` installs into a temporary folder and drives a headless GNOME Shell
(`tests/run.sh unit` for unit and update tests). `KEEP=dir` saves screenshots; `SCHEME=prefer-dark`
changes the style. Look at the screenshots after any UI change.

- The code is plain GJS. GNOME Shell has no `URL` object.
- In tests, create the virtual keyboard and pointer before apps start.
- Do not set `css_classes` on a window; it removes GTK's own.

## Rules that must hold
- A module that crashes is switched off; the rest keep working.
- Clipboard history never leaves the computer unless the person shares an item.
- Features a desktop cannot support are hidden, not shown broken.

## Website
`node site/build.mjs` writes `site/dist` (no dependencies). `node site/serve.mjs` previews
it on port 5200. Content: `site/data.json` (tool tour, shortcuts, what you get, FAQ,
`released` flag), `docs/*.md` (documentation pages), `CHANGELOG.md`, `docs/plan/privacy.md`.
Keep what the site says works in step with `docs/plan/features.md`: list nothing unbuilt as
working. The site shows the one-line `curl` install and remove commands. They only work once the
repo is public and a signed release is published.

Screenshots in `site/public/shots` are real; retake them with `site/shots/make.sh` after a UI
change and look at them for anything personal.

Source: `site/build.mjs` (page markup), `site/src/style.css`, `site/src/main.js`,
`site/icons.json` (lucide). Design rules are in `docs/plan/landing.md`. Do not edit `dist`.
