// Where screenshots go and what they are called.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const DEFAULT_NAME = 'Screenshot {date} {time}';

// {date} 2026-12-06, {time} 14-30-05. Anything that could leave the folder is removed.
export function fileName(pattern, now = new Date()) {
    const two = n => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    const time = `${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`;
    let name = String(pattern || DEFAULT_NAME).replace(/\{date\}/g, date).replace(/\{time\}/g, time)
        // eslint-disable-next-line no-control-regex
        .replace(/[/\\\u0000-\u001f]/g, '-').replace(/^\.+/, '').trim().slice(0, 100);
    name = name.replace(/\.png$/i, '');
    return `${name || `Screenshot ${date} ${time}`}.png`;
}

export const expandFolder = folder => {
    const text = String(folder ?? '').trim();
    if (text === '~')
        return GLib.get_home_dir();
    return text.startsWith('~/') ? GLib.build_filenamev([GLib.get_home_dir(), text.slice(2)]) : text;
};

// A name that is not taken: "Shot.png", then "Shot (2).png".
export function freePath(folder, name) {
    const base = name.replace(/\.png$/i, '');
    for (let n = 1; n < 1000; n++) {
        const path = GLib.build_filenamev([folder, n === 1 ? `${base}.png` : `${base} (${n}).png`]);
        if (!GLib.file_test(path, GLib.FileTest.EXISTS))
            return path;
    }
    throw new Error('too many files with that name');
}

// Moves a new screenshot to the chosen folder and name. Returns the new path, or the
// old one when nothing is set. Throws when the folder cannot be used.
export function place(path, options, now = new Date()) {
    const folder = expandFolder(options.folder);
    const pattern = options.name || DEFAULT_NAME;
    if (!folder && pattern === DEFAULT_NAME)
        return path;
    const target = folder || GLib.path_get_dirname(path);
    GLib.mkdir_with_parents(target, 0o755);
    const to = freePath(target, fileName(pattern, now));
    if (to === path)
        return path;
    Gio.File.new_for_path(path).move(Gio.File.new_for_path(to), Gio.FileCopyFlags.NONE, null, null);
    return to;
}
