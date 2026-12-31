// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/entities/enemy.py (rules only): the four
// enemy kinds and their stats, spawning, movement AI, taking damage.
import * as config from "./config.js";
import { DIRS, DIR_DX, DIR_DY, clampf } from "./enums.js";
import * as level_mod from "./level.js";
import * as player_mod from "./player.js";
import * as bullet_mod from "./bullet.js";
import * as game_mod from "./game.js";
import { random } from "./random.js";
import { pyRound } from "./pymath.js";
import { collideRect, rect as mkRect, union } from "./rect.js";
const _SPAWN_COLS = config.ENEMY_SPAWN_COLS;
const _SPAWN_Y = config.ENEMY_SPAWN_ROW * config.TILE;
export const enemies = [];
export function rect(e) {
    return mkRect(pyRound(e.x), pyRound(e.y), config.TANK_SIZE, config.TANK_SIZE);
}
/** This frame's start and end rects together (entities/CLAUDE.md §29). */
export function swept_rect(e) {
    return union(rect(e), mkRect(pyRound(e.prev_x), pyRound(e.prev_y), config.TANK_SIZE, config.TANK_SIZE));
}
export function blocks(x, y, skip) {
    const box = mkRect(pyRound(x), pyRound(y), config.TANK_SIZE, config.TANK_SIZE);
    for (const e of enemies) {
        if (e === skip || !e.alive)
            continue;
        if (collideRect(box, rect(e)))
            return true;
    }
    return false;
}
function _spawn_point_clear(x, y, skip = null) {
    return !level_mod.collides_with_terrain(x, y) && !player_mod.blocks(x, y) && !blocks(x, y, skip);
}
/** Moves an enemy off a ring tile before FORTIFY hardens it (§9). */
export function evacuate_tile(col, row, now) {
    const tile_rect = mkRect(col * config.TILE, row * config.TILE, config.TILE, config.TILE);
    let target = null;
    for (const e of enemies) {
        if (e.alive && collideRect(tile_rect, rect(e))) {
            target = e;
            break;
        }
    }
    if (target === null)
        return;
    let chosen_x = _SPAWN_COLS[0] * config.TILE;
    let chosen_y = _SPAWN_Y;
    for (const spawn_col of _SPAWN_COLS) {
        const x = spawn_col * config.TILE;
        const y = _SPAWN_Y;
        if (_spawn_point_clear(x, y, target)) {
            chosen_x = x;
            chosen_y = y;
            break;
        }
    }
    target.x = chosen_x;
    target.y = chosen_y;
    target.prev_x = chosen_x;
    target.prev_y = chosen_y;
    target.direction = "DOWN";
    target.last_dir_change_time = now;
    target.last_shot_time = now;
}
export const KIND_STATS = {
    GRUNT: { speed_mult: 1.0, hp: 1, points: 100, color: [200, 70, 70] },
    SCOUT: { speed_mult: 1.6, hp: 1, points: 150, color: [150, 90, 220] },
    HEAVY: { speed_mult: 0.75, hp: 3, points: 300, color: [149, 166, 63] },
    ELITE: { speed_mult: 1.05, hp: 2, points: 500, color: [200, 70, 200] },
};
/** Python returns (speed, hp, points, color), speed scaled by wave. */
export function kind_stats(kind, wave) {
    const base = config.ENEMY_BASE_SPEED + wave * 4.0;
    const s = KIND_STATS[kind];
    return { speed: base * s.speed_mult, hp: s.hp, points: s.points };
}
export function roll_kind(wave) {
    const roll = random.randint(0, 99);
    const cw = Math.min(wave, 6);
    if (cw <= 1)
        return roll < 85 ? "GRUNT" : "SCOUT";
    if (cw <= 2) {
        if (roll < 60)
            return "GRUNT";
        if (roll < 85)
            return "SCOUT";
        return "HEAVY";
    }
    if (cw <= 3) {
        if (roll < 45)
            return "GRUNT";
        if (roll < 70)
            return "SCOUT";
        if (roll < 92)
            return "HEAVY";
        return "ELITE";
    }
    if (roll < 35)
        return "GRUNT";
    if (roll < 60)
        return "SCOUT";
    if (roll < 85)
        return "HEAVY";
    return "ELITE";
}
export function clear() {
    enemies.length = 0;
}
/** Consumes game.enemies_remaining_to_spawn. */
export function try_spawn(now) {
    if (enemies.length >= config.MAX_ENEMIES_ON_FIELD)
        return;
    if (game_mod.g.enemies_remaining_to_spawn <= 0)
        return;
    for (let i = 0; i < 3; i++) {
        const col = random.choice(_SPAWN_COLS);
        const x = col * config.TILE;
        const y = _SPAWN_Y;
        if (_spawn_point_clear(x, y)) {
            const kind = roll_kind(game_mod.g.wave);
            const { speed, hp } = kind_stats(kind, game_mod.g.wave);
            enemies.push({
                x, y, direction: "DOWN", alive: true, kind, hp, max_hp: hp, speed,
                shot_cooldown: 0.9 + random.randint(0, 99) / 100.0,
                last_shot_time: now, last_dir_change_time: now,
                prev_x: x, prev_y: y,
            });
            game_mod.g.enemies_remaining_to_spawn -= 1;
            return;
        }
    }
}
// How far ahead a blocked enemy looks before turning (§46).
const _TURN_PROBE = Math.floor(config.TILE / 2);
function _position_blocked(x, y, e) {
    return level_mod.collides_with_terrain(x, y) || player_mod.blocks(x, y) || blocks(x, y, e);
}
function _open_directions(e) {
    return DIRS.filter((d) => !_position_blocked(e.x + DIR_DX[d] * _TURN_PROBE, e.y + DIR_DY[d] * _TURN_PROBE, e));
}
export function update(dt, now) {
    if (game_mod.g.freeze_timer <= 0) {
        for (const e of enemies) {
            if (!e.alive)
                continue;
            e.prev_x = e.x;
            e.prev_y = e.y;
            if (now - e.last_dir_change_time > 1.2 + random.randint(0, 99) / 100.0) {
                e.direction = random.choice(DIRS);
                e.last_dir_change_time = now;
            }
            const dx = DIR_DX[e.direction];
            const dy = DIR_DY[e.direction];
            const nx = e.x + dx * e.speed * dt;
            const ny = e.y + dy * e.speed * dt;
            if (!_position_blocked(nx, ny, e)) {
                e.x = nx;
                e.y = ny;
            }
            else {
                const open_dirs = _open_directions(e);
                if (open_dirs.length > 0) {
                    e.direction = random.choice(open_dirs);
                    e.last_dir_change_time = now;
                }
            }
            e.x = clampf(e.x, config.TILE, config.PLAY_W - config.TILE - config.TANK_SIZE);
            e.y = clampf(e.y, config.TILE, config.PLAY_H - config.TILE - config.TANK_SIZE);
            if (random.randint(0, 99) < 2)
                bullet_mod.fire_enemy(e, now);
        }
    }
    let n = 0;
    for (const e of enemies)
        if (e.alive)
            enemies[n++] = e;
    enemies.length = n;
    try_spawn(now);
}
/** A player bullet hit `e`: lose 1 hp; on death report the kill. */
export function take_hit(e, now) {
    e.hp -= 1;
    if (e.hp <= 0) {
        game_mod.award_kill(e.kind, e.x, e.y, now);
        e.alive = false;
    }
}
