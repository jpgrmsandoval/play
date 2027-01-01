// Copyright (c) 2026 jpgrms. All rights reserved.
// core/level.py - the drawing half: floor / brick / steel / border /
// base tiles, the steel crack overlays, and the static background baked
// once per map (§30, §51). The rules half is sim/level.ts.
import * as config from "../sim/config.js";
import { TileType } from "../sim/enums.js";
import * as level from "../sim/level.js";
import * as draw from "./draw.js";
import { PyRandom } from "./pyrandom.js";
import { Surface, blit, fill } from "./surface.js";
const _TILE_COLORS = {
    [TileType.BORDER]: [[60, 60, 70], null],
    [TileType.BASE]: [[230, 200, 40], [120, 100, 10]],
};
const _BRICK_FILL = [194, 112, 46];
const _BRICK_BORDER = [109, 58, 23];
const _STEEL_FILL = [150, 150, 160];
const _STEEL_BORDER = [90, 90, 100];
const _STEEL_LIGHT_EDGE = [186, 186, 193];
const _STEEL_DARK_EDGE = [97, 97, 104];
const _STEEL_RIVET_HIGHLIGHT = [202, 202, 207];
const _TILE_RADIUS = 4;
const _STEEL_MUTE_WASH = [16, 16, 22, 46];
const _CRACK_DARK = [34, 34, 39];
const _CRACK_LIP = [170, 170, 178];
const _CRACK_MAIN = [[12, 0], [13, 4], [10, 9], [13, 14], [11, 20]];
const _CRACK_BRANCHES = [[[13, 4], [18, 6]], [[10, 9], [5, 11]], [[13, 14], [17, 17]]];
const _damage_overlays = new Map();
function _crack_rotate([x, y], d) {
    const m = config.TILE - 1;
    if (d === "DOWN")
        return [x, y];
    if (d === "RIGHT")
        return [y, m - x];
    if (d === "UP")
        return [m - x, m - y];
    return [m - y, x];
}
function _damage_overlay(d) {
    let surf = _damage_overlays.get(d);
    if (!surf) {
        surf = new Surface(config.TILE, config.TILE, true);
        fill(surf, _STEEL_MUTE_WASH);
        const main = _CRACK_MAIN.map((p) => _crack_rotate(p, d));
        draw.lines(surf, _CRACK_LIP, false, main.map(([x, y]) => [x, y - 1]), 1);
        draw.lines(surf, _CRACK_DARK, false, main, 2);
        for (const b of _CRACK_BRANCHES)
            draw.lines(surf, _CRACK_DARK, false, b.map((p) => _crack_rotate(p, d)), 1);
        _damage_overlays.set(d, surf);
    }
    return surf;
}
const _FLOOR_FILL = [112, 96, 66];
const _FLOOR_MOSS_A = [76, 104, 58];
const _FLOOR_MOSS_B = [54, 82, 42];
const _FLOOR_GRAVEL_LIGHT = [140, 128, 104];
const _FLOOR_GRAVEL_DARK = [68, 58, 44];
const _FLOOR_BEVEL_LIGHT = [138, 120, 86];
const _FLOOR_BEVEL_DARK = [78, 66, 46];
function _draw_brick(s, r) {
    const T = config.TILE;
    draw.rect(s, _BRICK_FILL, r, 0, _TILE_RADIUS);
    const y1 = Math.floor(T / 3);
    const y2 = Math.floor((2 * T) / 3);
    const right = r.x + r.w;
    draw.line(s, _BRICK_BORDER, [r.x + 1, r.y + y1], [right - 2, r.y + y1], 1);
    draw.line(s, _BRICK_BORDER, [r.x + 1, r.y + y2], [right - 2, r.y + y2], 1);
    draw.line(s, _BRICK_BORDER, [r.x + Math.floor(T / 2), r.y + y1], [r.x + Math.floor(T / 2), r.y + y2], 1);
    draw.rect(s, _BRICK_BORDER, r, 1, _TILE_RADIUS);
}
function _draw_steel(s, r, strike_dir) {
    draw.rect(s, _STEEL_FILL, r, 0, _TILE_RADIUS);
    const edge = 2;
    const inset = _TILE_RADIUS;
    const right = r.x + r.w;
    const bottom = r.y + r.h;
    draw.rect(s, _STEEL_LIGHT_EDGE, { x: r.x + inset, y: r.y, w: r.w - 2 * inset, h: edge });
    draw.rect(s, _STEEL_LIGHT_EDGE, { x: r.x, y: r.y + inset, w: edge, h: r.h - 2 * inset });
    draw.rect(s, _STEEL_DARK_EDGE, { x: r.x + inset, y: bottom - edge, w: r.w - 2 * inset, h: edge });
    draw.rect(s, _STEEL_DARK_EDGE, { x: right - edge, y: r.y + inset, w: edge, h: r.h - 2 * inset });
    const pad = 5;
    for (const [cx, cy] of [[r.x + pad, r.y + pad], [right - pad, r.y + pad], [r.x + pad, bottom - pad], [right - pad, bottom - pad]]) {
        draw.circle(s, _STEEL_BORDER, [cx, cy], 2);
        draw.circle(s, _STEEL_RIVET_HIGHLIGHT, [cx - 1, cy - 1], 1);
    }
    draw.rect(s, _STEEL_BORDER, r, 1, _TILE_RADIUS);
    if (strike_dir !== null)
        blit(s, _damage_overlay(strike_dir), r.x, r.y);
}
function _draw_floor(s, r, row, col) {
    const T = config.TILE;
    draw.rect(s, _FLOOR_FILL, r);
    // (row*1000+col)*2654435761 stays below 2**53: exact in a double.
    const rnd = new PyRandom(((row * 1000 + col) * 2654435761) % 2 ** 32);
    if (rnd.random() < 0.38) {
        const clump_x = r.x + rnd.randint(4, T - 8);
        const clump_y = r.y + rnd.randint(4, T - 8);
        for (let n = rnd.randint(3, 6); n > 0; n--) {
            const dx = rnd.randint(-4, 4);
            const dy = rnd.randint(-4, 4);
            const sz = rnd.randint(2, 3);
            const shade = rnd.random() < 0.6 ? _FLOOR_MOSS_A : _FLOOR_MOSS_B;
            draw.rect(s, shade, { x: clump_x + dx, y: clump_y + dy, w: sz, h: sz });
        }
    }
    for (let n = rnd.randint(3, 5); n > 0; n--) {
        const sx = r.x + rnd.randint(2, T - 4);
        const sy = r.y + rnd.randint(2, T - 4);
        const sz = rnd.randint(1, 3);
        const shade = rnd.random() < 0.5 ? _FLOOR_GRAVEL_LIGHT : _FLOOR_GRAVEL_DARK;
        draw.rect(s, shade, { x: sx, y: sy, w: sz, h: sz });
    }
    const right = r.x + r.w;
    const bottom = r.y + r.h;
    draw.line(s, _FLOOR_BEVEL_LIGHT, [r.x, r.y], [right - 1, r.y], 1);
    draw.line(s, _FLOOR_BEVEL_LIGHT, [r.x, r.y], [r.x, bottom - 1], 1);
    draw.line(s, _FLOOR_BEVEL_DARK, [r.x, bottom - 1], [right - 1, bottom - 1], 1);
    draw.line(s, _FLOOR_BEVEL_DARK, [right - 1, r.y], [right - 1, bottom - 1], 1);
}
/** level.draw_tile onto a software surface. */
export function draw_tile(s, r, tile, row, col, strike_dir = null) {
    if (tile === TileType.BRICK)
        _draw_brick(s, r);
    else if (tile === TileType.STEEL)
        _draw_steel(s, r, strike_dir);
    else if (tile === TileType.EMPTY)
        _draw_floor(s, r, row, col);
    else {
        const colors = _TILE_COLORS[tile];
        if (colors) {
            draw.rect(s, colors[0], r);
            if (colors[1])
                draw.rect(s, colors[1], r, 1);
        }
    }
}
// BRICK/STEEL tiles change during a round, so (as in Python) they are
// drawn live over the static background - here as cached tile images
// with transparent rounded corners: an opaque pixel blitted at alpha
// 255 lands exactly, and the corners show the floor beneath, as
// drawing straight onto the screen does.
const _tile_images = new Map();
const _STRIKE_INDEX = { UP: 1, DOWN: 2, LEFT: 3, RIGHT: 4 };
function _tile_image(tile, strike_dir) {
    // a number key (looked up for every wall tile every frame)
    const k = tile * 8 + (strike_dir === null ? 0 : _STRIKE_INDEX[strike_dir]);
    let img = _tile_images.get(k);
    if (!img) {
        img = new Surface(config.TILE, config.TILE, true);
        draw_tile(img, { x: 0, y: 0, w: config.TILE, h: config.TILE }, tile, 0, 0, strike_dir);
        _tile_images.set(k, img);
    }
    return img;
}
let _static_bg = null;
let _built_for = -1;
/** level._build_static_background(base_badge). */
export function build_static_background(base_badge) {
    const T = config.TILE;
    const bg = new Surface(config.PLAY_W, config.PLAY_H, false);
    for (let r = 0; r < config.ROWS; r++) {
        for (let c = 0; c < config.COLS; c++) {
            let tile = level.grid[r][c];
            if (tile === TileType.BRICK || tile === TileType.STEEL)
                tile = TileType.EMPTY;
            if (tile === TileType.BASE && base_badge !== null)
                tile = TileType.EMPTY;
            draw_tile(bg, { x: c * T, y: r * T, w: T, h: T }, tile, r, c);
        }
    }
    if (base_badge !== null)
        blit(bg, base_badge, level.base_col * T, level.base_row * T);
    _static_bg = bg;
    _built_for = level.build_count;
}
/** True when the rules built a new map since the last bake. */
export function needs_rebuild() {
    return _built_for !== level.build_count;
}
export function render(t) {
    if (!_static_bg)
        throw new Error("level.render before build_static_background");
    t.blit(_static_bg, 0, 0);
    const T = config.TILE;
    const brick = _tile_image(TileType.BRICK, null); // a strike shows on steel only
    for (let r = 0; r < config.ROWS; r++) {
        const row = level.grid[r];
        for (let c = 0; c < config.COLS; c++) {
            const tile = row[c];
            if (tile === TileType.BRICK)
                t.blit(brick, c * T, r * T);
            else if (tile === TileType.STEEL) {
                const dmg = level.steel_damage.get(level.key(r, c));
                t.blit(_tile_image(tile, dmg ? dmg.strike_dir : null), c * T, r * T);
            }
        }
    }
}
