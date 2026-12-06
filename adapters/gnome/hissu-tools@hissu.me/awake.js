// "Keep awake" switch in Quick Settings.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

const INHIBIT_SUSPEND_AND_IDLE = 4 | 8;

const session = (method, params, reply) => new Promise((resolve, reject) => {
    Gio.DBus.session.call('org.gnome.SessionManager', '/org/gnome/SessionManager',
        'org.gnome.SessionManager', method, params, reply, Gio.DBusCallFlags.NONE, -1, null,
        (bus, result) => {
            try {
                resolve(bus.call_finish(result).recursiveUnpack());
            } catch (e) {
                reject(e);
            }
        });
});

const Toggle = GObject.registerClass(
class HissuAwakeToggle extends QuickToggle {
    _init() {
        super._init({title: 'Keep Awake', iconName: 'weather-clear-symbolic', toggleMode: true});
    }
});

export class Awake {
    constructor(run) {
        this._cookie = 0;
        this._indicator = new SystemIndicator();
        this._icon = this._indicator._addIndicator();
        this._icon.icon_name = 'weather-clear-symbolic';
        this._icon.visible = false;
        this.toggle = new Toggle();
        this.toggle.connect('clicked', () => run(() => this.set(this.toggle.checked)));
        this._indicator.quickSettingsItems.push(this.toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    async set(on) {
        this.toggle.checked = on;
        this._icon.visible = on;
        if (on && !this._cookie && !this._asking) {
            this._asking = true;
            const [cookie] = await session('Inhibit', new GLib.Variant('(susu)',
                ['hissu-tools', 0, 'Keep awake', INHIBIT_SUSPEND_AND_IDLE]), new GLib.VariantType('(u)'))
                .finally(() => (this._asking = false));
            // The switch may have been turned off while we waited.
            if (this._destroyed || !this.toggle.checked)
                await session('Uninhibit', new GLib.Variant('(u)', [cookie]), null);
            else
                this._cookie = cookie;
        } else if (!on && this._cookie) {
            const cookie = this._cookie;
            this._cookie = 0;
            await session('Uninhibit', new GLib.Variant('(u)', [cookie]), null);
        }
    }

    destroy() {
        this._destroyed = true;
        if (this._cookie)
            session('Uninhibit', new GLib.Variant('(u)', [this._cookie]), null).catch(console.error);
        this._cookie = 0;
        this.toggle.destroy();
        this._indicator.destroy();
    }
}
