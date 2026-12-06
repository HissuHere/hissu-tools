# Setup, updates and releases

## Setup
1. `curl -fsSL https://tools.hissu.me/install.sh | sh` (reuses LocalDrop's method:
   `.deb`, `.rpm` or AppImage by system; AUR for Arch).
2. Enter your password.
3. Log out and back in once (needed for the GNOME extension).
4. Welcome screen: pick a preset, tick your tools.

Uninstalling restores the shortcuts you had before.

## Updates
- Signed apt and rpm repositories, so the system's updater handles it.
- AppImage updates itself and checks the signature.
- A What's new screen after updating; it says when a log out is needed.

## Releases
The source is public, so builds and releases live in `HissuHere/hissu-tools` itself
(LocalDrop needs a second repo only because its source is private).
A version tag builds, tests, signs and publishes. A release counts as done only when
every file is attached and the repositories serve it.

## One changelog
`CHANGELOG.md` feeds the app, the website and the GitHub release notes.
