// Tests for the shared logic. Run with tests/run.sh, which gives it empty folders.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import system from 'system';

import GdkPixbuf from 'gi://GdkPixbuf';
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

print(`unit: ${passed} passed, ${failed} failed`);
system.exit(failed ? 1 : 0);
