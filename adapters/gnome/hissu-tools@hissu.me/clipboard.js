// Watches the clipboard, writes to it and pastes.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';

import {isSecret} from './core/history.js';

const CLIP = St.ClipboardType.CLIPBOARD;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'];
const isText = m => m.startsWith('text/plain') || m === 'UTF8_STRING' || m === 'STRING';
const TERMINALS = /terminal|ptyxis|kgx|console|konsole|kitty|alacritty|foot|wezterm|tilix|terminator|ghostty/i;
const MODIFIERS = Clutter.ModifierType.SHIFT_MASK | Clutter.ModifierType.CONTROL_MASK |
    Clutter.ModifierType.MOD1_MASK | Clutter.ModifierType.MOD4_MASK;

export class Clipboard {
    // handlers: wants() -> bool, text(string), image(bytes, mime), run(fn)
    constructor(handlers) {
        this._handlers = handlers;
        this._clipboard = St.Clipboard.get_default();
        this._timers = new Map();
        this._selection = global.display.get_selection();
        this._ownerId = this._selection.connect('owner-changed', (_selection, type) => {
            if (type === Meta.SelectionType.SELECTION_CLIPBOARD)
                this._later('read', 80, () => handlers.run(() => this._read()));
        });
    }

    _cancel(name) {
        if (this._timers.has(name))
            GLib.source_remove(this._timers.get(name));
        this._timers.delete(name);
    }

    _later(name, ms, fn) {
        this._cancel(name);
        this._timers.set(name, GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            this._timers.delete(name);
            fn();
            return GLib.SOURCE_REMOVE;
        }));
    }

    _read() {
        if (!this._handlers.wants())
            return;
        const mimes = this._clipboard.get_mimetypes(CLIP) ?? [];
        if (!mimes.length || isSecret(mimes))
            return;
        const {run, text, image} = this._handlers;
        if (mimes.some(isText)) {
            this._clipboard.get_text(CLIP, (_c, value) => {
                if (this._destroyed || !value || value === this._unrecorded)
                    return;
                this._unrecorded = null;
                run(() => text(value));
            });
            return;
        }
        const mime = IMAGE_TYPES.find(m => mimes.includes(m));
        if (mime) {
            this._clipboard.get_content(CLIP, mime, (_c, bytes) => {
                if (!this._destroyed && bytes?.get_size())
                    run(() => image(bytes, mime));
            });
        }
    }

    // record: false keeps emoji and symbols out of the history.
    setText(text, {record = true} = {}) {
        this._unrecorded = record ? null : text;
        this._clipboard.set_text(CLIP, text);
    }

    setImage(bytes, mime) {
        this._clipboard.set_content(CLIP, mime, bytes);
    }

    getText(callback) {
        this._clipboard.get_text(CLIP, (_c, value) => {
            if (!this._destroyed)
                callback(value);
        });
    }

    // Press Ctrl+V in the focused window, once the shortcut keys are let go.
    // before is called just before pressing; done once the keys have reached the app,
    // or if nothing could be pasted.
    paste(tries = 0, done = null, before = null) {
        // A newer paste replaces an older one, so the older one must not report it is done.
        this._cancel('pasted');
        this._later('paste', tries ? 30 : 120, () => {
            const [, , mods] = global.get_pointer();
            if (mods & MODIFIERS) {
                if (tries < 60)
                    this.paste(tries + 1, done, before);
                else
                    done?.();
                return;
            }
            before?.();
            const window = global.display.focus_window;
            if (window)
                this._handlers.run(() => this._press(TERMINALS.test(window.get_wm_class() ?? '')));
            if (done)
                this._later('pasted', 150, done);
        });
    }

    _press(terminal) {
        this._keyboard ??= Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const keys = [Clutter.KEY_Control_L, ...(terminal ? [Clutter.KEY_Shift_L] : []), Clutter.KEY_v];
        const send = (key, state) =>
            this._keyboard.notify_keyval(GLib.get_monotonic_time(), key, state);
        keys.forEach(k => send(k, Clutter.KeyState.PRESSED));
        keys.reverse().forEach(k => send(k, Clutter.KeyState.RELEASED));
    }

    destroy() {
        this._destroyed = true;
        this._selection.disconnect(this._ownerId);
        this._timers.forEach(id => GLib.source_remove(id));
        this._timers.clear();
        this._keyboard = null;
    }
}
