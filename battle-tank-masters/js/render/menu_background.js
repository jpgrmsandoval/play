// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/menu_background.py: the muted battlefield with wandering
// tanks behind the name-entry, start and remap screens (§28, §30, §51).
// Purely decorative, so it has its OWN generator: drawing it never
// changes the game rules' random numbers.
import * as config from "../sim/config.js";
import { DIRS, DIR_DX, DIR_DY, ENEMY_KINDS, TileType } from "../sim/enums.js";
import * as enemy from "../sim/enemy.js";
import { floorDivFloat, modFloat, pyInt, pyRound } from "../sim/pymath.js";
import { Mulberry32 } from "../sim/rng.js";
import { draw_tile } from "./level.js";
import * as sprite from "./sprite.js";
import { Surface } from "./surface.js";
export const COLS = Math.ceil(config.WINDOW_W / config.TILE);
export const ROWS = Math.floor(config.WINDOW_H / config.TILE);
const _OFFSET_X = Math.floor((config.WINDOW_W - COLS * config.TILE) / 2);
const _SCENE_DIM = 0.7;
const _SCENE_SAT = 0.55;
/** The backdrop's own generator (Python uses the global `random`). */
export let rng = new Mulberry32(Date.now() >>> 0);
export function seed(s) {
    rng = new Mulberry32(s);
}
// colorsys.rgb_to_hls / hls_to_rgb (CPython 3.10), line for line.
function rgb_to_hls(r, g, b) {
    const maxc = Math.max(r, g, b);
    const minc = Math.min(r, g, b);
    const sumc = maxc + minc;
    const rangec = maxc - minc;
    const l = sumc / 2.0;
    if (minc === maxc)
        return [0.0, l, 0.0];
    const s = l <= 0.5 ? rangec / sumc : rangec / (2.0 - sumc);
    const rc = (maxc - r) / rangec;
    const gc = (maxc - g) / rangec;
    const bc = (maxc - b) / rangec;
    let h;
    if (r === maxc)
        h = bc - gc;
    else if (g === maxc)
        h = 2.0 + rc - bc;
    else
        h = 4.0 + gc - rc;
    return [modFloat(h / 6.0, 1.0), l, s];
}
const ONE_THIRD = 1.0 / 3.0;
const ONE_SIXTH = 1.0 / 6.0;
const TWO_THIRD = 2.0 / 3.0;
function _v(m1, m2, hue) {
    hue = modFloat(hue, 1.0);
    if (hue < ONE_SIXTH)
        return m1 + (m2 - m1) * hue * 6.0;
    if (hue < 0.5)
        return m2;
    if (hue < TWO_THIRD)
        return m1 + (m2 - m1) * (TWO_THIRD - hue) * 6.0;
    return m1;
}
function hls_to_rgb(h, l, s) {
    if (s === 0.0)
        return [l, l, l];
    const m2 = l <= 0.5 ? l * (1.0 + s) : l + s - l * s;
    const m1 = 2.0 * l - m2;
    return [_v(m1, m2, h + ONE_THIRD), _v(m1, m2, h), _v(m1, m2, h - ONE_THIRD)];
}
function _mute(c) {
    const [h, l, s] = rgb_to_hls(c[0] / 255, c[1] / 255, c[2] / 255);
    return hls_to_rgb(h, l * _SCENE_DIM, s * _SCENE_SAT).map((v) => pyRound(v * 255));
}
const _TURRET_COLOR = _mute([230, 230, 230]);
const _EXTRA_WANDERERS = 3;
const _MIN_HEADING_TIME = 1.5;
const _MAX_HEADING_TIME = 3.5;
export let grid = [];
export let wanderers = [];
let _built = false;
let _static_bg = null;
function _tile_solid(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS)
        return true;
    const t = grid[row][col];
    return t === TileType.BRICK || t === TileType.STEEL || t === TileType.BORDER;
}
function _terrain_collides(x, y) {
    const ts = config.TANK_SIZE;
    const T = config.TILE;
    const left = pyInt(floorDivFloat(x, T));
    const right = pyInt(floorDivFloat(x + ts - 1, T));
    const top = pyInt(floorDivFloat(y, T));
    const bottom = pyInt(floorDivFloat(y + ts - 1, T));
    for (let r = top; r <= bottom; r++)
        for (let c = left; c <= right; c++)
            if (_tile_solid(c, r))
                return true;
    return false;
}
function _wanderer_blocks(x, y, skip) {
    const ts = config.TANK_SIZE;
    for (const w of wanderers) {
        if (w === skip)
            continue;
        if (x < w.x + ts && x + ts > w.x && y < w.y + ts && y + ts > w.y)
            return true;
    }
    return false;
}
function _blocked(x, y, skip = null) {
    return _terrain_collides(x, y) || _wanderer_blocks(x, y, skip);
}
export function reset() {
    _built = false;
}
export function build() {
    if (_built)
        return;
    _built = true;
    grid = [];
    for (let r = 0; r < ROWS; r++)
        grid.push(new Array(COLS).fill(TileType.EMPTY));
    for (let c = 0; c < COLS; c++) {
        grid[0][c] = TileType.BORDER;
        grid[ROWS - 1][c] = TileType.BORDER;
    }
    for (let r = 0; r < ROWS; r++) {
        grid[r][0] = TileType.BORDER;
        grid[r][COLS - 1] = TileType.BORDER;
    }
    for (let i = 0; i < 36; i++) {
        const c = rng.randint(1, COLS - 2);
        const r = rng.randint(1, ROWS - 2);
        grid[r][c] = TileType.BRICK;
    }
    for (let i = 0; i < 8; i++) {
        const c = rng.randint(1, COLS - 2);
        const r = rng.randint(1, ROWS - 2);
        grid[r][c] = TileType.STEEL;
    }
    const kinds = [...ENEMY_KINDS];
    for (let i = 0; i < _EXTRA_WANDERERS; i++)
        kinds.push(rng.choice(ENEMY_KINDS));
    rng.shuffle(kinds);
    wanderers = [];
    for (const kind of kinds) {
        const speed = enemy.kind_stats(kind, 0).speed;
        const color = _mute(enemy.KIND_STATS[kind].color);
        for (let tries = 0; tries < 60;) {
            tries++;
            const c = rng.randint(1, COLS - 2);
            const r = rng.randint(1, ROWS - 2);
            const x = c * config.TILE;
            const y = r * config.TILE;
            if (_blocked(x, y))
                continue;
            const next_turn_at = rng.uniform(_MIN_HEADING_TIME, _MAX_HEADING_TIME);
            wanderers.push({ x, y, direction: rng.choice(DIRS), color, speed, next_turn_at });
            break;
        }
    }
    const T = config.TILE;
    const bg = new Surface(COLS * T, ROWS * T, false);
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++)
            draw_tile(bg, { x: c * T, y: r * T, w: T, h: T }, grid[r][c], r, c);
    }
    _mute_scene(bg, pyRound(255 * (1 - _SCENE_SAT)), pyRound(255 * _SCENE_DIM));
    _static_bg = bg;
}
/** The Python code's three passes in one:
 *    gray = grayscale(bg); gray.set_alpha(a); bg.blit(gray, (0, 0))
 *    bg.fill((dim, dim, dim), special_flags=BLEND_RGB_MULT)
 *  Each pixel's result depends only on its own colour, and the scene has
 *  few colours, so each colour is worked out once (same formulas as
 *  surface.ts's grayscale, opaque set_alpha blit and MULT fill). */
