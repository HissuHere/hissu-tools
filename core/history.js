// Clipboard history on disk. Only the extension writes to it.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {readJson, writeJson} from './config.js';

export const MAX_TEXT = 1_000_000;
export const MAX_IMAGE = 20 * 1024 * 1024;
const DAY = 86_400_000;

// Password managers set these to say "do not keep this".
const SECRET_MIMES = ['x-kde-passwordManagerHint', 'application/x-kde-passwordManagerHint'];
export const isSecret = mimes => mimes.some(m => SECRET_MIMES.includes(m));

const checksum = bytes => GLib.compute_checksum_for_bytes(GLib.ChecksumType.SHA256, bytes);

export class History {
    constructor(dir, limits) {
        this.dir = dir;
        this.limits = limits; // {maxItems, maxDays}
        this.imageDir = GLib.build_filenamev([dir, 'images']);
        this.path = GLib.build_filenamev([dir, 'history.json']);
        GLib.mkdir_with_parents(this.imageDir, 0o700);
        GLib.chmod(dir, 0o700);
        const saved = readJson(this.path, []);
        this.items = (Array.isArray(saved) ? saved : []).filter(i =>
            Number.isInteger(i?.id) && Number.isFinite(i.time) && typeof i.hash === 'string' &&
            ((i.kind === 'text' && typeof i.text === 'string') ||
             (i.kind === 'image' && typeof i.file === 'string' && GLib.file_test(i.file, GLib.FileTest.EXISTS))));
        this._nextId = this.items.reduce((max, i) => Math.max(max, i.id), 0) + 1;
        this.prune();
    }

    addText(text, now = Date.now()) {
        if (!text || !text.trim() || text.length > MAX_TEXT)
            return null;
        const hash = checksum(new TextEncoder().encode(text));
        return this._add({kind: 'text', text, hash}, now);
    }

    addImage(bytes, mime, now = Date.now()) {
        const size = bytes.get_size();
        if (!size || size > MAX_IMAGE)
            return null;
        const hash = checksum(bytes);
        const ext = mime.split('/')[1].replace(/\W.*/, '');
        const file = GLib.build_filenamev([this.imageDir, `${hash}.${ext}`]);
        Gio.File.new_for_path(file).replace_contents(bytes.toArray(), null, false,
            Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION, null);
        return this._add({kind: 'image', file, mime, hash}, now);
    }

    _add(item, now) {
        const old = this.items.findIndex(i => i.hash === item.hash);
        if (old >= 0)
            item = this.items.splice(old, 1)[0];
        else
            Object.assign(item, {id: this._nextId++, pinned: false});
        item.time = now;
        this.items.unshift(item);
        this.prune(now);
        this.save();
        return item;
    }

    get(id) {
        return this.items.find(i => i.id === id);
    }

    togglePin(id) {
        const item = this.get(id);
        if (!item)
            return;
        item.pinned = !item.pinned;
        this.save();
    }

    remove(id) {
        this._drop(i => i.id === id);
        this.save();
    }

    clear(keepPinned = true) {
        this._drop(i => !(keepPinned && i.pinned));
        this.save();
    }

    // Forget pictures whose file was removed from disk.
    dropMissing() {
        const gone = this._drop(i => i.kind === 'image' && !GLib.file_test(i.file, GLib.FileTest.EXISTS));
        if (gone)
            this.save();
    }

    // Pinned items first, then newest. Search looks at the words of text items.
    list(query = '') {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        const found = this.items.filter(i => {
            const hay = i.kind === 'text' ? i.text.toLowerCase() : 'image picture';
            return words.every(w => hay.includes(w));
        });
        return [...found.filter(i => i.pinned), ...found.filter(i => !i.pinned)];
    }

    // Pinned items never expire and do not count towards the limit.
    prune(now = Date.now()) {
        const {maxItems, maxDays} = this.limits;
        let kept = 0;
        return this._drop(i => !i.pinned &&
            ((maxDays > 0 && now - i.time > maxDays * DAY) || ++kept > maxItems));
    }

    _drop(test) {
        const gone = [];
        this.items = this.items.filter(i => !(test(i) && gone.push(i)));
        for (const item of gone) {
            if (item.kind === 'image')
                GLib.unlink(item.file);
        }
        return gone.length;
    }

    save() {
        writeJson(this.path, this.items);
    }
}
