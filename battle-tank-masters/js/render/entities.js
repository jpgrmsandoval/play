// Copyright (c) 2026 jpgrms. All rights reserved.
// The render() functions of entities/player.py, enemy.py, bullet.py and
// pickup.py (CLAUDE.md §51).
import * as bullet from "../sim/bullet.js";
import * as config from "../sim/config.js";
import * as enemy from "../sim/enemy.js";
import * as pickup from "../sim/pickup.js";
import * as player from "../sim/player.js";
import { modFloat } from "../sim/pymath.js";
import * as font from "./font.js";
import * as sprite from "./sprite.js";
const _LEVEL_HULL_COLORS = [[70, 200, 90], [70, 170, 230], [235, 140, 40], [250, 210, 60]];
const _LEVEL_BARREL_STYLE = [[4, 0], [6, 0], [6, 10], [8, 14]];
const TURRET = [230, 230, 230];
export function render_player(t, now) {
    const p = player.player;
    if (!p.alive)
        return;
    const body = _LEVEL_HULL_COLORS[p.level] ?? _LEVEL_HULL_COLORS[0];
    const [bw, fw] = _LEVEL_BARREL_STYLE[p.level] ?? _LEVEL_BARREL_STYLE[0];
    const r = player.rect();
    sprite.draw_tank(t, r, p.direction, body, TURRET, bw, fw);
    if (p.shield_timer > 0) {
        const blink = modFloat(now, 0.3) < 0.15 || p.shield_timer > 2.0;
        if (blink)
            t.rect([90, 190, 250], { x: r.x - 4, y: r.y - 4, w: config.TANK_SIZE + 8, h: config.TANK_SIZE + 8 }, 1);
    }
}
export function render_enemies(t) {
    for (const e of enemy.enemies) {
        if (!e.alive)
            continue;
        sprite.draw_tank(t, enemy.rect(e), e.direction, enemy.KIND_STATS[e.kind].color, TURRET);
    }
}
export function render_bullets(t) {
    for (const b of bullet.bullets)
        t.rect(b.from_player ? [240, 240, 200] : [255, 90, 90], bullet.rect(b));
}
export function pickup_color(kind) {
    return pickup.COLOR[kind] ?? [200, 200, 200];
}
export function pickup_letter(kind) {
    return pickup.LETTER[kind] ?? "?";
}
export function render_pickups(t, now) {
    for (const p of pickup.pickups) {
        const age = now - p.spawn_time;
        const blink = age > config.PICKUP_LIFETIME - 2.0 ? modFloat(age, 0.3) < 0.15 : true;
        if (!blink)
            continue;
        const r = pickup.rect(p);
        t.rect(pickup_color(p.kind), r);
        t.rect([20, 20, 20], r, 1);
        font.draw_letter(t, pickup_letter(p.kind), r.x + 3, r.y + 1, 14, [20, 20, 20]);
    }
}
