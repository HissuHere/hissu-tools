// Mark-up drawing. The same code paints the screen and the saved picture.
import Gdk from 'gi://Gdk?version=4.0';
import GdkPixbuf from 'gi://GdkPixbuf';
import cairo from 'cairo';

const RED = [0.88, 0.11, 0.14, 1];
const YELLOW = [0.96, 0.83, 0.18, 0.4];

export const box = ({x1, y1, x2, y2}) =>
    [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];

// Average each block, then enlarge it, so the detail is really gone.
function pixelate(cr, image, op, block) {
    let [x, y, w, h] = box(op);
    x = Math.max(0, Math.floor(x));
    y = Math.max(0, Math.floor(y));
    w = Math.min(image.width - x, Math.ceil(w));
    h = Math.min(image.height - y, Math.ceil(h));
    if (w < 1 || h < 1)
        return;
    const small = image.new_subpixbuf(x, y, w, h).scale_simple(
        Math.max(1, Math.round(w / block)), Math.max(1, Math.round(h / block)), GdkPixbuf.InterpType.BILINEAR);
    Gdk.cairo_set_source_pixbuf(cr, small.scale_simple(w, h, GdkPixbuf.InterpType.NEAREST), x, y);
    cr.rectangle(x, y, w, h);
    cr.fill();
}

export function render(cr, image, ops) {
    const line = Math.max(3, Math.round(Math.max(image.width, image.height) / 400));
    Gdk.cairo_set_source_pixbuf(cr, image, 0, 0);
    cr.paint();
    // Blur goes first: it reads the original pixels, so it must not cover drawings.
    const ordered = [...ops.filter(o => o.tool === 'blur'), ...ops.filter(o => o.tool !== 'blur')];
    for (const op of ordered) {
        cr.save();
        cr.setLineWidth(line);
        cr.setLineCap(cairo.LineCap.ROUND);
        cr.setLineJoin(cairo.LineJoin.ROUND);
        cr.setSourceRGBA(...RED);
        if (op.tool === 'blur') {
            pixelate(cr, image, op, Math.max(16, line * 5));
        } else if (op.tool === 'pen') {
            const [[x, y], ...rest] = op.points;
            cr.moveTo(x, y);
            for (const point of rest.length ? rest : [[x, y]])
                cr.lineTo(...point);
            cr.stroke();
        } else if (op.tool === 'box') {
            cr.rectangle(...box(op));
            cr.stroke();
        } else if (op.tool === 'highlight') {
            cr.setSourceRGBA(...YELLOW);
            cr.rectangle(...box(op));
            cr.fill();
        } else if (op.tool === 'arrow') {
            const angle = Math.atan2(op.y2 - op.y1, op.x2 - op.x1);
            const head = line * 5;
            cr.moveTo(op.x1, op.y1);
            cr.lineTo(op.x2, op.y2);
            for (const side of [-0.5, 0.5]) {
                cr.moveTo(op.x2, op.y2);
                cr.lineTo(op.x2 - head * Math.cos(angle + side), op.y2 - head * Math.sin(angle + side));
            }
            cr.stroke();
        } else if (op.tool === 'text') {
            cr.selectFontFace('sans-serif', cairo.FontSlant.NORMAL, cairo.FontWeight.BOLD);
            cr.setFontSize(line * 7);
            cr.moveTo(op.x1, op.y1);
            cr.showText(op.text);
        }
        cr.restore();
    }
}

export function savePng(path, image, ops) {
    const surface = new cairo.ImageSurface(cairo.Format.ARGB32, image.width, image.height);
    const cr = new cairo.Context(surface);
    render(cr, image, ops);
    surface.writeToPNG(path);
    cr.$dispose();
    surface.finish();
}
