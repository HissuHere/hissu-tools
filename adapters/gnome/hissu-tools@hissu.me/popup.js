// A floating panel that takes the keyboard until it closes.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {backdrop} from './core/appearance.js';
import {dataDir, writePrivate} from './core/config.js';

// Set by the extension whenever the appearance changes.
export const look = {style: 'system', radius: 18, motion: 'off', size: 'comfortable', dark: true, appearance: null};

const OPEN = {
    subtle: {duration: 160, mode: Clutter.AnimationMode.EASE_OUT_QUAD, scale: 0.98, rise: 8},
    lively: {duration: 300, mode: Clutter.AnimationMode.EASE_OUT_BACK, scale: 0.9, rise: 28},
};

export const Popup = GObject.registerClass({
    Signals: {'closed': {}},
}, class HissuPopup extends St.Widget {
    _init(name, onKey) {
        super._init({reactive: true});
        this._onKey = onKey;
        this._grab = null;
        this._shown = false;
        this.panel = new St.BoxLayout({
            style_class: `popup-menu-content hissu-panel ${name} ${look.size}` +
                (look.style === 'system' ? '' : ' hissu-styled'),
            orientation: Clutter.Orientation.VERTICAL,
            reactive: true,
        });
        // popup-menu gives the panel the theme's menu colours.
        this._frame = new St.Widget({style_class: 'popup-menu', layout_manager: new Clutter.BinLayout()});
        this._blurred = look.style === 'glass';
        if (this._blurred) {
            this._frame.add_child(this._blur());
            this.panel.add_style_class_name('hissu-blurred');
        }
        this._frame.add_child(this.panel);
        this.add_child(this._frame);
        this.connect('captured-event', (_actor, event) => this._captured(event));
        this.connect('button-press-event', (_actor, event) => this._outside(event));
        this.connect('touch-event', (_actor, event) => this._outside(event));
    }

    // Draws the background for this size. One file per look and size, so it is made once.
    _paint(width, height) {
        if (look.style === 'system')
            return;
        try {
            const svg = backdrop(look.appearance, look.dark, width, height);
            const name = GLib.compute_checksum_for_string(GLib.ChecksumType.SHA1, svg, -1);
            const path = GLib.build_filenamev([dataDir(), 'backdrops', `${name}.svg`]);
            if (!GLib.file_test(path, GLib.FileTest.EXISTS))
                writePrivate(path, svg);
            const uri = GLib.filename_to_uri(path, null);
            this.panel.style = `background-image: url("${uri}"); background-size: ${width}px ${height}px;`;
        } catch (e) {
            console.warn(`hissu-tools: could not draw the background: ${e.message}`);
            this.panel.remove_style_class_name('hissu-styled');
        }
    }

    // Blurs what is behind. The effect is square, so it sits just inside the round corners.
    _blur() {
        const inset = Math.ceil(look.radius * 0.3) + 1;
        const blur = new St.Widget({x_expand: true, y_expand: true,
            style: `margin: ${inset}px;`});
        blur.add_effect(new Shell.BlurEffect({radius: 48, brightness: 1, mode: Shell.BlurMode.BACKGROUND}));
        return blur;
    }

    // position: 'pointer', 'center' or 'bottom'
    open(position, keyFocus) {
        Main.layoutManager.addTopChrome(this);
        this.set_position(0, 0);
        this.set_size(global.stage.width, global.stage.height);
        this._grab = Main.pushModal(this);
        this._shown = true;
        this._place(position);
        keyFocus?.grab_key_focus();
        this._animateIn();
    }

    // Gives the keyboard back to the app for a moment, while the window stays open.
    release() {
        if (!this._grab)
            return;
        Main.popModal(this._grab);
        this._grab = null;
    }

    regrab(keyFocus) {
        if (!this._shown || this._grab)
            return;
        this._grab = Main.pushModal(this);
        keyFocus?.grab_key_focus();
    }

    // For a window whose content changes size: draw the background again for the new size.
    refit() {
        if (!this._shown)
            return;
        const [, , width, height] = this._frame.get_preferred_size();
        this._paint(Math.round(width), Math.round(height));
    }

    _animateIn() {
        const motion = OPEN[look.motion];
        if (!motion)
            return;
        this._frame.set_pivot_point(0.5, 1);
        this._frame.set({opacity: 0, scale_x: motion.scale, scale_y: motion.scale, translation_y: motion.rise});
        this._frame.ease({opacity: 255, scale_x: 1, scale_y: 1, translation_y: 0,
            duration: motion.duration, mode: motion.mode});
    }

    _place(position) {
        const [px, py] = global.get_pointer();
        const monitor = position === 'pointer'
            ? global.display.get_current_monitor() : global.display.get_primary_monitor();
        const area = Main.layoutManager.getWorkAreaForMonitor(monitor);
        const [, , width, height] = this._frame.get_preferred_size();
        this._paint(Math.round(width), Math.round(height));
        let x = area.x + (area.width - width) / 2;
        let y = area.y + (area.height - height) / 2;
        if (position === 'bottom') {
            y = area.y + area.height - height - 12;
        } else if (position === 'pointer') {
            x = Math.max(area.x, Math.min(px, area.x + area.width - width));
            y = Math.max(area.y, Math.min(py, area.y + area.height - height));
        }
        this._frame.set_position(Math.round(x), Math.round(y));
    }

    _outside(event) {
        const type = event.type();
        if (type !== Clutter.EventType.BUTTON_PRESS && type !== Clutter.EventType.TOUCH_BEGIN)
            return Clutter.EVENT_PROPAGATE;
        const [x, y] = event.get_coords();
        const [fx, fy] = this._frame.get_transformed_position();
        const [fw, fh] = this._frame.get_transformed_size();
        // A press inside must go on to the button under it, or nothing can be clicked.
        if (x >= fx && y >= fy && x <= fx + fw && y <= fy + fh)
            return Clutter.EVENT_PROPAGATE;
        this.close();
        return Clutter.EVENT_STOP;
    }

    _captured(event) {
        // The blur reads what is already on screen. Redrawing only a hovered button would
        // blur its old highlight back in, so the whole window is redrawn together.
        if (this._blurred)
            this._frame.queue_redraw();
        if (event.type() !== Clutter.EventType.KEY_PRESS)
            return Clutter.EVENT_PROPAGATE;
        if (event.get_key_symbol() === Clutter.KEY_Escape) {
            this.close();
            return Clutter.EVENT_STOP;
        }
        return this._onKey?.(event) ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
    }

    // now: true skips the closing animation.
    close(now = false) {
        if (!this._shown)
            return;
        this._shown = false;
        this.release();
        this.emit('closed');
        const motion = OPEN[look.motion];
        const finish = () => {
            Main.layoutManager.removeChrome(this);
            this.destroy();
        };
        if (now || !motion) {
            finish();
            return;
        }
        this.reactive = false;
        this._frame.ease({opacity: 0, scale_x: 0.96, scale_y: 0.96, translation_y: motion.rise / 2,
            duration: 110, mode: Clutter.AnimationMode.EASE_IN_QUAD, onStopped: finish});
    }
});
