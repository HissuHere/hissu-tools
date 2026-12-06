// Takes the website's screenshots in the private test desktop. Run with site/shots/make.sh.
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const root = GLib.getenv('ROOT'), work = GLib.getenv('WORK');
const {addInput, call, client, press, screenshot, shell, sleep} = await import(`file://${root}/tests/gnome/probe.js`);
const tone = GLib.getenv('SCHEME') === 'prefer-dark' ? 'dark' : 'light';
const config = `${work}/config/hissu-tools/settings.json`;

// Twice the sharpness: a 2560x1600 screen shown at scale 2.
function scaleUp() {
    const [serial, monitors] = call('org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig',
        'org.gnome.Mutter.DisplayConfig', 'GetCurrentState', null);
    const [[connector], modes] = monitors[0];
    const mode = modes[0][0];
    call('org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig',
        'ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})',
            [serial, 1, [[0, 0, 2.0, 0, true, [[connector, mode, {}]]]], {}]));
}

// Cuts a logical rectangle out of a screenshot.
function cut(name, [x, y, w, h], margin = 0) {
    const full = GdkPixbuf.Pixbuf.new_from_file(screenshot('full'));
    const s = full.width / 1280;
    const left = Math.max(0, Math.round((x - margin) * s)), top = Math.max(0, Math.round((y - margin) * s));
    const width = Math.min(full.width - left, Math.round((w + 2 * margin) * s));
    const height = Math.min(full.height - top, Math.round((h + 2 * margin) * s));
    full.new_subpixbuf(left, top, width, height).savev(`${work}/shots/${name}-${tone}.png`, 'png', [], []);
}

const rectOf = code => shell(`const a = ${code}; const [x, y] = a.get_transformed_position();
    const [w, h] = a.get_transformed_size(); [x, y, w, h]`);
const frame = () => shell('const r = global.display.focus_window.get_frame_rect(); [r.x, r.y, r.width, r.height]');
const title = () => shell('global.display.focus_window?.get_title() ?? ""');
const save = more => {
    GLib.mkdir_with_parents(`${work}/config/hissu-tools`, 0o700);
    GLib.file_set_contents(config, JSON.stringify({version: 1, setupDone: true, popupPosition: 'center', ...more}));
};
const app = (...args) => GLib.spawn_async(null, ['gjs', '-m', `${work}/data/hissu-tools/app/main.js`, ...args],
    null, GLib.SpawnFlags.SEARCH_PATH, null);

await sleep(5000);
scaleUp();
await sleep(1500);
shell('Main.overview.hide()');
addInput();
const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
settings.set_string('picture-uri', `file://${root}/site/shots/wallpaper.svg`);
settings.set_string('picture-uri-dark', `file://${root}/site/shots/wallpaper.svg`);
settings.set_string('picture-options', 'zoom');
new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'}).set_boolean('show-banners', false);
// Free the two keys the desktop uses, so the tools can take them.
const take = `${work}/take.js`;
GLib.file_set_contents(take, `import {replace} from 'file://${work}/data/hissu-tools/core/clash.js';
    replace('<Super>v'); replace('<Super>period'); replace('<Alt>space');`);
GLib.spawn_sync(null, ['gjs', '-m', take], null, GLib.SpawnFlags.SEARCH_PATH, null);

const look = (appearance = {}) => save({appearance: {style: 'glass', mode: tone, theme: 'ocean', ...appearance}});
look();
await sleep(1200);
for (const text of ['Book the 6:30 train', 'https://tools.hissu.me', 'Wi-Fi for guests: blue-kettle-42',
    'Meeting moved to 3:30, room 2', 'Send the invoice to Sara on Friday']) {
    client('copy', text);
    await sleep(400);
}
// Pin the oldest one so both sections show.
shell('ext._history.togglePin(ext._history.items.at(-1).id)');
shell('global.display.get_tab_list(0, null).forEach(w => w.minimize())');
await sleep(800);

async function popup(name, keys, prepare) {
    press(...keys);
    await sleep(1300);
    if (prepare) {
        prepare();
        await sleep(700);
    }
    cut(name, rectOf('(ext._picker.popup ?? ext._snap)._frame'), 28);
    press('Escape');
    await sleep(500);
}
await popup('clipboard', ['Super_L', 'v']);
await popup('emoji', ['Super_L', 'period']);
await popup('symbols', ['Super_L', 'period'], () => press('Control_L', 'Tab'));
GLib.file_set_contents(`${work}/config/hissu-tools/snippets.json`, JSON.stringify([
    {id: '1', name: 'Home address', text: '12 Garden Lane, Springfield'},
    {id: '2', name: 'Meeting reply', text: 'Thanks for your message. I will answer by {date}.'},
    {id: '3', name: 'Sign-off', text: 'Kind regards,\nSara'},
    {id: '4', name: 'Out of office', text: 'I am away until Monday and will reply when I am back.'}]));
