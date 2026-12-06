// Snap layouts as [x, y, width, height] fractions of the usable screen.
const third = 1 / 3;
export const LAYOUTS = [
    [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
    [[0, 0, 2 * third, 1], [2 * third, 0, third, 1]],
    [[0, 0, third, 1], [third, 0, third, 1], [2 * third, 0, third, 1]],
    [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    [[0, 0, 1, 1]],
];

// Pixel rectangle for a zone. Neighbouring zones share edges, with no gaps.
export function zoneRect([x, y, w, h], area) {
    const left = area.x + Math.round(x * area.width);
    const top = area.y + Math.round(y * area.height);
    return {
        x: left,
        y: top,
        width: area.x + Math.round((x + w) * area.width) - left,
        height: area.y + Math.round((y + h) * area.height) - top,
    };
}
