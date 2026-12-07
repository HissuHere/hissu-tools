// Tests for the shared logic. Run with tests/run.sh, which gives it empty folders.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import system from 'system';

import GdkPixbuf from 'gi://GdkPixbuf';
import Cairo from 'cairo';
import {render, savePng} from '../app/draw.js';

import {backdrop, colors, stylesheet, THEMES} from '../core/appearance.js';
import * as Config from '../core/config.js';
import {findClashes, normalize, replace, restoreAll} from '../core/clash.js';
import {age, hexColor, preview} from '../core/format.js';
import {Guard} from '../core/guard.js';
import {History, isSecret} from '../core/history.js';
import {hasKey, isNewer} from '../core/update.js';
import {VERSION} from '../core/version.js';
import {LAYOUTS, zoneRect} from '../core/layouts.js';
import {MODULES} from '../core/modules.js';
import {rank} from '../core/apps.js';
import * as Backup from '../core/backup.js';
import {calculate} from '../core/calc.js';
import {fit, Positions} from '../core/positions.js';
import {PRESETS, presetOf} from '../core/presets.js';
import {fileName, freePath, place} from '../core/screenshots.js';
import {clean, expand, find, loadSnippets, saveSnippets} from '../core/snippets.js';

const tmp = GLib.dir_make_tmp('hissu-test-XXXXXX');
const path = (...parts) => GLib.build_filenamev([tmp, ...parts]);
const mode = file => Gio.File.new_for_path(file)
    .query_info('unix::mode', Gio.FileQueryInfoFlags.NONE, null).get_attribute_uint32('unix::mode') & 0o777;
let passed = 0, failed = 0;

function ok(value, what = 'expected true') {
    if (!value)
        throw new Error(what);
}
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);
function test(name, fn) {
    try {
        fn();
        passed++;
    } catch (e) {
        failed++;
        printerr(`FAIL ${name}: ${e.message}\n${e.stack}`);
    }
}
const history = (name, maxItems = 100, maxDays = 30) => new History(path(name), {maxItems, maxDays});
const texts = h => h.list().map(i => i.text);

test('settings: defaults, partial and wrong values', () => {
    const file = path('s.json');
    eq(Config.load(file), Config.defaults());
    Config.writeJson(file, {version: 1, modules: {snap: false}, clipboard: {maxItems: 'lots'}, extra: 1});
    const s = Config.load(file);
    eq([s.modules.snap, s.modules.emoji, s.clipboard.maxItems, s.extra], [false, true, 100, undefined]);
});
test('settings: damaged and old files are backed up', () => {
    const file = path('bad.json');
    Config.writePrivate(file, '{nope');
    eq(Config.load(file), Config.defaults());
    eq(Config.readText(`${file}.bak`), '{nope');
    Config.writeJson(file, {version: 0});
    Config.load(file);
    ok(GLib.file_test(`${file}.v0.bak`, GLib.FileTest.EXISTS));
});
test('settings: update keeps other changes and the file is private', () => {
    const file = path('u.json');
    Config.update(s => (s.setupDone = true), file);
    Config.update(s => (s.clipboard.paused = true), file);
    const s = Config.load(file);
    ok(s.setupDone && s.clipboard.paused);
    eq(mode(file), 0o600);
});
test('modules: shortcuts do not clash with each other', () => {
    const keys = MODULES.filter(m => m.shortcut).map(m => normalize(m.shortcut));
    eq(new Set(keys).size, keys.length);
});

test('screen text: the reader finds the words in a picture', () => {
    if (!GLib.find_program_in_path('tesseract'))
        return print('  (skipped: Tesseract is not installed)');
    const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, 220, 40);
    const cr = new Cairo.Context(surface);
    cr.setSourceRGB(1, 1, 1);
    cr.paint();
    cr.setSourceRGB(0, 0, 0);
    cr.selectFontFace('sans-serif', Cairo.FontSlant.NORMAL, Cairo.FontWeight.NORMAL);
    cr.setFontSize(14);
    cr.moveTo(10, 25);
    cr.showText('Invoice number 4827');
    cr.$dispose();
    surface.writeToPNG(path('words.png'));
    const script = GLib.build_filenamev([GLib.getenv('ROOT'), 'app', 'ocr.js']);
    const [, out] = Gio.Subprocess.new(['gjs', '-m', script, path('words.png')],
        Gio.SubprocessFlags.STDOUT_PIPE).communicate_utf8(null, null);
    eq(out.trim(), 'Invoice number 4827');
});

