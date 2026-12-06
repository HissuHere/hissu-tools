# Working on Hissu Tools

Linux desktop tools, one app, many modules. Status: planning. Read `docs/HANDOFF.md` first.
Plan lives in `docs/plan/`.

## House rules
- Commit straight to `main`; commit and push only when asked. No `Co-Authored-By` trailer.
- Ask before installing software. On the Windows PC, big installs go under `G:\dev`, not `C:`.
- Write user-facing text plainly: short sentences, no jargon.
- No unrequested extras. Check every UI change visually.
- Never commit secrets or signing keys.

## Map (folders are created as they are built)
| Area | Where |
| --- | --- |
| Shared core (settings, history, modules) | `core/` |
| Settings app and welcome screen | `app/` |
| Desktop adapters (GNOME extension, KDE, ...) | `adapters/` |
| Website | `site/` |
| Packages, installer, release workflow | `packaging/` |
| Logo and colours | `brand/` |

## Checking work
Build and test on Linux: the owner's Ubuntu laptop, or CI. The Windows PC can only run the
website. Say plainly what was not tested.

## Rules that must hold
- A module that crashes is switched off; the rest keep working.
- Clipboard history never leaves the computer unless the person shares an item.
- Features a desktop cannot support are hidden, not shown broken.

## Website
`node site/build.mjs` writes `site/dist` (no dependencies). `node site/serve.mjs` previews
it on port 5200. Content: `site/data.json` (tools, desktop table, FAQ, `released` flag),
`CHANGELOG.md`, `docs/plan/privacy.md`. Keep the desktop table in step with
`docs/plan/features.md`. The install command stays hidden until `released` is true.

Source: `site/build.mjs` (page markup), `site/src/style.css`, `site/src/main.js`,
`site/icons.json` (lucide). Design rules are in `docs/plan/landing.md`. Do not edit `dist`.