function _mute_scene(bg, a, dim) {
    const words = bg.words;
    const one = new Uint32Array(1);
    const ch = new Uint8Array(one.buffer);
    const done = new Map();
    let last_in = -1;
    let last_out = 0;
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (w !== last_in) {
            let out = done.get(w);
            if (out === undefined) {
                one[0] = w;
                const v = Math.trunc(ch[0] * 0.299 + ch[1] * 0.587 + ch[2] * 0.114);
                for (let k = 0; k < 3; k++) {
                    const d = ch[k];
                    ch[k] = ((d + (((v - d) * a) >> 8)) * dim + 255) >> 8;
                }
                out = one[0];
                done.set(w, out);
            }
            last_in = w;
            last_out = out;
        }
        words[i] = last_out;
    }
}
function _viable_directions(w) {
    const out = [];
    for (const d of DIRS) {
        if (!_blocked(w.x + DIR_DX[d] * w.speed * (1 / 30), w.y + DIR_DY[d] * w.speed * (1 / 30), w))
            out.push(d);
    }
    return out;
}
export function update(dt) {
    if (!_built)
        return;
    for (const w of wanderers) {
        w.next_turn_at -= dt;
        if (w.next_turn_at <= 0) {
            const cand = _viable_directions(w);
            if (cand.length)
                w.direction = rng.choice(cand);
            w.next_turn_at = rng.uniform(_MIN_HEADING_TIME, _MAX_HEADING_TIME);
        }
        const nx = w.x + DIR_DX[w.direction] * w.speed * dt;
        const ny = w.y + DIR_DY[w.direction] * w.speed * dt;
        if (_blocked(nx, ny, w)) {
            const cand = _viable_directions(w);
            if (cand.length)
                w.direction = rng.choice(cand);
            w.next_turn_at = rng.uniform(_MIN_HEADING_TIME, _MAX_HEADING_TIME);
        }
        else {
            w.x = nx;
            w.y = ny;
        }
    }
}
export function render(t) {
    if (!_built || !_static_bg)
        return;
    t.blit(_static_bg, _OFFSET_X, 0);
    for (const w of wanderers) {
        sprite.draw_tank(t, { x: pyRound(w.x) + _OFFSET_X, y: pyRound(w.y) }, w.direction, w.color, _TURRET_COLOR);
    }
}
