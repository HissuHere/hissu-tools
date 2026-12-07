// Keeps typing keys away from the app while a popup has lent it the keyboard to paste.
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const KEYS = ['Return', '<Shift>Return', 'KP_Enter', 'Escape', 'Left', 'Right', 'Up', 'Down', 'Tab',
    'BackSpace', 'Delete', 'space', 'period', 'comma', 'minus', 'apostrophe', 'slash',
    ...'abcdefghijklmnopqrstuvwxyz0123456789'];

// Returns a function that gives the keys back. onKey(name) is called for each one pressed.
export function holdKeys(onKey) {
    const actions = new Map();
    for (const name of KEYS) {
        const action = global.display.grab_accelerator(name, Meta.KeyBindingFlags.NONE);
        if (action === Meta.KeyBindingAction.NONE)
            continue;
        Main.wm.allowKeybinding(Meta.external_binding_name_for_action(action),
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
        actions.set(action, name);
    }
    const signal = global.display.connect('accelerator-activated', (_display, action) => {
        if (actions.has(action))
            onKey(actions.get(action));
    });
    return () => {
        global.display.disconnect(signal);
        for (const action of actions.keys()) {
            global.display.ungrab_accelerator(action);
            Main.wm.allowKeybinding(Meta.external_binding_name_for_action(action), Shell.ActionMode.NONE);
        }
        actions.clear();
    };
}
