// Helpers used by drive.js and by manual poking.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const sleep = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

export const call = (name, path, iface, method, args) => Gio.DBus.session.call_sync(
    name, path, iface, method, args, null, Gio.DBusCallFlags.NONE, 10000, null).recursiveUnpack();

// Run code inside the test shell. "ext" is our extension.
export function shell(code) {
    const full = `const Main_ = Main; const ext = Main_.extensionManager.lookup('hissu-tools@hissu.me')?.stateObj; ${code}`;
    const [ok, result] = call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval',
        new GLib.Variant('(s)', [full]));
    if (!ok)
        throw new Error(`shell error: ${result} in: ${code}`);
    return result ? JSON.parse(result) : undefined;
}

export const client = (action, param) => call('me.hissu.TestClient', '/me/hissu/TestClient',
    'org.gtk.Actions', 'Activate', new GLib.Variant('(sava{sv})',
        [action, param === undefined ? [] : [new GLib.Variant('s', param)], {}]));

// Press keys through a virtual keyboard, e.g. press('Super_L', 'v').
export const press = (...keys) => shell(`
    const Clutter = imports.gi.Clutter;
    global.hissuKeys ??= Clutter.get_default_backend().get_default_seat()
        .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    const keys = ${JSON.stringify(keys)}.map(k => Clutter['KEY_' + k]);
    const send = (k, s) => global.hissuKeys.notify_keyval(imports.gi.GLib.get_monotonic_time(), k, s);
    keys.forEach(k => send(k, Clutter.KeyState.PRESSED));
    keys.reverse().forEach(k => send(k, Clutter.KeyState.RELEASED));
`);

const mouse = code => shell(`
    const Clutter = imports.gi.Clutter;
    global.hissuMouse ??= Clutter.get_default_backend().get_default_seat()
        .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const t = () => imports.gi.GLib.get_monotonic_time();
    ${code}
`);

// Move first and wait, so the app under the pointer has seen it arrive.
export async function click(x, y) {
    mouse(`global.hissuMouse.notify_absolute_motion(t(), ${x - 3}, ${y});
        global.hissuMouse.notify_absolute_motion(t(), ${x}, ${y});`);
    await sleep(300);
    mouse('global.hissuMouse.notify_button(t(), 1, Clutter.ButtonState.PRESSED);');
    await sleep(80);
    mouse('global.hissuMouse.notify_button(t(), 1, Clutter.ButtonState.RELEASED);');
    await sleep(100);
}

export function screenshot(name) {
    const file = GLib.build_filenamev([GLib.getenv('WORK'), 'shots', `${name}.png`]);
    call('org.gnome.Shell.Screenshot', '/org/gnome/Shell/Screenshot', 'org.gnome.Shell.Screenshot',
        'Screenshot', new GLib.Variant('(bbs)', [false, false, file]));
    return file;
}

// A headless seat has no pointer or keyboard until they are made. Do it before apps start.
export const addInput = () => {
    mouse('global.hissuMouse.notify_absolute_motion(t(), 640, 600);');
    press('Shift_L');
};