test('history: newest first, repeats move up, survives reload, private', () => {
    const h = history('h1');
    ['one', 'two', 'one'].forEach(t => h.addText(t));
    eq(texts(h), ['one', 'two']);
    eq(texts(history('h1')), ['one', 'two']);
    eq([mode(path('h1')), mode(h.path)], [0o700, 0o600]);
});
test('history: blank and huge text ignored', () => {
    const h = history('h2');
    eq([h.addText('   \n'), h.addText(''), h.addText('x'.repeat(1_000_001))], [null, null, null]);
});
test('history: pins come first, survive the limit and clearing', () => {
    const h = history('h3', 2);
    const keep = h.addText('keep');
    h.togglePin(keep.id);
    ['a', 'b', 'c'].forEach(t => h.addText(t));
    eq(texts(h), ['keep', 'c', 'b']);
    h.clear(true);
    eq(texts(h), ['keep']);
    h.clear(false);
    eq(texts(h), []);
});
test('history: old items expire, days 0 keeps them', () => {
    const now = Date.now();
    const h = history('h4', 100, 1);
    h.addText('old', now - 3 * 86_400_000);
    h.addText('new', now);
    eq(texts(h), ['new']);
    const forever = history('h5', 100, 0);
    forever.addText('old', now - 900 * 86_400_000);
    eq(texts(forever), ['old']);
});
test('history: search and delete', () => {
    const h = history('h6');
    h.addText('Hello World');
    const b = h.addText('other');
    eq(h.list('world hel').map(i => i.text), ['Hello World']);
    h.remove(b.id);
    eq(texts(h), ['Hello World']);
    ok(h.addText('third').id !== b.id - 1);
});
test('history: pictures are stored privately and deleted with the item', () => {
    const h = history('h7');
    const item = h.addImage(new GLib.Bytes(new Uint8Array([1, 2, 3])), 'image/png');
    ok(item.file.endsWith('.png'));
    eq(mode(item.file), 0o600);
    h.remove(item.id);
    ok(!GLib.file_test(item.file, GLib.FileTest.EXISTS));
});
test('history: damaged file is kept aside', () => {
    history('h8').addText('x');
    Config.writePrivate(path('h8', 'history.json'), 'garbage');
    eq(texts(history('h8')), []);
    eq(Config.readText(path('h8', 'history.json.bak')), 'garbage');
});
test('history: password manager items are recognised', () => {
    ok(isSecret(['text/plain', 'x-kde-passwordManagerHint']));
    ok(!isSecret(['text/plain']));
});

test('safe mode: off after two failures, others unaffected, reset works', () => {
    const off = [];
    const guard = new Guard(path('safe.json'), id => off.push(id));
    const boom = () => {
        throw new Error('test failure (expected)');
    };
    guard.run('snap', boom);
    ok(!guard.isOff('snap'));
    guard.run('snap', boom);
    guard.run('snap', boom);
    eq([guard.isOff('snap'), off, guard.run('emoji', () => 7)], [true, ['snap'], 7]);
    ok(new Guard(path('safe.json')).isOff('snap'));
    guard.reset('snap');
    eq(guard.run('snap', () => 1), 1);
});

test('layouts: zones fill the screen with no gaps or overlap', () => {
    const area = {x: 3, y: 32, width: 1367, height: 769};
    for (const layout of LAYOUTS) {
        const rects = layout.map(z => zoneRect(z, area));
        eq(rects.reduce((sum, r) => sum + r.width * r.height, 0), area.width * area.height);
        for (const a of rects) {
            ok(a.x >= area.x && a.y >= area.y && a.x + a.width <= 1370 && a.y + a.height <= 801);
            ok(rects.every(b => a === b || a.x >= b.x + b.width || b.x >= a.x + a.width ||
                a.y >= b.y + b.height || b.y >= a.y + a.height), 'overlap');
        }
    }
});

