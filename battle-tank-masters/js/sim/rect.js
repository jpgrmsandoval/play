// Copyright (c) 2026 jpgrms. All rights reserved.
// The parts of pygame.Rect the game rules use (CLAUDE.md §51): integer
// x/y/w/h, overlap test, union, centre, point test. The Python game
// always passes whole numbers (it rounds with round() first), so these
// take integers too - callers use pyRound() exactly where Python does.
// Checked against real pygame in test/rect.test.ts.
export function rect(x, y, w, h) {
    return { x, y, w, h };
}
/** pygame colliderect: overlap of the interiors; an empty rect
 *  (zero width or height) never collides. */
export function collideRect(a, b) {
    if (a.w === 0 || a.h === 0 || b.w === 0 || b.h === 0)
        return false;
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
/** pygame collidepoint: the point is inside (right/bottom edges excluded). */
export function collidePoint(a, px, py) {
    return px >= a.x && px < a.x + a.w && py >= a.y && py < a.y + a.h;
}
/** pygame union: smallest rect covering both. */
export function union(a, b) {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
        x,
        y,
        w: Math.max(a.x + a.w, b.x + b.w) - x,
        h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
}
/** pygame centerx / centery: x + w / 2 in C integer division. */
export function centerX(a) {
    return a.x + Math.trunc(a.w / 2);
}
export function centerY(a) {
    return a.y + Math.trunc(a.h / 2);
}
