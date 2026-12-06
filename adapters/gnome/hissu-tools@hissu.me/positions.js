// Opens each app's window where it was last time.
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {fit, Positions} from './core/positions.js';

const SAVE_DELAY = 1500;

const keyOf = window => window.get_wm_class() || window.get_gtk_application_id() || '';
const usable = window => window.get_window_type() === Meta.WindowType.NORMAL && !window.is_skip_taskbar() &&
    !window.get_transient_for() && window.allows_resize();

export class WindowPositions {
    constructor(path, run) {
        this._positions = new Positions(path);
        this._run = run; // errors go to the safe mode guard
        this._watched = new Map(); // window -> signal ids
        this._waiting = new Map(); // window -> signal id, until it is shown
        this._timer = 0;
        this._created = global.display.connect('window-created', (_d, window) => this._wait(window));
        global.get_window_actors().forEach(actor => this._watch(actor.meta_window));
    }

    _windowsOf(key) {
        return global.get_window_actors().map(a => a.meta_window).filter(w => usable(w) && keyOf(w) === key);
    }

    // The app name is only known once the window is shown.
    _wait(window) {
        const id = window.connect('shown', () => {
            this._waiting.delete(window);
            window.disconnect(id);
            this._run(() => this._seen(window));
        });
        this._waiting.set(window, id);
    }

    _seen(window) {
        if (!usable(window))
            return;
        const key = keyOf(window);
        const saved = key && this._positions.get(key);
        // Only the first window of an app is placed; the next ones open where the desktop puts them.
        const first = !this._windowsOf(key).some(w => w !== window);
        this._watch(window);
        if (!saved || !first)
            return;
        const place = () => {
            const areas = Main.layoutManager.monitors.map(m => Main.layoutManager.getWorkAreaForMonitor(m.index));
            const rect = fit(saved, areas);
            if (!rect)
                return;
            window.move_resize_frame(true, rect.x, rect.y, rect.width, rect.height);
            if (saved.maximized)
                window.maximize();
        };
        // The window must be on screen before it can be moved.
        const actor = window.get_compositor_private();
        if (actor && !actor.mapped) {
            const id = actor.connect('notify::mapped', () => {
                actor.disconnect(id);
                this._run(place);
            });
        } else {
            place();
        }
    }

    _watch(window) {
        if (!usable(window) || this._watched.has(window))
            return;
        const ids = ['position-changed', 'size-changed'].map(name => window.connect(name, () => this._later(window)));
        ids.push(window.connect('unmanaging', () => {
            this._remember(window);
            this._unwatch(window);
        }));
        this._watched.set(window, ids);
    }

    _unwatch(window) {
        this._watched.get(window)?.forEach(id => window.disconnect(id));
        this._watched.delete(window);
    }

    _later(window) {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SAVE_DELAY, () => {
            this._timer = 0;
            this._run(() => {
                if (this._watched.has(window))
                    this._remember(window);
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    _remember(window) {
        const key = keyOf(window);
        if (!key)
            return;
        const maximized = window.is_maximized();
        // A maximised window keeps the size it had before, so it opens right when un-maximised.
        const r = maximized && this._positions.get(key) ? this._positions.get(key) : window.get_frame_rect();
        const rect = {x: r.x, y: r.y, width: r.width, height: r.height, maximized};
        if (this._positions.set(key, rect))
            this._positions.save();
    }

    destroy() {
        global.display.disconnect(this._created);
        this._waiting.forEach((id, window) => window.disconnect(id));
        this._waiting.clear();
        for (const window of [...this._watched.keys()])
            this._unwatch(window);
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
    }
}
