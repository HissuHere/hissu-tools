// Talks to the GNOME extension.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {BUS_NAME, BUS_PATH} from '../core/config.js';

export function call(method, args = null) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(BUS_NAME, BUS_PATH, BUS_NAME, method, args, null,
            Gio.DBusCallFlags.NO_AUTO_START, 3000, null, (bus, result) => {
                try {
                    resolve(bus.call_finish(result).recursiveUnpack());
                } catch (e) {
                    reject(e);
                }
            });
    });
}

// null when the extension is not running.
export async function status() {
    try {
        const [json] = await call('GetStatus');
        return JSON.parse(json);
    } catch {
        return null;
    }
}

export const string = value => new GLib.Variant('(s)', [value]);
export const boolean = value => new GLib.Variant('(b)', [value]);

export function watchRunning(callback) {
    return Gio.bus_watch_name(Gio.BusType.SESSION, BUS_NAME, Gio.BusNameWatcherFlags.NONE,
        () => callback(), () => callback());
}
