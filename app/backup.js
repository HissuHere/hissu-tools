// Export and import of settings and snippets.
import GLib from 'gi://GLib';

import * as Backup from '../core/backup.js';
import * as Config from '../core/config.js';
import {loadSnippets, saveSnippets} from '../core/snippets.js';

export const suggestedName = (now = new Date()) =>
    `hissu-tools-backup-${now.toISOString().slice(0, 10)}.json`;

export function exportTo(path) {
    Config.writePrivate(path, Backup.bundle(Config.load(), loadSnippets()));
}

// Reads a backup without applying it, so the person can be asked first.
export function readBackup(path) {
    const text = Config.readText(path);
    if (text === null)
        throw new Error('That file could not be found');
    return Backup.read(text, Config.load());
}

export function apply({settings, snippets}) {
    Config.save(settings);
    saveSnippets(snippets);
}

export const folderOf = path => GLib.path_get_dirname(path);
