// The Appearance page: style, colours, shape and motion, with a live preview.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import * as Look from '../core/appearance.js';
import {pageHeading, toolIcon} from './look.js';

const NAMES = {
    style: ['Glass', 'Gradient', 'Solid', 'Match GNOME'],
    mode: ['Follow system', 'Light', 'Dark'],
    motion: ['Off', 'Subtle', 'Lively'],
    size: ['Comfortable', 'Compact'],
};
const VALUES = {style: Look.STYLES, mode: Look.MODES, motion: Look.MOTION, size: Look.SIZES};

const hex = color => `#${[color.red, color.green, color.blue]
    .map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

export const AppearancePage = GObject.registerClass(
class HissuAppearancePage extends Adw.PreferencesPage {
    _init(window) {
        super._init();
        this._window = window;
        this._syncing = true;
        this._combos = {};
        this._swatches = {};

        this.add(pageHeading('Appearance', 'Changes apply at once, to the popups and this app.'));
        const preview = new Adw.PreferencesGroup();
        preview.add(this._preview());
        this.add(preview);

        const style = new Adw.PreferencesGroup({title: 'Style'});
        style.add(this._combo('style', 'Material'));
        style.add(this._combo('mode', 'Light or dark'));
        this.add(style);

        const colour = new Adw.PreferencesGroup({title: 'Colour'});
        colour.add(this._themeRow());
        this._custom = [['color1', 'First colour'], ['color2', 'Second colour']].map(([key, title]) => {
            const row = new Adw.ActionRow({title, subtitle: 'Picking one makes your own theme'});
            const button = new Gtk.ColorDialogButton({valign: Gtk.Align.CENTER,
                dialog: new Gtk.ColorDialog({with_alpha: false})});
            button.connect('notify::rgba', () => this._set(a => {
                if (a.theme !== 'custom')
                    [a.color1, a.color2] = Look.colors(a);
                a.theme = 'custom';
                a[key] = hex(button.rgba);
            }));
            row.add_suffix(button);
            colour.add(row);
            return [key, button];
        });
        this.add(colour);

        const shape = new Adw.PreferencesGroup({title: 'Shape and motion'});
        this._radius = this._spin('radius', 'Corner roundness', Look.MAX_RADIUS, 2);
        this._seeThrough = this._spin('seeThrough', 'See-through (glass)', Look.MAX_SEE_THROUGH, 5);
        shape.add(this._radius);
        shape.add(this._seeThrough);
        shape.add(this._combo('motion', 'Animations'));
        shape.add(this._combo('size', 'Popup size'));
        this.add(shape);
        this._syncing = false;
    }

    // A small picture of the clipboard window in the chosen look.
    _preview() {
        const card = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8,
            halign: Gtk.Align.CENTER, css_classes: ['hissu-preview']});
        const tabs = new Gtk.Box({spacing: 6, homogeneous: true});
        for (const [i, id] of ['clipboard', 'emoji', 'symbols'].entries()) {
            const tab = new Gtk.Box({spacing: 6, halign: Gtk.Align.FILL,
                css_classes: i ? ['hissu-chip'] : ['hissu-chip', 'chosen']});
            const content = new Gtk.Box({spacing: 6, halign: Gtk.Align.CENTER, hexpand: true});
            content.append(toolIcon(id, 16));
            content.append(new Gtk.Label({label: id[0].toUpperCase() + id.slice(1)}));
            tab.append(content);
            tabs.append(tab);
        }
        card.append(tabs);
        for (const [i, text] of ['Meet at 3 by the front door', 'https://tools.hissu.me'].entries()) {
            card.append(new Gtk.Label({label: text, xalign: 0,
                css_classes: i ? ['hissu-card'] : ['hissu-card', 'chosen']}));
        }
        const backdrop = new Gtk.Box({halign: Gtk.Align.FILL, css_classes: ['hissu-backdrop']});
        card.hexpand = true;
        backdrop.append(card);
        this._css = new Gtk.CssProvider();
        Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), this._css,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1);
        return backdrop;
    }

    _paintPreview(look) {
        const [one, two] = Look.colors(look);
        const dark = Adw.StyleManager.get_default().dark;
        const alpha = look.style === 'glass' ? 1 - look.seeThrough / 100 : 1;
        const strength = {gradient: dark ? 0.46 : 0.34, glass: dark ? 0.2 : 0.14, solid: 0.06}[look.style] ?? 0;
        // The same drawing idea as the popups: a calm base with two soft pools of colour.
        const pool = (at, color, amount) => `radial-gradient(circle at ${at}, ${Look.rgba(Look.rgb(color), amount)}, ` +
            `${Look.rgba(Look.rgb(color), amount * 0.4)} 45%, ${Look.rgba(Look.rgb(color), 0)} 80%)`;
        const inner = Math.round(look.radius * 0.6);
        this._css.load_from_string(`
