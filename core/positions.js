// Remembers where each app's window was, by app.
import {readJson, writeJson} from './config.js';

const MAX_APPS = 200;
const MIN_SIZE = 120;

export class Positions {
    constructor(path) {
        this.path = path;
        const saved = readJson(path, {});
        this.apps = {};
        for (const [key, r] of Object.entries(saved && typeof saved === 'object' ? saved : {})) {
            if (valid(r))
                this.apps[key] = {x: r.x, y: r.y, width: r.width, height: r.height, maximized: !!r.maximized};
        }
    }

    get(key) {
        return this.apps[key] ?? null;
    }

    set(key, rect) {
        if (!key || !valid(rect))
            return false;
        const old = this.apps[key];
        const next = {x: rect.x, y: rect.y, width: rect.width, height: rect.height, maximized: !!rect.maximized};
        if (old && JSON.stringify(old) === JSON.stringify(next))
            return false;
        // Delete first so the newest app sits last and the oldest is dropped.
        delete this.apps[key];
        this.apps[key] = next;
        const keys = Object.keys(this.apps);
        for (const old of keys.slice(0, Math.max(0, keys.length - MAX_APPS)))
            delete this.apps[old];
        return true;
    }

    save() {
        writeJson(this.path, this.apps);
    }
}

const valid = r => !!r && [r.x, r.y, r.width, r.height].every(Number.isFinite) &&
    r.width >= MIN_SIZE && r.height >= MIN_SIZE;

// Puts the rectangle back on a screen that exists now. areas: [{x, y, width, height}]
export function fit(rect, areas) {
    if (!valid(rect) || !areas.length)
        return null;
    const overlap = a => Math.max(0, Math.min(rect.x + rect.width, a.x + a.width) - Math.max(rect.x, a.x)) *
        Math.max(0, Math.min(rect.y + rect.height, a.y + a.height) - Math.max(rect.y, a.y));
    const area = areas.reduce((best, a) => (overlap(a) > overlap(best) ? a : best), areas[0]);
    const width = Math.min(rect.width, area.width);
    const height = Math.min(rect.height, area.height);
    return {
        x: Math.round(Math.max(area.x, Math.min(rect.x, area.x + area.width - width))),
        y: Math.round(Math.max(area.y, Math.min(rect.y, area.y + area.height - height))),
        width: Math.round(width), height: Math.round(height),
    };
}
