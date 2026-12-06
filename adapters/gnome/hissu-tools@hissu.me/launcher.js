// Type to open an app or to do a sum.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';

import {Popup} from './popup.js';
import {rank} from './core/apps.js';
import {calculate} from './core/calc.js';

const label = (text, styleClass, props = {}) => {
    const actor = new St.Label({text, style_class: styleClass, ...props});
    actor.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return actor;
};

export class Launcher {
    // actions: copy(text), launch(app)
    constructor(actions) {
        this.actions = actions;
        this.popup = null;
    }

    open() {
        this.close();
        // The list of apps is read each time, so a new app is found at once.
        this.apps = Gio.AppInfo.get_all().filter(a => a.should_show())
            .map(app => ({app, id: app.get_id(), name: app.get_name() ?? '',
                keywords: [app.get_generic_name(), app.get_description(), ...(app.get_keywords?.() ?? [])]
                    .filter(Boolean).join(' ')}));
        this.popup = new Popup('hissu-launcher', event => this._key(event));
        this.popup.connect('closed', () => (this.popup = null));
        this.search = new St.Entry({style_class: 'hissu-search', can_focus: true, x_expand: true,
            hint_text: 'Open an app or type a sum'});
        this.search.clutter_text.connect('text-changed', () => this._fill());
        this.list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
        this.scroll = new St.ScrollView({style_class: 'hissu-scroll', hscrollbar_policy: St.PolicyType.NEVER,
            overlay_scrollbars: true, y_expand: true});
        this.scroll.child = this.list;
        this.popup.panel.add_child(this.search);
        this.popup.panel.add_child(this.scroll);
        this._fill();
        this.popup.open('center', this.search.clutter_text);
    }

    close(now = false) {
        this.popup?.close(now);
    }

    _fill() {
        this.list.destroy_all_children();
        this.cells = [];
        const query = this.search.text.trim();
        const answer = calculate(query);
        if (answer !== null) {
            const body = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
            body.add_child(label(`= ${answer}`, 'hissu-answer'));
            body.add_child(label('Press Enter to copy the answer', 'hissu-dim', {opacity: 160}));
            this._add(body, null, () => this.actions.copy(answer), 'Copy the answer');
        }
        for (const {app, name} of rank(this.apps, query)) {
            const line = new St.BoxLayout({y_align: Clutter.ActorAlign.CENTER, style_class: 'hissu-app'});
            line.add_child(new St.Icon({gicon: app.get_icon() ?? Gio.ThemedIcon.new('application-x-executable'),
                icon_size: 28}));
            line.add_child(label(name, 'hissu-text', {y_align: Clutter.ActorAlign.CENTER}));
            this._add(line, null, () => this.actions.launch(app), `Open ${name}`);
        }
        if (!this.cells.length && query) {
            this.list.add_child(new St.Label({style_class: 'hissu-empty', text: 'Nothing matches', opacity: 170,
                x_align: Clutter.ActorAlign.CENTER}));
        }
        this.scroll.visible = this.cells.length > 0 || !!query;
        this._select(0);
        this.popup.refit();
    }

    _add(child, _unused, activate, name) {
        const row = new St.Button({style_class: 'hissu-row hissu-launcher-row', child, x_expand: true,
            accessible_name: name, track_hover: true});
        row.connect('clicked', () => this._activate(activate));
        this.list.add_child(row);
        this.cells.push({actor: row, activate});
    }

    _select(index) {
        this.cells[this.selected]?.actor.remove_style_pseudo_class('selected');
        this.selected = Math.max(0, Math.min(index, this.cells.length - 1));
        const cell = this.cells[this.selected];
        if (!cell)
            return;
        cell.actor.add_style_pseudo_class('selected');
        if (this.popup.mapped)
            ensureActorVisibleInScrollView(this.scroll, cell.actor);
    }

    _activate(action) {
        this.close();
        action();
    }

    _key(event) {
        const key = event.get_key_symbol();
        if (key === Clutter.KEY_Down) {
            this._select(this.selected + 1);
        } else if (key === Clutter.KEY_Up) {
            this._select(this.selected - 1);
        } else if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter) {
            const cell = this.cells[this.selected];
            if (!cell)
                return true;
            this._activate(cell.activate);
        } else {
            return false;
        }
        return true;
    }
}
