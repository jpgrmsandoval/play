// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/emblem.py: the element emblems, the base plate badge and the
// faded carousel "peeks", each built once and cached (§41, §51).
import * as draw from "./draw.js";
import { EMBLEM_RGBA } from "./emblem_blobs.js";
import { BLEND_RGBA_MULT, Surface, blit, fill, grayscale } from "./surface.js";
export const EMBLEM_SIZE = 48;
export const PLATE_TINT = {
    AIR: [[46, 74, 106], [20, 34, 52]],
    WATER: [[22, 58, 118], [8, 26, 60]],
    EARTH: [[30, 52, 36], [14, 28, 18]],
    FIRE: [[104, 30, 20], [50, 13, 8]],
};
function _emblem_raster(element) {
    const s = new Surface(EMBLEM_SIZE, EMBLEM_SIZE, true);
    const bin = atob(EMBLEM_RGBA[element]);
    for (let i = 0; i < bin.length; i++)
        s.px[i] = bin.charCodeAt(i);
    return s;
}
const _badge_cache = new Map();
export function plate_badge(element) {
    let badge = _badge_cache.get(element);
    if (!badge) {
        const [plate, border] = PLATE_TINT[element];
        badge = new Surface(EMBLEM_SIZE, EMBLEM_SIZE, false);
        fill(badge, plate);
        blit(badge, _emblem_raster(element), 0, 0);
        draw.rect(badge, border, { x: 0, y: 0, w: EMBLEM_SIZE, h: EMBLEM_SIZE }, 1);
        _badge_cache.set(element, badge);
    }
    return badge;
}
export const GHOST_WIDTH = Math.round(EMBLEM_SIZE * 0.75); // 36, no .5 tie
const _GHOST_GRAY_ALPHA = 150;
const _GHOST_DIM = 0.72;
const _GHOST_MAX_ALPHA = 255;
const _GHOST_FADE_FRAC = 0.7;
const _ghost_cache = new Map();
export function ghost_badge(element, on_left) {
    const key = `${element}|${on_left}`;
    let ghost = _ghost_cache.get(key);
    if (!ghost) {
        ghost = _build_ghost_badge(element, on_left);
        _ghost_cache.set(key, ghost);
    }
    return ghost;
}
function _build_ghost_badge(element, on_left) {
    const src = plate_badge(element);
    const crop_x = on_left ? EMBLEM_SIZE - GHOST_WIDTH : 0;
    const seg = new Surface(GHOST_WIDTH, EMBLEM_SIZE, true);
    blit(seg, src, 0, 0, { x: crop_x, y: 0, w: GHOST_WIDTH, h: EMBLEM_SIZE });
    const gray = grayscale(seg);
    gray.alpha = _GHOST_GRAY_ALPHA;
    blit(seg, gray, 0, 0);
    const d = Math.trunc(255 * _GHOST_DIM);
    fill(seg, [d, d, d, 255], null, BLEND_RGBA_MULT);
    const fade_cols = Math.max(1, Math.trunc(GHOST_WIDTH * _GHOST_FADE_FRAC));
    for (let col = 0; col < GHOST_WIDTH; col++) {
        const outer = on_left ? col : GHOST_WIDTH - 1 - col;
        const t = fade_cols > 1 ? Math.min(1.0, outer / (fade_cols - 1)) : 1.0;
        const a = Math.trunc(_GHOST_MAX_ALPHA * t);
        fill(seg, [255, 255, 255, a], { x: col, y: 0, w: 1, h: EMBLEM_SIZE }, BLEND_RGBA_MULT);
    }
    return seg;
}
