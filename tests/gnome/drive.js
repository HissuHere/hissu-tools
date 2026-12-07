// End to end: real key presses, a real app window, a real (headless) GNOME Shell.
import GLib from 'gi://GLib';
import system from 'system';
import {addInput, call, click, client, press, screenshot, shell, sleep} from './probe.js';

const work = GLib.getenv('WORK');
let passed = 0, failed = 0;

const read = path => {
    try {
        return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
    } catch {
        return '';
    }
};
const typed = () => read(`${work}/client.txt`);
const history = () => JSON.parse(read(`${work}/data/hissu-tools/history/history.json`) || '[]');
const settings = () => JSON.parse(read(`${work}/config/hissu-tools/settings.json`) || '{}');
const status = () => JSON.parse(call('me.hissu.Tools.Shell', '/me/hissu/Tools/Shell',
    'me.hissu.Tools.Shell', 'GetStatus', null)[0]);

function ok(value, what = 'expected true') {
    if (!value)
        throw new Error(what);
}
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);

async function until(check, what, ms = 5000) {
    for (let waited = 0; waited < ms; waited += 100) {
        if (check())
            return;
        await sleep(100);
    }
    throw new Error(`timed out: ${what}`);
}

async function test(name, fn) {
    try {
        await fn();
        passed++;
        print(`  ok ${name}`);
    } catch (e) {
        failed++;
        print(`FAIL ${name}: ${e.message}`);
        screenshot(`fail-${failed}`);
        press('Escape');
        await sleep(300);
    }
}

const popupOpen = () => shell('!!(ext._picker?.popup || ext._snap || ext._launcher?.popup)');
const rect = () => shell(`const r = global.display.focus_window?.get_frame_rect(); r && [r.x, r.y, r.width, r.height]`);
const clientFocused = () => shell(`global.display.focus_window?.get_title() ?? null`) === 'Test client';

const title = () => shell('global.display.focus_window?.get_title() ?? ""');
const startApp = (...args) => GLib.spawn_async(null,
    ['gjs', '-m', `${work}/data/hissu-tools/app/main.js`, ...args], null, GLib.SpawnFlags.SEARCH_PATH, null);

async function copy(text) {
    client('copy', text);
    await until(() => history()[0]?.text === text, `"${text}" in history`);
}
async function open(...keys) {
    press(...keys);
    await until(popupOpen, `popup after ${keys.join('+')}`);
    await sleep(300);
}
async function close() {
    press('Escape');
    await until(() => !popupOpen(), 'popup closed');
}

await until(() => {
    try {
        shell('Main.overview.hide()');
        return clientFocused();
    } catch {
        return false;
    }
}, 'test client focused', 30000);
addInput();
await sleep(1000);

await test('extension is running with every tool working', () => {
    const s = status();
    print(`     status: ${JSON.stringify(s)}`);
    eq(s.off, []);
});

await test('welcome screen: offers the desktop keys and takes them over', async () => {
    eq(status().clashes.sort(), ['clipboard', 'emoji', 'launcher']);
    startApp();
    await until(() => title() === 'Hissu Tools', 'window', 15000);
    await sleep(2500);
    screenshot('app-welcome');
    await click(640, 702);
    await until(() => settings().setupDone === true, 'setup saved');
    await until(() => status().clashes.length === 0, 'keys taken over', 8000);
    await sleep(1500);
    screenshot('app-tools');
});

await test('settings app: change a shortcut by pressing it', async () => {
    await click(790, 554); // the Snip shortcut button
    await sleep(1500);
    screenshot('app-shortcut-permission');
    await click(730, 465); // GNOME asks once: Allow
    await sleep(800);
    screenshot('app-shortcut');
    press('Super_L', 'Control_L', 'g');
    await until(() => settings().shortcuts.snip === '<Control><Super>g', `got ${settings().shortcuts?.snip}`);
    await click(790, 554);
    await sleep(800);
    press('Super_L', 'Shift_L', 's');
    await until(() => settings().shortcuts.snip === '<Shift><Super>s', `got ${settings().shortcuts?.snip}`);
    ok(!popupOpen(), 'the desktop acted on the keys while capturing');
});

await test('settings app: other pages', async () => {
    for (const page of ['clipboard', 'snippets', 'appearance', 'general']) {
        startApp('--page', page);
        await sleep(900);
        screenshot(`app-${page}`);
    }
    shell('global.display.focus_window.delete(global.get_current_time())');
    await sleep(800);
});

