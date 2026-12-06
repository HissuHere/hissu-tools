// Online updates: ask GitHub for the newest release, check its signature, install it.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {readText} from './config.js';
import {REPO, VERSION} from './version.js';

export const FEED = `https://api.github.com/repos/${REPO}/releases/latest`;
export const ARCHIVE = 'hissu-tools.tar.gz';
const MAX_DOWNLOAD = 50 * 1024 * 1024;

// "v1.10.0" is newer than "1.9.3".
export function isNewer(candidate, current = VERSION) {
    const parts = v => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);
    const a = parts(candidate), b = parts(current);
    if (!a || !b)
        return false;
    const at = a.findIndex((n, i) => n !== b[i]);
    return at >= 0 && a[at] > b[at];
}

// Whether this copy trusts any signing key. None until the project has made one.
export function hasKey(signers) {
    return (readText(signers) ?? '').split('\n').some(line => line.trim() && !line.startsWith('#'));
}

// Only secure addresses, plus this computer for tests.
const allowed = url => /^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/.test(url);

// The bytes at url, or null when there is nothing there.
async function download(url) {
    if (!allowed(url))
        throw new Error(`Refusing to download from ${url}`);
    const Soup = (await import('gi://Soup?version=3.0')).default;
    const session = new Soup.Session({timeout: 30, user_agent: 'hissu-tools'});
    const message = Soup.Message.new('GET', url);
    const bytes = await new Promise((resolve, reject) => {
        session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, null, (s, result) => {
            try {
                resolve(s.send_and_read_finish(result));
            } catch (e) {
                reject(new Error(`Could not connect: ${e.message}`));
            }
        });
    });
    const status = message.get_status();
    if (status === 404)
        return null;
    if (status !== 200)
        throw new Error(`The server answered ${status}`);
    if (bytes.get_size() > MAX_DOWNLOAD)
        throw new Error('The download is too large');
    return bytes;
}

// {version, notes, archive, signature} for the newest release, or null when there is none.
export async function latest(feed = FEED) {
    const bytes = await download(feed);
    if (!bytes)
        return null;
    const release = JSON.parse(new TextDecoder().decode(bytes.toArray()));
    const asset = name => release.assets?.find(a => a.name === name)?.browser_download_url;
    const version = String(release.tag_name ?? '').replace(/^v/, '');
    const archive = asset(ARCHIVE), signature = asset(`${ARCHIVE}.sig`);
    if (!version || !archive || !signature)
        return null;
    return {version, notes: String(release.body ?? ''), archive, signature};
}

function run(argv, input = null) {
    const process = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE |
        (input ? Gio.SubprocessFlags.STDIN_PIPE : 0));
    return new Promise((resolve, reject) => {
        process.communicate_async(input, null, (p, result) => {
            const [, output] = p.communicate_finish(result);
            const text = output ? new TextDecoder().decode(output.toArray()) : '';
            if (p.get_successful())
                resolve(text);
            else
                reject(new Error(text.trim() || `${argv[0]} failed`));
        });
    });
}

// Downloads, verifies and installs. Nothing is unpacked before the signature checks out.
export async function install(release, signers, current = VERSION) {
    if (!hasKey(signers))
        throw new Error('Updates are not set up in this copy (no signing key)');
    if (!isNewer(release.version, current))
        throw new Error('That is not newer than what you have');
    const archive = await download(release.archive);
    const signature = await download(release.signature);
    if (!archive || !signature)
        throw new Error('The release files are missing');

    // A new, empty folder made by us; it is the only thing removed afterwards.
    const work = GLib.dir_make_tmp('hissu-update-XXXXXX');
    try {
        const file = GLib.build_filenamev([work, ARCHIVE]);
        GLib.file_set_contents(file, archive.toArray());
        GLib.file_set_contents(`${file}.sig`, signature.toArray());
        await run(['ssh-keygen', '-Y', 'verify', '-f', signers, '-I', 'releases', '-n', 'hissu-tools',
            '-s', `${file}.sig`], archive).catch(() => {
            throw new Error('The signature does not match. Nothing was installed.');
        });
        await run(['tar', '-xzf', file, '-C', work]);
        const source = GLib.build_filenamev([work, 'hissu-tools']);
        // The signed archive says which version it is, so an old one cannot pose as new.
        const inside = /VERSION = '([^']+)'/.exec(readText(`${source}/core/version.js`) ?? '')?.[1];
        if (inside !== release.version)
            throw new Error('The archive does not match the release. Nothing was installed.');
        await run(['sh', `${source}/packaging/install.sh`]);
    } finally {
        await run(['rm', '-rf', '--', work]);
    }
}
