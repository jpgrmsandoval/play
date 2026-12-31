// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/entities/pickup.py (rules only): which
// perk drops from which enemy kind, what each does, collection, expiry.
import * as config from "./config.js";
import { TileType } from "./enums.js";
import * as level_mod from "./level.js";
import * as player_mod from "./player.js";
import * as enemy_mod from "./enemy.js";
import * as bullet_mod from "./bullet.js";
import * as game_mod from "./game.js";
import { random } from "./random.js";
import { pyRound } from "./pymath.js";
import { collideRect, rect as mkRect } from "./rect.js";
export const ICON_SIZE = 18;
const _HALF = Math.floor(ICON_SIZE / 2);
export const pickups = [];
export const LETTER = {
    UPGRADE: "U", SHIELD: "S", FREEZE: "F", FORTIFY: "B", LIFE: "L", BOMB: "X",
};
export const COLOR = {
    UPGRADE: [250, 220, 60],
    SHIELD: [90, 190, 250],
    FREEZE: [200, 200, 220],
    FORTIFY: [180, 120, 60],
    LIFE: [90, 220, 120],
    BOMB: [230, 80, 80],
};
export function rect(p) {
    return mkRect(pyRound(p.x) - _HALF, pyRound(p.y) - _HALF, ICON_SIZE, ICON_SIZE);
}
export function clear() {
    pickups.length = 0;
}
export function spawn(x, y, kind, now) {
    if (pickups.length >= config.MAX_PICKUPS)
        return;
    pickups.push({ x, y, kind, spawn_time: now });
}
export function maybe_drop(kind, x, y, now) {
    const roll = random.randint(0, 99);
    let drop = "NONE";
    if (kind === "GRUNT") {
        if (roll < 15)
            drop = "UPGRADE";
    }
    else if (kind === "SCOUT") {
        if (roll < 25)
            drop = "FREEZE";
        else if (roll < 35)
            drop = "UPGRADE";
    }
    else if (kind === "HEAVY") {
        if (roll < 25)
            drop = "FORTIFY";
        else if (roll < 40)
            drop = "SHIELD";
    }
    else {
        // ELITE always drops something
        const r2 = random.randint(0, 99);
        if (r2 < 25)
            drop = "LIFE";
        else if (r2 < 55)
            drop = "BOMB";
        else if (r2 < 80)
            drop = "UPGRADE";
        else
            drop = "SHIELD";
    }
    if (drop !== "NONE")
        spawn(x, y, drop, now);
}
export function apply_effect(kind, now) {
    const g = game_mod.g;
    if (kind === "UPGRADE") {
        const p = player_mod.player;
        if (p.level < 3) {
            p.level += 1;
            player_mod._sync_armor_to_level();
        }
        else if (p.armor_charges < player_mod.max_armor_charges(p.level)) {
            // repairs a spent armor charge (entities/CLAUDE.md §39)
            player_mod._sync_armor_to_level();
        }
        else {
            p.max_level_upgrade_overflow += 1;
            if (p.max_level_upgrade_overflow >= 2) {
                p.max_level_upgrade_overflow = 0;
                g.lives += 1;
            }
        }
        g.score += 50;
        g.upgrade_pickups_this_round += 1;
    }
    else if (kind === "SHIELD") {
        player_mod.player.shield_timer = config.SHIELD_DURATION;
    }
    else if (kind === "FREEZE") {
        g.freeze_timer = config.FREEZE_DURATION;
    }
    else if (kind === "FORTIFY") {
        // clear the ring of enemies and bullets before it hardens (§9)
        for (const [ring_row, ring_col] of level_mod.ring_positions()) {
            enemy_mod.evacuate_tile(ring_col, ring_row, now);
            bullet_mod.destroy_bullets_at(ring_col, ring_row);
        }
        level_mod.set_base_ring(TileType.STEEL);
        g.fortify_active = true;
        g.fortify_timer = config.FORTIFY_DURATION;
    }
    else if (kind === "LIFE") {
        g.lives += 1;
        g.life_pickups_this_round += 1;
    }
    else if (kind === "BOMB") {
        for (const e of enemy_mod.enemies) {
            if (!e.alive)
                continue;
            g.score += enemy_mod.kind_stats(e.kind, g.wave).points;
            g.kills_this_round[e.kind] += 1;
            e.alive = false;
        }
        g.bomb_pickups_this_round += 1;
    }
}
export function update(_dt, now) {
    for (const p of pickups) {
        if (now - p.spawn_time > config.PICKUP_LIFETIME) {
            p.kind = "NONE"; // mark for removal
            continue;
        }
        if (player_mod.player.alive) {
            if (collideRect(rect(p), player_mod.rect())) {
                apply_effect(p.kind, now);
                p.kind = "NONE";
            }
        }
    }
    let n = 0;
    for (const p of pickups)
        if (p.kind !== "NONE")
            pickups[n++] = p;
    pickups.length = n;
}
