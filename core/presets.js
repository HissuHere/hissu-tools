// Shortcut styles. "Windows" is what the tools ship with; Custom is anything else.
import {MODULES} from './modules.js';

export const PRESETS = {
    windows: Object.fromEntries(MODULES.filter(m => m.shortcut).map(m => [m.id, m.shortcut])),
    // Command is the Super key. Where the Mac has no such tool, a close key is used.
    mac: {
        clipboard: '<Super><Shift>v', plaintext: '<Super><Alt><Shift>v', snip: '<Super><Shift>4',
        record: '<Super><Shift>5', colorpicker: '<Super><Shift>c', textgrab: '<Super><Shift>t', emoji: '<Control><Super>space',
        snap: '<Control><Super>f', ontop: '<Super><Alt>t', snippets: '<Super><Shift>x', launcher: '<Super>space',
    },
};
export const PRESET_NAMES = {windows: 'Windows style', mac: 'Mac style'};

// 'windows', 'mac' or 'custom'.
export function presetOf(shortcuts) {
    for (const [name, keys] of Object.entries(PRESETS)) {
        if (Object.keys(keys).every(id => (shortcuts[id] ?? '') === keys[id]))
            return name;
    }
    return 'custom';
}
