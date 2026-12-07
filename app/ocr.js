// Run by the extension: prints the text in a picture. The picture is changed in place.
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import system from 'system';

const [picture] = system.programArgs;

try {
    // Screen text is small, and Tesseract reads it far better when enlarged.
    const pixbuf = GdkPixbuf.Pixbuf.new_from_file(picture);
    const scale = Math.min(3, Math.max(1, Math.sqrt(12_000_000 / (pixbuf.width * pixbuf.height))));
    pixbuf.scale_simple(Math.round(pixbuf.width * scale), Math.round(pixbuf.height * scale),
        GdkPixbuf.InterpType.BILINEAR).savev(picture, 'png', [], []);

    const process = Gio.Subprocess.new(['tesseract', picture, 'stdout', '-l', 'eng'],
        Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
    const [, out, err] = process.communicate_utf8(null, null);
    if (!process.get_successful())
        throw new Error(err.trim());
    print(out.trim());
} catch (e) {
    printerr(`Hissu Tools: could not read the picture: ${e.message}`);
    system.exit(1);
}
