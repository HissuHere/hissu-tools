// Safe mode: a tool that fails twice is switched off; the others keep working.
import {readJson, writeJson} from './config.js';

export const LIMIT = 2;

export class Guard {
    constructor(path, onOff) {
        this.path = path;
        this.onOff = onOff; // called once, when a tool is switched off
        const saved = readJson(path, {});
        this.failures = saved && typeof saved === 'object' ? saved : {};
    }

    isOff(id) {
        return (this.failures[id] ?? 0) >= LIMIT;
    }

    // Runs fn for a tool. Errors are recorded, never passed on.
    run(id, fn) {
        if (this.isOff(id))
            return undefined;
        try {
            const result = fn();
            if (result instanceof Promise)
                return result.catch(e => this.fail(id, e));
            return result;
        } catch (e) {
            this.fail(id, e);
            return undefined;
        }
    }

    fail(id, error) {
        console.error(`hissu-tools: ${id}: ${error?.message}\n${error?.stack}`);
        this.failures[id] = (this.failures[id] ?? 0) + 1;
        try {
            writeJson(this.path, this.failures);
        } catch (e) {
            console.warn(`hissu-tools: could not record the failure: ${e.message}`);
        }
        if (this.failures[id] === LIMIT)
            this.onOff?.(id);
    }

    reset(id) {
        delete this.failures[id];
        writeJson(this.path, this.failures);
    }
}
