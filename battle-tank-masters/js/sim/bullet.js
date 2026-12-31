// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/entities/bullet.py (rules only): firing,
// movement, and every bullet collision (terrain, base, tanks, bullets).
import * as config from "./config.js";
import { DIR_DX, DIR_DY, TileType } from "./enums.js";
import * as level_mod from "./level.js";
import * as player_mod from "./player.js";
import * as enemy_mod from "./enemy.js";
import * as game_mod from "./game.js";
import { floorDivInt, pyRound } from "./pymath.js";
import { centerX, centerY, collideRect, rect as mkRect, union } from "./rect.js";
const _HALF = config.TANK_SIZE / 2.0 + 2;
export const bullets = [];
export function rect(b) {
    return mkRect(pyRound(b.x), pyRound(b.y), config.BULLET_SIZE, config.BULLET_SIZE);
}
/** Distance along the travel axis from the bullet's start-of-frame
 *  leading edge to `target`'s near edge (negative if overlapping). */
function _travel_distance(start, target, dx, dy) {
    if (dx > 0)
        return target.x - (start.x + start.w);
    if (dx < 0)
        return start.x - (target.x + target.w);
    if (dy > 0)
        return target.y - (start.y + start.h);
    return start.y - (target.y + target.h);
}
export function clear() {
    bullets.length = 0;
}
/** Destroys (no damage) any bullet on tile (col, row) - FORTIFY (§9). */
export function destroy_bullets_at(col, row) {
    const tile_rect = mkRect(col * config.TILE, row * config.TILE, config.TILE, config.TILE);
    for (const b of bullets) {
        if (b.alive && collideRect(tile_rect, rect(b)))
            b.alive = false;
    }
}
export function fire_player(now) {
    const p = player_mod.player;
    if (now - p.last_shot_time < player_mod.cooldown(p.level))
        return;
    let live_count = 0;
    for (const b of bullets)
        if (b.alive && b.from_player)
            live_count++;
    if (live_count >= player_mod.max_bullets(p.level))
        return;
    p.last_shot_time = now;
    const dx = DIR_DX[p.direction];
    const dy = DIR_DY[p.direction];
    bullets.push({
        x: p.x + config.TANK_SIZE / 2.0 - config.BULLET_SIZE / 2.0 + dx * _HALF,
        y: p.y + config.TANK_SIZE / 2.0 - config.BULLET_SIZE / 2.0 + dy * _HALF,
        direction: p.direction,
        from_player: true,
        alive: true,
        pierce_steel: player_mod.pierces_steel(p.level),
        owner: null,
    });
}
export function fire_enemy(e, now) {
    if (now - e.last_shot_time < e.shot_cooldown)
        return;
    e.last_shot_time = now;
    const dx = DIR_DX[e.direction];
    const dy = DIR_DY[e.direction];
    bullets.push({
        x: e.x + config.TANK_SIZE / 2.0 - config.BULLET_SIZE / 2.0 + dx * _HALF,
        y: e.y + config.TANK_SIZE / 2.0 - config.BULLET_SIZE / 2.0 + dy * _HALF,
        direction: e.direction,
        from_player: false,
        alive: true,
        pierce_steel: false,
        owner: e,
    });
}
/** The first solid tile on the path (in travel order) stops the bullet. */
function _hit_tile(b, col, row) {
    if (col < 0 || col >= config.COLS || row < 0 || row >= config.ROWS) {
        b.alive = false;
        return true;
    }
    const tile = level_mod.grid[row][col];
    if (tile === TileType.BRICK) {
        level_mod.destroy_tile_at(col, row);
        b.alive = false;
        return true;
    }
    if (tile === TileType.STEEL) {
        if (b.pierce_steel)
            level_mod.damage_steel_at(col, row, b.direction);
        b.alive = false;
        return true;
    }
    if (tile === TileType.BORDER) {
        b.alive = false;
        return true;
    }
    if (tile === TileType.BASE) {
        b.alive = false;
        game_mod.handle_base_destroyed();
        return true;
    }
    return false;
}
export function update(dt, now) {
    for (const b of bullets) {
        if (!b.alive)
            continue;
        const dx = DIR_DX[b.direction];
        const dy = DIR_DY[b.direction];
        const speed_mult = player_mod.bullet_speed_mult(b.from_player ? player_mod.player.level : 0);
        const pre_rect = rect(b);
        b.x += dx * config.BULLET_BASE_SPEED * speed_mult * dt;
        b.y += dy * config.BULLET_BASE_SPEED * speed_mult * dt;
        const br = rect(b);
        // the exact area swept this frame (entities/CLAUDE.md §29)
        const swept = union(pre_rect, br);
        // walk every tile the path crossed, in travel order (§29)
        let hit_terrain = false;
        if (dx) {
            const row = floorDivInt(centerY(pre_rect), config.TILE);
            const end = floorDivInt(centerX(br), config.TILE) + dx;
            for (let col = floorDivInt(centerX(pre_rect), config.TILE); dx > 0 ? col < end : col > end; col += dx) {
                if (_hit_tile(b, col, row)) {
                    hit_terrain = true;
                    break;
                }
            }
        }
        else {
            const col = floorDivInt(centerX(pre_rect), config.TILE);
            const end = floorDivInt(centerY(br), config.TILE) + dy;
            for (let row = floorDivInt(centerY(pre_rect), config.TILE); dy > 0 ? row < end : row > end; row += dy) {
                if (_hit_tile(b, col, row)) {
                    hit_terrain = true;
                    break;
                }
            }
        }
        if (hit_terrain)
            continue;
        if (b.from_player) {
            for (const e of enemy_mod.enemies) {
                if (!e.alive)
                    continue;
                if (collideRect(swept, enemy_mod.swept_rect(e))) {
                    b.alive = false;
                    enemy_mod.take_hit(e, now);
                    break;
                }
            }
        }
        else {
            // Hits the player, or is blocked by another enemy tank - whichever
            // it reaches first in travel order (entities/CLAUDE.md §45).
            const p = player_mod.player;
            let best = null;
            let best_dist = 0;
            if (p.alive) {
                const pr = player_mod.swept_rect();
                if (collideRect(swept, pr)) {
                    best = p;
                    best_dist = _travel_distance(pre_rect, pr, dx, dy);
                }
            }
            for (const e of enemy_mod.enemies) {
                if (!e.alive || e === b.owner)
                    continue;
                const er = enemy_mod.swept_rect(e);
                if (collideRect(swept, er)) {
                    const d = _travel_distance(pre_rect, er, dx, dy);
                    // Python's min() keeps the first of equal distances
                    if (best === null || d < best_dist) {
                        best = e;
                        best_dist = d;
                    }
                }
            }
            if (best !== null) {
                b.alive = false;
                if (best === p && p.shield_timer <= 0) {
                    if (!player_mod.absorb_hit())
                        p.alive = false; // no shield, no armor: fatal
                }
            }
        }
    }
    // bullet-vs-bullet cancellation
    const alive_bullets = bullets.filter((b) => b.alive);
    for (let i = 0; i < alive_bullets.length; i++) {
        for (let j = i + 1; j < alive_bullets.length; j++) {
            const bi = alive_bullets[i];
            const bj = alive_bullets[j];
            if (bi.alive && bj.alive && collideRect(rect(bi), rect(bj))) {
                bi.alive = false;
                bj.alive = false;
            }
        }
    }
    let n = 0;
    for (const b of bullets)
        if (b.alive)
            bullets[n++] = b;
    bullets.length = n;
}