test('appearance: themes, custom colours and each style', () => {
    const base = Config.defaults().appearance;
    eq(colors({theme: 'nonsense'}), THEMES.ocean.slice(1));
    eq(colors({theme: 'custom', color1: '#000000', color2: '#ffffff'}), ['#000000', '#ffffff']);
    eq(colors({theme: 'custom', color1: 'red; }', color2: '#ffffff'}), THEMES.ocean.slice(1));
    eq(stylesheet({...base, style: 'system'}, true), '');
    for (const style of ['glass', 'gradient', 'solid']) {
        for (const dark of [true, false]) {
            const css = stylesheet({...base, style, radius: 999}, dark);
            const art = backdrop({...base, style, radius: 999}, dark, 380, 500);
            ok(art.includes('rx="28"') && art.startsWith('<svg'));
            ok(![css, art].some(text => text.includes('NaN') || text.includes('undefined')));
        }
    }
});

test('edge: silly numbers in the settings file are pulled into range', () => {
    const file = path('range.json');
    Config.writeJson(file, {version: 1, clipboard: {maxItems: -5, maxDays: 99999}, appearance: {radius: -1, seeThrough: 400}});
    const s = Config.load(file);
    eq([s.clipboard.maxItems, s.clipboard.maxDays, s.appearance.radius, s.appearance.seeThrough], [10, 365, 0, 60]);
});
test('edge: broken history entries are dropped, good ones kept', () => {
    history('h9').addText('good');
    const file = path('h9', 'history.json');
    const good = Config.readJson(file, [])[0];
    Config.writeJson(file, [null, 7, {}, {kind: 'text', text: 'no id'}, {...good, id: 'x'},
        {kind: 'image', id: 9, time: 1, hash: 'a', file: '/nope'}, good]);
    const h = history('h9');
    eq(texts(h), ['good']);
    ok(Number.isInteger(h.addText('next').id));
});
test('edge: a history that is not a list is ignored', () => {
    GLib.mkdir_with_parents(path('h10'), 0o700);
    Config.writeJson(path('h10', 'history.json'), {not: 'a list'});
    eq(texts(history('h10')), []);
});
test('edge: a picture removed from disk is forgotten', () => {
    const h = history('h12');
    const item = h.addImage(new GLib.Bytes(new Uint8Array([9])), 'image/png');
    GLib.unlink(item.file);
    h.dropMissing();
    eq(h.list(), []);
});
test('edge: odd text is kept exactly', () => {
    const odd = ['  spaced  ', 'line\nbreak\ttab', '🚀👩‍🚀', 'اردو', '<b>&amp;</b>', 'nul\u0000byte'];
    const h = history('h11');
    odd.forEach(t => h.addText(t));
    eq(texts(history('h11')), [...odd].reverse());
});

test('updates: version order, and no key means no updates', () => {
    ok(isNewer('1.10.0', '1.9.3') && isNewer('v2.0.0', '1.99.99') && isNewer('0.1.1', '0.1.0'));
    ok(!['0.1.0', '0.0.9', 'nonsense', '1.2', '1.0.0-beta'].some(v => isNewer(v, '0.1.0')));
    ok(/^\d+\.\d+\.\d+$/.test(VERSION));
    const file = path('signers');
    ok(!hasKey(file));
    Config.writePrivate(file, '# only a comment\n\n');
    ok(!hasKey(file));
    Config.writePrivate(file, 'releases ssh-ed25519 AAAA\n');
    ok(hasKey(file));
});

test('format', () => {
    eq(hexColor(255, 0, 16), '#FF0010');
    eq(preview(' a\n\n b '), 'a b');
    eq(preview('abcdef', 3), 'abc…');
    eq(preview('ab🚀cd', 3), 'ab🚀…');
    eq([age(0, 1000), age(0, 5 * 60_000), age(0, 3 * 3_600_000), age(0, 86_400_000)],
        ['Just now', '5 min ago', '3 h ago', 'Yesterday']);
});

test('emoji data', () => {
    const [file] = GLib.filename_from_uri(import.meta.url);
    const data = Config.readJson(GLib.build_filenamev([GLib.path_get_dirname(file), '..', 'core', 'emoji.json']), []);
    ok(data.length > 1500);
    ok(data.every(([char, name, group]) => char && name && group >= 0 && group <= 9 && group !== 2));
});

