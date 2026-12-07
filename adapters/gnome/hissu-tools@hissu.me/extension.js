import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import {PickPixel, SelectArea} from 'resource:///org/gnome/shell/ui/screenshot.js';

import {Awake} from './awake.js';
import {Clipboard} from './clipboard.js';
import {Launcher} from './launcher.js';
import {Picker} from './picker.js';
import {WindowPositions} from './positions.js';
import {look} from './popup.js';
import {isNormal, openSnap} from './snap.js';
import {Tray} from './tray.js';
import {blocking, normalize, usedKeys} from './core/clash.js';
import * as Config from './core/config.js';
import {stylesheet} from './core/appearance.js';
import {Guard} from './core/guard.js';
import {History} from './core/history.js';
import {hexColor, preview} from './core/format.js';
import {place as placeScreenshot} from './core/screenshots.js';
import {loadSnippets} from './core/snippets.js';
import {MODULES} from './core/modules.js';
import {VERSION} from './core/version.js';

const SCREENCAST_MODE = 1;
const DAY = 86_400_000;

const INTERFACE = `<node><interface name="${Config.BUS_NAME}">
  <method name="GetStatus"><arg type="s" direction="out"/></method>
  <method name="Reload"/>
  <method name="ClearHistory"><arg type="b" name="keepPinned" direction="in"/></method>
  <method name="ResetModule"><arg type="s" name="id" direction="in"/></method>
  <method name="Open"><arg type="s" name="id" direction="in"/></method>
</interface></node>`;