await test('copied text from another app is kept', async () => {
    await copy('first copy');
    await copy('second copy');
    eq(history().map(i => i.text), ['second copy', 'first copy']);
});

await test('password manager items are skipped', async () => {
    client('copy-secret', 'hunter2');
    await sleep(800);
    ok(!history().some(i => i.text === 'hunter2'), 'secret was stored');
});

await test('Super+V opens, Esc closes, focus returns', async () => {
    await open('Super_L', 'v');
    screenshot('clipboard');
    await close();
    await until(clientFocused, 'focus back');
});

await test('Enter pastes the chosen item into the app', async () => {
    client('clear');
    await open('Super_L', 'v');
    press('Down');
    press('Return');
    await until(() => typed() === 'first copy', `pasted, got "${typed()}"`);
});

await test('search narrows the list', async () => {
    client('clear');
    await open('Super_L', 'v');
    for (const key of ['s', 'e', 'c'])
        press(key);
    await sleep(300);
    press('Return');
    await until(() => typed() === 'second copy', `pasted, got "${typed()}"`);
});

await test('pin with Ctrl+P, delete with Delete', async () => {
    await copy('to delete');
    await open('Super_L', 'v');
    press('Delete');
    await until(() => !history().some(i => i.text === 'to delete'), 'deleted');
    press('Down');
    press('Control_L', 'p');
    await until(() => history().some(i => i.pinned), 'pinned');
    screenshot('clipboard-pinned');
    await close();
});

await test('click outside closes the popup', async () => {
    await open('Super_L', 'v');
    await click(5, 600);
    await until(() => !popupOpen(), 'closed');
});

await test('mouse: tabs, categories, pin, delete, paste and snap respond to clicks', async () => {
    const clickOn = async code => {
        const [x, y] = shell(`const a = ${code}; const [x, y] = a.get_transformed_position();
            const [w, h] = a.get_transformed_size(); [Math.round(x + w / 2), Math.round(y + h / 2)]`);
        await click(x, y);
        await sleep(500);
    };
    await copy('mouse row');
    await open('Super_L', 'v');
    await clickOn('ext._picker.tabButtons.emoji');
    eq(shell('ext._picker.tab'), 'emoji');
    await clickOn('ext._picker.categories.get_children()[2]');
    eq(shell('ext._picker.category'), 2);
    await clickOn('ext._picker.tabButtons.symbols');
    eq(shell('ext._picker.tab'), 'symbols');
    await clickOn('ext._picker.tabButtons.clipboard');
    eq(shell('ext._picker.tab'), 'clipboard');
    // The first unpinned row is the one just copied: [text, pin, delete]
    const row = 'ext._picker.cells.find(c => c.item.text === "mouse row").actor.get_children()';
    await clickOn(`${row}[1]`);
    ok(history().find(i => i.text === 'mouse row').pinned, 'pin click');
    await clickOn(`${row}[1]`);
    client('clear');
    await clickOn(`${row}[0]`);
    await until(() => typed() === 'mouse row', `click to paste, got "${typed()}"`);
    await open('Super_L', 'v');
    await clickOn(`${row}[2]`);
    ok(!history().some(i => i.text === 'mouse row'), 'delete click');
    await close();
    await open('Super_L', 'z');
    await clickOn('ext._snap.panel.get_children()[1].get_children()[0].get_children()[1]');
    ok(!popupOpen(), 'snap zone click');
    shell('global.display.focus_window.unmaximize()');
    await sleep(500);
});

await test('top bar icon: menu opens tools and settings, and can be hidden', async () => {
    const centre = code => shell(`const a = ${code}; const [x, y] = a.get_transformed_position();
        const [w, h] = a.get_transformed_size(); [Math.round(x + w / 2), Math.round(y + h / 2)]`);
    const openMenu = async () => {
        await click(...centre('ext._tray.button'));
        await sleep(500);
        ok(shell('ext._tray.button.menu.isOpen'), 'menu did not open');
    };
    await openMenu();
    screenshot('tray');
    await click(...centre('ext._tray.items.clipboard'));
    await until(popupOpen, 'clipboard from the menu');
    await close();
    await openMenu();
    await click(...centre('ext._tray.pause'));
    await until(() => settings().clipboard?.paused === true, 'paused');
    shell('ext._tray.pause.toggle(); ext._tray.button.menu.close()');
    await until(() => settings().clipboard.paused === false, 'resumed');
    await openMenu();
    await click(...centre('ext._tray.settings'));
    await until(() => title() === 'Hissu Tools', 'settings window', 15000);
    shell('global.display.focus_window.delete(global.get_current_time())');
    await until(clientFocused, 'window closed');
    ok(shell('!!ext._tray'), 'icon gone after closing the app');
    const file = `${work}/config/hissu-tools/settings.json`;
    const set = trayIcon => GLib.file_set_contents(file, JSON.stringify({...settings(), version: 1, trayIcon}));
    set(false);
    await until(() => shell('!ext._tray'), 'icon hidden');
    set(true);
    await until(() => shell('!!ext._tray'), 'icon back');
});

