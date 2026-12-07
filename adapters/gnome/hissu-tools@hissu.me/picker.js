// The Super+V window: clipboard, emoji and symbols.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';

import {holdKeys} from './hold.js';
import {look, Popup} from './popup.js';
import {age, preview} from './core/format.js';
import {SYMBOLS} from './core/symbols.js';
import {expand, find} from './core/snippets.js';

const COLUMNS = 9;
const EMOJI_LIMIT = 400;
// Only this much of a long list is built at once; scrolling down builds more.
const ROWS = 30;
const CHARS = COLUMNS * 10;
// [group number in the emoji data, icon, heading]
const EMOJI_GROUPS = [[0, 'smileys', 'Smileys and feelings'], [1, 'people', 'People'],
    [3, 'animals', 'Animals and nature'], [4, 'food', 'Food and drink'], [5, 'travel', 'Travel and places'],
    [6, 'activities', 'Activities'], [7, 'objects', 'Objects'], [8, 'signs', 'Signs'], [9, 'flags', 'Flags']];
const TITLES = {clipboard: 'Clipboard', emoji: 'Emoji', symbols: 'Symbols', snippets: 'Snippets'};
const ICONS = import.meta.url.replace(/[^/]*$/, 'core/icons/');
// Single-colour line icons, in the tone that suits the background.
const lineIcon = (name, size) => new St.Icon({icon_size: size, gicon: new Gio.FileIcon({
    file: Gio.File.new_for_uri(`${ICONS}${name}-${look.dark ? 'dark' : 'light'}.svg`)})});

const label = (text, styleClass, props = {}) => {
    const actor = new St.Label({text, style_class: styleClass, ...props});
    actor.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return actor;
};

function iconButton(icon, name, onClick, styleClass = '') {
    const button = new St.Button({
        style_class: `icon-button flat hissu-small ${styleClass}`,
        child: new St.Icon({icon_name: icon, icon_size: 16}),
        accessible_name: name,
        can_focus: true,
        y_align: Clutter.ActorAlign.CENTER,
    });
    button.connect('clicked', onClick);
    return button;
}

export class Picker {
    // actions: tabs, history, emoji, snippets, editSnippets, paste(item), copyText(text), setPaused(bool), isPaused(),
    // insert(take, done): paste what take() returns and stay open
    constructor(actions) {
        this.actions = actions;
        this.popup = null;
    }

    open(tab, position) {
        this.close();
        const tabs = this.actions.tabs();
        if (!tabs.length)
            return;
        this.tab = tabs.includes(tab) ? tab : tabs[0];
        this.category = 0;
        this.pending = '';
        this.unhold = null;
        this.popup = new Popup('hissu-picker', event => this._key(event));
        this.popup.connect('closed', () => {
            this._giveKeysBack();
            this.popup = null;
        });
        this._build(tabs);
        this._fill();
        this.popup.open(position, this.search.clutter_text);
    }

    close(now = false) {
        this.popup?.close(now);
    }

