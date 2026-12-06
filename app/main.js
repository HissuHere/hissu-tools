import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import system from 'system';

const {SettingsWindow} = await import('./window.js');
const {Editor} = await import('./editor.js');

const app = new Adw.Application({
    application_id: 'me.hissu.Tools',
    flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE,
});
let settingsWindow = null;

app.connect('command-line', (_app, commandLine) => {
    const args = commandLine.get_arguments().slice(1); // the first is the program
    try {
        if (args[0] === '--edit' && args[1]) {
            // A missing or damaged picture throws, and is explained below.
            const file = commandLine.create_file_for_arg(args[1]);
            new Editor(app, file.get_path()).present();
            return 0;
        }
        if (!settingsWindow) {
            settingsWindow = new SettingsWindow(app);
            settingsWindow.connect('close-request', () => ((settingsWindow = null), false));
        }
        settingsWindow.present();
        if (args[0] === '--page' && args[1])
            settingsWindow.stack.visible_child_name = args[1];
        // Wait for the first status, so tools this desktop lacks are left out.
        const window = settingsWindow;
        if (args[0] === '--welcome' || !window.settings.setupDone)
            window.refresh().then(() => window.showWelcome()).catch(logError);
    } catch (e) {
        printerr(`Hissu Tools: ${e.message}`);
        const window = new Adw.ApplicationWindow({application: app, title: 'Hissu Tools',
            default_width: 420, default_height: 320});
        window.set_content(new Adw.StatusPage({icon_name: 'dialog-warning-symbolic',
            title: 'That did not open', description: GLib.markup_escape_text(e.message, -1)}));
        window.present();
        return 1;
    }
    return 0;
});

GLib.set_prgname('me.hissu.Tools');
Gtk.Window.set_default_icon_name('me.hissu.Tools');
await app.runAsync([system.programInvocationName, ...system.programArgs]);
