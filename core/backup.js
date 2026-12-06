// Export and import of settings and snippets, as one file.
import {defaults, normalize as normalizeSettings} from './config.js';
import {clean} from './snippets.js';

export const FORMAT = 1;
const MAX_SIZE = 2_000_000;
const ACCELERATOR = /^(<[A-Za-z]+>){0,4}[A-Za-z0-9_]{1,30}$/;

export function bundle(settings, snippets, now = new Date()) {
    const {setupDone: _setup, ...rest} = settings;
    return JSON.stringify({app: 'hissu-tools', format: FORMAT, exported: now.toISOString(),
        settings: rest, snippets: clean(snippets)}, null, 2);
}

// Returns {settings, snippets}. Throws an Error with a plain message for a file that is not ours.
export function read(text, current = defaults()) {
    if (typeof text !== 'string' || text.length > MAX_SIZE)
        throw new Error('That file is too big to be a Hissu Tools backup');
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('That file is not a Hissu Tools backup');
    }
    if (data?.app !== 'hissu-tools' || typeof data.settings !== 'object' || data.settings === null)
        throw new Error('That file is not a Hissu Tools backup');
    if (!Number.isInteger(data.format) || data.format > FORMAT)
        throw new Error('That backup comes from a newer version. Update first.');
    const settings = normalizeSettings({...data.settings, setupDone: current.setupDone});
    // Keys from a file could be anything; keep only ones that look like shortcuts.
    const fallback = defaults().shortcuts;
    for (const [id, accelerator] of Object.entries(settings.shortcuts)) {
        if (accelerator !== '' && !ACCELERATOR.test(accelerator))
            settings.shortcuts[id] = fallback[id];
    }
    settings.screenshots.folder = settings.screenshots.folder.slice(0, 300);
    settings.screenshots.name = settings.screenshots.name.slice(0, 100);
    return {settings, snippets: clean(data.snippets)};
}
