// Copyright (c) 2026 jpgrms. All rights reserved.
// Where the tappable things were drawn this frame (touch screens and
// mouse clicks, CLAUDE.md §51 step 4): menu rows, the element arrows and
// the name-grid cells. Filled while drawing (it changes no pixel),
// cleared at the start of every frame; a fixed pool, no per-frame
// allocation. Web only - the desktop game has no pointer input.
const pool = Array.from({ length: 64 }, () => ({ kind: "menu", a: 0, b: 0, x: 0, y: 0, w: 0, h: 0 }));
let count = 0;
export function clear() {
    count = 0;
}
export function add(kind, a, b, x, y, w, h) {
    if (count >= pool.length)
        return;
    const e = pool[count++];
    e.kind = kind;
    e.a = a;
    e.b = b;
    e.x = x;
    e.y = y;
    e.w = w;
    e.h = h;
}
/** The last-drawn tappable box containing (x, y), or null. */
export function find(x, y) {
    for (let i = count - 1; i >= 0; i--) {
        const e = pool[i];
        if (x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h)
            return e;
    }
    return null;
}
