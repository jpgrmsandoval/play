// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/entities/player.py (rules only; drawing
// the tank is the platform layer's job): the player's tank, the level
// capability curve, movement with the gap nudge, and firing.
import * as config from "./config.js";
import { DIR_DX, DIR_DY, clampf } from "./enums.js";
import * as level_mod from "./level.js";
import * as enemy_mod from "./enemy.js";
import * as bullet_mod from "./bullet.js";
import * as controls_mod from "./controls.js";
import { pyRound } from "./pymath.js";
import { collideRect, rect as mkRect, union } from "./rect.js";
// Widest offset that keeps a TANK_SIZE box inside one tile (entities/
// CLAUDE.md §27) - derived, not a literal.
const _MAX_GAP_NUDGE = config.TILE - (config.TANK_SIZE - 1);
function newPlayer() {
    return {
        x: 0.0, y: 0.0, direction: "UP", alive: true, level: 0, last_shot_time: 0.0,
        shield_timer: 0.0, max_level_upgrade_overflow: 0, armor_charges: 0,
        armor_recharge_progress: 0.0, prev_x: 0.0, prev_y: 0.0, fire_locked: true,
    };
}
export let player = newPlayer();
export function rect() {
    return mkRect(pyRound(player.x), pyRound(player.y), config.TANK_SIZE, config.TANK_SIZE);
}
export function swept_rect() {
    return union(rect(), mkRect(pyRound(player.prev_x), pyRound(player.prev_y), config.TANK_SIZE, config.TANK_SIZE));
}
/** Would a TANK_SIZE box at (x, y) hit the player? */
export function blocks(x, y) {
    if (!player.alive)
        return false;
    return collideRect(mkRect(pyRound(x), pyRound(y), config.TANK_SIZE, config.TANK_SIZE), rect());
}
// --- Player level stats ---
const _COOLDOWN = [0.35, 0.25, 0.18, 0.12];
const _BULLET_SPEED_MULT = [1.0, 1.15, 1.30, 1.50];
const _SPEED_MULT = [1.0, 1.05, 1.10, 1.20];
export function cooldown(lvl) {
    return _COOLDOWN[Math.min(lvl, 3)];
}
export function bullet_speed_mult(lvl) {
    return _BULLET_SPEED_MULT[Math.min(lvl, 3)];
}
export function max_bullets(lvl) {
    return lvl >= 2 ? 2 : 1;
}
export function pierces_steel(lvl) {
    return lvl >= 3;
}
export function speed_mult(lvl) {
    return _SPEED_MULT[Math.min(lvl, 3)];
}
export function max_armor_charges(lvl) {
    return lvl >= 3 ? 1 : 0;
}
export function armor_recharge_time(lvl) {
    return lvl >= 3 ? 6.0 : 0.0;
}
/** Spends an armor charge on an otherwise-fatal hit; false if none. */
export function absorb_hit() {
    if (player.armor_charges > 0) {
        player.armor_charges -= 1;
        player.armor_recharge_progress = 0.0;
        return true;
    }
    return false;
}
export function _sync_armor_to_level() {
    player.armor_charges = max_armor_charges(player.level);
    player.armor_recharge_progress = 0.0;
}
export function reset(lvl) {
    const overflow = lvl >= 3 ? player.max_level_upgrade_overflow : 0;
    const spawn_x = (Math.floor(config.COLS / 2) - 4) * config.TILE;
    const spawn_y = (config.ROWS - 2) * config.TILE;
    player = newPlayer();
    player.x = spawn_x;
    player.y = spawn_y;
    player.level = lvl;
    player.shield_timer = config.SPAWN_SHIELD_DURATION;
    player.max_level_upgrade_overflow = overflow;
    player.armor_charges = max_armor_charges(lvl);
    player.prev_x = spawn_x;
    player.prev_y = spawn_y;
}
function _clear(x, y) {
    return !level_mod.collides_with_terrain(x, y) && !enemy_mod.blocks(x, y, null);
}
/** Forward move, with the terrain-gap nudge (entities/CLAUDE.md §27). */
function _move_forward_with_nudge(dx, dy, step) {
    const fx = player.x + dx * step;
    const fy = player.y + dy * step;
    if (_clear(fx, fy)) {
        if (dx)
            player.x = fx;
        else
            player.y = fy;
        return;
    }
    if (enemy_mod.blocks(fx, fy, null))
        return;
    for (let mag = 1; mag <= _MAX_GAP_NUDGE; mag++) {
        for (const sign of [-1, 1]) {
            if (dx) {
                const ny = player.y + sign * mag;
                if (_clear(player.x, ny) && _clear(fx, ny) && level_mod.collides_with_terrain(fx, ny + sign * config.TILE)) {
                    player.x = fx;
                    player.y = ny;
                    return;
                }
            }
            else {
                const nx = player.x + sign * mag;
                if (_clear(nx, player.y) && _clear(nx, fy) && level_mod.collides_with_terrain(nx + sign * config.TILE, fy)) {
                    player.x = nx;
                    player.y = fy;
                    return;
                }
            }
        }
    }
}
export function update(dt, keys, now) {
    if (!player.alive)
        return;
    player.prev_x = player.x;
    player.prev_y = player.y;
    const cap = max_armor_charges(player.level);
    if (player.armor_charges < cap) {
        player.armor_recharge_progress += dt;
        const recharge_time = armor_recharge_time(player.level);
        if (recharge_time > 0 && player.armor_recharge_progress >= recharge_time) {
            player.armor_charges += 1;
            player.armor_recharge_progress = 0.0;
        }
    }
    let moving = false;
    let new_dir = player.direction;
    if (controls_mod.is_pressed("MOVE_UP", keys)) {
        new_dir = "UP";
        moving = true;
    }
    else if (controls_mod.is_pressed("MOVE_DOWN", keys)) {
        new_dir = "DOWN";
        moving = true;
    }
    else if (controls_mod.is_pressed("MOVE_LEFT", keys)) {
        new_dir = "LEFT";
        moving = true;
    }
    else if (controls_mod.is_pressed("MOVE_RIGHT", keys)) {
        new_dir = "RIGHT";
        moving = true;
    }
    player.direction = new_dir;
    if (moving) {
        const speed = config.PLAYER_BASE_SPEED * speed_mult(player.level);
        _move_forward_with_nudge(DIR_DX[new_dir], DIR_DY[new_dir], speed * dt);
        player.x = clampf(player.x, config.TILE, config.PLAY_W - config.TILE - config.TANK_SIZE);
        player.y = clampf(player.y, config.TILE, config.PLAY_H - config.TILE - config.TANK_SIZE);
    }
    const fire_held = controls_mod.is_pressed("FIRE", keys);
    if (player.fire_locked) {
        if (!fire_held)
            player.fire_locked = false;
    }
    else if (fire_held) {
        bullet_mod.fire_player(now);
    }
}
