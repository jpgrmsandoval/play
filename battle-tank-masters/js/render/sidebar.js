// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/sidebar.py: the in-game HUD. The static chrome is baked once
// (§30: the opaque strip only, v4.15.1); names, numbers and the hint are
// drawn live on top (CLAUDE.md §51).
import * as config from "../sim/config.js";
import * as controls from "../sim/controls.js";
import { ENEMY_KINDS } from "../sim/enums.js";
import * as enemy from "../sim/enemy.js";
import { g } from "../sim/game.js";
import * as player from "../sim/player.js";
import { modFloat, pyRound } from "../sim/pymath.js";
import * as card from "./card.js";
import { pickup_color, pickup_letter } from "./entities.js";
import * as font from "./font.js";
import * as menu_widget from "./menu_widget.js";
import * as sprite from "./sprite.js";
import { Surface, cropOpaque } from "./surface.js";
import { SurfaceTarget } from "./target.js";
let _sidebar_chrome = null;
function _sidebar_stack() {
    return new card.CardStack({ x: config.PLAY_W + 10, y: 6, width: config.SIDEBAR_W - 20 });
}
function _draw_sidebar_divider(t, label_col, ref_ly) {
    const y = ref_ly - 5;
    t.line(label_col, [config.PLAY_W + 20, y], [config.PLAY_W + config.SIDEBAR_W - 20, y], 2);
}
const _PERK_LEGEND_KINDS = ["SHIELD", "FREEZE", "FORTIFY", "UPGRADE", "LIFE", "BOMB"];
const _TIMED_PERK_COUNT = 3;
const _KILL_KINDS = ENEMY_KINDS;
const _KILL_ICON_OFFSET_X = 2;
const _KILL_ICON_OFFSET_Y = 6;
const _NAME_CARD = card.style({ pad_bottom: 10 });
/** Equal gaps between the LIVES / STAGE / LEVEL columns (Python floats). */
function _stat_columns(labels) {
    const left = config.PLAY_W + 20;
    const right = config.PLAY_W + config.SIDEBAR_W - 20;
    const widths = labels.map((l) => font.text_width(l, 14));
    const gap = (right - left - widths.reduce((a, b) => a + b, 0)) / (labels.length - 1);
    const xs = [];
    let x = left;
    for (const w of widths) {
        xs.push(pyRound(x));
        x += w + gap;
    }
    return xs;
}
function _build_sidebar_chrome() {
    const surface = new Surface(config.WINDOW_W, config.WINDOW_H, true);
    const t = new SurfaceTarget(surface);
    const label_col = [140, 140, 150];
    t.rect([25, 25, 30], { x: config.PLAY_W, y: 0, w: config.SIDEBAR_W, h: config.WINDOW_H });
    const stack = _sidebar_stack();
    const name_y = stack.next(t, 127, { style: _NAME_CARD });
    font.draw_text(t, "SCORE", config.PLAY_W + 20, name_y + 32, 14, label_col);
    const labels = ["LIVES", "STAGE", "LEVEL"];
    _stat_columns(labels).forEach((x, i) => font.draw_text(t, labels[i], x, name_y + 87, 14, label_col));
    let ly = stack.next(t, 166);
    font.draw_text(t, "PERKS THIS ROUND", config.PLAY_W + 20, ly, 14, label_col);
    ly += 22;
    _draw_sidebar_divider(t, label_col, ly);
    _PERK_LEGEND_KINDS.forEach((kind, i) => {
        if (i === _TIMED_PERK_COUNT)
            _draw_sidebar_divider(t, label_col, ly);
        const box = { x: config.PLAY_W + 20, y: ly, w: 16, h: 16 };
        t.rect(pickup_color(kind), box);
        font.draw_letter(t, pickup_letter(kind), box.x + 3, box.y + 2, 12, [20, 20, 20]);
        ly += 24;
    });
    _draw_sidebar_divider(t, label_col, ly);
    let ky = stack.next(t, 166);
    font.draw_text(t, "KILLS THIS ROUND", config.PLAY_W + 20, ky, 14, label_col);
    ky += 22;
    _draw_sidebar_divider(t, label_col, ky);
    for (const kind of _KILL_KINDS) {
        const icon = { x: config.PLAY_W + 20 + _KILL_ICON_OFFSET_X, y: ky + _KILL_ICON_OFFSET_Y };
        sprite.draw_tank(t, icon, "UP", enemy.KIND_STATS[kind].color, [230, 230, 230]);
        ky += 36;
    }
    _draw_sidebar_divider(t, label_col, ky);
    // subsurface(...).convert(): keep only the opaque strip (v4.15.1)
    return { img: cropOpaque(surface, config.PLAY_W, 0, config.SIDEBAR_W, config.WINDOW_H), texts: t.texts };
}
/** Forget the baked chrome (the parity tests rebuild it per frame, as
 *  the Python recorder does, so its text is logged every frame). */
