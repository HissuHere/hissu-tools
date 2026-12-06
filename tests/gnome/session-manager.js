// Just enough of org.gnome.SessionManager to test "Keep awake".
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const object = Gio.DBusExportedObject.wrapJSObject(`<node><interface name="org.gnome.SessionManager">
  <method name="Inhibit"><arg type="s" direction="in"/><arg type="u" direction="in"/>
    <arg type="s" direction="in"/><arg type="u" direction="in"/><arg type="u" direction="out"/></method>
  <method name="Uninhibit"><arg type="u" direction="in"/></method>
</interface></node>`, {Inhibit: () => 42, Uninhibit: () => {}});
object.export(Gio.DBus.session, '/org/gnome/SessionManager');
Gio.DBus.session.own_name('org.gnome.SessionManager', Gio.BusNameOwnerFlags.NONE, null, null);
new GLib.MainLoop(null, false).run();
