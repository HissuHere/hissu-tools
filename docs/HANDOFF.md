# Handoff (6 December 2026)

Start here, then read `AGENTS.md` and `docs/plan/`. Earlier chats and agent memory stayed on
the Windows PC, so this file is the record.

## Where things stand
- **No app code yet.** Stage 1 in `docs/plan/roadmap.md` has not started.
- Plan, logo and a draft website are done. Nothing is deployed or released.
- Repository: `HissuHere/hissu-tools`, **private** for now. The owner will make it public later.
- Work has moved from a Windows PC to the owner's **Ubuntu laptop**. Its version, session
  type and installed tools are unknown.

## Do this next
1. Look at the laptop, changing nothing:
   `cat /etc/os-release; echo $XDG_SESSION_TYPE; gnome-shell --version; node -v; cargo -V; df -h ~; free -h`
2. Tell the owner what you found and what needs installing. **Ask before installing.**
3. Run the website (`node site/serve.mjs`) and ask if the owner wants more changes.
4. Check the name "Hissu Tools": package archives, GitHub, extensions.gnome.org, trademarks.
5. Start stage 1. Read what current docs say Wayland and GNOME allow, then build the smallest
   throwaway test for each, on the laptop:
   - notice a clipboard change while another app is focused (a GNOME extension may be needed)
   - a global shortcut
   - screen capture (try `xdg-desktop-portal`)

   Put them in `spikes/`. Write the results (what worked, desktop version, session type)
   in `docs/plan/architecture.md`, and confirm or change the proposed stack there.
   Stage 1 also includes the core and module system, after these three work.

This is the owner's daily machine. A broken GNOME extension can disrupt the session, so say
what a test touches and how to undo it before running it.

## What the owner asked for
- Open-source Linux tools with Windows-style comforts, very customisable, easiest setup.
- Name: **Hissu Tools**. All Linux desktops, not only Ubuntu.
- **One big first release** with everything; stages stay private.
- Website: clean, organised, scroll animation and movement, skeleton loaders, inspired by
  the LocalDrop site.
- Keep things simple. Explain in simple words.

## Decided on 6 December
- Logo: `brand/logo.svg`, white H in front of a **faded green** hammer and wrench. Used
  everywhere on the website. The yellow-tools version is in `brand/old/`.
- Website colours: **neutral grey** backgrounds and text. Buttons stay green, selection
  highlights stay yellow.

## Website
Floating bar, snip demo with skeleton, four feature sections with play-once pictures, tool
switches, setup steps, desktop tabs, privacy, questions, changelog, privacy and terms pages.

Checked on Windows:
- Before the logo and colour change: snip, pin, paste, desktop tabs by keyboard, step line,
  reduced motion, 360px width, light and dark (headless Edge).
- Over HTTP: pages, local links and files, fonts. `/changelog/` with a trailing slash gives
  404 locally; the live host is untested.
- After the change: top of the home page (light and dark with grey; dark only with the final
  logo). Other sections, other pages and the footer were not rechecked.
- Not checked: Firefox, Safari, Linux, a phone.

## Open items
- Feature clips, downloads from releases and `install.sh` wait for a real release.
- "Mac style" preset is promised but its shortcuts are not defined in `features.md`.
- Everything under "Verify before building" in the roadmap.
- `brand/favicon.svg` (H only) is no longer used by the website.
