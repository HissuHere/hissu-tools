// An ordinary app with a text box, used to copy from and paste into.
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import system from 'system';

const output = system.programArgs[0];
const app = new Gtk.Application({application_id: 'me.hissu.TestClient'});
app.connect('activate', () => {
    const view = new Gtk.TextView({monospace: true});
    const window = new Gtk.ApplicationWindow({application: app, title: 'Test client',
        default_width: 500, default_height: 360, child: view});
    view.buffer.connect('changed', buffer => {
        const [start, end] = buffer.get_bounds();
        GLib.file_set_contents(output, buffer.get_text(start, end, false));
    });
    const add = (name, type, fn) => {
        const action = new Gio.SimpleAction({name, parameter_type: type && new GLib.VariantType(type)});
        action.connect('activate', (_a, value) => fn(value?.deepUnpack()));
        app.add_action(action);
    };
    const set = value => window.get_clipboard().set_content(Gdk.ContentProvider.new_for_value(value));
    add('copy', 's', text => set(text));
    add('copy-secret', 's', text => window.get_clipboard().set_content(Gdk.ContentProvider.new_union([
        Gdk.ContentProvider.new_for_value(text),
        Gdk.ContentProvider.new_for_bytes('x-kde-passwordManagerHint', new GLib.Bytes(new TextEncoder().encode('secret'))),
    ])));
    add('copy-image', 's', path => window.get_clipboard().set_content(
        Gdk.ContentProvider.new_for_bytes('image/png', new GLib.Bytes(GLib.file_get_contents(path)[1]))));
    add('clear', null, () => (view.buffer.text = ''));
    window.present();
    view.grab_focus();
});
app.run([]);