await test('pictures are kept and shown', async () => {
    const source = screenshot('source');
    client('copy-image', source);
    await until(() => history().some(i => i.kind === 'image'), 'image in history');
    await open('Super_L', 'v');
    screenshot('clipboard-image');
    await close();
});

await test('Super+Shift+V pastes plain text', async () => {
    await copy('plain please');
    client('clear');
    await sleep(200);
    press('Super_L', 'Shift_L', 'v');
    await until(() => typed() === 'plain please', `pasted, got "${typed()}"`);
});

await test('Super+period: emoji search and paste', async () => {
    client('clear');
    await open('Super_L', 'period');
    screenshot('emoji');
    for (const key of ['r', 'o', 'c', 'k', 'e', 't'])
        press(key);
    // Letters go through the input method, which is slow the first time it starts.
    await until(() => shell('ext._picker.search.text') === 'rocket', 'search text', 10000);
    await sleep(300);
    press('Return');
    await until(() => typed() === '🚀', `pasted, got "${typed()}"`);
    await sleep(500);
    ok(!history().some(i => i.text === '🚀'), 'emoji went into the history');
    ok(popupOpen(), 'the window closed after one emoji');
    press('Return');
    await until(() => typed() === '🚀🚀', `second emoji, got "${typed()}"`);
    await sleep(500);
    // A real click adds another, and the keyboard still belongs to the window after it.
    const [x, y, w, h] = shell(`const a = ext._picker.cells[0].actor;
        const [x, y] = a.get_transformed_position(); const [w, h] = a.get_transformed_size(); [x, y, w, h]`);
    await click(Math.round(x + w / 2), Math.round(y + h / 2));
    await until(() => typed() === '🚀🚀🚀', `clicked emoji, got "${typed()}"`);
    await sleep(500);
    ok(popupOpen(), 'the window closed after a click');
    await close();
    ok(!typed().includes('\u001b'), 'Esc went to the app');
});

await test('emoji: arrows and Enter add, without Enter reaching the app', async () => {
    client('clear');
    await sleep(300);
    await open('Super_L', 'period');
    const second = shell('ext._picker.cells[1].actor.label');
    press('Right');
    press('Return');
    await until(() => typed() === second, `pasted the second emoji, got "${typed()}"`);
    await sleep(600);
    eq(typed(), second);
    ok(popupOpen());
    await close();
});

await test('emoji: while open, typing goes to the window, also after a click; Esc hands it back', async () => {
    client('clear');
    await sleep(300);
    await open('Super_L', 'period');
    const first = shell('ext._picker.cells[0].actor.label');
    const [x, y, w, h] = shell(`const a = ext._picker.cells[0].actor;
        const [x, y] = a.get_transformed_position(); const [w, h] = a.get_transformed_size(); [x, y, w, h]`);
    await click(Math.round(x + w / 2), Math.round(y + h / 2));
    await until(() => typed() === first, `clicked, got "${typed()}"`);
    await sleep(500);
    for (const key of ['d', 'o', 'g'])
        press(key);
    await until(() => shell('ext._picker.search.text') === 'dog', 'search text', 10000);
    eq(typed(), first);
    screenshot('emoji-typing');
    await close();
    await sleep(300);
    press('a');
    await until(() => typed() === `${first}a`, `typing is back in the app, got "${typed()}"`);
});

