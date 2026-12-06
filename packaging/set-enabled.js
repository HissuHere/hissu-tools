// Adds or removes an extension in GNOME's list: set-enabled.js <uuid> on|off
import Gio from 'gi://Gio';

const [uuid, state] = ARGV;
const settings = new Gio.Settings({schema_id: 'org.gnome.shell'});
const edit = (key, include) => {
    const list = settings.get_strv(key).filter(item => item !== uuid);
    settings.set_strv(key, include ? [...list, uuid] : list);
};
edit('enabled-extensions', state === 'on');
edit('disabled-extensions', false);
Gio.Settings.sync();
