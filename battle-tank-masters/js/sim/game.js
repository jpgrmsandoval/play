// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/core/game.py: the session (score, lives,
// wave, state machine, freeze/fortify timers, round snapshot and grace
// retries, leaderboard triggers, menus). Python's module globals live in
// the `g` object so other modules can change them, as they do in Python.
import * as config from "./config.js";
import { ELEMENTS, ENEMY_KINDS, TileType } from "./enums.js";
import * as level_mod from "./level.js";
import * as player_mod from "./player.js";
import * as enemy_mod from "./enemy.js";
import * as bullet_mod from "./bullet.js";
import * as pickup_mod from "./pickup.js";
import * as controls_mod from "./controls.js";
function zeroKills() {
    return { GRUNT: 0, SCOUT: 0, HEAVY: 0, ELITE: 0 };
}
export const g = {
    score: 0,
    lives: config.STARTING_LIVES,
    wave: 1,
    enemies_remaining_to_spawn: config.TOTAL_ENEMIES_PER_WAVE_BASE,
    freeze_timer: 0.0,
    fortify_timer: 0.0,
    fortify_active: false,
    player_name: "",
    name_len: 0,
    name_entry_cursor_row: 0,
    name_entry_cursor_col: 0,
    element: "AIR",
    state: "NAME_ENTRY",
    _round_snapshot: { score: 0, lives: config.STARTING_LIVES, wave: 1, player_level: 0 },
    losses_this_round: 0,
    last_concluded_score: 0,
    enemy_killed_this_round: false,
    upgrade_pickups_this_round: 0,
    life_pickups_this_round: 0,
    bomb_pickups_this_round: 0,
    kills_this_round: zeroKills(),
    win_score_breakdown: null,
};
/** Supplied by the platform layer: the leaderboard (persistence/
 *  highscores.py's record_score) and whether a newer release is
 *  offered (update_check, desktop builds only). */
export const hooks = {
    record_score: (_name, _score) => { },
    update_offered: () => false,
    /** highscores.get_top_scores() (drawn on the WIN screen). */
    top_scores: () => [],
};
export const NAME_ENTRY_GRID = [
    ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
    ["J", "K", "L", "M", "N", "O", "P", "Q", "R"],
    ["S", "T", "U", "V", "W", "X", "Y", "Z", "0"],
    ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    ["SPACE", "DEL", "DONE"],
];
function rowLen(r) {
    return NAME_ENTRY_GRID[r].length;
}
export function name_entry_move_cursor(d_row, d_col) {
    const n = NAME_ENTRY_GRID.length;
    if (d_row !== 0) {
        g.name_entry_cursor_row = (((g.name_entry_cursor_row + d_row) % n) + n) % n;
        g.name_entry_cursor_col = Math.min(g.name_entry_cursor_col, rowLen(g.name_entry_cursor_row) - 1);
    }
    else if (d_col !== 0) {
        const len = rowLen(g.name_entry_cursor_row);
        g.name_entry_cursor_col = (((g.name_entry_cursor_col + d_col) % len) + len) % len;
    }
}
export function select_element(delta) {
    if (g.state !== "START_SCREEN")
        return;
    const n = ELEMENTS.length;
    g.element = ELEMENTS[(((ELEMENTS.indexOf(g.element) + delta) % n) + n) % n];
}
export function name_entry_confirm_cell() {
    const cell = NAME_ENTRY_GRID[g.name_entry_cursor_row][g.name_entry_cursor_col];
    if (cell === "SPACE") {
        if (g.name_len < config.NAME_MAX_LEN) {
            g.player_name += " ";
            g.name_len += 1;
        }
    }
    else if (cell === "DEL") {
        if (g.name_len > 0) {
            g.player_name = g.player_name.slice(0, -1);
            g.name_len -= 1;
        }
    }
    else if (cell === "DONE") {
        if (g.name_len === 0) {
            g.player_name = "PLAYER";
            g.name_len = g.player_name.length;
        }
        g.state = "START_SCREEN";
    }
    else if (cell !== undefined) {
        if (g.name_len < config.NAME_MAX_LEN) {
            g.player_name += cell;
            g.name_len += 1;
        }
    }
}
export function _capture_round_snapshot() {
    g._round_snapshot = {
        score: g.score,
        lives: g.lives,
        wave: g.wave,
        player_level: player_mod.player.level,
    };
    g.losses_this_round = 0;
}
export function grace_retry_available() {
    return g.losses_this_round <= config.GRACE_ROUND_MAX;
}
export function in_grace_round() {
    return g.losses_this_round > 0;
}
/** Was the attempt now ending itself a grace retry? Check BEFORE
 *  losses_this_round is incremented (CLAUDE.md §6). */
