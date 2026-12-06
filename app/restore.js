// Run by uninstall.sh: give the desktop its shortcuts back.
import {restoreAll} from '../core/clash.js';

print(`Restored ${restoreAll()} desktop shortcut setting(s).`);
