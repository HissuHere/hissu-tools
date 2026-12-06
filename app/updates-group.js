// The Updates part of the General page.
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import * as Update from '../core/update.js';
import {VERSION} from '../core/version.js';

const [SIGNERS] = GLib.filename_from_uri(
    import.meta.url.replace(/app\/updates-group\.js$/, 'packaging/allowed_signers'));

export function updatesGroup(window) {
    const group = new Adw.PreferencesGroup({title: 'Updates'});
    const row = new Adw.ActionRow({title: `Version ${VERSION}`, subtitle: 'Press Check to look for a newer one',
        use_markup: false});
    const button = new Gtk.Button({label: 'Check', valign: Gtk.Align.CENTER});
    row.add_suffix(button);
    group.add(row);

    const automatic = new Adw.SwitchRow({title: 'Check automatically',
        subtitle: 'Once a day, from GitHub. No account and no tracking.'});
    automatic.connect('notify::active', () => window.change(s => (s.checkUpdates = automatic.active)));
    group.add(automatic);

    let release = null;
    button.connect('clicked', async () => {
        button.sensitive = false;
        try {
            if (release) {
                row.subtitle = 'Downloading and checking…';
                await Update.install(release, SIGNERS);
                row.subtitle = `Version ${release.version} is installed. Log out and back in to finish.`;
                button.visible = false;
                return;
            }
            row.subtitle = 'Checking…';
            const found = await Update.latest();
            if (found && Update.isNewer(found.version)) {
                release = found;
                row.subtitle = `Version ${found.version} is ready`;
                button.label = 'Update';
                button.add_css_class('suggested-action');
            } else {
                row.subtitle = found ? 'You have the newest version' : 'No release has been published yet';
            }
        } catch (e) {
            row.subtitle = e.message;
        }
        button.sensitive = true;
    });
    return {group, automatic, row, button};
}
