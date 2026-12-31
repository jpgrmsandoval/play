// Copyright (c) 2026 jpgrms. All rights reserved.
// Small cached pictures of the shapes drawn straight onto the screen
// every frame (outlines, rounded rects, polygons, lines), for the
// browser target (CLAUDE.md §51). Each is drawn once with the exact
// pygame algorithm (draw.ts) onto a transparent picture in the shape's
// colour at full alpha; blitting it then gives the same pixels as
// drawing the shape on the screen (alpha 255 copies, alpha 0 leaves the
// screen alone) - checked by test/raster.test.ts.
//
// Cached forever (§3 rule 6): each picture is a pure function of its
// key (colour + shape relative to its own corner). The keys come from
// fixed layout values and sizes, so their number stays small.
import * as draw from "./draw.js";
import { Surface } from "./surface.js";
const cache = new Map();
const out = { img: new Surface(1, 1, true), x: 0, y: 0 };
function rgb(c) {
    return `${c[0] ?? 0},${c[1] ?? 0},${c[2] ?? 0}`;
}
function opaque(c) {
    return [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 255];
}
/** The picture covers the shape's padded box cut to the screen: where
 *  the screen clips the shape, the picture's edge clips it the same way
 *  (pygame's outlines and polygons change shape at a clip edge). Draws
 *  with coordinates moved by (-x0, -y0). Null when nothing shows. */
function picture(kind, x0, y0, x1, y1, sw, sh, key, paint) {
    const cx0 = Math.max(x0, 0);
    const cy0 = Math.max(y0, 0);
    const cx1 = Math.min(x1, sw);
    const cy1 = Math.min(y1, sh);
    if (cx1 <= cx0 || cy1 <= cy0)
        return null;
    const w = cx1 - cx0;
    const h = cy1 - cy0;
    const k = `${kind}${w},${h}|${key(-cx0, -cy0)}`;
    let img = cache.get(k);
    if (!img) {
        img = new Surface(w, h, true);
        paint(img, -cx0, -cy0);
        cache.set(k, img);
    }
    out.img = img;
    out.x = cx0;
    out.y = cy0;
    return out;
}
/** pygame.draw.rect(screen, color, r, width, radius) on a sw x sh
 *  screen, as a picture. The returned object is reused by the next call. */
export function rect(sw, sh, color, r, width = 0, radius = 0) {
    // An oversized radius draws outside r; a rounded outline thicker than
    // half the box draws far outside it (never in this game): whole screen.
    const pad = radius > 0 && width > 0 && width * 2 > Math.min(r.w, r.h) ? Infinity : width + radius + 4;
    return picture("r", r.x - pad, r.y - pad, r.x + r.w + pad, r.y + r.h + pad, sw, sh, (dx, dy) => `${rgb(color)}|${r.x + dx},${r.y + dy},${r.w},${r.h},${width},${radius}`, (s, dx, dy) => draw.rect(s, opaque(color), { x: r.x + dx, y: r.y + dy, w: r.w, h: r.h }, width, radius));
}
/** pygame.draw.polygon(screen, color, pts) (filled) as a picture. */
export function polygon(sw, sh, color, pts) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of pts) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
    }
    return picture("p", x0 - 2, y0 - 2, x1 + 3, y1 + 3, sw, sh, (dx, dy) => {
        let k = rgb(color);
        for (const [x, y] of pts)
            k += `|${x + dx},${y + dy}`;
        return k;
    }, (s, dx, dy) => draw.polygon(s, opaque(color), pts.map(([x, y]) => [x + dx, y + dy])));
}
/** pygame.draw.line(screen, color, a, b, width) as a picture. */
export function line(sw, sh, color, a, b, width = 1) {
    const pad = width + 2;
    return picture("l", Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad + 1, Math.max(a[1], b[1]) + pad + 1, sw, sh, (dx, dy) => `${rgb(color)}|${a[0] + dx},${a[1] + dy},${b[0] + dx},${b[1] + dy},${width}`, (s, dx, dy) => draw.line(s, opaque(color), [a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy], width));
}
