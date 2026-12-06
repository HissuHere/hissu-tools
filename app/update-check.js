// Run by the extension once a day, so no network code lives inside GNOME Shell.
// Prints the newer version number, or nothing.
import system from 'system';
import {isNewer, latest} from '../core/update.js';

try {
    const release = await latest();
    if (release && isNewer(release.version))
        print(release.version);
} catch (e) {
    printerr(`Hissu Tools: update check failed: ${e.message}`);
    system.exit(1);
}
