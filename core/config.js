// Settings, shared by the extension and the app.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {MODULES} from './modules.js';

export const VERSION = 1;
export const BUS_NAME = 'me.hissu.Tools.Shell';
export const BUS_PATH = '/me/hissu/Tools/Shell';

export const configDir = () => GLib.build_filenamev([GLib.get_user_config_dir(), 'hissu-tools']);
export const dataDir = () => GLib.build_filenamev([GLib.get_user_data_dir(), 'hissu-tools']);
export const settingsPath = () => GLib.build_filenamev([configDir(), 'settings.json']);

export function defaults() {
    return {
        version: VERSION,
        setupDone: false,
        modules: Object.fromEntries(MODULES.map(m => [m.id, !m.offByDefault])),
        shortcuts: Object.fromEntries(MODULES.filter(m => m.shortcut).map(m => [m.id, m.shortcut])),
        clipboard: {maxItems: 100, maxDays: 30, paused: false},
        screenshots: {folder: '', name: 'Screenshot {date} {time}'},
        popupPosition: 'pointer',
        trayIcon: true,
        checkUpdates: true,
        appearance: {
            style: 'glass', mode: 'system', theme: 'ocean', color1: '#0078d4', color2: '#7b5cff',
            radius: 18, seeThrough: 20, motion: 'lively', size: 'comfortable',
        },
    };
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// Keep known keys with the right type; fill the rest from the defaults.
function merge(base, saved) {
    if (!isObject(saved))
        return base;
    for (const [key, value] of Object.entries(base)) {
        if (isObject(value))
            base[key] = merge(value, saved[key]);
        else if (typeof saved[key] === typeof value)
            base[key] = saved[key];
    }
    return base;
}

export function readText(path) {
    try {
        const [, bytes] = GLib.file_get_contents(path);
        return new TextDecoder().decode(bytes);
    } catch (e) {
        if (e.matches?.(GLib.FileError, GLib.FileError.NOENT))
            return null;
        throw e;
    }
}

// Atomic write, readable only by this user.
export function writePrivate(path, text) {
    GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
    Gio.File.new_for_path(path).replace_contents(new TextEncoder().encode(text), null, false,
        Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION, null);
}

export function readJson(path, fallback) {
    const text = readText(path);
    if (text === null)
        return fallback;
    try {
        return JSON.parse(text);
    } catch {
        writePrivate(`${path}.bak`, text); // keep the damaged file
        return fallback;
    }
}

export const writeJson = (path, data) => writePrivate(path, JSON.stringify(data, null, 2));

// Settings from any saved object: known keys only, numbers kept in range.
export const normalize = saved => limit(merge(defaults(), saved));

export function load(path = settingsPath()) {
    const saved = readJson(path, null);
    if (isObject(saved) && saved.version !== VERSION)
        writeJson(`${path}.v${saved.version}.bak`, saved);
    return normalize(saved);
}

// A hand-edited number must not wipe the history or break a window.
function limit(settings) {
    const within = (value, low, high) => Math.round(Math.max(low, Math.min(value, high)));
    const {clipboard, appearance} = settings;
    clipboard.maxItems = within(clipboard.maxItems, 10, 1000);
    clipboard.maxDays = within(clipboard.maxDays, 0, 365);
    appearance.radius = within(appearance.radius, 0, 28);
    appearance.seeThrough = within(appearance.seeThrough, 0, 60);
    return settings;
}

export const save = (settings, path = settingsPath()) => writeJson(path, settings);

// Change settings from the latest copy on disk, so two writers do not undo each other.
export function update(change, path = settingsPath()) {
    const settings = load(path);
    change(settings);
    save(settings, path);
    return settings;
}

// Calls back when the settings file changes. Returns a function that stops watching.
export function watch(callback) {
    GLib.mkdir_with_parents(configDir(), 0o700);
    const monitor = Gio.File.new_for_path(settingsPath())
        .monitor_file(Gio.FileMonitorFlags.WATCH_MOVES, null);
    let timer = 0;
    monitor.connect('changed', () => {
        if (timer)
            GLib.source_remove(timer);
        timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            timer = 0;
            callback();
            return GLib.SOURCE_REMOVE;
        });
    });
    return () => {
        if (timer)
            GLib.source_remove(timer);
        timer = 0;
        monitor.cancel();
    };
}
