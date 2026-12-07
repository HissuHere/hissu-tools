// The settings window and welcome screen.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import * as Config from '../core/config.js';
import {PRESET_NAMES, PRESETS, presetOf} from '../core/presets.js';
import {DEFAULT_NAME, expandFolder} from '../core/screenshots.js';
import {blocking, normalize, replace, usedKeys} from '../core/clash.js';
import {GROUPS, MODULES} from '../core/modules.js';
import * as Shell from './shell.js';
import {AppearancePage} from './appearance-page.js';
import * as Backup from './backup.js';
import {SnippetsPage} from './snippets-page.js';
import {applyLook, pageHeading, toolIcon} from './look.js';
import {updatesGroup} from './updates-group.js';
import {VERSION} from '../core/version.js';

const POSITIONS = ['pointer', 'center', 'bottom'];

const shortcutText = accelerator => {
    if (!accelerator)
        return 'Off';
    const [ok, key, mods] = Gtk.accelerator_parse(accelerator);
    return ok ? Gtk.accelerator_get_label(key, mods) : accelerator;
};

export const SettingsWindow = GObject.registerClass(
class HissuSettingsWindow extends Adw.ApplicationWindow {
    _init(application) {
        super._init({application, title: 'Hissu Tools', default_width: 800, default_height: 720});
        this.add_css_class('hissu'); // keeps GTK's own window classes
        this.settings = Config.load();
        this.status = null;
        this._rows = new Map();
        this._syncing = false;

        const stack = new Adw.ViewStack();
        stack.add_titled_with_icon(this._toolsPage(), 'tools', 'Tools', 'view-grid-symbolic');
        stack.add_titled_with_icon(this._clipboardPage(), 'clipboard', 'Clipboard', 'edit-paste-symbolic');
        // These two take longest to build, so they are filled in just after the window appears.
        this.snippetsPage = this.appearance = null;
        const snippets = new Adw.Bin(), appearance = new Adw.Bin();
        stack.add_titled_with_icon(snippets, 'snippets', 'Snippets', 'text-x-generic-symbolic');
        stack.add_titled_with_icon(appearance, 'appearance', 'Appearance', 'applications-graphics-symbolic');
        let later = GLib.idle_add(GLib.PRIORITY_LOW, () => {
            later = 0;
            snippets.child = this.snippetsPage = new SnippetsPage(this);
            appearance.child = this.appearance = new AppearancePage(this);
            this.appearance.sync(this.settings.appearance);
            return GLib.SOURCE_REMOVE;
        });
        stack.add_titled_with_icon(this._generalPage(), 'general', 'General', 'emblem-system-symbolic');

        const header = new Adw.HeaderBar({
            title_widget: new Adw.ViewSwitcher({stack, policy: Adw.ViewSwitcherPolicy.WIDE}),
        });
        this.banner = new Adw.Banner();
        this.toasts = new Adw.ToastOverlay({child: stack});
        const view = new Adw.ToolbarView({content: this.toasts});
        view.add_top_bar(header);
        view.add_top_bar(this.banner);
        this.set_content(view);
        this.stack = stack;

        const watcher = Shell.watchRunning(() => this.refresh());
        const stop = Config.watch(() => this.refresh());
        this.connect('close-request', () => {
            Gio.bus_unwatch_name(watcher);
            stop();
            if (later)
                GLib.source_remove(later);
            return false;
        });
        this.connect('notify::is-active', () => this.is_active && this.refresh());
        this.refresh();
    }

    async refresh() {
        this.settings = Config.load();
        this.snippetsPage?.reload();
        this.status = await Shell.status();
        this._syncing = true;

        const gnome = (GLib.getenv('XDG_CURRENT_DESKTOP') ?? '').includes('GNOME');
        this.banner.title = !gnome ? 'Only GNOME is supported so far'
            : 'The tools are not running yet. Log out and back in to finish setup.';
        // After an update the shell keeps the old code until the next log in.
        const stale = !!this.status && this.status.release !== VERSION;
        if (stale)
            this.banner.title = 'Log out and back in to finish updating.';
        this.banner.revealed = !gnome || !this.status || stale;

        for (const [id, row] of this._rows) {
            const {toggle, button, retry, box, module} = row;
            const off = this.status?.off.includes(id) ?? false;
            const clash = this.status?.clashes.includes(id) ?? false;
            const unsupported = this.status?.unsupported.includes(id) ?? false;
            // This one only needs a program, so say which instead of hiding it.
            const missing = unsupported && id === 'textgrab';
            box.visible = !unsupported || missing;
            toggle.active = this.settings.modules[id] && !off && !missing;
            toggle.sensitive = !off && !missing;
            retry.visible = off;
            box.subtitle_selectable = missing; // so the command can be copied
            box.subtitle = missing ? 'Needs Tesseract. In a terminal:\nsudo apt install tesseract-ocr'
                : off ? 'Stopped working and was switched off'
                : clash ? 'Shortcut already in use. Click it to fix.' : module.text;
            if (button) {
                button.label = shortcutText(this.settings.shortcuts[id]);
                button.sensitive = this.settings.modules[id] && !off && !missing;
                if (clash)
                    button.add_css_class('warning');
                else
                    button.remove_css_class('warning');
            }
        }
        const {clipboard} = this.settings;
        this.pause.active = clipboard.paused;
        this.maxItems.value = clipboard.maxItems;
        this.maxDays.value = clipboard.maxDays;
        applyLook(this.settings.appearance);
        this.appearance?.sync(this.settings.appearance);
        this.tray.active = this.settings.trayIcon;
        this.updates.automatic.active = this.settings.checkUpdates;
        this.position.selected = Math.max(0, POSITIONS.indexOf(this.settings.popupPosition));
        this._showStyle(presetOf(this.settings.shortcuts));
        const shots = this.settings.screenshots;
        this.shotFolder.subtitle = shots.folder || 'The Screenshots folder in Pictures';
        const focus = this.get_focus();
        if (!focus?.is_ancestor(this.shotName) && this.shotName.text !== shots.name)
            this.shotName.text = shots.name;
        this._syncing = false;
    }

    change(mutate) {
        if (this._syncing)
            return;
        try {
            this.settings = Config.update(mutate);
        } catch (e) {
            this.toast(`Could not save: ${e.message}`);
        }
    }

    toast(title) {
        this.toasts.add_toast(new Adw.Toast({title}));
    }

    _toolsPage() {
        const page = new Adw.PreferencesPage();
        page.add(pageHeading('Your tools', 'Switch off what you do not need. Click a shortcut to change it.'));
        const groups = new Map(GROUPS.map(([id, title]) => [id, new Adw.PreferencesGroup({title})]));
        for (const module of MODULES) {
            const box = new Adw.ActionRow({title: module.title, subtitle: module.text});
            box.add_prefix(toolIcon(module.id));

            const retry = new Gtk.Button({label: 'Try again', valign: Gtk.Align.CENTER, visible: false});
            retry.connect('clicked', async () => {
                await Shell.call('ResetModule', Shell.string(module.id)).catch(e => this.toast(e.message));
                this.refresh();
            });
            box.add_suffix(retry);

            let button = null;
            if (module.shortcut) {
                button = new Gtk.Button({valign: Gtk.Align.CENTER, css_classes: ['flat'],
                    tooltip_text: 'Change shortcut'});
                button.connect('clicked', () => this._editShortcut(module));
                box.add_suffix(button);
            }
            const toggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
            toggle.update_property([Gtk.AccessibleProperty.LABEL], [module.title]);
            toggle.connect('notify::active', () => {
                this.change(s => (s.modules[module.id] = toggle.active));
                button?.set_sensitive(toggle.active);
                this._refreshSoon();
            });
            box.add_suffix(toggle);
            groups.get(module.group).add(box);
            this._rows.set(module.id, {box, toggle, button, retry, module});
        }
        groups.forEach(group => page.add(group));
        return page;
    }

    // Give the extension time to read the file and take the new keys.
    _refreshSoon() {
        if (this._syncing || this._soon)
            return;
        this._soon = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            this._soon = 0;
            this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _clipboardPage() {
        const page = new Adw.PreferencesPage();
        page.add(pageHeading('Clipboard', 'What is kept, and for how long.'));
        const history = new Adw.PreferencesGroup({
            title: 'History', description: 'Kept only on this computer. Passwords marked as secret are skipped.',
        });
        this.pause = new Adw.SwitchRow({title: 'Pause', subtitle: 'New copies are not kept'});
        this.pause.connect('notify::active', () => this.change(s => (s.clipboard.paused = this.pause.active)));
        this.maxItems = Adw.SpinRow.new_with_range(10, 1000, 10);
        this.maxItems.title = 'Items to keep';
        this.maxItems.subtitle = 'Pinned items do not count';
        this.maxItems.connect('notify::value', () => this.change(s => (s.clipboard.maxItems = this.maxItems.value)));
        this.maxDays = Adw.SpinRow.new_with_range(0, 365, 1);
        this.maxDays.title = 'Days to keep';
        this.maxDays.subtitle = '0 keeps them until the limit above';
        this.maxDays.connect('notify::value', () => this.change(s => (s.clipboard.maxDays = this.maxDays.value)));
        [this.pause, this.maxItems, this.maxDays].forEach(row => history.add(row));

        const danger = new Adw.PreferencesGroup();
        const clear = new Adw.ButtonRow({title: 'Clear History'});
        clear.add_css_class('destructive-action');
        clear.connect('activated', () => this._confirmClear());
        danger.add(clear);
        page.add(history);
        page.add(danger);
        return page;
    }

    _confirmClear() {
        const dialog = new Adw.AlertDialog({
            heading: 'Clear history?', body: 'Pinned items are kept unless you remove everything.',
        });
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('all', 'Remove Everything');
        dialog.add_response('unpinned', 'Clear');
        dialog.set_response_appearance('all', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.set_response_appearance('unpinned', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', async (_d, response) => {
            if (response === 'cancel')
                return;
            try {
                await Shell.call('ClearHistory', Shell.boolean(response === 'unpinned'));
                this.toast('History cleared');
            } catch {
                this.toast('The tools are not running, so nothing was cleared');
            }
        });
        dialog.present(this);
    }

    _generalPage() {
        const page = new Adw.PreferencesPage();
        page.add(pageHeading('General', 'Popups, top bar icon, updates and setup.'));
        const look = new Adw.PreferencesGroup({title: 'Popups', description: 'Colours and effects are on the Appearance page.'});
        this.position = new Adw.ComboRow({
            title: 'Open clipboard and emoji', model: Gtk.StringList.new(['At the pointer', 'In the middle', 'At the bottom']),
        });
        this.position.connect('notify::selected',
            () => this.change(s => (s.popupPosition = POSITIONS[this.position.selected])));
        look.add(this.position);

        const background = new Adw.PreferencesGroup({title: 'Top bar',
            description: 'The tools keep running after you close this window.'});
        this.tray = new Adw.SwitchRow({title: 'Show an icon in the top bar',
            subtitle: 'Open the tools and settings from there'});
        this.tray.connect('notify::active', () => this.change(s => (s.trayIcon = this.tray.active)));
        background.add(this.tray);

        this.updates = updatesGroup(this);
        const keys = new Adw.PreferencesGroup({title: 'Shortcuts',
            description: 'Mac style uses the Super key where a Mac uses Command.'});
        this.styleModel = new Gtk.StringList();
        this.styleRow = new Adw.ComboRow({title: 'Shortcut style', model: this.styleModel});
        this.styleRow.connect('notify::selected', () => {
            const name = this._styles?.[this.styleRow.selected];
            if (this._syncing || !PRESETS[name])
                return;
            this.change(s => (s.shortcuts = {...s.shortcuts, ...PRESETS[name]}));
            this.toast(`${PRESET_NAMES[name]} shortcuts are on`);
            this._refreshSoon();
        });
        keys.add(this.styleRow);

        const shots = new Adw.PreferencesGroup({title: 'Screenshots',
            description: 'Where snips are saved, and what they are called. The screen recorder is not changed.'});
        this.shotFolder = new Adw.ActionRow({title: 'Folder', subtitle: ''});
        const choose = new Gtk.Button({label: 'Choose…', valign: Gtk.Align.CENTER});
        choose.connect('clicked', () => this._chooseFolder());
        const reset = new Gtk.Button({icon_name: 'edit-undo-symbolic', valign: Gtk.Align.CENTER,
            css_classes: ['flat'], tooltip_text: 'Use the default folder'});
        reset.update_property([Gtk.AccessibleProperty.LABEL], ['Use the default folder']);
        reset.connect('clicked', () => {
            this.change(s => (s.screenshots.folder = ''));
            this.refresh();
        });
        this.shotFolder.add_suffix(reset);
        this.shotFolder.add_suffix(choose);
        this.shotName = new Adw.EntryRow({title: 'Name ({date} and {time} are filled in)', show_apply_button: true});
        this.shotName.connect('apply', () => {
            this.change(s => (s.screenshots.name = this.shotName.text.trim() || DEFAULT_NAME));
            this.refresh();
        });
        shots.add(this.shotFolder);
        shots.add(this.shotName);

        const backup = new Adw.PreferencesGroup({title: 'Backup',
            description: 'Settings and snippets, in one file. The clipboard history is not included.'});
        const exportRow = new Adw.ActionRow({title: 'Export settings…', activatable: true});
        exportRow.add_suffix(new Gtk.Image({icon_name: 'document-save-symbolic'}));
        exportRow.connect('activated', () => this._export());
        const importRow = new Adw.ActionRow({title: 'Import settings…', activatable: true});
        importRow.add_suffix(new Gtk.Image({icon_name: 'document-open-symbolic'}));
        importRow.connect('activated', () => this._import());
        backup.add(exportRow);
        backup.add(importRow);

        const other = new Adw.PreferencesGroup({title: 'Setup'});
        const welcome = new Adw.ActionRow({title: 'Welcome screen', activatable: true});
        welcome.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
        welcome.connect('activated', () => this.showWelcome());
        const resetKeys = new Adw.ActionRow({title: 'Reset shortcuts', subtitle: 'Back to the Windows style keys',
            activatable: true});
        resetKeys.connect('activated', () => {
            this.change(s => (s.shortcuts = Config.defaults().shortcuts));
            this.toast('Shortcuts reset');
            this._refreshSoon();
        });
        other.add(welcome);
        other.add(resetKeys);
        page.add(look);
        page.add(keys);
        page.add(shots);
        page.add(background);
        page.add(backup);
        page.add(this.updates.group);
        page.add(other);
        return page;
    }

    // Windows and Mac are always listed; Custom only appears when the keys are your own.
    _showStyle(current) {
        this._styles = [...Object.keys(PRESETS), ...(current === 'custom' ? ['custom'] : [])];
        this.styleModel.splice(0, this.styleModel.get_n_items(),
            this._styles.map(n => PRESET_NAMES[n] ?? 'Custom (your own keys)'));
        this.styleRow.selected = this._styles.indexOf(current);
    }

    _chooseFolder() {
        const dialog = new Gtk.FileDialog({title: 'Screenshot folder'});
        const start = expandFolder(this.settings.screenshots.folder);
        if (start && GLib.file_test(start, GLib.FileTest.IS_DIR))
            dialog.initial_folder = Gio.File.new_for_path(start);
        dialog.select_folder(this, null, (_d, result) => {
            try {
                const path = dialog.select_folder_finish(result).get_path();
                this.change(s => (s.screenshots.folder = path));
                this.refresh();
            } catch {
                // Closed without choosing.
            }
        });
    }

    _export() {
        const dialog = new Gtk.FileDialog({title: 'Export settings', initial_name: Backup.suggestedName()});
        dialog.save(this, null, (_d, result) => {
            try {
                const file = dialog.save_finish(result);
                Backup.exportTo(file.get_path());
                this.toast('Settings exported');
            } catch (e) {
                if (!e.matches?.(Gtk.DialogError, Gtk.DialogError.DISMISSED))
                    this.toast(`Could not export: ${e.message}`);
            }
        });
    }

    _import() {
        const dialog = new Gtk.FileDialog({title: 'Import settings'});
        dialog.open(this, null, (_d, result) => {
            try {
                this._confirmImport(Backup.readBackup(dialog.open_finish(result).get_path()));
            } catch (e) {
                if (!e.matches?.(Gtk.DialogError, Gtk.DialogError.DISMISSED))
                    this.toast(e.message);
            }
        });
    }

    _confirmImport(backup) {
        const count = backup.snippets.length;
        const dialog = new Adw.AlertDialog({heading: 'Import these settings?',
            body: `This replaces your settings and your snippets with the ones in the file (${count} snippet${count === 1 ? '' : 's'}). ` +
                'Your clipboard history is not touched.'});
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('import', 'Import');
        dialog.set_response_appearance('import', Adw.ResponseAppearance.SUGGESTED);
        dialog.connect('response', async (_d, response) => {
            if (response !== 'import')
                return;
            try {
                Backup.apply(backup);
                this.toast('Settings imported');
                await Shell.call('Reload').catch(() => {});
                this.refresh();
                this._refreshSoon();
            } catch (e) {
                this.toast(`Could not import: ${e.message}`);
            }
        });
        dialog.present(this);
    }

    setShortcut(id, accelerator) {
        this.change(s => (s.shortcuts[id] = accelerator));
        this.refresh();
        this._refreshSoon();
    }

    _editShortcut(module) {
        const label = new Gtk.Label({
            label: 'Press the new keys.\nBackspace turns the shortcut off. Esc cancels.\n' +
                'If GNOME asks about shortcuts, choose Allow.',
            justify: Gtk.Justification.CENTER, wrap: true,
        });
        const dialog = new Adw.AlertDialog({heading: module.title, extra_child: label});
        const current = this.settings.shortcuts[module.id];
        const clashing = this.status?.clashes.includes(module.id) && current;
        if (clashing)
            this._describeClash(dialog, label, module, current);
        dialog.add_response('cancel', 'Cancel');

        const keys = new Gtk.EventControllerKey({propagation_phase: Gtk.PropagationPhase.CAPTURE});
        keys.connect('key-pressed', (_c, keyval, _code, state) => {
            const mods = state & Gtk.accelerator_get_default_mod_mask();
            const key = Gdk.keyval_to_lower(keyval);
            if (!mods && key === Gdk.KEY_Escape)
                return false;
            if (!mods && key === Gdk.KEY_BackSpace) {
                this.setShortcut(module.id, '');
                dialog.close();
                return true;
            }
            // Plain letters would stop you typing, so a modifier is required.
            const strong = mods & ~Gdk.ModifierType.SHIFT_MASK;
            if (!strong || !Gtk.accelerator_valid(key, mods))
                return !!mods;
            const accelerator = Gtk.accelerator_name(key, mods);
            const taken = MODULES.find(m => m.id !== module.id && this.settings.shortcuts[m.id] &&
                normalize(this.settings.shortcuts[m.id]) === normalize(accelerator));
            if (taken) {
                label.label = `${shortcutText(accelerator)} is used by “${taken.title}”. Try other keys.`;
                return true;
            }
            this.setShortcut(module.id, accelerator);
            dialog.close();
            return true;
        });
        dialog.add_controller(keys);
        // Without this the desktop keeps Super combinations for itself.
        dialog.connect('map', () => this.get_surface().inhibit_system_shortcuts(null));
        dialog.connect('closed', () => {
            this.get_surface()?.restore_system_shortcuts();
        });
        dialog.present(this);
    }

    _describeClash(dialog, label, module, accelerator) {
        const clashes = blocking(module.id, accelerator);
        const keys = shortcutText(accelerator);
        if (!clashes.length) {
            const owner = this.status?.owners[module.id] || 'another app or extension';
            label.label = `${keys} is used by ${owner}. Turn it off there, or press other keys.`;
            return;
        }
        label.label = `${keys} is used by your desktop (${clashes.map(c => c.key.replace(/-/g, ' ')).join(', ')}). ` +
            'Replace it, or press other keys. Uninstalling gives it back.';
        dialog.add_response('replace', 'Replace');
        dialog.set_response_appearance('replace', Adw.ResponseAppearance.SUGGESTED);
        dialog.connect('response', async (_d, response) => {
            if (response !== 'replace')
                return;
            replace(accelerator, clashes);
            await Shell.call('Reload').catch(e => this.toast(e.message));
            this.refresh();
        });
    }

    showWelcome() {
        if (this._welcome)
            return;
        const page = new Adw.PreferencesPage();
        const intro = new Adw.PreferencesGroup({
            title: 'Pick your tools',
            description: 'Shortcuts follow Windows. You can change any of this later.',
        });
        const checks = new Map();
        for (const module of MODULES) {
            if (this.status?.unsupported.includes(module.id))
                continue;
            const check = new Gtk.CheckButton({active: this.settings.modules[module.id], valign: Gtk.Align.CENTER});
            const keys = this.settings.shortcuts[module.id];
            const row = new Adw.ActionRow({title: module.title, activatable_widget: check,
                subtitle: keys ? shortcutText(keys) : module.text});
            row.add_prefix(check);
            row.add_prefix(toolIcon(module.id));
            intro.add(row);
            checks.set(module.id, check);
        }

        // Keys the desktop already uses. Asked first, so it is seen before pressing Start.
        const used = usedKeys();
        const taken = MODULES.filter(m => checks.has(m.id) && this.settings.shortcuts[m.id])
            .map(m => ({module: m, keys: this.settings.shortcuts[m.id]}))
            .filter(t => blocking(t.module.id, t.keys, used).length);
        let takeOver = null;
        if (taken.length) {
            const group = new Adw.PreferencesGroup({title: 'Keys your desktop already uses'});
            takeOver = new Adw.SwitchRow({title: 'Use them for Hissu Tools', active: true,
                subtitle: `${taken.map(t => `${shortcutText(t.keys)} for ${t.module.title.toLowerCase()}`).join(', ')}. ` +
                    'Uninstalling gives them back.'});
            group.add(takeOver);
            page.add(group);
        }
        page.add(intro);

        const done = new Gtk.Button({label: 'Start Using Hissu Tools', halign: Gtk.Align.CENTER,
            css_classes: ['pill', 'suggested-action'], margin_top: 12, margin_bottom: 12});
        const view = new Adw.ToolbarView({content: page});
        view.add_top_bar(new Adw.HeaderBar({title_widget: new Adw.WindowTitle({title: 'Welcome'})}));
        view.add_bottom_bar(done);
        const dialog = new Adw.Dialog({child: view, content_width: 480, content_height: 640});
        done.connect('clicked', async () => {
            if (takeOver?.active) {
                for (const t of taken) {
                    if (checks.get(t.module.id).active)
                        replace(t.keys);
                }
            }
            this.change(s => {
                s.setupDone = true;
                checks.forEach((check, id) => (s.modules[id] = check.active));
            });
            dialog.close();
            await Shell.call('Reload').catch(() => {}); // not running until the next log in
            this.refresh();
            this._refreshSoon();
        });
        this._welcome = dialog;
        dialog.connect('closed', () => (this._welcome = null));
        dialog.present(this);
    }
});
