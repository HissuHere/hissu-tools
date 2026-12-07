// Desktop shortcuts that may already use a key, and how to give them back.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {configDir, readJson, writeJson} from './config.js';

const SCHEMAS = [
    'org.gnome.shell.keybindings',
    'org.gnome.desktop.wm.keybindings',
    'org.gnome.mutter.keybindings',
    'org.gnome.mutter.wayland.keybindings',
    'org.gnome.settings-daemon.plugins.media-keys',
    'org.freedesktop.ibus.panel.emoji',
];
const backupPath = () => GLib.build_filenamev([configDir(), 'replaced.json']);

function open(schema) {
    return Gio.SettingsSchemaSource.get_default().lookup(schema, true)
        ? new Gio.Settings({schema_id: schema}) : null;
}

// "<Shift><Super>V" and "<Super><Shift>v" are the same key.
export function normalize(accelerator) {
    const mods = [...accelerator.matchAll(/<([^>]+)>/g)]
        .map(m => m[1].toLowerCase().replace(/^(ctrl|primary)$/, 'control').replace(/^mod4$/, 'super'));
    const key = accelerator.replace(/<[^>]+>/g, '').toLowerCase();
    return `${mods.sort().join('+')}+${key}`;
}

// Every key the desktop uses: key -> [{schema, key, value}]. Reading them all takes a while,
// so make this once and pass it on when checking several shortcuts.
export function usedKeys() {
    const used = new Map();
    for (const schema of SCHEMAS) {
        const settings = open(schema);
        for (const key of settings?.settings_schema.list_keys() ?? []) {
            const value = settings.get_value(key);
            if (value.get_type_string() !== 'as')
                continue;
            const list = value.deepUnpack();
            for (const wanted of new Set(list.filter(a => a).map(normalize))) {
                if (!used.has(wanted))
                    used.set(wanted, []);
                used.get(wanted).push({schema, key, value: list});
            }
        }
    }
    return used;
}

// Every desktop setting that uses this key: [{schema, key, value}]
export const findClashes = (accelerator, used = usedKeys()) => used.get(normalize(accelerator)) ?? [];

// The clashes that stop a tool from using its key. GNOME's own screenshot key already
// does what our snip key does, so that one is left to the desktop.
export function blocking(id, accelerator, used) {
    return findClashes(accelerator, used).filter(c => !(id === 'snip' && c.key === 'show-screenshot-ui'));
}

// Take the key away from the desktop, remembering what it had.
export function replace(accelerator, clashes = findClashes(accelerator)) {
    const backup = readJson(backupPath(), []);
    const wanted = normalize(accelerator);
    for (const {schema, key, value} of clashes) {
        if (!backup.some(b => b.schema === schema && b.key === key)) {
            const settings = open(schema);
            const user = settings.get_user_value(key);
            backup.push({schema, key, value: user ? user.deepUnpack() : null});
        }
        writeJson(backupPath(), backup);
        open(schema).set_strv(key, value.filter(a => !a || normalize(a) !== wanted));
    }
    Gio.Settings.sync();
}

export function restoreAll() {
    const backup = readJson(backupPath(), []);
    for (const {schema, key, value} of backup) {
        const settings = open(schema);
        if (!settings?.settings_schema.has_key(key))
            continue;
        if (value === null)
            settings.reset(key);
        else
            settings.set_strv(key, value);
    }
    Gio.Settings.sync();
    GLib.unlink(backupPath());
    return backup.length;
}