export function _reset_cache() {
    _sidebar_chrome = null;
}
export function render_sidebar(t, now = 0.0) {
    if (!_sidebar_chrome)
        _sidebar_chrome = _build_sidebar_chrome();
    t.blit(_sidebar_chrome.img, config.PLAY_W, 0);
    for (const c of _sidebar_chrome.texts)
        t.text(c.text, c.x, c.y, c.size, c.color);
    const white = [230, 230, 230];
    const gold = [230, 200, 60];
    const highlight = [90, 220, 255];
    const stack = _sidebar_stack();
    const name_y = stack.next(null, 127, { style: _NAME_CARD, draw: false });
    const name = g.name_len > 0 ? g.player_name : "PLAYER";
    font.draw_text_fit(t, name, config.PLAY_W + Math.floor(config.SIDEBAR_W / 2), name_y, 20, gold, config.SIDEBAR_W - 24);
    font.draw_number(t, g.score, config.PLAY_W + 20, name_y + 50, 22, white);
    const p = player.player;
    const stats = [
        [Math.max(0, g.lives), [80, 220, 80]],
        [g.wave, [220, 160, 60]],
        [p.level + 1, [90, 190, 250]],
    ];
    _stat_columns(["LIVES", "STAGE", "LEVEL"]).forEach((x, i) => {
        const [value, color] = stats[i];
        font.draw_number(t, value, x, name_y + 105, 22, color);
    });
    const legend = [
        ["SHIELD", p.shield_timer > 0 ? Math.ceil(p.shield_timer) : null, "s"],
        ["FREEZE FOES", g.freeze_timer > 0 ? Math.ceil(g.freeze_timer) : null, "s"],
        ["HARDEN BASE", g.fortify_active ? Math.ceil(g.fortify_timer) : null, "s"],
        ["UPGRADE TANK", g.upgrade_pickups_this_round, ""],
        ["EXTRA LIFE", g.life_pickups_this_round, ""],
        ["BOMB ALL", g.bomb_pickups_this_round, ""],
    ];
    const active = legend.filter(([, v]) => v !== null).map(([d, v, s]) => [d, `${v}${s}`]);
    const table_width = menu_widget.dash_pairs_width(active);
    let ly = stack.next(null, 166, { draw: false }) + 22;
    for (const [desc, value, suffix] of legend) {
        const text = value !== null ? menu_widget.dash_fill(desc, `${value}${suffix}`, table_width) : desc;
        font.draw_text(t, text, config.PLAY_W + 20 + 16 + 8, ly + 2, 12, white);
        ly += 24;
    }
    const kill_pairs = _KILL_KINDS.map((k) => [k, String(g.kills_this_round[k])]);
    const kill_width = menu_widget.dash_pairs_width(kill_pairs);
    let ky = stack.next(null, 166, { draw: false }) + 22;
    for (const [name_text, count] of kill_pairs) {
        font.draw_text(t, menu_widget.dash_fill(name_text, count, kill_width), config.PLAY_W + 20 + 38, ky + 8, 14, white);
        ky += 36;
    }
    if (g.state === "PLAYING" && modFloat(now, 1.0) < 0.6) {
        const hint = controls.controller !== null ? "P / START - PAUSE"
            : controls.touch ? "II - PAUSE" : "P - PAUSE";
        font.draw_text_centered(t, hint, config.PLAY_W + Math.floor(config.SIDEBAR_W / 2), config.WINDOW_H - 30, 12, highlight);
    }
    font.draw_text_right_aligned(t, `v${config.VERSION}`, config.PLAY_W + config.SIDEBAR_W - 8, config.WINDOW_H - 16, 12, [90, 90, 100]);
}
