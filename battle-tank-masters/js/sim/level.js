// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/core/level.py - the game-rule half only:
// the tile grid, map generation, terrain collision, tile damage and the
// base ring. Drawing the tiles is in render/level.ts.
import * as config from "./config.js";
import { TileType } from "./enums.js";
import { random } from "./random.js";
export let grid = [];
export let base_col = 0;
export let base_row = 0;
const _SPAWN_CELLS = new Set(config.ENEMY_SPAWN_COLS.map((c) => config.ENEMY_SPAWN_ROW * 1000 + c));
/** Keyed by row * 1000 + col (Python: the (row, col) tuple). */
export const steel_damage = new Map();
export function key(row, col) {
    return row * 1000 + col;
}
export function ring_positions() {
    const positions = [];
    for (let c = base_col - 1; c < base_col + 3; c++) {
        positions.push([base_row - 1, c]);
        positions.push([base_row + 2, c]);
    }
    for (let r = base_row - 1; r < base_row + 3; r++) {
        positions.push([r, base_col - 1]);
        positions.push([r, base_col + 2]);
    }
    return positions;
}
export function set_base_ring(tile_type) {
    for (const [r, c] of ring_positions()) {
        const row = grid[r];
        if (tile_type === TileType.BRICK && row[c] === TileType.EMPTY)
            continue;
        steel_damage.delete(key(r, c));
        row[c] = tile_type;
    }
}
/** Counts build() calls, so the drawing side knows to re-bake the
 *  static background (Python bakes it inside build()). */
export let build_count = 0;
export function build() {
    build_count++;
    grid = [];
    for (let r = 0; r < config.ROWS; r++)
        grid.push(new Array(config.COLS).fill(TileType.EMPTY));
    steel_damage.clear();
    const top = grid[0];
    const bottom = grid[config.ROWS - 1];
    for (let c = 0; c < config.COLS; c++) {
        top[c] = TileType.BORDER;
        bottom[c] = TileType.BORDER;
    }
    for (const row of grid) {
        row[0] = TileType.BORDER;
        row[config.COLS - 1] = TileType.BORDER;
    }
    for (let i = 0; i < 46; i++) {
        const c = random.randint(1, config.COLS - 2);
        const r = random.randint(1, config.ROWS - 5);
        if (!_SPAWN_CELLS.has(key(r, c)))
            grid[r][c] = TileType.BRICK;
    }
    for (let i = 0; i < 10; i++) {
        const c = random.randint(1, config.COLS - 2);
        const r = random.randint(1, config.ROWS - 5);
        if (!_SPAWN_CELLS.has(key(r, c)))
            grid[r][c] = TileType.STEEL;
    }
    base_col = Math.floor(config.COLS / 2) - 1;
    base_row = config.ROWS - 3;
    for (let r = base_row; r < base_row + 2; r++) {
        for (let c = base_col; c < base_col + 2; c++)
            grid[r][c] = TileType.BASE;
    }
    // Not set_base_ring(BRICK): a fresh grid is all EMPTY, which that
    // function would skip (core/CLAUDE.md §14).
    for (const [r, c] of ring_positions())
        grid[r][c] = TileType.BRICK;
}
export function tile_solid(col, row) {
    if (col < 0 || col >= config.COLS || row < 0 || row >= config.ROWS)
        return true;
    const t = grid[row][col];
    return t === TileType.BRICK || t === TileType.STEEL || t === TileType.BASE || t === TileType.BORDER;
}
/** Checks a TANK_SIZE box at (x, y) against solid terrain. */
export function collides_with_terrain(x, y) {
    const left = Math.floor(x / config.TILE);
    const right = Math.floor((x + config.TANK_SIZE - 1) / config.TILE);
    const top = Math.floor(y / config.TILE);
    const bottom = Math.floor((y + config.TANK_SIZE - 1) / config.TILE);
    for (let r = top; r <= bottom; r++) {
        for (let c = left; c <= right; c++) {
            if (tile_solid(c, r))
                return true;
        }
    }
    return false;
}
/** Brick -> empty; no-op for any other tile type. */
export function destroy_tile_at(col, row) {
    if (0 <= col && col < config.COLS && 0 <= row && row < config.ROWS) {
        const r = grid[row];
        if (r[col] === TileType.BRICK)
            r[col] = TileType.EMPTY;
    }
}
/** One hit from a steel-piercing bullet; true if it destroyed the tile. */
export function damage_steel_at(col, row, strike_dir) {
    if (!(0 <= col && col < config.COLS && 0 <= row && row < config.ROWS))
        return false;
    const r = grid[row];
    if (r[col] !== TileType.STEEL)
        return false;
    const pos = key(row, col);
    const prev = steel_damage.get(pos);
    const hits = (prev ? prev.hits : 0) + 1;
    if (hits >= config.STEEL_HITS_TO_DESTROY) {
        r[col] = TileType.EMPTY;
        steel_damage.delete(pos);
        return true;
    }
    // keep the first strike's direction (core/CLAUDE.md §31)
    steel_damage.set(pos, { hits, strike_dir: prev ? prev.strike_dir : strike_dir });
    return false;
}