    _build(tabs) {
        const panel = this.popup.panel;
        const bar = new St.BoxLayout({style_class: 'hissu-tabs'});
        this.tabButtons = {};
        for (const id of tabs) {
            const content = new St.BoxLayout({style_class: 'hissu-tab-content', x_align: Clutter.ActorAlign.CENTER});
            content.add_child(lineIcon(id, 17));
            content.add_child(new St.Label({text: TITLES[id], y_align: Clutter.ActorAlign.CENTER}));
            const column = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL});
            column.add_child(content);
            column.add_child(new St.Widget({style_class: 'hissu-indicator', x_align: Clutter.ActorAlign.CENTER}));
            const button = new St.Button({style_class: 'button flat hissu-tab', child: column,
                accessible_name: TITLES[id], can_focus: true, x_expand: true});
            button.connect('clicked', () => this._switch(id));
            this.tabButtons[id] = button;
            bar.add_child(button);
        }
        panel.add_child(bar);

        this.search = new St.Entry({style_class: 'hissu-search', can_focus: true, x_expand: true});
        this.search.clutter_text.connect('text-changed', () => this._fill());
        panel.add_child(this.search);

        this.categories = new St.BoxLayout({style_class: 'hissu-categories'});
        panel.add_child(this.categories);

        this.header = new St.BoxLayout({style_class: 'hissu-header'});
        panel.add_child(this.header);

        this.list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
        this.scroll = new St.ScrollView({
            style_class: 'hissu-scroll', hscrollbar_policy: St.PolicyType.NEVER,
            overlay_scrollbars: true, y_expand: true,
        });
        this.scroll.child = this.list;
        this.scroll.vadjustment.connect('notify::value', ({value, page_size: page, upper}) => {
            if (value + page * 2 >= upper)
                this._more?.();
        });
        panel.add_child(this.scroll);

        this.footer = new St.BoxLayout({style_class: 'hissu-footer'});
        panel.add_child(this.footer);
    }

    _switch(tab) {
        this.tab = tab;
        this.category = 0;
        this.search.text = '';
        this._fill();
        this.search.clutter_text.grab_key_focus();
    }

    // keep: how many cells to build at once, so a long list keeps its place.
    _fill(keep = 0) {
        if (!this.popup)
            return;
        this._keep = keep;
        this._more = null; // emptying the list moves the scroll bar
        this.list.destroy_all_children();
        this.categories.destroy_all_children();
        this.footer.destroy_all_children();
        this.header.destroy_all_children();
        for (const [id, button] of Object.entries(this.tabButtons)) {
            if (id === this.tab)
                button.add_style_pseudo_class('checked');
            else
                button.remove_style_pseudo_class('checked');
        }
        this.cells = []; // {actor, activate, item?}
        this.selected = 0;
        this.search.hint_text = this.tab === 'clipboard' ? 'Search what you copied' : `Search ${this.tab}`;
        const query = this.search.text.trim();
        if (this.tab === 'clipboard')
            this._fillClipboard(query);
        else if (this.tab === 'snippets')
            this._fillSnippets(query);
        else
            this._fillGrid(query.toLowerCase());
        this.categories.visible = this.categories.get_n_children() > 0;
        this.footer.visible = this.footer.get_n_children() > 0;
        this.header.visible = this.header.get_n_children() > 0;
        this._select(0);
    }

    // Calls add(index) for a first batch now, and for the next one each time _more is called.
    _batches(count, size, add) {
        let next = 0;
        const build = end => {
            while (next < Math.min(end, count))
                add(next++);
            this._more = next < count ? () => build(next + size) : null;
        };
        build(Math.max(size, this._keep));
    }

    _empty(text) {
        this.list.add_child(new St.Label({
            style_class: 'hissu-empty', text, opacity: 170, x_align: Clutter.ActorAlign.CENTER,
        }));
    }

    _heading(text) {
        return label(text, 'hissu-heading', {x_expand: true, y_align: Clutter.ActorAlign.CENTER});
    }

    _action(text, name, onClick) {
        const button = new St.Button({style_class: 'button flat hissu-text-button', label: text,
            can_focus: true, accessible_name: name});
        button.connect('clicked', onClick);
        return button;
    }

    _fillClipboard(query) {
        const history = this.actions.history();
        // Old items leave even if nothing new was copied.
        if (history.prune())
            history.save();
        history.dropMissing();
        const items = history.list(query);
        const paused = this.actions.isPaused();

        this.header.add_child(this._heading(query ? 'Results' : 'Clipboard'));
        this.header.add_child(this._action(paused ? 'Resume' : 'Pause', paused ? 'Resume' : 'Pause', () => {
            this.actions.setPaused(!paused);
            this._fill();
        }));
        if (history.items.some(i => !i.pinned)) {
            this.header.add_child(this._action('Clear all', 'Clear all except pinned', () => {
                history.clear(true);
                this._fill();
            }));
        }

        if (!items.length)
            this._empty(query ? 'Nothing matches' : 'Copy something and it will show up here');
        const sections = !query && items.some(i => i.pinned) && items.some(i => !i.pinned);
        this._batches(items.length, ROWS, i => {
            const item = items[i];
            if (sections && (i === 0 || items[i - 1].pinned !== item.pinned))
                this.list.add_child(label(item.pinned ? 'Pinned' : 'Recent', 'hissu-section', {opacity: 170}));
            const row = this._row(item, history);
            this.list.add_child(row);
            // Cards slide in one after another when the window opens.
            if (look.motion === 'lively' && !this.popup.mapped && i < 8) {
                row.set({opacity: 0, translation_x: 24});
                row.ease({opacity: 255, translation_x: 0, delay: 60 + i * 35, duration: 260,
                    mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
            }
        });

        if (paused) {
            this.footer.add_child(label('Paused: new copies are not kept', 'hissu-dim',
                {x_expand: true, opacity: 170}));
        }
    }

    _fillSnippets(query) {
        const all = this.actions.snippets();
        const items = find(all, query);
        this.header.add_child(this._heading(query ? 'Results' : 'Snippets'));
        this.header.add_child(this._action('Edit', 'Edit snippets', () => {
            this.close();
            this.actions.editSnippets();
        }));
        if (!items.length)
            this._empty(all.length ? 'Nothing matches' : 'No snippets yet. Choose Edit to add some.');
        this._batches(items.length, ROWS, i => {
            const snippet = items[i];
            const body = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
            body.add_child(label(snippet.name, 'hissu-snippet-name'));
            body.add_child(label(preview(snippet.text), 'hissu-dim', {opacity: 170}));
            const row = new St.Button({style_class: 'hissu-row hissu-row-main', child: body, x_expand: true,
                accessible_name: `Paste ${snippet.name}`, track_hover: true});
            const activate = () => this.actions.copyText(expand(snippet.text));
            row.connect('clicked', () => this._activate(activate));
            this.list.add_child(row);
            this.cells.push({actor: row, activate});
            if (look.motion === 'lively' && !this.popup.mapped && i < 8) {
                row.set({opacity: 0, translation_x: 24});
                row.ease({opacity: 255, translation_x: 0, delay: 60 + i * 35, duration: 260,
                    mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
            }
        });
    }

    _row(item, history) {
        const row = new St.BoxLayout({style_class: 'hissu-row', x_expand: true, reactive: true, track_hover: true});
        const body = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
        if (item.kind === 'image') {
            const uri = encodeURI(`file://${item.file}`).replace(/"/g, '%22');
            body.add_child(new St.Widget({style_class: 'hissu-thumb',
                style: `background-image: url("${uri}");`}));
        } else {
            body.add_child(label(preview(item.text), 'hissu-text'));
        }
        body.add_child(label(age(item.time), 'hissu-dim', {opacity: 160}));
        const main = new St.Button({style_class: 'hissu-row-main', child: body, x_expand: true,
            accessible_name: item.kind === 'image' ? 'Paste picture' : `Paste ${preview(item.text, 60)}`});
        main.connect('clicked', () => this._activate(() => this.actions.paste(item)));
        row.add_child(main);
        const pin = iconButton('view-pin-symbolic', item.pinned ? 'Unpin' : 'Pin',
            () => this._pin(item), item.pinned ? 'hissu-pinned' : '');
        row.add_child(pin);
        row.add_child(iconButton('user-trash-symbolic', 'Delete', () => this._delete(item)));
        this.cells.push({actor: row, item, activate: () => this.actions.paste(item)});
        return row;
    }

    _pin(item) {
        this.actions.history().togglePin(item.id);
        this._fill(this.cells.length);
    }

    _delete(item) {
        const at = this.selected;
        this.actions.history().remove(item.id);
        this._fill(this.cells.length);
        this._select(at);
        this.search.clutter_text.grab_key_focus();
    }

    _fillGrid(query) {
        const words = query.split(/\s+/).filter(Boolean);
        const matches = name => words.every(w => name.includes(w));
        let entries;
        if (this.tab === 'emoji') {
            const all = this.actions.emoji();
            if (query) {
                // Names start the text, so an early match is the closer one.
                entries = all.filter(e => matches(e[1]))
                    .sort((a, b) => a[1].indexOf(words[0]) - b[1].indexOf(words[0]));
            } else {
                entries = all.filter(e => e[2] === EMOJI_GROUPS[this.category][0]);
                this._categoryButtons(EMOJI_GROUPS.map(g => [g[1], g[2]]));
                this.header.add_child(this._heading(EMOJI_GROUPS[this.category][2]));
            }
        } else if (query) {
            entries = SYMBOLS.flatMap(g => g.items).filter(e => matches(e[1]));
        } else {
            entries = SYMBOLS[this.category].items;
            this._categoryButtons(SYMBOLS.map(g => [g.title.toLowerCase(), g.title]));
            this.header.add_child(this._heading(SYMBOLS[this.category].title));
        }
        if (query)
            this.header.add_child(this._heading('Results'));
        if (!entries.length)
            this._empty('Nothing matches');

        let line;
        this._batches(Math.min(entries.length, EMOJI_LIMIT), CHARS, i => {
            const [char, name] = entries[i];
            if (i % COLUMNS === 0) {
                line = new St.BoxLayout();
                this.list.add_child(line);
            }
            const button = new St.Button({style_class: `hissu-char ${this.tab}`, label: char,
                accessible_name: name, track_hover: true});
            const index = this.cells.length;
            const activate = () => this._insert(char);
            button.connect('clicked', () => {
                this._select(index);
                activate();
            });
            line.add_child(button);
            this.cells.push({actor: button, activate, stays: true});
        });
    }

    _categoryButtons(list) {
        list.forEach(([icon, name], i) => {
            const button = new St.Button({style_class: 'button flat hissu-category', child: lineIcon(icon, 18),
                accessible_name: name, can_focus: true, x_expand: true});
            if (i === this.category)
                button.add_style_pseudo_class('checked');
            button.connect('clicked', () => {
                this.category = i;
                this._fill();
                this.search.clutter_text.grab_key_focus();
            });
            this.categories.add_child(button);
        });
    }

    _select(index) {
        // Moving to the end of what is built brings in the next batch first.
        while (this._more && index >= this.cells.length - 1)
            this._more();
        this.cells[this.selected]?.actor.remove_style_pseudo_class('selected');
        this.selected = Math.max(0, Math.min(index, this.cells.length - 1));
        const cell = this.cells[this.selected];
        if (!cell)
            return;
        cell.actor.add_style_pseudo_class('selected');
        if (this.popup.mapped) {
            const target = this.tab === 'emoji' || this.tab === 'symbols' ? cell.actor.get_parent() : cell.actor;
            ensureActorVisibleInScrollView(this.scroll, target);
        }
    }

    // Emoji and symbols are pasted with the window left open, so several can be added.
    _insert(char) {
        const popup = this.popup;
        this.pending += char; // quick picks are pasted together
        // The app needs the keyboard for a moment. Keys pressed meanwhile stay with this window.
        this.unhold ??= holdKeys(name => this._heldKey(name));
        popup.release();
        let text = '';
        this.actions.insert(() => {
            [text, this.pending] = [this.pending, ''];
            return text;
        }, () => {
            if (popup !== this.popup)
                return;
            popup.regrab(this.search.clutter_text);
            this._giveKeysBack();
        });
    }

    _giveKeysBack() {
        this.unhold?.();
        this.unhold = null;
    }

    // A key pressed during that moment does what it would have done a moment later.
    _heldKey(name) {
        const move = {Left: -1, Right: 1, Up: -COLUMNS, Down: COLUMNS}[name];
        const typed = {space: ' ', period: '.', comma: ',', minus: '-', apostrophe: "'", slash: '/'}[name] ??
            (name.length === 1 ? name : null);
        if (name.endsWith('Return') || name === 'KP_Enter')
            this.cells[this.selected]?.activate();
        else if (name === 'Escape')
            this.close();
        else if (move)
            this._select(this.selected + move);
        else if (name === 'BackSpace')
            this.search.text = this.search.text.slice(0, -1);
        else if (typed)
            this.search.text += typed;
    }

    _activate(action) {
        this.close();
        action();
    }

    _key(event) {
        const key = event.get_key_symbol();
        const ctrl = event.get_state() & Clutter.ModifierType.CONTROL_MASK;
        const grid = this.tab === 'emoji' || this.tab === 'symbols';
        const step = grid ? COLUMNS : 1;
        const cell = this.cells[this.selected];
        if (key === Clutter.KEY_Down) {
            this._select(this.selected + step);
        } else if (key === Clutter.KEY_Up) {
            this._select(this.selected - step);
        } else if (grid && key === Clutter.KEY_Left) {
            this._select(this.selected - 1);
        } else if (grid && key === Clutter.KEY_Right) {
            this._select(this.selected + 1);
        } else if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter) {
            // A focused button (tab, pin, delete) handles Enter itself.
            if (global.stage.get_key_focus() !== this.search.clutter_text || !cell)
                return false;
            if (cell.stays)
                cell.activate();
            else
                this._activate(cell.activate);
        } else if (ctrl && (key === Clutter.KEY_Tab || key === Clutter.KEY_ISO_Left_Tab)) {
            const tabs = Object.keys(this.tabButtons);
            const move = key === Clutter.KEY_ISO_Left_Tab ? -1 : 1;
            this._switch(tabs[(tabs.indexOf(this.tab) + move + tabs.length) % tabs.length]);
        } else if (ctrl && (key === Clutter.KEY_p || key === Clutter.KEY_P) && cell?.item) {
            this._pin(cell.item);
        } else if (key === Clutter.KEY_Delete && cell?.item &&
                   this.search.clutter_text.cursor_position === -1) {
            this._delete(cell.item);
        } else {
            return false;
        }
        return true;
    }
}
