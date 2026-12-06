// Snap layouts and keep on top.
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';

import {Popup} from './popup.js';
import {LAYOUTS, zoneRect} from './core/layouts.js';

const W = 112;
const H = 70;

export const isNormal = window => window?.get_window_type() === Meta.WindowType.NORMAL;

export function snapWindow(window, zone) {
    // Fixed-size windows, such as some dialogs, are left alone.
    if (!window.allows_resize() && !window.is_maximized())
        return;
    if (zone[2] === 1 && zone[3] === 1) {
        window.maximize();
        return;
    }
    if (window.is_maximized())
        window.unmaximize();
    if (window.is_fullscreen())
        window.unmake_fullscreen();
    const {x, y, width, height} = zoneRect(zone, window.get_work_area_current_monitor());
    window.move_resize_frame(true, x, y, width, height);
}

export function openSnap(window) {
    let selected = 0;
    const zones = [];
    const select = index => {
        zones[selected].remove_style_pseudo_class('selected');
        selected = (index + zones.length) % zones.length;
        zones[selected].add_style_pseudo_class('selected');
    };
    const popup = new Popup('hissu-snap', event => {
        const key = event.get_key_symbol();
        if (key === Clutter.KEY_Right || key === Clutter.KEY_Down || key === Clutter.KEY_Tab)
            select(selected + 1);
        else if (key === Clutter.KEY_Left || key === Clutter.KEY_Up)
            select(selected - 1);
        else if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter)
            zones[selected].emit('clicked', 1);
        else
            return false;
        return true;
    });

    popup.panel.add_child(new St.Label({style_class: 'hissu-title', text: 'Snap layouts'}));
    let line;
    LAYOUTS.forEach((layout, i) => {
        if (i % 3 === 0) {
            line = new St.BoxLayout({style_class: 'hissu-layouts'});
            popup.panel.add_child(line);
        }
        const thumb = new St.Widget({style_class: 'hissu-layout', width: W, height: H});
        layout.forEach((zone, n) => {
            const rect = zoneRect(zone, {x: 0, y: 0, width: W, height: H});
            const button = new St.Button({style_class: 'hissu-zone', track_hover: true, can_focus: true,
                accessible_name: `Layout ${i + 1}, part ${n + 1}`});
            button.set_position(rect.x + 1, rect.y + 1);
            button.set_size(rect.width - 2, rect.height - 2);
            button.connect('clicked', () => {
                popup.close();
                snapWindow(window, zone);
            });
            thumb.add_child(button);
            zones.push(button);
        });
        line.add_child(thumb);
    });
    // The window may close while the layouts are showing.
    const gone = window.connect('unmanaged', () => popup.close());
    popup.connect('closed', () => window.disconnect(gone));
    popup.open('center', popup);
    select(0);
    return popup;
}
