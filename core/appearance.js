// Looks: colour themes, and the stylesheet the popups load.
export const THEMES = {
    ocean: ['Ocean', '#0078d4', '#7b5cff'],
    sunset: ['Sunset', '#f2643d', '#d6409f'],
    forest: ['Forest', '#0e8f6e', '#5a9e2f'],
    grape: ['Grape', '#7c3aed', '#db2777'],
    ember: ['Ember', '#dc2626', '#f59e0b'],
    graphite: ['Graphite', '#4b5563', '#6b7280'],
};
export const STYLES = ['glass', 'gradient', 'solid', 'system'];
export const MODES = ['system', 'light', 'dark'];
export const MOTION = ['off', 'subtle', 'lively'];
export const SIZES = ['comfortable', 'compact'];
export const MAX_RADIUS = 28;
export const MAX_SEE_THROUGH = 60;

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, max) => Math.max(0, Math.min(Number(v) || 0, max));

export function colors({theme, color1, color2}) {
    if (theme === 'custom' && HEX.test(color1) && HEX.test(color2))
        return [color1, color2];
    return (THEMES[theme] ?? THEMES.ocean).slice(1);
}

export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const rgba = (color, alpha) => `rgba(${color.map(Math.round).join(', ')}, ${+alpha.toFixed(2)})`;
const mix = (a, b, amount) => a.map((v, i) => v + (b[i] - v) * amount);

export const surface = dark => (dark ? [34, 34, 38] : [244, 245, 249]);

// The popup background, drawn as a picture: a calm base with two wide, soft pools of
// colour, a faint top light and a hairline edge. Corners are part of the drawing.
export function backdrop(look, dark, width, height) {
    const [one, two] = colors(look);
    const radius = clamp(look.radius, MAX_RADIUS);
    const alpha = look.style === 'glass' ? 1 - clamp(look.seeThrough, MAX_SEE_THROUGH) / 100 : 1;
    const strength = {gradient: dark ? 0.46 : 0.34, glass: dark ? 0.2 : 0.14, solid: dark ? 0.07 : 0.05}[look.style] ?? 0;
    // Several stops ease the fade, so no ring shows where a pool ends.
    const pool = (id, color, cx, cy, amount) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" ` +
        `cx="${cx}" cy="${cy}" r="${Math.round(Math.max(width, height) * 0.85)}">` +
        [[0, 1], [0.25, 0.75], [0.5, 0.4], [0.75, 0.12], [1, 0]].map(([at, part]) =>
            `<stop offset="${at}" stop-color="${color}" stop-opacity="${+(amount * part).toFixed(3)}"/>`).join('') +
        '</radialGradient>';
    const shape = `x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        `<defs>${pool('a', one, 0, 0, strength)}${pool('b', two, width, height, strength * 0.85)}` +
        '<linearGradient id="light" x1="0" y1="0" x2="0" y2="1">' +
        `<stop offset="0" stop-color="#ffffff" stop-opacity="${dark ? 0.045 : 0.5}"/>` +
        '<stop offset="0.45" stop-color="#ffffff" stop-opacity="0"/></linearGradient></defs>' +
        `<g opacity="${+alpha.toFixed(2)}"><rect ${shape} fill="${rgba(surface(dark), 1)}"/>` +
        `<rect ${shape} fill="url(#a)"/><rect ${shape} fill="url(#b)"/><rect ${shape} fill="url(#light)"/></g>` +
        `<rect ${shape} fill="none" stroke="${dark ? '#ffffff' : '#000000'}" stroke-opacity="${dark ? 0.13 : 0.1}"/></svg>`;
}

// CSS for the GNOME popups. Empty for the 'system' style, which keeps the shell theme.
export function stylesheet(look, dark) {
    if (look.style === 'system')
        return '';
    const [one, two] = colors(look).map(rgb);
    const radius = clamp(look.radius, MAX_RADIUS);
    const ink = dark ? [255, 255, 255] : [24, 24, 28];
    // Cards are a lighter layer on the background, as in the Windows clipboard.
    const card = rgba([255, 255, 255], dark ? 0.07 : 0.68);
    const edge = rgba(dark ? [255, 255, 255] : [0, 0, 0], dark ? 0.08 : 0.07);
    const hover = rgba(dark ? [255, 255, 255] : [0, 0, 0], dark ? 0.1 : 0.06);
    const accent = `background-gradient-direction: horizontal; background-gradient-start: ${rgba(one, 1)}; ` +
        `background-gradient-end: ${rgba(two, 1)}; color: #ffffff;`;
    const inner = Math.min(10, Math.round(radius * 0.6));
    const s = '.popup-menu .hissu-panel.hissu-styled';
    return `
${s} { border: none; box-shadow: none; background-color: transparent; color: ${rgba(ink, 0.96)}; }
${s} StLabel, ${s} StIcon { color: inherit; }
${s} .hissu-row, ${s} .hissu-search { background-color: ${card}; border: 1px solid ${edge};
  border-radius: ${inner}px; color: ${rgba(ink, 0.96)}; box-shadow: none; }
${s} .hissu-search:focus { border: 1px solid ${rgba(one, 1)}; }
${s} .hissu-tab, ${s} .hissu-category, ${s} .hissu-text-button, ${s} .hissu-small, ${s} .hissu-char, ${s} .hissu-row-main {
  border-radius: ${inner}px; color: ${rgba(ink, 0.96)}; background-color: transparent; border: none; box-shadow: none; }
${s} .hissu-tab:hover, ${s} .hissu-category:hover, ${s} .hissu-text-button:hover,
${s} .hissu-small:hover, ${s} .hissu-char:hover { background-color: ${hover}; }
${s} .hissu-row:hover { background-color: ${rgba([255, 255, 255], dark ? 0.12 : 0.95)}; }
${s} .hissu-tab:checked .hissu-indicator { ${accent} }
${s} .hissu-category:checked { background-color: ${rgba(one, dark ? 0.32 : 0.18)}; }
${s} .hissu-char:selected { background-color: ${rgba(one, dark ? 0.38 : 0.22)}; }
${s} .hissu-row:selected { border: 1px solid ${rgba(one, 0.95)}; background-color: ${rgba(one, dark ? 0.2 : 0.12)}; }
${s} .hissu-pinned { color: ${rgba(one, 1)}; }
${s} .hissu-zone { background-color: ${rgba(ink, 0.15)}; border-radius: ${Math.round(radius * 0.3)}px; }
${s} .hissu-zone:hover, ${s} .hissu-zone:selected, ${s} .hissu-zone:focus { ${accent} }
`;
}
