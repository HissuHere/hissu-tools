// Text you paste often. Kept in the config folder, so a backup includes it.
import GLib from 'gi://GLib';
import {configDir, readJson, writeJson} from './config.js';

export const MAX_SNIPPETS = 200;
export const MAX_TEXT = 20_000;
export const snippetsPath = () => GLib.build_filenamev([configDir(), 'snippets.json']);

// Keep what is usable and ignore the rest.
export function clean(list) {
    if (!Array.isArray(list))
        return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
        const name = String(item?.name ?? '').trim().slice(0, 80);
        const text = typeof item?.text === 'string' ? item.text.slice(0, MAX_TEXT) : '';
        if (!name || !text)
            continue;
        let id = typeof item.id === 'string' && item.id ? item.id.slice(0, 40) : GLib.uuid_string_random();
        if (seen.has(id))
            id = GLib.uuid_string_random();
        seen.add(id);
        out.push({id, name, text});
        if (out.length === MAX_SNIPPETS)
            break;
    }
    return out;
}

export const loadSnippets = (path = snippetsPath()) => clean(readJson(path, []));
export const saveSnippets = (list, path = snippetsPath()) => writeJson(path, clean(list));

// {date} and {time} become today's date and the time now.
export function expand(text, now = new Date()) {
    const two = n => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    const time = `${two(now.getHours())}:${two(now.getMinutes())}`;
    return text.replace(/\{(date|time)\}/g, (_m, name) => (name === 'date' ? date : time));
}

export function find(list, query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter(s => words.every(w => s.name.toLowerCase().includes(w) || s.text.toLowerCase().includes(w)));
}
