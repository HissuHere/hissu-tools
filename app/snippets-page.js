// The Snippets page: text to paste often.
import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import GLib from 'gi://GLib';

import {pageHeading} from './look.js';
import {loadSnippets, MAX_SNIPPETS, MAX_TEXT, saveSnippets} from '../core/snippets.js';

export const SnippetsPage = GObject.registerClass(
class HissuSnippetsPage extends Adw.PreferencesPage {
    _init(window) {
        super._init();
        this._window = window;
        this._rows = [];
        this.add(pageHeading('Snippets', 'Text you paste often. Open them with the snippets shortcut.'));
        this._group = new Adw.PreferencesGroup({title: 'Your snippets',
            description: '{date} and {time} are filled in when you paste.'});
        this.add(this._group);
        const add = new Adw.PreferencesGroup();
        const button = new Adw.ButtonRow({title: 'Add a Snippet'});
        button.add_css_class('suggested-action');
        button.connect('activated', () => this._edit(null));
        add.add(button);
        this.add(add);
        this.reload();
    }

    reload() {
        const list = loadSnippets();
        // Settings changes ask often; the rows are only rebuilt when the snippets differ.
        const shown = JSON.stringify(list);
        if (shown === this._shown)
            return;
        this._shown = shown;
        this._list = list;
        this._rows.forEach(row => this._group.remove(row));
        this._rows = [];
        if (!this._list.length) {
            const row = new Adw.ActionRow({title: 'No snippets yet', subtitle: 'Add one, such as your address or a reply you send often.'});
            this._group.add(row);
            this._rows.push(row);
        }
        for (const snippet of this._list) {
            const first = snippet.text.split('\n')[0];
            const row = new Adw.ActionRow({title: GLib.markup_escape_text(snippet.name, -1), use_markup: true,
                subtitle: GLib.markup_escape_text(first.length > 80 ? `${first.slice(0, 80)}…` : first, -1),
                subtitle_lines: 1, activatable: true});
            const remove = new Gtk.Button({icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
                css_classes: ['flat'], tooltip_text: 'Delete'});
            remove.update_property([Gtk.AccessibleProperty.LABEL], [`Delete ${snippet.name}`]);
            remove.connect('clicked', () => {
                this._save(this._list.filter(s => s !== snippet));
                this._window.toast(`Deleted “${snippet.name}”`);
            });
            row.add_suffix(remove);
            row.add_suffix(new Gtk.Image({icon_name: 'document-edit-symbolic'}));
            row.connect('activated', () => this._edit(snippet));
            this._group.add(row);
            this._rows.push(row);
        }
    }

    _save(list) {
        try {
            saveSnippets(list);
        } catch (e) {
            this._window.toast(`Could not save: ${e.message}`);
        }
        this.reload();
    }

    _edit(snippet) {
        if (!snippet && this._list.length >= MAX_SNIPPETS) {
            this._window.toast(`You can keep up to ${MAX_SNIPPETS} snippets`);
            return;
        }
        const name = new Adw.EntryRow({title: 'Name', text: snippet?.name ?? ''});
        const view = new Gtk.TextView({wrap_mode: Gtk.WrapMode.WORD_CHAR, top_margin: 8, bottom_margin: 8,
            left_margin: 10, right_margin: 10, accessible_role: Gtk.AccessibleRole.TEXT_BOX});
        view.buffer.text = snippet?.text ?? '';
        view.update_property([Gtk.AccessibleProperty.LABEL], ['Text to paste']);
        const scroll = new Gtk.ScrolledWindow({child: view, min_content_height: 180, vexpand: true,
            css_classes: ['card']});
        const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 12, margin_top: 12,
            margin_bottom: 12, margin_start: 12, margin_end: 12});
        const list = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, css_classes: ['boxed-list']});
        list.append(name);
        box.append(list);
        box.append(new Gtk.Label({label: 'Text to paste', xalign: 0, css_classes: ['heading']}));
        box.append(scroll);
        const save = new Gtk.Button({label: 'Save', css_classes: ['suggested-action'], sensitive: false});
        const cancel = new Gtk.Button({label: 'Cancel'});
        const header = new Adw.HeaderBar({show_end_title_buttons: false, show_start_title_buttons: false});
        header.pack_start(cancel);
        header.pack_end(save);
        header.title_widget = new Adw.WindowTitle({title: snippet ? 'Edit Snippet' : 'New Snippet'});
        const content = new Adw.ToolbarView({content: box});
        content.add_top_bar(header);
        const dialog = new Adw.Dialog({child: content, content_width: 460, content_height: 440});
        const check = () => {
            const text = view.buffer.text;
            save.sensitive = name.text.trim() !== '' && text.trim() !== '' && text.length <= MAX_TEXT;
        };
        name.connect('changed', check);
        view.buffer.connect('changed', check);
        check();
        cancel.connect('clicked', () => dialog.close());
        save.connect('clicked', () => {
            const item = {id: snippet?.id ?? GLib.uuid_string_random(), name: name.text.trim(), text: view.buffer.text};
            this._save(snippet ? this._list.map(s => (s === snippet ? item : s)) : [...this._list, item]);
            dialog.close();
        });
        dialog.present(this._window);
        name.grab_focus();
    }
});
