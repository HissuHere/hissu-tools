// Draw on a snip, blur parts of it, then copy or save.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {render, savePng} from './draw.js';
import {applyLook} from './look.js';
import {load} from '../core/config.js';

const TOOLS = [['pen', 'Pen'], ['arrow', 'Arrow'], ['box', 'Box'],
    ['highlight', 'Highlight'], ['text', 'Text'], ['blur', 'Blur']];

// "shot.png" becomes "shot (edited).png", then "shot (edited 2).png".
export function copyPath(path) {
    const stem = path.replace(/\.[^./]*$/, '');
    for (let n = 1; ; n++) {
        const next = `${stem} (edited${n > 1 ? ` ${n}` : ''}).png`;
        if (!GLib.file_test(next, GLib.FileTest.EXISTS))
            return next;
    }
}

export const Editor = GObject.registerClass(
class HissuEditor extends Adw.ApplicationWindow {
    _init(application, path) {
        super._init({application, title: 'Mark Up', default_width: 900, default_height: 640});
        applyLook(load().appearance);
        this.add_css_class('hissu');
        this.image = GdkPixbuf.Pixbuf.new_from_file(path);
        this.path = path;
        this.ops = [];
        this.tool = 'pen';
        this._dirty = false;

        this._toolButtons = [];
        const header = new Adw.HeaderBar();
        const tools = new Gtk.Box({css_classes: ['linked']});
        let first = null;
        for (const [id, name] of TOOLS) {
            const button = new Gtk.ToggleButton({label: name, group: first});
            first ??= button;
            button.connect('toggled', () => button.active && (this.tool = id));
            button.tooltip_text = `${name} (${this._toolButtons.push(button)})`;
            tools.append(button);
        }
        first.active = true;
        header.set_title_widget(tools);

        this.undo = new Gtk.Button({icon_name: 'edit-undo-symbolic', tooltip_text: 'Undo (Ctrl+Z)', sensitive: false});
        this.undo.connect('clicked', () => this._undo());
        header.pack_start(this.undo);
        const save = new Gtk.Button({label: 'Save', tooltip_text: 'Save a copy (Ctrl+S)',
            css_classes: ['suggested-action']});
        save.connect('clicked', () => this._save());
        const copy = new Gtk.Button({icon_name: 'edit-copy-symbolic', tooltip_text: 'Copy (Ctrl+C)'});
        copy.connect('clicked', () => this._copy());
        header.pack_end(save);
        header.pack_end(copy);

        this.area = new Gtk.DrawingArea({hexpand: true, vexpand: true,
            margin_top: 12, margin_bottom: 12, margin_start: 12, margin_end: 12});
        this.area.set_cursor_from_name('crosshair');
        this.area.set_draw_func((_area, cr, width, height) => {
            this._fit(width, height);
            cr.translate(this.left, this.top);
            cr.scale(this.scale, this.scale);
            render(cr, this.image, this.draft ? [...this.ops, this.draft] : this.ops);
            cr.$dispose();
        });
        this._addDrag();

        this.toasts = new Adw.ToastOverlay({child: this.area});
        const view = new Adw.ToolbarView({content: this.toasts});
        view.add_top_bar(header);
        this.set_content(view);
        this._addKeys();
        this.connect('close-request', () => this._confirmClose());
    }

    _fit(width, height) {
        this.scale = Math.min(1, width / this.image.width, height / this.image.height);
        this.left = (width - this.image.width * this.scale) / 2;
        this.top = (height - this.image.height * this.scale) / 2;
    }

    _point(x, y) {
        const clamp = (v, max) => Math.max(0, Math.min(v, max));
        return [clamp((x - this.left) / this.scale, this.image.width),
            clamp((y - this.top) / this.scale, this.image.height)];
    }

    _addDrag() {
        const drag = new Gtk.GestureDrag();
        let start;
        drag.connect('drag-begin', (_g, x, y) => {
            start = [x, y];
            const [px, py] = this._point(x, y);
            if (this.tool === 'text')
                this._askText(x, y, px, py);
            else
                this.draft = {tool: this.tool, x1: px, y1: py, x2: px, y2: py, points: [[px, py]]};
        });
        const move = (dx, dy) => {
            if (!this.draft)
                return;
            const [x, y] = this._point(start[0] + dx, start[1] + dy);
            Object.assign(this.draft, {x2: x, y2: y});
            this.draft.points.push([x, y]);
            this.area.queue_draw();
        };
        drag.connect('drag-update', (_g, dx, dy) => move(dx, dy));
        drag.connect('drag-end', (_g, dx, dy) => {
            move(dx, dy);
            const op = this.draft;
            this.draft = null;
            // A plain click makes a dot with the pen and nothing with shapes.
            if (op && (op.tool === 'pen' || Math.hypot(op.x2 - op.x1, op.y2 - op.y1) > 2))
                this.add(op);
        });
        this.area.add_controller(drag);
    }

    _askText(x, y, px, py) {
        const entry = new Gtk.Entry({placeholder_text: 'Type, then press Enter'});
        const popover = new Gtk.Popover({child: entry, pointing_to: new Gdk.Rectangle({x, y, width: 1, height: 1})});
        popover.set_parent(this.area);
        entry.connect('activate', () => {
            if (entry.text.trim())
                this.add({tool: 'text', x1: px, y1: py, text: entry.text});
            popover.popdown();
        });
        popover.connect('closed', () => GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            popover.unparent();
            return GLib.SOURCE_REMOVE;
        }));
        popover.popup();
        entry.grab_focus();
    }

    add(op) {
        this.ops.push(op);
        this._dirty = true;
        this.undo.sensitive = true;
        this.area.queue_draw();
    }

    _undo() {
        this.ops.pop();
        this._dirty = this.ops.length > 0;
        this.undo.sensitive = this._dirty;
        this.area.queue_draw();
    }

    _toast(title) {
        this.toasts.add_toast(new Adw.Toast({title}));
    }

    _save() {
        try {
            const target = copyPath(this.path);
            savePng(target, this.image, this.ops);
            this._dirty = false;
            this._toast('Saved a copy. The original is unchanged.');
            return target;
        } catch (e) {
            this._toast(`Could not save: ${e.message}`);
            return null;
        }
    }

    _copy() {
        const temp = GLib.build_filenamev([GLib.get_user_runtime_dir(), `hissu-snip-${GLib.uuid_string_random()}.png`]);
        try {
            savePng(temp, this.image, this.ops);
            // Offer the PNG bytes: a texture value offers no format at all from GJS.
            const [, bytes] = GLib.file_get_contents(temp);
            this.get_clipboard().set_content(
                Gdk.ContentProvider.new_for_bytes('image/png', new GLib.Bytes(bytes)));
            this._dirty = false;
            this._toast('Copied');
        } catch (e) {
            this._toast(`Could not copy: ${e.message}`);
        } finally {
            Gio.File.new_for_path(temp).delete_async(GLib.PRIORITY_DEFAULT, null, null);
        }
    }

    _addKeys() {
        const keys = new Gtk.ShortcutController({scope: Gtk.ShortcutScope.MANAGED});
        const add = (trigger, fn) => keys.add_shortcut(new Gtk.Shortcut({
            trigger: Gtk.ShortcutTrigger.parse_string(trigger),
            action: Gtk.CallbackAction.new(() => (fn(), true)),
        }));
        add('<Control>z', () => this._undo());
        add('<Control>s', () => this._save());
        add('<Control>c', () => this._copy());
        add('<Control>w', () => this.close());
        this._toolButtons.forEach((button, i) => add(`${i + 1}`, () => (button.active = true)));
        this.add_controller(keys);
    }

    _confirmClose() {
        if (!this._dirty)
            return false;
        const dialog = new Adw.AlertDialog({heading: 'Discard your changes?'});
        dialog.add_response('cancel', 'Keep Editing');
        dialog.add_response('discard', 'Discard');
        dialog.set_response_appearance('discard', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', (_d, response) => {
            if (response === 'discard') {
                this._dirty = false;
                this.close();
            }
        });
        dialog.present(this);
        return true;
    }
});