export default class HissuTools extends Extension {
    enable() {
        this._settings = this._loadSettings();
        this._guard = new Guard(GLib.build_filenamev([Config.dataDir(), 'safemode.json']),
            id => this._switchedOff(id));
        this._actions = new Map(); // accelerator action id -> module id
        this._clashes = {}; // module id -> who holds its key
        this._signals = [];

        this._guard.run('clipboard', () => {
            this._history = new History(GLib.build_filenamev([Config.dataDir(), 'history']),
                this._settings.clipboard);
        });
        this._clipboard = new Clipboard({
            run: fn => this._guard.run('clipboard', fn),
            wants: () => !!this._history && this._on('clipboard') && !this._settings.clipboard.paused,
            text: text => this._history.addText(text),
            image: (bytes, mime) => this._history.addImage(bytes, mime),
        });
        this._picker = new Picker({
            tabs: () => [
                ...(this._on('clipboard') && this._history ? ['clipboard'] : []),
                ...(this._on('emoji') ? ['emoji', 'symbols'] : []),
                ...(this._on('snippets') ? ['snippets'] : []),
            ],
            history: () => this._history,
            emoji: () => this._emoji(),
            snippets: () => loadSnippets(),
            editSnippets: () => this._runApp('--page snippets'),
            paste: item => this._guard.run('clipboard', () => this._paste(item)),
            copyText: text => {
                this._clipboard.setText(text, {record: false});
                this._clipboard.paste();
            },
            insert: (take, done) => this._clipboard.paste(0, done,
                () => this._clipboard.setText(take(), {record: false})),
            isPaused: () => this._settings.clipboard.paused,
            // Reading the new settings here means the file watcher sees no change to react to.
            setPaused: paused => {
                this._settings = Config.update(s => (s.clipboard.paused = paused));
            },
        });

        this._launcher = new Launcher({
            copy: text => {
                this._clipboard.setText(text);
                this._notify('Answer copied', text);
            },
            launch: app => app.launch([], global.create_app_launch_context(0, -1)),
        });

        this._signals.push([global.display, global.display.connect('accelerator-activated',
            (_display, action) => {
                const id = this._actions.get(action);
                if (id)
                    this._open(id);
            })]);
        this._signals.push([Main.screenshotUI, Main.screenshotUI.connect('screenshot-taken',
            (_ui, file) => this._guard.run('snip', () => this._offerMarkUp(this._placeScreenshot(file))))]);

        // Another extension coming or going can take or free a key.
        this._signals.push([Main.extensionManager, Main.extensionManager.connect('extension-state-changed',
            (_manager, other) => other.uuid !== this.uuid && this._applySoon())]);

        this._signals.push([St.Settings.get(), St.Settings.get().connect('notify::color-scheme',
            () => this._applyLook())]);
        this._applyLook();

        // Look for updates a few minutes after logging in, then every few hours.
        this._updateTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 180, () => {
            this._checkForUpdate();
            this._updateTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 6 * 3600, () => {
                this._checkForUpdate();
                return GLib.SOURCE_CONTINUE;
            });
            return GLib.SOURCE_REMOVE;
        });

        this._stopWatching = Config.watch(() => this._reload());
        this._dbus = Gio.DBusExportedObject.wrapJSObject(INTERFACE, this);
        this._dbus.export(Gio.DBus.session, Config.BUS_PATH);
        this._busName = Gio.DBus.session.own_name(Config.BUS_NAME, Gio.BusNameOwnerFlags.NONE, null, null);
        this._apply();
    }

    disable() {
        this._stopWatching();
        GLib.source_remove(this._updateTimer);
        this._updateTimer = 0;
        if (this._applyId)
            GLib.source_remove(this._applyId);
        this._applyId = 0;
        Gio.DBus.session.unown_name(this._busName);
        this._dbus.unexport();
        this._signals.forEach(([object, id]) => object.disconnect(id));
        this._stopReading();
        this._ungrab();
        this._picker.close(true);
        this._snap?.close(true);
        this._launcher.close(true);
        this._positions?.destroy();
        this._unloadLook();
        this._clipboard.destroy();
        this._awake?.destroy();
        this._tray?.destroy();
        this._tray = null;
        if (this._pickTimer)
            GLib.source_remove(this._pickTimer);
        this._source?.destroy();
        this._pickTimer = 0;
        this._awake = this._snap = this._source = this._dbus = this._positions = null;
        this._picker = this._launcher = this._clipboard = this._history = this._emojiList = null;
        this._guard = this._settings = this._actions = null;
    }

    _loadSettings() {
        try {
            return Config.load();
        } catch (e) {
            console.error(`hissu-tools: settings not readable, using defaults: ${e.message}`);
            return Config.defaults();
        }
    }

    _on(id) {
        return this._settings.modules[id] && !this._guard.isOff(id) &&
            (id !== 'textgrab' || this._supported(id));
    }

    _reload() {
        const before = JSON.stringify(this._settings);
        this._settings = this._loadSettings();
        // Open windows would show the old tools and look.
        if (JSON.stringify(this._settings) !== before) {
            this._picker.close();
            this._snap?.close();
            this._launcher.close();
        }
        if (this._history) {
            this._history.limits = this._settings.clipboard;
            this._guard.run('clipboard', () => {
                if (this._history.prune())
                    this._history.save();
            });
        }
        this._applyLook();
        this._apply();
    }

    _applyLook() {
        const appearance = this._settings.appearance;
        const scheme = St.Settings.get().color_scheme;
        // The shell's own theme stays dark unless light is asked for; follow that for 'system'.
        const system = appearance.style === 'system'
            ? scheme !== St.SystemColorScheme.PREFER_LIGHT : scheme === St.SystemColorScheme.PREFER_DARK;
        const dark = appearance.mode === 'system' || appearance.style === 'system' ? system : appearance.mode === 'dark';
        Object.assign(look, {style: appearance.style, radius: appearance.radius,
            motion: appearance.motion, size: appearance.size, dark, appearance});
        this._unloadLook();
        try {
            const css = stylesheet(appearance, dark);
            if (!css)
                return;
            const path = GLib.build_filenamev([Config.dataDir(), 'theme.css']);
            Config.writePrivate(path, css);
            this._themeFile = Gio.File.new_for_path(path);
            St.ThemeContext.get_for_stage(global.stage).get_theme().load_stylesheet(this._themeFile);
        } catch (e) {
            console.warn(`hissu-tools: could not apply the appearance: ${e.message}`);
            look.style = 'system';
        }
    }

    _unloadLook() {
        if (this._themeFile)
            St.ThemeContext.get_for_stage(global.stage).get_theme().unload_stylesheet(this._themeFile);
        this._themeFile = null;
    }

    // Bring shortcuts and switches in line with the settings.
    _apply() {
        this._ungrab();
        this._canRead = this._supported('textgrab');
        // Read once for all the tools below; it is the slow part.
        let desktop;
        try {
            desktop = usedKeys();
        } catch (e) {
            console.warn(`hissu-tools: could not check desktop shortcuts: ${e.message}`);
            desktop = new Map();
        }
        const extensions = this._extensionKeys();
        for (const {id, shortcut} of MODULES) {
            const accelerator = this._settings.shortcuts[id];
            if (!shortcut || !accelerator || !this._on(id))
                continue;
            // GNOME lets us grab a key it already uses, then runs its own action. Look first.
            const owner = blocking(id, accelerator, desktop).length
                ? '' : extensions.get(normalize(accelerator)) ?? null;
            if (owner !== null) {
                this._clashes[id] = owner;
                continue;
            }
            const action = global.display.grab_accelerator(accelerator, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT);
            if (action === Meta.KeyBindingAction.NONE) {
                this._clashes[id] = '';
                continue;
            }
            Main.wm.allowKeybinding(Meta.external_binding_name_for_action(action),
                Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
            this._actions.set(action, id);
        }
        if (this._settings.trayIcon && !this._tray)
            this._tray = this._makeTray();
        else if (!this._settings.trayIcon && this._tray) {
            this._tray.destroy();
            this._tray = null;
        }
        this._tray?.sync();
        if (this._on('positions') && !this._positions) {
            this._guard.run('positions', () => {
                this._positions = new WindowPositions(GLib.build_filenamev([Config.dataDir(), 'positions.json']),
                    fn => this._guard.run('positions', fn));
            });
        } else if (!this._on('positions') && this._positions) {
            this._positions.destroy();
            this._positions = null;
        }
        if (this._on('awake') && !this._awake) {
            this._guard.run('awake', () => {
                this._awake = new Awake(fn => this._guard.run('awake', fn));
            });
        } else if (!this._on('awake') && this._awake) {
            this._awake.destroy();
            this._awake = null;
        }
    }

    _makeTray() {
        return new Tray({
            isOn: id => this._on(id),
            open: id => this._open(id),
            isPaused: () => this._settings.clipboard.paused,
            setPaused: paused => {
                this._settings = Config.update(s => (s.clipboard.paused = paused));
            },
            openSettings: () => this._runApp(),
        });
    }

    _runApp(args = '', files = []) {
        const app = GLib.build_filenamev([Config.dataDir(), 'app', 'main.js']);
        // The launch context lets the window come to the front.
        Gio.AppInfo.create_from_commandline(`gjs -m ${GLib.shell_quote(app)} ${args}`, 'Hissu Tools',
            Gio.AppInfoCreateFlags.SUPPORTS_STARTUP_NOTIFICATION)
            .launch(files, global.create_app_launch_context(0, -1));
    }

    _ungrab() {
        for (const action of this._actions.keys()) {
            global.display.ungrab_accelerator(action);
            Main.wm.allowKeybinding(Meta.external_binding_name_for_action(action), Shell.ActionMode.NONE);
        }
        this._actions.clear();
        this._clashes = {};
    }

    // The keys other extensions use: key -> name of the first extension with it.
    _extensionKeys() {
        const used = new Map();
        for (const uuid of Main.extensionManager.getUuids()) {
            const other = Main.extensionManager.lookup(uuid);
            if (uuid === this.uuid || !other?.stateObj || !other.metadata['settings-schema'])
                continue;
            try {
                const settings = other.stateObj.getSettings();
                for (const key of settings.settings_schema.list_keys()) {
                    const value = settings.get_value(key);
                    if (value.get_type_string() !== 'as')
                        continue;
                    for (const accelerator of value.deepUnpack()) {
                        const wanted = accelerator && normalize(accelerator);
                        if (wanted && !used.has(wanted))
                            used.set(wanted, other.metadata.name);
                    }
                }
            } catch {
                // An extension with unusual settings cannot be checked.
            }
        }
        return used;
    }

    _supported(id) {
        // Reading text needs the Tesseract program.
        if (id === 'textgrab')
            return GLib.find_program_in_path('tesseract') !== null;
        // The shell only offers recording when its screencast service works.
        return id !== 'record' || Main.screenshotUI._screencastSupported !== false;
    }

    _open(id) {
        if (!this._on(id))
            return;
        this._guard.run(id, () => {
            const window = global.display.focus_window;
            const position = this._settings.popupPosition;
            switch (id) {
            case 'clipboard':
                this._picker.open('clipboard', position);
                break;
            case 'emoji':
                this._picker.open('emoji', position);
                break;
            case 'snippets':
                this._picker.open('snippets', position);
                break;
            case 'launcher':
                this._launcher.open();
                break;
            case 'plaintext':
                this._clipboard.getText(text => {
                    if (text) {
                        this._clipboard.setText(text);
                        this._clipboard.paste();
                    }
                });
                break;
            case 'snip':
                return Main.screenshotUI.open();
            case 'record':
                return Main.screenshotUI.open(SCREENCAST_MODE);
            case 'colorpicker':
                return this._pickColor();
            case 'textgrab':
                return this._grabText();
            case 'snap':
                if (isNormal(window)) {
                    this._snap = openSnap(window);
                    this._snap.connect('closed', () => (this._snap = null));
                }
                break;
            case 'ontop':
                if (isNormal(window))
                    this._toggleOnTop(window);
                break;
            case 'awake':
                return this._awake?.set(!this._awake.toggle.checked);
            }
            return undefined;
        });
    }

    _paste(item) {
        // A picture removed from disk is dropped; it is not the tool's fault.
        if (item.kind === 'image' && !GLib.file_test(item.file, GLib.FileTest.EXISTS)) {
            this._history.remove(item.id);
            this._notify('Picture is gone', 'It was removed from the history.');
            return;
        }
        if (item.kind === 'text') {
            this._clipboard.setText(item.text);
        } else {
            const [, bytes] = GLib.file_get_contents(item.file);
            this._clipboard.setImage(new GLib.Bytes(bytes), item.mime);
        }
        this._clipboard.paste();
    }

    _emoji() {
        if (!this._emojiList) {
            const path = GLib.build_filenamev([this.path, 'core', 'emoji.json']);
            this._emojiList = Config.readJson(path, []);
        }
        return this._emojiList;
    }

    _toggleOnTop(window) {
        const on = !window.is_above();
        if (on)
            window.make_above();
        else
            window.unmake_above();
        Main.osdWindowManager.showAll(Gio.ThemedIcon.new('view-pin-symbolic'),
            on ? 'Kept on top' : 'No longer on top');
    }

    async _pickColor() {
        const color = await new PickPixel(new Shell.Screenshot()).pickAsync().catch(() => null);
        if (!color || !this._clipboard)
            return;
        const hex = hexColor(color.red, color.green, color.blue);
        this._clipboard.setText(hex);
        this._notify('Colour copied', hex);
    }

    // Reads the text in a dragged box. The picture of it is deleted straight after.
    async _grabText() {
        if (this._selecting)
            return;
        this._selecting = true;
        let area;
        try {
            // Esc ends the selection with nothing chosen.
            area = await new SelectArea().selectAsync();
        } finally {
            this._selecting = false;
        }
        // A click without a drag chooses nothing.
        if (!this._clipboard || !area || area.width < 8 || area.height < 8)
            return;
        this._stopReading(); // a newer box replaces one still being read
        const file = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_runtime_dir(), `hissu-text-${GLib.uuid_string_random()}.png`]));
        try {
            const stream = file.create(Gio.FileCreateFlags.PRIVATE, null);
            await new Shell.Screenshot().screenshot_area(area.x, area.y, area.width, area.height, stream);
            stream.close(null);
            if (this._clipboard)
                await this._readText(file.get_path());
        } catch (e) {
            // A full disk, for example, is not the tool's fault.
            console.warn(`hissu-tools: could not read the screen: ${e.message}`);
            if (this._clipboard)
                this._notify('Could not read the text', e.message);
        } finally {
            if (file.query_exists(null))
                file.delete(null);
        }
    }

    // A separate program does the reading, so the desktop does not freeze.
    async _readText(picture) {
        const script = GLib.build_filenamev([Config.dataDir(), 'app', 'ocr.js']);
        // "timeout" also stops Tesseract itself, when the time is up or when we stop it.
        const process = Gio.Subprocess.new(['timeout', '60', 'gjs', '-m', script, picture],
            Gio.SubprocessFlags.STDOUT_PIPE);
        this._reading = process;
        this._readTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            this._readTimer = 0;
            this._notify('Reading text…', 'A large box takes a few seconds.');
            return GLib.SOURCE_REMOVE;
        });
        const output = await new Promise((resolve, reject) => process.communicate_utf8_async(null, null, (p, result) => {
            try {
                resolve(p.communicate_utf8_finish(result)[1]);
            } catch (e) {
                reject(e);
            }
        }));
        // Stopped, or replaced by a newer box.
        if (this._reading !== process)
            return;
        this._stopReading();
        const text = output?.trim();
        if (process.get_if_exited() && process.get_exit_status() === 124) {
            this._notify('Reading took too long', 'Try a smaller box.');
        } else if (!process.get_successful()) {
            this._notify('Could not read the text', 'Run: sudo apt install tesseract-ocr tesseract-ocr-eng');
        } else if (text) {
            this._clipboard.setText(text);
            this._notify('Text copied', preview(text));
        } else {
            this._notify('No text found', 'Try a box with larger or clearer text.');
        }
    }

    _stopReading() {
        if (this._readTimer)
            GLib.source_remove(this._readTimer);
        this._readTimer = 0;
        // Does nothing to a program that has already finished.
        this._reading?.send_signal(15);
        this._reading = null;
    }

    _notify(title, body, buttonLabel = null, onClick = null, gicon = null) {
        if (!this._source) {
            this._source = new MessageTray.Source({title: 'Hissu Tools', iconName: 'applications-utilities-symbolic'});
            this._source.connect('destroy', () => (this._source = null));
            Main.messageTray.add(this._source);
        }
        const notification = new MessageTray.Notification({source: this._source, title, body, gicon, isTransient: true});
        if (buttonLabel) {
            notification.addAction(buttonLabel, onClick);
            notification.connect('activated', onClick);
        }
        this._source.addNotification(notification);
    }

    // Moves a new screenshot to the folder and name chosen in the settings.
    _placeScreenshot(file) {
        const path = file.get_path();
        if (!path || !this._on('snip'))
            return file;
        try {
            const to = placeScreenshot(path, this._settings.screenshots);
            return to === path ? file : Gio.File.new_for_path(to);
        } catch (e) {
            this._notify('Could not move the snip', `${e.message}. It stays where GNOME saved it.`);
            return file;
        }
    }

    _offerMarkUp(file) {
        if (!this._on('snip'))
            return;
        const app = GLib.build_filenamev([Config.dataDir(), 'app', 'main.js']);
        const path = file.get_path();
        if (!path || !GLib.file_test(app, GLib.FileTest.EXISTS))
            return;
        this._notify('Snip saved', 'Draw on it or blur private parts', 'Mark Up', () => {
            this._guard?.run('snip', () => this._runApp('--edit %f', [file]));
        }, new Gio.FileIcon({file}));
    }

    // At most once a day. The network is used by a separate small program.
    _checkForUpdate() {
        if (!this._settings.checkUpdates)
            return;
        const state = GLib.build_filenamev([Config.dataDir(), 'update.json']);
        const script = GLib.build_filenamev([Config.dataDir(), 'app', 'update-check.js']);
        try {
            if (!GLib.file_test(script, GLib.FileTest.EXISTS) ||
                Date.now() - (Config.readJson(state, {})?.checked ?? 0) < DAY)
                return;
            Config.writeJson(state, {checked: Date.now()});
            const process = Gio.Subprocess.new(['gjs', '-m', script], Gio.SubprocessFlags.STDOUT_PIPE);
            process.communicate_utf8_async(null, null, (p, result) => {
                const version = p.communicate_utf8_finish(result)[1]?.trim();
                if (version && this._settings)
                    this._announceUpdate(version);
            });
        } catch (e) {
            console.warn(`hissu-tools: update check failed: ${e.message}`);
        }
    }

    _announceUpdate(version) {
        this._notify(`Hissu Tools ${version} is ready`, 'Open the settings to update.',
            'Open', () => this._runApp('--page general'));
    }

    _switchedOff(id) {
        const title = MODULES.find(m => m.id === id)?.title ?? id;
        Main.notify('Hissu Tools', `${title} stopped working and was switched off. Open Hissu Tools to try it again.`);
        // Let the failing call finish before shortcuts change.
        this._applySoon();
    }

    _applySoon() {
        this._applyId ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._applyId = 0;
            this._apply();
            return GLib.SOURCE_REMOVE;
        });
    }

    // ---- D-Bus, used by the settings app ----

    GetStatus() {
        // Tesseract may have been installed or removed since the keys were taken.
        if (this._supported('textgrab') !== this._canRead)
            this._applySoon();
        return JSON.stringify({
            version: this.metadata.version,
            release: VERSION,
            clashes: Object.keys(this._clashes),
            owners: this._clashes,
            off: MODULES.map(m => m.id).filter(id => this._guard.isOff(id)),
            unsupported: MODULES.map(m => m.id).filter(id => !this._supported(id)),
            historyCount: this._history?.items.length ?? 0,
        });
    }

    Reload() {
        this._reload();
    }

    ClearHistory(keepPinned) {
        this._guard.run('clipboard', () => this._history?.clear(keepPinned));
    }

    ResetModule(id) {
        this._guard.reset(id);
        this._apply();
    }

    Open(id) {
        this._open(id);
    }
}