await popup('snippets', ['Super_L', 'Shift_L', 'x']);
press('Alt_L', 'space');
await sleep(1300);
for (const key of ['parenleft', '1', '2', '5', '0', 'minus', '2', '0', '0', 'parenright', 'asterisk', '1', '2', 'percent']) {
    press(key);
    await sleep(60);
}
await sleep(700);
cut('launcher', rectOf('ext._launcher.popup._frame'), 28);
press('Escape');
await sleep(500);
for (const [name, appearance] of [['glass', {}], ['gradient', {style: 'gradient', theme: 'sunset'}],
    ['solid', {style: 'solid', theme: 'forest'}], ['grape', {style: 'gradient', theme: 'grape'}]]) {
    look(appearance);
    await sleep(900);
    await popup(`look-${name}`, ['Super_L', 'v']);
}
look();
await sleep(900);

shell('global.display.get_tab_list(0, null).forEach(w => w.unminimize())');
shell('const w = global.display.get_tab_list(0, null)[0]; w.activate(global.get_current_time())');
await sleep(800);
await popup('snap', ['Super_L', 'z']);

shell('ext._tray.button.menu.open(false)');
await sleep(900);
// Only the menu: nothing above the top bar's lower edge.
const [mx, my, mw, mh] = rectOf('ext._tray.button.menu.box');
const below = Math.max(my, shell('Main.layoutManager.panelBox.height') + 6);
cut('tray', [mx, below, mw, my + mh - below], 0);
shell('ext._tray.button.menu.close(false)');
shell('global.display.get_tab_list(0, null).forEach(w => w.minimize())');
await sleep(700);

app();
for (let i = 0; i < 100 && title() !== 'Hissu Tools'; i++)
    await sleep(200);
await sleep(2000);
cut('app-tools', frame(), 0);
for (const page of ['clipboard', 'snippets', 'appearance', 'general']) {
    app('--page', page);
    await sleep(1400);
    cut(`app-${page}`, frame(), 0);
}
save({setupDone: false, appearance: {style: 'glass', mode: tone, theme: 'ocean'}});
await sleep(800);
app('--welcome');
await sleep(2000);
cut('welcome', frame(), 0);
shell('global.display.focus_window.delete(global.get_current_time())');
await sleep(800);

// A made-up page with something private to blur.
const picture = `${work}/note.png`;
const note = `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="500"><rect width="860" height="500" fill="#ffffff"/>
<g font-family="sans-serif" fill="#1c1c1c"><text x="56" y="84" font-size="34" font-weight="700">Guest details</text>
<text x="56" y="160" font-size="24">Name: Sara Example</text><text x="56" y="220" font-size="24">Door code: 4821</text>
<text x="56" y="280" font-size="24">Wi-Fi: blue-kettle-42</text><text x="56" y="340" font-size="24">Check-in: Friday, 3:30</text></g></svg>`;
GLib.file_set_contents(`${work}/note.svg`, note);
GdkPixbuf.Pixbuf.new_from_file(`${work}/note.svg`).savev(picture, 'png', [], []);
const edit = `${work}/edit.js`;
GLib.file_set_contents(edit, `import Adw from 'gi://Adw?version=1';
    const {Editor} = await import('file://${work}/data/hissu-tools/app/editor.js');
    const app = new Adw.Application({application_id: 'me.hissu.Shot'});
    app.connect('activate', () => {
        const w = new Editor(app, '${picture}');
        w.present();
        w.add({tool: 'blur', x1: 180, y1: 192, x2: 330, y2: 234});
        w.add({tool: 'highlight', x1: 50, y1: 316, x2: 360, y2: 350});
        w.add({tool: 'box', x1: 40, y1: 252, x2: 370, y2: 294});
        w.add({tool: 'arrow', x1: 560, y1: 360, x2: 385, y2: 285});
        w.add({tool: 'text', x1: 480, y1: 400, text: 'Share this one'});
    });
    await app.runAsync([]);`);
GLib.spawn_async(null, ['gjs', '-m', edit], null, GLib.SpawnFlags.SEARCH_PATH, null);
for (let i = 0; i < 100 && title() !== 'Mark Up'; i++)
    await sleep(200);
await sleep(2000);
cut('markup', frame(), 0);
print('shots: done');