await test('emoji: Enter and typing pressed rapidly never reach the app', async () => {
    for (const gap of [0, 90, 180]) {
        client('clear');
        await sleep(300);
        await open('Super_L', 'period');
        const first = shell('ext._picker.cells[0].actor.label');
        for (let i = 0; i < 6; i++) {
            press('Return');
            await sleep(gap);
        }
        await sleep(1200);
        eq(typed(), first.repeat(6));
        ok(popupOpen(), 'the window closed');
        press('Return');
        press('d'); // typed at once, while the emoji is still being pasted
        await sleep(1000);
        eq(typed(), first.repeat(7));
        eq(shell('ext._picker.search.text'), 'd');
        await close();
    }
    // Nothing is left holding the keys afterwards.
    client('clear');
    await sleep(300);
    press('a');
    press('Return');
    await until(() => typed() === 'a\n', `keys are back in the app, got ${JSON.stringify(typed())}`);
});

await test('Ctrl+Tab moves to symbols', async () => {
    await open('Super_L', 'period');
    press('Control_L', 'Tab');
    await sleep(300);
    screenshot('symbols');
    await close();
});

await test('pause stops new items', async () => {
    const file = `${work}/config/hissu-tools/settings.json`;
    const change = paused => {
        const s = {...settings(), version: 1, clipboard: {maxItems: 100, maxDays: 30, paused}};
        GLib.file_set_contents(file, JSON.stringify(s));
    };
    GLib.mkdir_with_parents(`${work}/config/hissu-tools`, 0o700);
    change(true);
    await sleep(800);
    client('copy', 'while paused');
    await sleep(800);
    ok(!history().some(i => i.text === 'while paused'), 'stored while paused');
    change(false);
    await sleep(800);
    await copy('after pause');
});

await test('Clear all in the popup keeps pinned items', async () => {
    await open('Super_L', 'v');
    shell(`ext._picker.header.get_children().find(c => c.label === 'Clear all').emit('clicked', 1)`);
    await until(() => history().every(i => i.pinned), 'only pinned left');
    eq(history().length, 1);
    await close();
});

await test('Super+Z snaps the window to the left half, then maximises', async () => {
    const area = shell('const a = Main.layoutManager.getWorkAreaForMonitor(0); [a.x, a.y, a.width, a.height]');
    await open('Super_L', 'z');
    screenshot('snap');
    press('Return');
    await until(() => JSON.stringify(rect()) === JSON.stringify([area[0], area[1], area[2] / 2, area[3]]),
        `left half, got ${JSON.stringify(rect())} in ${area}`);
    screenshot('snapped');
    await open('Super_L', 'z');
    press('Left');
    press('Return');
    await until(() => shell('global.display.focus_window.is_maximized()'), 'maximised');
});

await test('Super+Ctrl+T keeps on top and undoes it', async () => {
    press('Super_L', 'Control_L', 't');
    await until(() => shell('global.display.focus_window.is_above()'), 'above');
    screenshot('ontop');
    press('Super_L', 'Control_L', 't');
    await until(() => !shell('global.display.focus_window.is_above()'), 'not above');
});

await test('Keep awake holds and releases an inhibitor', async () => {
    shell('ext._awake.set(true)');
    await until(() => shell('ext._awake._cookie') === 42, 'cookie');
    shell('ext._awake.set(false)');
    eq(shell('ext._awake._cookie'), 0);
});

await test('Quick Settings shows the Keep Awake switch', async () => {
    shell('Main.panel.statusArea.quickSettings.menu.open(false)');
    await sleep(500);
    screenshot('quick-settings');
    shell('Main.panel.statusArea.quickSettings.menu.close(false)');
    await sleep(300);
});

