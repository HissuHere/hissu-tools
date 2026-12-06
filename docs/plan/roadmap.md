# Roadmap

One public release, **1.0, with everything**. The stages below are private.

| Stage | Work | Done when |
| --- | --- | --- |
| 1 | Prove the Wayland parts, then core and module system | Clipboard watching, a global shortcut and screen capture work on GNOME |
| 2 | Clipboard and capture tools | Daily use for a week without data loss. **Private beta starts** |
| 3 | Window tools, launcher, emoji panel | Each works or is hidden on GNOME |
| 4 | File tools, system tools, LocalDrop sharing | Same |
| 5 | Settings, presets, themes, welcome screen, add-on support | A new person can set up without help |
| 6 | Installer, updates, website, changelog | Install, update and uninstall are clean |
| 7 | KDE, Cinnamon, Xfce and their packages | Feature table is true for each |
| 8 | Testing and beta | No known data loss or crash loops. Launch 1.0 |

**If it drags:** launch with GNOME and KDE. Every feature stays; Cinnamon and Xfce follow.

## Verify before building
These come from general knowledge and a few web searches, not from testing.
- What Wayland allows for clipboard watching, global shortcuts and screen capture, per desktop.
- Which `xdg-desktop-portal` interfaces each target version really ships.
- Target versions (start from Ubuntu 26.04 LTS).
- Which default shortcuts clash with each desktop's own.
- What MagicToys, Linux PowerToys and clipboard extensions already do well and badly.
- The name: package archives, GitHub, extensions.gnome.org and trademarks.
- How a LocalDrop hand-off would work; it may need a change in LocalDrop.
