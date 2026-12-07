// The top bar icon: the tools stay reachable when the app window is closed.
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const ITEMS = [['clipboard', 'Clipboard history'], ['emoji', 'Emoji and symbols'],
    ['snip', 'Take a snip'], ['textgrab', 'Copy text from screen'], ['colorpicker', 'Pick a colour'], ['snap', 'Snap layouts'],
    ['snippets', 'Text snippets'], ['launcher', 'Launcher and calculator']];

export class Tray {
    // actions: isOn(id), open(id), isPaused(), setPaused(bool), openSettings()
    constructor(actions) {
        this._actions = actions;
        this._later = 0;
        this.button = new PanelMenu.Button(0.5, 'Hissu Tools');
        this.button.add_child(new St.Icon({
            icon_name: 'applications-utilities-symbolic', style_class: 'system-status-icon'}));

        this.items = {};
        for (const [id, title] of ITEMS) {
            const item = new PopupMenu.PopupMenuItem(title);
            item.connect('activate', () => this._afterClose(() => actions.open(id)));
            this.button.menu.addMenuItem(item);
            this.items[id] = item;
        }
        this.button.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this.pause = new PopupMenu.PopupSwitchMenuItem('Pause clipboard', false);
        this.pause.connect('toggled', (_item, on) => actions.setPaused(on));
        this.button.menu.addMenuItem(this.pause);
        this.settings = new PopupMenu.PopupMenuItem('Settings');
        this.settings.connect('activate', () => actions.openSettings());
        this.button.menu.addMenuItem(this.settings);

        this.button.menu.connect('open-state-changed', (_menu, open) => open && this.sync());
        this.sync();
        Main.panel.addToStatusArea('hissu-tools', this.button);
    }

    // Only tools that are switched on are listed.
    sync() {
        for (const [id, item] of Object.entries(this.items))
            item.visible = this._actions.isOn(id);
        this.pause.visible = this._actions.isOn('clipboard');
        this.pause.setToggleState(this._actions.isPaused());
    }

    // The menu holds the keyboard until it has closed, and the window needs it back.
    _afterClose(fn) {
        if (this._later)
            GLib.source_remove(this._later);
        this._later = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
            this._later = 0;
            fn();
            return GLib.SOURCE_REMOVE;
        });
    }

    destroy() {
        if (this._later)
            GLib.source_remove(this._later);
        this._later = 0;
        this.button.destroy();
    }
}