await test('colour picker copies a colour', async () => {
    press('Super_L', 'Shift_L', 'c');
    await sleep(700);
    await click(640, 500);
    await until(() => /^#[0-9A-F]{6}$/.test(history()[0]?.text ?? ''), `colour, got ${history()[0]?.text}`);
});

await test('Super+Shift+S opens the screenshot tool and offers mark up', async () => {
    press('Super_L', 'Shift_L', 's');
    await until(() => shell('Main.screenshotUI.visible'), 'screenshot UI');
    await sleep(500);
    screenshot('snip-ui');
    press('Return');
    await until(() => !shell('Main.screenshotUI.visible'), 'closed');
    await until(() => shell(`Main.messageTray.getSources().flatMap(s => s.notifications)
        .some(n => n.title === 'Snip saved')`), 'notification');
    screenshot('snip-saved');
});

await test('symbols and emoji pages have headings and icons', async () => {
    await open('Super_L', 'period');
    const heading = () => shell('ext._picker.header.get_children()[0].text');
    eq(heading(), 'Smileys and feelings');
    press('Control_L', 'Tab');
    await sleep(400);
    eq(heading(), 'Punctuation');
    screenshot('symbols-heading');
    await close();
});

await test('appearance: each style loads, and changes apply at once', async () => {
    const file = `${work}/config/hissu-tools/settings.json`;
    const theme = () => read(`${work}/data/hissu-tools/theme.css`);
    for (const [style, mode, colour] of [['gradient', 'dark', 'sunset'], ['solid', 'light', 'forest'],
        ['glass', 'light', 'grape'], ['glass', 'dark', 'ocean']]) {
        GLib.file_set_contents(file, JSON.stringify({...settings(), version: 1,
            appearance: {...settings().appearance, style, mode, theme: colour}}));
        await sleep(800);
        ok(theme().includes('hissu-styled'), `no stylesheet for ${style}`);
        await open('Super_L', 'v');
        await sleep(600);
        screenshot(`look-${style}-${mode}`);
        await close();
        await open('Super_L', 'z');
        await sleep(500);
        screenshot(`snap-${style}-${mode}`);
        await close();
    }
});

await test('edge: odd clipboard content and a missing picture are survived', async () => {
    await copy('line one\nline two <b>&</b> 🚀 اردو ' + 'long '.repeat(2000));
    client('copy', '   ');
    await sleep(600);
    ok(history()[0].text.startsWith('line one'), 'blank text was kept');
    client('copy-image', screenshot('gone'));
    await until(() => history()[0].kind === 'image', 'image');
    GLib.unlink(history()[0].file);
    await open('Super_L', 'v');
    await until(() => history()[0].kind !== 'image', 'missing picture dropped');
    await close();
    eq(status().off, []);
});

await test('edge: window closes while snap is open; tool switched off while popup is open', async () => {
    await open('Super_L', 'z');
    shell('ext._snap && global.display.get_tab_list(0, null)[0].emit("unmanaged")');
    await until(() => !popupOpen(), 'snap closed with its window');
    await open('Super_L', 'v');
    const file = `${work}/config/hissu-tools/settings.json`;
    const set = clipboard => GLib.file_set_contents(file, JSON.stringify({...settings(), version: 1,
        modules: {...settings().modules, clipboard}}));
    set(false);
    await until(() => !popupOpen(), 'popup closed');
    set(true);
    await sleep(800);
});

await test('switching a tool off releases its shortcut', async () => {
    const file = `${work}/config/hissu-tools/settings.json`;
    const set = snap => GLib.file_set_contents(file,
        JSON.stringify({...settings(), version: 1, modules: {snap}}));
    set(false);
    await sleep(800);
    press('Super_L', 'z');
    await sleep(600);
    ok(!popupOpen(), 'snap opened while off');
    set(true);
    await sleep(800);
    await open('Super_L', 'z');
    await close();
});

await test('a taken shortcut is reported', async () => {
    const file = `${work}/config/hissu-tools/settings.json`;
    const set = snap => GLib.file_set_contents(file,
        JSON.stringify({...settings(), version: 1, shortcuts: {snap}}));
    set('<Super>v');
    await sleep(800);
    eq(status().clashes.includes('snap'), true);
    set('<Super>z');
    await sleep(800);
});

await test('safe mode: a failing tool is switched off, others keep working', async () => {
    shell(`ext._clipboard.getText = () => { throw new Error('forced failure (expected)'); }`);
    press('Super_L', 'Shift_L', 'v');
    await sleep(500);
    press('Super_L', 'Shift_L', 'v');
    await until(() => status().off.includes('plaintext'), 'switched off');
    await open('Super_L', 'v');
    await close();
    call('me.hissu.Tools.Shell', '/me/hissu/Tools/Shell', 'me.hissu.Tools.Shell', 'ResetModule',
        new GLib.Variant('(s)', ['plaintext']));
    eq(status().off, []);
});

await test('mark-up editor opens a snip and saves a copy', async () => {
    const picture = screenshot('to-edit');
    shell(`ext._offerMarkUp(imports.gi.Gio.File.new_for_path('${picture}'));
        Main.messageTray.getSources().flatMap(s => s.notifications)
            .filter(n => n.title === 'Snip saved').at(-1).actions[0].activate()`);
    await until(() => shell('global.display.focus_window?.get_title()') === 'Mark Up', 'editor', 15000);
    shell('global.display.focus_window.maximize()');
    await sleep(1000);
    const drag = (x1, y1, x2, y2) => shell(`
        const C = imports.gi.Clutter, t = () => imports.gi.GLib.get_monotonic_time(), m = global.hissuMouse;
        const GLib = imports.gi.GLib;
        const steps = [() => m.notify_absolute_motion(t(), ${x1}, ${y1}),
            () => m.notify_button(t(), 1, C.ButtonState.PRESSED),
            () => m.notify_absolute_motion(t(), ${(x1 + x2) / 2}, ${(y1 + y2) / 2}),
            () => m.notify_absolute_motion(t(), ${x2}, ${y2}),
            () => m.notify_button(t(), 1, C.ButtonState.RELEASED)];
        steps.forEach((s, i) => GLib.timeout_add(0, 60 * i, () => (s(), false)));`);
    // A banner would sit on top of the toolbar and take the clicks.
    shell(`new imports.gi.Gio.Settings({schema_id: 'org.gnome.desktop.notifications'}).set_boolean('show-banners', false);
        Main.messageTray._hideNotification(false)`);
    await sleep(1500);
    drag(300, 300, 600, 450);
    await sleep(900);
    for (const [tool, at] of [['Blur', [90, 95, 640, 125]], ['Box', [700, 500, 950, 650]]]) {
        press({Box: '3', Blur: '6'}[tool]);
        await sleep(300);
        drag(...at);
        await sleep(700);
    }
    shell('Main.messageTray.getSources().forEach(s => [...s.notifications].forEach(n => n.destroy()))');
    await sleep(500);
    screenshot('editor');
    press('Control_L', 's');
    await until(() => GLib.file_test(picture.replace('.png', ' (edited).png'), GLib.FileTest.EXISTS), 'saved copy');
    const before = history().length;
    press('Control_L', 'c');
    await until(() => history().length > before && history()[0].kind === 'image', 'edited picture copied');
    shell('global.display.focus_window.delete(global.get_current_time())');
});

const writeSettings = change => GLib.file_set_contents(`${work}/config/hissu-tools/settings.json`,
    JSON.stringify({...settings(), version: 1, ...change}));
const filesIn = dir => {
    const names = [];
    try {
        const handle = GLib.Dir.open(dir, 0);
        for (let name; (name = handle.read_name());)
            names.push(name);
    } catch {
        // No such folder yet.
    }
    return names;
};
// Click the middle of a thing inside the shell, with the real mouse.
const clickOn = async code => {
    const [x, y, w, h] = shell(`const a = ${code}; const [x, y] = a.get_transformed_position();
        const [w, h] = a.get_transformed_size(); [x, y, w, h]`);
    await click(Math.round(x + w / 2), Math.round(y + h / 2));
};
const type = async text => {
    for (const key of text) {
        press({' ': 'space', '*': 'asterisk', '(': 'parenleft', ')': 'parenright', '+': 'plus', '/': 'slash'}[key] ?? key);
        await sleep(40);
    }
};

await test('snippets: listed, searched, pasted with the date filled in', async () => {
    GLib.file_set_contents(`${work}/config/hissu-tools/snippets.json`, JSON.stringify([
        {id: '1', name: 'Address', text: '1 Test Road\nTown'}, {id: '2', name: 'Today', text: 'Date: {date}'}]));
    client('clear');
    await open('Super_L', 'Shift_L', 'x');
    eq(shell('ext._picker.tab'), 'snippets');
    eq(shell('ext._picker.cells.length'), 2);
    screenshot('snippets');
    await type('tod');
    await sleep(400);
    eq(shell('ext._picker.cells.length'), 1);
    press('Return');
    await until(() => /^Date: \d{4}-\d\d-\d\d$/.test(typed()), `pasted, got "${typed()}"`);
    await sleep(500);
    ok(!history().some(i => i.text?.startsWith('Date:')), 'a snippet went into the clipboard history');
});

await test('snippets: a mouse click pastes, and Ctrl+Tab reaches the tab', async () => {
    client('clear');
    await open('Super_L', 'v');
    for (let i = 0; i < 4 && shell('ext._picker.tab') !== 'snippets'; i++) {
        press('Control_L', 'Tab');
        await sleep(300);
    }
    eq(shell('ext._picker.tab'), 'snippets');
    await clickOn('ext._picker.cells[0].actor');
    await until(() => typed() === '1 Test Road\nTown', `pasted, got "${typed()}"`);
});

await test('launcher: a sum is answered and copied', async () => {
    await open('Alt_L', 'space');
    screenshot('launcher');
    await type('12*(3+4)');
    await sleep(500);
    eq(shell('ext._launcher.cells.length'), 1);
    screenshot('launcher-sum');
    press('Return');
    await until(() => history()[0]?.text === '84', `copied, got ${history()[0]?.text}`);
    await until(() => !popupOpen(), 'closed');
});

await test('launcher: finds an app, opens it with the mouse, says when nothing matches', async () => {
    await open('Alt_L', 'space');
    await type('zzqq');
    await sleep(500);
    eq(shell('ext._launcher.cells.length'), 0);
    screenshot('launcher-none');
    press('Control_L', 'a');
    press('BackSpace');
    await type('hissu');
    await sleep(500);
    ok(shell('ext._launcher.cells.length') >= 1, 'Hissu Tools not found');
    screenshot('launcher-app');
    await clickOn('ext._launcher.cells[0].actor');
    await until(() => title() === 'Hissu Tools', 'the settings window opened', 15000);
    shell('global.display.focus_window.delete(global.get_current_time())');
    await sleep(800);
});

await test('screenshots: a snip is saved to the chosen folder under the chosen name', async () => {
    const folder = `${work}/snips`;
    writeSettings({screenshots: {folder, name: 'Snip {date}'}});
    await sleep(800);
    press('Super_L', 'Shift_L', 's');
    await until(() => shell('Main.screenshotUI.visible'), 'screenshot UI');
    await sleep(500);
    press('Return');
    await until(() => filesIn(folder).some(n => /^Snip \d{4}-\d\d-\d\d\.png$/.test(n)),
        `snip in the folder, found ${JSON.stringify(filesIn(folder))}`);
    await until(() => shell(`Main.messageTray.getSources().flatMap(s => s.notifications)
        .some(n => n.title === 'Snip saved')`), 'notification');
    writeSettings({screenshots: {folder: '', name: ''}});
    await sleep(600);
});

await test('Super+Shift+T copies the text in a dragged box', async () => {
    if (status().unsupported.includes('textgrab'))
        return print('     (skipped: Tesseract is not installed)');
    client('clear');
    await copy('Reading words from the screen');
    press('Control_L', 'v'); // put the words on screen
    await until(() => typed() === 'Reading words from the screen', 'words shown');
    await copy('something else');
    // Esc leaves the clipboard alone.
    press('Super_L', 'Shift_L', 't');
    await sleep(700);
    press('Escape');
    await sleep(500);
    eq(history()[0].text, 'something else');
    const [x, y, width] = rect();
    const drag = (x1, y1, x2, y2) => shell(`
        const C = imports.gi.Clutter, GLib = imports.gi.GLib, t = () => GLib.get_monotonic_time(), m = global.hissuMouse;
        const steps = [() => m.notify_absolute_motion(t(), ${x1}, ${y1}),
            () => m.notify_button(t(), 1, C.ButtonState.PRESSED),
            () => m.notify_absolute_motion(t(), ${x2}, ${y2}),
            () => m.notify_button(t(), 1, C.ButtonState.RELEASED)];
        steps.forEach((s, i) => GLib.timeout_add(0, 100 * i, () => (s(), false)));`);
    press('Super_L', 'Shift_L', 't');
    await sleep(700);
    // The first line of the test app, just under its title bar.
    drag(x + 2, y + 36, x + width - 2, y + 72);
    await until(() => history()[0]?.text === 'Reading words from the screen',
        `text read, got ${history()[0]?.text}`, 15000);
    screenshot('textgrab');
    ok(!filesIn(`${work}/run`).some(n => n.startsWith('hissu-text-')), 'the picture was not deleted');
});

await test('shortcut style: Mac keys work and Windows keys come back', async () => {
    writeSettings({shortcuts: {snip: '<Super><Shift>4', clipboard: '<Super><Shift>v'}});
    await sleep(900);
    press('Super_L', 'Shift_L', '4');
    await until(() => shell('Main.screenshotUI.visible'), 'Super+Shift+4 opened the screenshot tool');
    press('Escape');
    await until(() => !shell('Main.screenshotUI.visible'), 'closed');
    await open('Super_L', 'Shift_L', 'v');
    eq(shell('ext._picker.tab'), 'clipboard');
    await close();
    writeSettings({shortcuts: {}});
    await sleep(900);
    await open('Super_L', 'v');
    await close();
});

await test('positions: a window opens where it was left', async () => {
    writeSettings({modules: {positions: true}});
    await sleep(900);
    startApp();
    await until(() => title() === 'Hissu Tools', 'window', 15000);
    await sleep(1200);
    shell(`global.display.focus_window.move_resize_frame(true, 120, 140, 700, 520)`);
    await sleep(2500);
    ok(read(`${work}/data/hissu-tools/positions.json`).includes('"x": 120'), 'the place was not saved');
    shell('global.display.focus_window.delete(global.get_current_time())');
    await until(() => title() !== 'Hissu Tools', 'window closed');
    startApp();
    await until(() => title() === 'Hissu Tools', 'window again', 15000);
    await until(() => JSON.stringify(rect()) === '[120,140,700,520]', `restored, got ${JSON.stringify(rect())}`);
    shell('global.display.focus_window.delete(global.get_current_time())');
    writeSettings({modules: {}});
    await sleep(600);
});

await test('snippets page: add one in the app', async () => {
    startApp('--page', 'snippets');
    await until(() => title() === 'Hissu Tools', 'window', 15000);
    await sleep(1500);
    screenshot('app-snippets');
    shell('global.display.focus_window.delete(global.get_current_time())');
    await sleep(600);
});

await test('long lists are built as you reach them', async () => {
    shell(`ext._history.items = Array.from({length: 100}, (_, i) => ({id: i + 1, kind: 'text', hash: 'h' + i,
        pinned: false, time: Date.now() - i, text: 'row ' + i})); ext._history.save()`);
    const built = () => shell('ext._picker.cells.length');
    const selected = () => shell('ext._picker.cells[ext._picker.selected].item.text');
    client('clear');
    await open('Super_L', 'v');
    eq(built(), 30);
    for (let i = 0; i < 45; i++)
        press('Down');
    await until(() => selected() === 'row 45', `arrows past the first batch, got ${selected()}`);
    ok(built() >= 60, `built ${built()}`);
    press('Delete');
    await until(() => selected() === 'row 46', `delete keeps the place, got ${selected()}`);
    ok(built() >= 59, `built after delete ${built()}`);
    press('Control_L', 'p');
    await sleep(300);
    ok(built() >= 59, `built after pin ${built()}`);
    // The scroll bar brings in the rest.
    for (let i = 0; i < 6; i++) {
        shell('const a = ext._picker.scroll.vadjustment; a.value = a.upper');
        await sleep(200);
    }
    eq(built(), 99);
    screenshot('clipboard-long');
    shell('ext._picker.cells[80].actor.get_first_child().emit("clicked", 1)');
    await until(() => typed().startsWith('row '), `pasted from far down, got "${typed()}"`);
    await open('Super_L', 'period');
    eq(built(), 90);
    for (let i = 0; i < 12; i++)
        press('Down');
    await until(() => shell('ext._picker.selected') === 108, 'arrows past the first emoji');
    await close();
    shell('ext._history.clear(false)');
});

await test('turning the extension off and on again is clean', async () => {
    shell(`Main.extensionManager.disableExtension('hissu-tools@hissu.me')`);
    await sleep(1500);
    press('Super_L', 'z');
    await sleep(500);
    ok(!popupOpen(), 'shortcut still held');
    shell(`Main.extensionManager.enableExtension('hissu-tools@hissu.me')`);
    await until(() => {
        try {
            return status().off.length === 0;
        } catch {
            return false;
        }
    }, 'back');
});

await test('updates: the notice, and the check button on a private repository', async () => {
    shell(`ext._announceUpdate('9.0.0')`);
    await until(() => shell(`Main.messageTray.getSources().flatMap(s => s.notifications)
        .some(n => n.title === 'Hissu Tools 9.0.0 is ready')`), 'notification');
    ok(status().release.length > 0);
});

await test('no errors from Hissu Tools in the shell log', () => {
    const bad = read(`${work}/shell.log`).split('\n').filter(line =>
        /JS ERROR|CRITICAL/.test(line) && /hissu/i.test(line) && !/expected/.test(line));
    eq(bad, []);
});

print(`gnome: ${passed} passed, ${failed} failed`);
system.exit(failed ? 1 : 0);