export function is_current_attempt_a_grace_retry() {
    return in_grace_round();
}
export function restart_available_at_pause() {
    return !in_grace_round() && !g.enemy_killed_this_round;
}
export function start_wave(w) {
    g.wave = w;
    g.enemies_remaining_to_spawn = config.TOTAL_ENEMIES_PER_WAVE_BASE + (w - 1) * 3;
}
/** Python passes the element's base badge to level.build(); here the
 *  badge is drawn by the platform layer from g.element. */
function _rebuild_level() {
    level_mod.build();
}
/** The per-round clearing shared by _setup_round, advance_to_next_wave
 *  and restart_current_round (identical lines in all three in Python). */
function _clear_round() {
    _rebuild_level();
    enemy_mod.clear();
    bullet_mod.clear();
    pickup_mod.clear();
    g.freeze_timer = 0.0;
    g.fortify_timer = 0.0;
    g.fortify_active = false;
    g.enemy_killed_this_round = false;
    g.upgrade_pickups_this_round = 0;
    g.life_pickups_this_round = 0;
    g.bomb_pickups_this_round = 0;
    for (const k of ENEMY_KINDS)
        g.kills_this_round[k] = 0;
}
function _setup_round(keep_level) {
    const carried_level = keep_level ? player_mod.player.level : 0;
    _clear_round();
    player_mod.reset(carried_level);
    start_wave(1);
    g.state = "PLAYING";
    _capture_round_snapshot();
}
export function reset() {
    g.score = 0;
    g.lives = config.STARTING_LIVES;
    g.last_concluded_score = 0;
    _setup_round(false);
}
export function start_new_round_after_win() {
    g.score = 0;
    g.lives = config.STARTING_LIVES;
    g.last_concluded_score = 0;
    _setup_round(true);
}
export function advance_to_next_wave() {
    _clear_round();
    player_mod.reset(player_mod.player.level);
    start_wave(g.wave + 1);
    g.state = "PLAYING";
    _capture_round_snapshot();
}
export function restart_current_round() {
    g.score = g._round_snapshot.score;
    g.lives = g._round_snapshot.lives;
    _clear_round();
    player_mod.reset(g._round_snapshot.player_level);
    start_wave(g._round_snapshot.wave);
    g.state = "PLAYING";
}
export function full_restart_to_title() {
    g.name_len = 0;
    g.player_name = "";
    g.name_entry_cursor_row = 0;
    g.name_entry_cursor_col = 0;
    g.element = "AIR";
    g.state = "NAME_ENTRY";
}
export function update_timers(dt) {
    if (g.freeze_timer > 0)
        g.freeze_timer = Math.max(0.0, g.freeze_timer - dt);
    const p = player_mod.player;
    if (p.shield_timer > 0)
        p.shield_timer = Math.max(0.0, p.shield_timer - dt);
    if (g.fortify_active) {
        g.fortify_timer -= dt;
        if (g.fortify_timer <= 0) {
            g.fortify_timer = 0.0;
            g.fortify_active = false;
            level_mod.set_base_ring(TileType.BRICK);
        }
    }
}
export function award_kill(kind, x, y, now) {
    g.score += enemy_mod.kind_stats(kind, g.wave).points;
    g.enemy_killed_this_round = true;
    g.kills_this_round[kind] += 1;
    pickup_mod.maybe_drop(kind, x, y, now);
}
function _register_round_loss() {
    const was_grace_retry = is_current_attempt_a_grace_retry();
    g.losses_this_round += 1;
    g.state = "GAME_OVER";
    if (!was_grace_retry)
        g.last_concluded_score = g.score;
    if (!grace_retry_available())
        hooks.record_score(g.player_name, g.last_concluded_score);
}
export function handle_player_death() {
    g.lives -= 1;
    if (g.lives < 0) {
        _register_round_loss();
        return;
    }
    player_mod.reset(0); // lose upgrades on death
}
export function handle_base_destroyed() {
    _register_round_loss();
}
export function check_wave_cleared() {
    if (g.enemies_remaining_to_spawn <= 0 && enemy_mod.enemies.length === 0 && g.state === "PLAYING") {
        g.losses_this_round = 0;
        g.last_concluded_score = g.score;
        if (g.wave >= config.WAVES_TO_WIN) {
            g.state = "WIN";
            const bonus_per_life = enemy_mod.kind_stats("GRUNT", g.wave).points;
            const lives_remaining = Math.max(g.lives, 0);
            const bonus_total = lives_remaining * bonus_per_life;
            const final_score = g.score + bonus_total;
            g.win_score_breakdown = {
                base_score: g.score,
                lives: lives_remaining,
                bonus_per_life,
                bonus_total,
                final_score,
            };
            g.last_concluded_score = final_score;
            hooks.record_score(g.player_name, g.last_concluded_score);
        }
        else {
            g.state = "STAGE_CLEAR";
        }
    }
}
export function record_score_on_quit() {
    const s = score_recorded_on_quit();
    if (s !== null)
        hooks.record_score(g.player_name, s);
}
/** What record_score_on_quit() would record, or null: a win or a
 *  terminal loss already recorded its own score. (Split out for the
 *  browser's pending score - platform/pending.ts.) */
