// The settings window and welcome screen.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import * as Config from '../core/config.js';
import {blocking, normalize, replace} from '../core/clash.js';
import {GROUPS, MODULES} from '../core/modules.js';
import * as Shell from './shell.js';
import {AppearancePage} from './appearance-page.js';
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
        super._init({application, title: 'Hissu Tools', default_width: 720, default_height: 720});
        this.add_css_class('hissu'); // keeps GTK's own window classes
        this.settings = Config.load();
        this.status = null;
        this._rows = new Map();
        this._syncing = false;

        const stack = new Adw.ViewStack();
        stack.add_titled_with_icon(this._toolsPage(), 'tools', 'Tools', 'view-grid-symbolic');
        stack.add_titled_with_icon(this._clipboardPage(), 'clipboard', 'Clipboard', 'edit-paste-symbolic');
        this.appearance = new AppearancePage(this);
        stack.add_titled_with_icon(this.appearance, 'appearance', 'Appearance', 'applications-graphics-symbolic');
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
            return false;
        });
        this.connect('notify::is-active', () => this.is_active && this.refresh());
        this.refresh();
    }

    async refresh() {
        this.settings = Config.load();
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
            box.visible = !(this.status?.unsupported.includes(id) ?? false);
            toggle.active = this.settings.modules[id] && !off;
            toggle.sensitive = !off;
            retry.visible = off;
            box.subtitle = off ? 'Stopped working and was switched off'
                : clash ? 'Shortcut already in use. Click it to fix.' : module.text;
            if (button) {
                button.label = shortcutText(this.settings.shortcuts[id]);
                button.sensitive = this.settings.modules[id] && !off;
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
        this.appearance.sync(this.settings.appearance);
        this.tray.active = this.settings.trayIcon;
        this.updates.automatic.active = this.settings.checkUpdates;
        this.position.selected = Math.max(0, POSITIONS.indexOf(this.settings.popupPosition));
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

        const other = new Adw.PreferencesGroup({title: 'Setup'});
        const welcome = new Adw.ActionRow({title: 'Welcome screen', activatable: true});
        welcome.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
        welcome.connect('activated', () => this.showWelcome());
        const reset = new Adw.ActionRow({title: 'Reset shortcuts', subtitle: 'Back to the Windows style keys',
            activatable: true});
        reset.connect('activated', () => {
            this.change(s => (s.shortcuts = Config.defaults().shortcuts));
            this.toast('Shortcuts reset');
            this._refreshSoon();
        });
        other.add(welcome);
        other.add(reset);
        page.add(look);
        page.add(background);
        page.add(this.updates.group);
        page.add(other);
        return page;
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
        const taken = MODULES.filter(m => checks.has(m.id) && this.settings.shortcuts[m.id])
            .map(m => ({module: m, keys: this.settings.shortcuts[m.id]}))
            .filter(t => blocking(t.module.id, t.keys).length);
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