test('blur really removes detail and only inside the box', () => {
    // A 64x64 checkerboard of single black and white pixels.
    const pixels = new Uint8Array(64 * 64 * 3);
    for (let i = 0; i < 64 * 64; i++)
        pixels.fill((i % 64 + Math.floor(i / 64)) % 2 ? 255 : 0, i * 3, i * 3 + 3);
    const image = GdkPixbuf.Pixbuf.new_from_bytes(new GLib.Bytes(pixels), GdkPixbuf.Colorspace.RGB, false, 8, 64, 64, 192);
    const file = path('blur.png');
    savePng(file, image, [{tool: 'blur', x1: 0, y1: 0, x2: 32, y2: 64}]);
    const out = GdkPixbuf.Pixbuf.new_from_file(file);
    const data = out.get_pixels();
    const at = (x, y) => data[y * out.rowstride + x * out.n_channels];
    ok(Math.abs(at(8, 8) - at(9, 8)) < 20 && at(8, 8) > 90 && at(8, 8) < 165, `blurred ${at(8, 8)} ${at(9, 8)}`);
    eq(Math.abs(at(48, 8) - at(49, 8)), 255);
    ok(typeof render === 'function');
});

test('desktop shortcuts: found, replaced and given back', () => {
    eq(normalize('<Shift><Super>V'), normalize('<Super><Shift>v'));
    const settings = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'});
    settings.set_strv('toggle-message-tray', ['<Super>v', '<Super>m']);
    const found = findClashes('<Super>v');
    ok(found.some(c => c.key === 'toggle-message-tray'));
    replace('<Super>v', found);
    eq(settings.get_strv('toggle-message-tray'), ['<Super>m']);
    eq(findClashes('<Super>v'), []);
    ok(restoreAll() > 0);
    eq(settings.get_strv('toggle-message-tray'), ['<Super>v', '<Super>m']);
    eq(restoreAll(), 0);
});

