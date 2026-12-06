// Runs the installed updater against the test server on this computer.
import GLib from 'gi://GLib';
import system from 'system';

const core = `file://${GLib.getenv('XDG_DATA_HOME')}/hissu-tools/core`;
const {install, isNewer, latest} = await import(`${core}/update.js`);
const {VERSION} = await import(`${core}/version.js`);
try {
    const release = await latest('http://127.0.0.1:8765/latest.json');
    if (!isNewer(release.version, VERSION))
        system.exit(2);
    await install(release, system.programArgs[0], VERSION);
} catch (e) {
    printerr(e.message);
    system.exit(1);
}
