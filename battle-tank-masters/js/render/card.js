// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/card.py: the rounded "card" background and the vertical
// card stack (CLAUDE.md §18, §51).
import * as draw from "./draw.js";
import { Surface } from "./surface.js";
export const DEFAULT = { color: [48, 44, 40], radius: 10, pad_top: 8, pad_bottom: 8, pad_x: 16, alpha: null };
export function style(over) {
    return { ...DEFAULT, ...over };
}
// Translucent cards: Python draws a fresh SRCALPHA layer each time; the
// layer only depends on these values, so it is built once.
const _layers = new Map();
export function draw_card(t, r, s = DEFAULT) {
    if (s.alpha === null) {
        t.rect(s.color, r, 0, s.radius);
        return;
    }
    const key = `${r.w}x${r.h}|${s.color.join()}|${s.alpha}|${s.radius}`;
    let layer = _layers.get(key);
    if (!layer) {
        layer = new Surface(r.w, r.h, true);
        draw.rect(layer, [...s.color, s.alpha], { x: 0, y: 0, w: r.w, h: r.h }, 0, s.radius);
        _layers.set(key, layer);
    }
    t.blit(layer, r.x, r.y);
}
export class CardStack {
    x;
    y;
    width;
    cx;
    last_bottom;
    constructor(opts) {
        this.x = opts.x ?? null;
        this.y = opts.y ?? 0;
        this.width = opts.width ?? null;
        this.cx = opts.cx ?? null;
        if (this.cx === null && (this.x === null || this.width === null)) {
            throw new Error("CardStack needs either x+width (left-anchored) or cx (centered)");
        }
        this.last_bottom = this.y;
    }
    next(t, content_height, opts = {}) {
        const s = opts.style ?? DEFAULT;
        const gap = opts.gap ?? 12;
        const height = s.pad_top + content_height + s.pad_bottom;
        let r;
        if (this.cx !== null) {
            if (opts.content_width === undefined)
                throw new Error("a centered CardStack needs next()'s content_width");
            const width = opts.content_width + s.pad_x * 2;
            r = { x: this.cx - Math.floor(width / 2), y: this.y, w: width, h: height };
        }
        else {
            r = { x: this.x, y: this.y, w: this.width, h: height };
        }
        if (opts.draw ?? true)
            draw_card(t, r, s);
        this.last_bottom = r.y + r.h;
        this.y = r.y + r.h + gap;
        return r.y + s.pad_top;
    }
}
