export const hexColor = (r, g, b) =>
    `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

// One line preview of copied text.
export const preview = (text, max = 160) => {
    // Count whole characters, so an emoji is never cut in half.
    const line = text.slice(0, max * 4).replace(/[\uD800-\uDBFF]$/, '').replace(/\s+/g, ' ').trim();
    const chars = Array.from(line);
    return chars.length > max ? `${chars.slice(0, max).join('')}…` : line;
};

export function age(time, now = Date.now()) {
    const minutes = Math.floor((now - time) / 60_000);
    if (minutes < 1)
        return 'Just now';
    if (minutes < 60)
        return `${minutes} min ago`;
    if (minutes < 1440)
        return `${Math.floor(minutes / 60)} h ago`;
    const days = Math.floor(minutes / 1440);
    return days === 1 ? 'Yesterday' : `${days} days ago`;
}