test('calculator: sums, functions and percentages', () => {
    const sums = {'2+3*4': '14', '(2+3)*4': '20', '12*(3+4)': '84', '2^10': '1024', '-2^2': '-4', '2^-1': '0.5',
        '10/4': '2.5', '7 % 3': '1', '50%': '0.5', '10% of 50': '5', 'sqrt(16)+1': '5', 'max(2, 9, 4)': '9',
        'pi*2': '6.28318530718', '0.1+0.2': '0.3', '5!': '120', '6 × 7': '42', '9 ÷ 3': '3', 'ROUND(2.6)': '3'};
    for (const [text, answer] of Object.entries(sums))
        eq(calculate(text), answer);
});
test('calculator: things that are not sums give nothing', () => {
    for (const text of ['', '42', '3.5', 'hello', '1/0', '2+', '(1', '1)', 'sqrt(', 'foo(2)', '2 3', 'constructor',
        '__proto__', 'sqrt(-1)', '171!', '2.5!', '1+1; 2', 'x', '$(rm -rf)', `${'('.repeat(200)}1${')'.repeat(200)}`])
        eq(calculate(text), null);
    eq(calculate(null), null);
    eq(calculate(`1${'+1'.repeat(150)}`), null); // longer than the limit
});
test('launcher: apps are ranked by how well the name matches', () => {
    const apps = [{id: 'a', name: 'Files'}, {id: 'b', name: 'Text Editor', keywords: 'notes write'},
        {id: 'c', name: 'Firefox'}, {id: 'd', name: 'Profile Settings'}, {id: 'e', name: 'Settings'}];
    eq(rank(apps, 'fi').map(a => a.id), ['a', 'c', 'd']); // a name that only contains it comes last
    eq(rank(apps, 'settings').map(a => a.id), ['e', 'd']);
    eq(rank(apps, 'ed').map(a => a.id), ['b']);
    eq(rank(apps, 'write').map(a => a.id), ['b']);
    eq(rank(apps, '  '), []);
    eq(rank(apps, 'zzz'), []);
});
test('snippets: keep good ones, fill in date and time, search', () => {
    const file = path('snippets.json');
    eq(loadSnippets(file), []);
    saveSnippets([{id: 'a', name: ' Address ', text: '1 Road\nTown'}, {name: '', text: 'no name'},
        {name: 'empty', text: ''}, {id: 'a', name: 'Dup', text: 'x'}, 5, null], file);
    const list = loadSnippets(file);
    eq(list.map(s => s.name), ['Address', 'Dup']);
    ok(list[0].id !== list[1].id, 'ids must be unique');
    ok(clean('nope').length === 0);
    eq(expand('On {date} at {time} {other}', new Date(2026, 11, 6, 9, 5)), 'On 2026-12-06 at 09:05 {other}');
    eq(find(list, 'road').map(s => s.name), ['Address']);
    eq(find(list, 'ADD town').map(s => s.name), ['Address']);
    Config.writePrivate(file, '{broken');
    eq(loadSnippets(file), []);
    eq(mode(file), 0o600);
});
test('shortcut styles: windows, mac and custom', () => {
    eq(presetOf(Config.defaults().shortcuts), 'windows');
    eq(presetOf({...Config.defaults().shortcuts, ...PRESETS.mac}), 'mac');
    eq(presetOf({...Config.defaults().shortcuts, snap: '<Super>g'}), 'custom');
    for (const preset of Object.values(PRESETS)) {
        const keys = Object.values(preset).map(normalize);
        eq(new Set(keys).size, keys.length); // no two tools share a key
    }
    eq(Object.keys(PRESETS.mac).sort(), Object.keys(PRESETS.windows).sort());
});
test('modules: window positions start switched off, the rest on', () => {
    const modules = Config.defaults().modules;
    eq([modules.positions, modules.launcher, modules.snippets, modules.clipboard], [false, true, true, true]);
});
test('screenshots: names are safe and never overwrite', () => {
    const now = new Date(2026, 11, 6, 14, 30, 5);
    eq(fileName('Shot {date} {time}', now), 'Shot 2026-12-06 14-30-05.png');
    eq(fileName('../../etc/passwd', now), '..-..-etc-passwd.png'.replace(/^\.+/, ''));
    eq(fileName('', now), 'Screenshot 2026-12-06 14-30-05.png');
    eq(fileName('.hidden', now), 'hidden.png');
    eq(fileName('name.png', now), 'name.png');
    ok(!fileName('a/b\\c\n', now).match(/[/\\\n]/));
    ok(fileName('x'.repeat(500), now).length <= 104);
    const dir = path('shots');
    GLib.mkdir_with_parents(dir, 0o755);
    GLib.file_set_contents(path('shots', 'A.png'), 'x');
    eq(freePath(dir, 'A.png'), path('shots', 'A (2).png'));
    eq(freePath(dir, 'B.png'), path('shots', 'B.png'));
});
test('screenshots: a snip moves to the chosen folder and name', () => {
    const from = path('GNOME shot.png');
    GLib.file_set_contents(from, 'pixels');
    const now = new Date(2026, 11, 6, 14, 30, 5);
    eq(place(from, {folder: '', name: 'Screenshot {date} {time}'}, now), from); // nothing chosen
    const to = place(from, {folder: path('my', 'folder'), name: 'Snip {date}'}, now);
    eq(to, path('my', 'folder', 'Snip 2026-12-06.png'));
    ok(!GLib.file_test(from, GLib.FileTest.EXISTS) && GLib.file_test(to, GLib.FileTest.EXISTS));
    const again = path('GNOME shot 2.png');
    GLib.file_set_contents(again, 'more');
    eq(place(again, {folder: path('my', 'folder'), name: 'Snip {date}'}, now), path('my', 'folder', 'Snip 2026-12-06 (2).png'));
    GLib.file_set_contents(path('plain'), 'a file');
    let failed = false;
    GLib.file_set_contents(path('gone.png'), 'x');
    try {
        place(path('gone.png'), {folder: path('plain', 'inside'), name: 'x'}, now);
    } catch {
        failed = true;
    }
    ok(failed, 'a folder that cannot be made must be reported');
    ok(GLib.file_test(path('gone.png'), GLib.FileTest.EXISTS), 'the snip must not be lost');
});
test('backup: export, import, and files that are not ours', () => {
    const settings = Config.defaults();
    settings.setupDone = true;
    settings.shortcuts.snap = '<Super>g';
    settings.clipboard.maxItems = 50;
    const text = Backup.bundle(settings, [{id: 'a', name: 'Hi', text: 'Hello'}]);
    ok(!text.includes('setupDone'), 'setup state is not exported');
    const current = Config.defaults();
    current.setupDone = true;
    const got = Backup.read(text, current);
    eq([got.settings.shortcuts.snap, got.settings.clipboard.maxItems, got.settings.setupDone], ['<Super>g', 50, true]);
    eq(got.snippets.map(s => s.name), ['Hi']);
    const bad = value => {
        try {
            Backup.read(value);
        } catch (e) {
            return e.message;
        }
        return null;
    };
    ok(bad('{nope'), 'broken json');
    ok(bad('{"hello": 1}'), 'someone else\'s json');
    ok(bad('[]'), 'an array');
    ok(bad(JSON.stringify({app: 'hissu-tools', format: 99, settings: {}})).includes('newer'), 'newer format');
    ok(bad('x'.repeat(3_000_000)), 'too big');
    const hostile = Backup.read(JSON.stringify({app: 'hissu-tools', format: 1, settings: {
        clipboard: {maxItems: 99999999}, shortcuts: {snap: '<Super>g; rm -rf', clipboard: '<Super><Shift>x', evil: 'x'},
        screenshots: {folder: 'a'.repeat(900), name: 5}, modules: {clipboard: 'yes'}}, snippets: 'nope'}));
    eq(hostile.settings.clipboard.maxItems, 1000);
    eq(hostile.settings.shortcuts.snap, '<Super>z');
    eq(hostile.settings.shortcuts.clipboard, '<Super><Shift>x');
    eq(hostile.settings.shortcuts.evil, undefined);
    eq([hostile.settings.screenshots.folder.length, hostile.settings.screenshots.name], [300, 'Screenshot {date} {time}']);
    eq([hostile.settings.modules.clipboard, hostile.snippets], [true, []]);
});
test('window positions: remembered per app, and fitted to the screens', () => {
    const file = path('positions.json');
    const p = new Positions(file);
    ok(p.set('firefox', {x: 10, y: 20, width: 800, height: 600, maximized: false}));
    ok(!p.set('firefox', {x: 10, y: 20, width: 800, height: 600, maximized: false}), 'no change, no save');
    ok(!p.set('tiny', {x: 0, y: 0, width: 5, height: 5}), 'a sliver is not kept');
    ok(!p.set('', {x: 0, y: 0, width: 500, height: 500}));
    ok(!p.set('nan', {x: NaN, y: 0, width: 500, height: 500}));
    p.save();
    eq(new Positions(file).get('firefox'), {x: 10, y: 20, width: 800, height: 600, maximized: false});
    Config.writePrivate(file, JSON.stringify({a: {x: 1, y: 2, width: 300, height: 300}, b: 'junk', c: null}));
    eq(Object.keys(new Positions(file).apps), ['a']);
    Config.writePrivate(file, '{broken');
    eq(new Positions(file).apps, {});
    const many = new Positions(path('many.json'));
    for (let i = 0; i < 250; i++)
        many.set(`app${i}`, {x: i, y: 0, width: 300, height: 300});
    eq([Object.keys(many.apps).length, many.get('app0'), !!many.get('app249')], [200, null, true]);
    const screen = {x: 0, y: 30, width: 1920, height: 1050};
    eq(fit({x: 100, y: 100, width: 800, height: 600}, [screen]), {x: 100, y: 100, width: 800, height: 600});
    eq(fit({x: 3000, y: 2000, width: 800, height: 600}, [screen]), {x: 1120, y: 480, width: 800, height: 600});
    eq(fit({x: -500, y: -500, width: 800, height: 600}, [screen]), {x: 0, y: 30, width: 800, height: 600});
    eq(fit({x: 0, y: 0, width: 5000, height: 4000}, [screen]), {x: 0, y: 30, width: 1920, height: 1050});
    const second = {x: 1920, y: 0, width: 1280, height: 1024};
    eq(fit({x: 2000, y: 100, width: 800, height: 600}, [screen, second]).x, 2000);
    eq(fit({x: 2000, y: 100, width: 800, height: 600}, [screen]).x, 1120); // the second screen is gone
    eq(fit({x: 0, y: 0, width: 800, height: 600}, []), null);
});

print(`unit: ${passed} passed, ${failed} failed`);
system.exit(failed ? 1 : 0);
