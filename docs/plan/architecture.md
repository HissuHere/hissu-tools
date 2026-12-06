# Architecture

```
  Settings app and popups
            |
          Core  (settings, history, modules, shortcuts, safe mode)
            |
   Adapter per desktop:  GNOME | KDE | Cinnamon | Xfce
```

Proposed stack, to confirm in stage 1: Rust for the core, Tauri with React for the app
(as in LocalDrop), a small GJS extension for GNOME.

## Staying future-proof
- **Modules.** Each tool declares what it needs (clipboard, capture, shortcut, files).
- **Capability checks.** The adapter says what works; the rest is hidden.
- **Thin adapters.** Logic lives in the core, so a GNOME update breaks little.
- **Versioned settings.** Migrate forward, keep a backup, test the migration.
- **Safe mode.** A module that crashes twice is switched off and you are told.
- **Versioned adapter protocol.** An older extension keeps working until you log out.

## Main risk
GNOME on Wayland does not let ordinary apps watch the clipboard or grab shortcuts freely.
Stage 1 exists to prove this before anything else is built.