export function score_recorded_on_quit() {
    const already_concluded = g.state === "WIN" || (g.state === "GAME_OVER" && !grace_retry_available());
    return already_concluded ? null : g.last_concluded_score;
}
function opt(id, key, label, enabled = true) {
    return { id, key, label, enabled };
}
export function current_menu() {
    const s = g.state;
    if (s === "START_SCREEN") {
        const opts = [opt("begin", "R", "START GAME")];
        if (hooks.update_offered())
            opts.push(opt("get_update", "U", "GET UPDATE"));
        // web, touch screens: no REMAP row at all (keyboard keys only; a
        // phone has no Esc to leave it)
        if (!controls_mod.touch)
            opts.push(opt("remap", "C", "REMAP CONTROLS", controls_mod.controller === null));
        opts.push(opt("reset", "N", "RESET GAME"), opt("quit", "Q", "QUIT AND EXIT"));
        return opts;
    }
    if (s === "PAUSED") {
        const opts = [opt("resume", "P", "RESUME")];
        if (restart_available_at_pause())
            opts.push(opt("restart_round", "R", "RESTART ROUND"));
        opts.push(opt("reset", "N", "RESET GAME"), opt("quit", "Q", "QUIT AND EXIT"));
        return opts;
    }
    if (s === "STAGE_CLEAR") {
        return [opt("continue", "R", "CONTINUE TO NEXT STAGE"), opt("reset", "N", "RESET GAME"), opt("quit", "Q", "QUIT AND EXIT")];
    }
    if (s === "GAME_OVER") {
        const opts = [];
        if (grace_retry_available())
            opts.push(opt("retry", "R", "RETRY THIS ROUND"));
        opts.push(opt("reset", "N", "RESET GAME"), opt("quit", "Q", "QUIT AND EXIT"));
        return opts;
    }
    if (s === "WIN") {
        return [
            opt("play_again", "R", "PLAY AGAIN. TANK LEVEL CARRIES OVER."),
            opt("reset", "N", "RESET GAME"),
            opt("quit", "Q", "QUIT AND EXIT"),
        ];
    }
    return [];
}
export function default_menu_index() {
    const i = current_menu().findIndex((o) => o.id === "get_update");
    return i >= 0 ? i : 0;
}