.hissu-backdrop { padding: 22px; border-radius: ${look.radius}px;
  background-image: linear-gradient(135deg, ${Look.rgba(Look.rgb(one), 0.85)}, ${Look.rgba(Look.rgb(two), 0.85)}); }
.hissu-preview { padding: 14px; border-radius: ${look.radius}px; margin: 0 36px;
  background-color: ${Look.rgba(Look.surface(dark), alpha)};
  background-image: ${pool('0% 0%', one, strength)}, ${pool('100% 100%', two, strength * 0.85)};
  box-shadow: 0 8px 24px rgba(0,0,0,0.3); }
.hissu-chip, .hissu-card { padding: 7px 10px; border-radius: ${inner}px; transition: all 200ms; }
.hissu-card { background-color: alpha(currentColor, 0.07); }
.hissu-chip { border-bottom: 3px solid transparent; }
.hissu-chip.chosen { border-image: linear-gradient(90deg, ${one}, ${two}) 1; }
.hissu-card.chosen { border: 1px solid ${one}; background-color: alpha(${one}, 0.28); }
`);
    }

    _combo(key, title) {
        const row = new Adw.ComboRow({title, model: Gtk.StringList.new(NAMES[key])});
        row.connect('notify::selected', () => this._set(a => (a[key] = VALUES[key][row.selected])));
        this._combos[key] = row;
        return row;
    }

    _spin(key, title, max, step) {
        const row = Adw.SpinRow.new_with_range(0, max, step);
        row.title = title;
        row.connect('notify::value', () => this._set(a => (a[key] = row.value)));
        return row;
    }

    _themeRow() {
        const row = new Adw.PreferencesRow({activatable: false});
        const box = new Gtk.Box({spacing: 12, halign: Gtk.Align.CENTER, margin_top: 12, margin_bottom: 12});
        let css = '';
        let group = null;
        for (const [id, [name, one, two]] of Object.entries(Look.THEMES)) {
            const swatch = new Gtk.ToggleButton({tooltip_text: name, group,
                css_classes: ['circular', 'hissu-swatch', `hissu-${id}`]});
            swatch.update_property([Gtk.AccessibleProperty.LABEL], [name]);
            group ??= swatch;
            swatch.connect('toggled', () => swatch.active && this._set(a => (a.theme = id)));
            css += `button.hissu-swatch.hissu-${id} { background-image: linear-gradient(135deg, ${one}, ${two}); }\n`;
            this._swatches[id] = swatch;
            box.append(swatch);
        }
        css += `button.hissu-swatch { min-width: 36px; min-height: 36px; transition: all 200ms; }
button.hissu-swatch:hover { transform: scale(1.12); }
button.hissu-swatch:checked { outline: 3px solid currentColor; outline-offset: 2px; }`;
        const provider = new Gtk.CssProvider();
        provider.load_from_string(css);
        Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1);
        row.set_child(box);
        return row;
    }

    _set(mutate) {
        if (this._syncing)
            return;
        this._window.change(s => mutate(s.appearance));
        this._window.refresh();
    }

    sync(look) {
        this._syncing = true;
        for (const [key, row] of Object.entries(this._combos))
            row.selected = Math.max(0, VALUES[key].indexOf(look[key]));
        // A custom theme leaves every swatch up.
        for (const [id, swatch] of Object.entries(this._swatches))
            swatch.active = look.theme === id;
        const pair = Look.colors(look);
        this._custom.forEach(([, button], i) => {
            const color = new Gdk.RGBA();
            color.parse(pair[i]);
            button.rgba = color;
        });
        this._radius.value = look.radius;
        this._seeThrough.value = look.seeThrough;
        this._seeThrough.sensitive = look.style === 'glass';
        this._paintPreview(look);
        this._syncing = false;
    }
});
