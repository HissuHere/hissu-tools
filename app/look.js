// Applies the chosen appearance to the app's own windows.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {colors, rgb, rgba} from '../core/appearance.js';

const ICONS = import.meta.url.replace(/app\/look\.js$/, 'core/icons/');
let provider = null;

// A single-colour line icon that follows light and dark.
export function toolIcon(id, size = 20) {
    const image = new Gtk.Image({pixel_size: size});
    const style = Adw.StyleManager.get_default();
    const paint = () => image.set_from_file(
        Gio.File.new_for_uri(`${ICONS}${id}-${style.dark ? 'dark' : 'light'}.svg`).get_path());
    const changed = style.connect('notify::dark', paint);
    image.connect('destroy', () => style.disconnect(changed));
    paint();
    return image;
}

export function pageHeading(title, text) {
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 4});
    box.append(new Gtk.Label({label: title, xalign: 0, css_classes: ['title-1']}));
    box.append(new Gtk.Label({label: text, xalign: 0, wrap: true, css_classes: ['dim-label']}));
    const group = new Adw.PreferencesGroup();
    group.add(box);
    return group;
}

export function appCss(look) {
    const [one, two] = colors(look);
    const radius = look.radius;
    if (look.style === 'system')
        return '';
    const wash = {gradient: 0.22, glass: 0.11, solid: 0.04}[look.style] ?? 0;
    // Wide soft pools in two corners, the same idea as the popup background.
    const pool = (at, color, amount) => `radial-gradient(circle at ${at}, ${rgba(rgb(color), amount)}, ` +
        `${rgba(rgb(color), amount * 0.45)} 35%, ${rgba(rgb(color), 0)} 70%)`;
    return `
:root { --accent-bg-color: ${one}; --accent-color: ${one}; --accent-fg-color: white; }
window.hissu { background-image: ${pool('0% 0%', one, wash)}, ${pool('100% 100%', two, wash * 0.85)}; }
window.hissu .boxed-list { border-radius: ${radius}px; }
window.hissu .boxed-list > row:first-child { border-top-left-radius: ${radius}px; border-top-right-radius: ${radius}px; }
window.hissu .boxed-list > row:last-child { border-bottom-left-radius: ${radius}px; border-bottom-right-radius: ${radius}px; }
window.hissu switch:checked, window.hissu button.suggested-action {
  background-image: linear-gradient(90deg, ${one}, ${two}); }
`;
}

export function applyLook(look) {
    const display = Gdk.Display.get_default();
    if (!provider) {
        provider = new Gtk.CssProvider();
        Gtk.StyleContext.add_provider_for_display(display, provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    }
    provider.load_from_string(appCss(look));
    Adw.StyleManager.get_default().color_scheme = {
        light: Adw.ColorScheme.FORCE_LIGHT,
        dark: Adw.ColorScheme.FORCE_DARK,
    }[look.mode] ?? Adw.ColorScheme.DEFAULT;
}
