// Copyright (c) 2026 jpgrms. All rights reserved.
// Where a frame is drawn (CLAUDE.md §51). The drawing modules build
// their cached pictures as software Surfaces (exact pygame pixels) and
// put each frame together through a Target:
// - SurfaceTarget (here): a software Surface - exact; the parity tests
//   in Node draw whole frames with it, and cached pictures are built
//   with it;
// - the browser's canvas target (platform/): the same calls as canvas
//   drawImage / fillRect, with glyphs from the device's monospace font.
// Text is placed with pygame's own metrics (font.ts) in both.
import * as draw from "./draw.js";
import { Surface, blit, fill } from "./surface.js";
/** Draws onto any software Surface - the screen (exact, for the parity
 *  tests) or a picture being cached. Text is not rasterized here: the
 *  calls are recorded, in this surface's coordinates. */
export class SurfaceTarget {
    screen;
    texts = [];
    constructor(screen) {
        this.screen = screen;
    }
    fill(color, r = null) {
        fill(this.screen, color, r);
    }
    blit(img, x, y, area = null) {
        blit(this.screen, img, x, y, area);
    }
    rect(color, r, width = 0, radius = 0) {
        draw.rect(this.screen, color, r, width, radius);
    }
    line(color, a, b, width = 1) {
        draw.line(this.screen, color, a, b, width);
    }
    polygon(color, pts) {
        draw.polygon(this.screen, color, pts);
    }
    text(text, x, y, size, color) {
        this.texts.push({ text, x, y, size, color: Array.from(color) });
    }
}
export function bake(img, build) {
    const t = new SurfaceTarget(img);
    build(t);
    return { img, texts: t.texts };
}
export function blitBaked(t, b, x = 0, y = 0) {
    t.blit(b.img, x, y);
    for (const c of b.texts)
        t.text(c.text, c.x + x, c.y + y, c.size, c.color);
}
