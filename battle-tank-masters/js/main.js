// Copyright (c) 2026 jpgrms. All rights reserved.
// battle_tank_masters/main.py: turning input into calls on the game
// modules, and one frame's order (CLAUDE.md §51, stage 1 step 4). No
// browser code here - platform/ reads the devices and calls in:
//   key_down(code)     KEYDOWN (KeyboardEvent.code; no auto-repeat)
//   text(chars)        TEXTINPUT
//   button_down(b)     CONTROLLERBUTTONDOWN
//   frame(dt, now, keys)   after the events, once per step
//   page_closing()     the window closing (pygame.QUIT)
// Checked against the unchanged main.py (test/parity/input.ts).
import * as config from "./sim/config.js";
import * as controls from "./sim/controls.js";
import * as game from "./sim/game.js";
import * as player from "./sim/player.js";
import { step_playing } from "./sim/frame.js";
import { step_backdrop } from "./render/frame.js";
import * as hits from "./render/hits.js";
import * as menu_background from "./render/menu_background.js";
/** What the platform does for the two actions that leave the game. */
export const hooks = {
    /** QUIT AND EXIT. Desktop: record (if asked) and exit. Browser: the
     *  close-the-app card; the score is recorded when the page closes. */
    quit: (_record) => { },
    /** GET UPDATE (desktop builds only - never offered in the browser). */
    open_download_page: () => { },
    /** Typing switched on/off (pygame.key.start/stop_text_input). */
    text_input: (_on) => { },
};
/** Whether typed text counts (main.py's start/stop_text_input): on at
 *  launch and when a run is abandoned to the name screen, off once the
 *  name is done. Platforms check it when a key is TYPED - as SDL only
 *  makes a TEXTINPUT event while text input is on - so the key that
 *  opens the name screen (N on a menu) doesn't also type its letter. */
export let text_input = true;
function _set_text_input(on) {
    text_input = on;
    hooks.text_input(on);
}
const _MENU_STATES = ["START_SCREEN", "PAUSED", "STAGE_CLEAR", "GAME_OVER", "WIN"];
const _RUN_STATES = ["PLAYING", "PAUSED", "STAGE_CLEAR", "GAME_OVER", "WIN"];
/** Accelerator letter -> key code (_HINT_KEYS). */
const _HINT_KEYS = {
    R: "KeyR", N: "KeyN", Q: "KeyQ", C: "KeyC", P: "KeyP", U: "KeyU",
};
let _remap_return_state = "START_SCREEN";
export let remap_index = 0;
let _remap_key_snapshot = { ...controls.key_bindings };
export let menu_index = 0;
let _menu_prev_state = null;
let _update_seen = false;
let _stick_nav = [0, 0];
let _stick_nav_repeat_at = 0.0;
/** A fresh start (tests). */
export function reset_input_state() {
    text_input = true;
    _remap_return_state = "START_SCREEN";
    remap_index = 0;
    menu_index = 0;
    _menu_prev_state = null;
    _update_seen = false;
    _stick_nav = [0, 0];
    _stick_nav_repeat_at = 0.0;
}
function _enter_remap(return_state) {
    _remap_return_state = return_state;
    remap_index = 0;
    _remap_key_snapshot = { ...controls.key_bindings };
    game.g.state = "REMAP";
}
function _abandon_run_to_title(record = true) {
    if (record)
        game.record_score_on_quit();
    game.full_restart_to_title();
    menu_background.reset();
    _set_text_input(true);
}
function _handle_remap_key(code) {
    if (code === "Escape") {
        controls.set_bindings(_remap_key_snapshot);
        game.g.state = _remap_return_state;
        return;
    }
    controls.rebind_key(controls.ACTIONS[remap_index], code);
    remap_index += 1;
    if (remap_index >= controls.ACTIONS.length) {
        controls.save();
        game.g.state = _remap_return_state;
    }
}
/** Python's str.isalnum() for one character. */
function isalnum(ch) {
    return /^[\p{L}\p{N}]$/u.test(ch);
}
/** TEXTINPUT (only while the name is being entered). */
export function text(chars) {
    const g = game.g;
    if (g.state !== "NAME_ENTRY")
        return;
    for (const ch of chars) {
        if (g.name_len >= config.NAME_MAX_LEN && !_is_mark(ch))
            break;
        // web: a combining mark (vowel signs etc.) joins the letter before
        // it - Python's isalnum() rejects marks, which breaks such names
        if (isalnum(ch) || ch === " " || (_is_mark(ch) && g.name_len > 0)) {
            const name = g.player_name + ch.toUpperCase();
            const len = _letters(name);
            if (len > config.NAME_MAX_LEN)
                break;
            g.player_name = name;
            g.name_len = len;
        }
    }
}
function _is_mark(ch) {
    return /^\p{M}$/u.test(ch);
}
const _segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
/** The name's length in letters as a reader counts them (web: a letter
 *  with its vowel signs is one; for Latin names the same as Python's
 *  len(), which counts code points). */
function _letters(name) {
    if (!_segmenter)
        return [...name].length;
    let n = 0;
    for (const _ of _segmenter.segment(name))
        n++;
    return n;
}
/** Web, the device's keyboard: the hidden text box holds the whole name
 *  (it may rewrite it, e.g. while composing); taken through the same
 *  rules as typed text. */
export function set_name_text(value) {
    const g = game.g;
    if (g.state !== "NAME_ENTRY")
        return;
    g.player_name = "";
    g.name_len = 0;
    text(value);
}
/** Web: the device keyboard's Done / Enter. */
export function finish_name() {
    if (game.g.state === "NAME_ENTRY")
        _finish_name();
}
export function sync_menu_index() {
    const s = game.g.state;
    if (!_update_seen && game.hooks.update_offered()) {
        _update_seen = true;
        if (s === "START_SCREEN")
            menu_index = game.default_menu_index();
    }
    if (s === _menu_prev_state)
        return;
    _menu_prev_state = s;
    menu_index = game.default_menu_index();
}
export function menu_navigate(delta) {
    const menu = game.current_menu();
    const sel = [];
    menu.forEach((o, i) => {
        if (o.enabled)
            sel.push(i);
    });
    if (!sel.length)
        return;
    const at = sel.indexOf(menu_index);
    if (at >= 0)
        menu_index = sel[(((at + delta) % sel.length) + sel.length) % sel.length];
    else
        menu_index = delta > 0 ? sel[0] : sel[sel.length - 1];
}
function _activate_menu_option(opt_id) {
    const s = game.g.state;
    if (opt_id === "begin")
        game.reset();
    else if (opt_id === "get_update")
        hooks.open_download_page();
    else if (opt_id === "remap")
        _enter_remap("START_SCREEN");
    else if (opt_id === "reset")
        _abandon_run_to_title(s !== "START_SCREEN");
    else if (opt_id === "quit")
        hooks.quit(s !== "START_SCREEN");
    else if (opt_id === "resume") {
        player.player.fire_locked = true;
        game.g.state = "PLAYING";
    }
    else if (opt_id === "restart_round")
        game.restart_current_round();
    else if (opt_id === "continue")
        game.advance_to_next_wave();
    else if (opt_id === "retry")
        game.restart_current_round();
    else if (opt_id === "play_again")
        game.start_new_round_after_win();
}
function _activate_highlighted() {
    const menu = game.current_menu();
    const o = menu[menu_index];
    if (o && o.enabled)
        _activate_menu_option(o.id);
}
/** A tap or click at (x, y) on the 796x576 screen (web only - the
 *  desktop game has no pointer input): on a menu row, highlight it and
 *  choose it; on the element card's sides, step the carousel; on a
 *  name-grid cell, move there and select it. Uses where the last frame
 *  drew them (render/hits.ts). */
function _finish_name() {
    const g = game.g;
    if (g.name_len === 0) {
        g.player_name = "PLAYER";
        g.name_len = g.player_name.length;
    }
    g.state = "START_SCREEN";
    _set_text_input(false);
}
export function tap(x, y) {
    const h = hits.find(x, y);
    if (!h)
        return;
    const s = game.g.state;
    if (h.kind === "menu" && _MENU_STATES.includes(s)) {
        const o = game.current_menu()[h.a];
        if (!o || !o.enabled)
            return;
        menu_index = h.a;
        _activate_menu_option(o.id);
    }
    else if (h.kind === "done" && s === "NAME_ENTRY") {
        _finish_name();
    }
    else if (h.kind === "begin" && s === "START_SCREEN") {
        _activate_menu_option("begin");
    }
    else if (h.kind === "element") {
        game.select_element(h.a);
    }
    else if (h.kind === "cell" && s === "NAME_ENTRY") {
        game.g.name_entry_cursor_row = h.a;
        game.g.name_entry_cursor_col = h.b;
        game.name_entry_confirm_cell();
        if (game.g.state === "START_SCREEN")
            _set_text_input(false); // the DONE cell
    }
}
function _apply_stick_nav(s, dx, dy) {
    if (s === "NAME_ENTRY") {
        if (dy)
            game.name_entry_move_cursor(dy, 0);
        else if (dx)
            game.name_entry_move_cursor(0, dx);
    }
    else if (dy)
        menu_navigate(dy);
    else if (dx && s === "START_SCREEN")
        game.select_element(dx);
}
export function poll_stick_nav(now) {
    const s = game.g.state;
    if (controls.controller === null || !(s === "NAME_ENTRY" || _MENU_STATES.includes(s))) {
        _stick_nav = [0, 0];
        return;
    }
    const [dx, dy] = controls.stick_dir();
    if (dx !== _stick_nav[0] || dy !== _stick_nav[1]) {
        _stick_nav = [dx, dy];
        if (dx || dy) {
            _apply_stick_nav(s, dx, dy);
            _stick_nav_repeat_at = now + config.MENU_STICK_REPEAT_FIRST;
        }
        return;
    }
    if ((dx || dy) && now >= _stick_nav_repeat_at) {
        _apply_stick_nav(s, dx, dy);
        _stick_nav_repeat_at = now + config.MENU_STICK_REPEAT_INTERVAL;
    }
}
function _handle_menu_key(code) {
    const state = game.g.state;
    if (state === "START_SCREEN" && code === "KeyR") {
        game.reset();
        return;
    }
    if (state === "START_SCREEN" && (code === "ArrowLeft" || code === "ArrowRight"
        || controls.is_action_key("MOVE_LEFT", code) || controls.is_action_key("MOVE_RIGHT", code))) {
        const right = code === "ArrowRight" || controls.is_action_key("MOVE_RIGHT", code);
        game.select_element(right ? 1 : -1);
        return;
    }
    if (code === "ArrowUp" || code === "ArrowDown"
        || controls.is_action_key("MOVE_UP", code) || controls.is_action_key("MOVE_DOWN", code)) {
        const down = code === "ArrowDown" || controls.is_action_key("MOVE_DOWN", code);
        menu_navigate(down ? 1 : -1);
        return;
    }
    if (code === "Enter" || code === "NumpadEnter" || controls.is_action_key("FIRE", code)) {
        _activate_highlighted();
        return;
    }
    for (const o of game.current_menu()) {
        if (o.enabled && _HINT_KEYS[o.key] === code) {
            _activate_menu_option(o.id);
            return;
        }
    }
}
/** KEYDOWN. */
export function key_down(code) {
    const g = game.g;
    const state = g.state;
    if (state === "REMAP") {
        _handle_remap_key(code);
        return;
    }
    if (state === "NAME_ENTRY") {
        if (code === "Backspace" && g.name_len > 0) {
            g.player_name = [...g.player_name].slice(0, -1).join(""); // a code point, as Python
            g.name_len = _letters(g.player_name);
        }
        else if (code === "Enter" || code === "NumpadEnter") {
            _finish_name();
        }
        return;
    }
    if (state === "PLAYING") {
        if (code === "KeyP")
            g.state = "PAUSED";
        return;
    }
    if (_MENU_STATES.includes(state))
        _handle_menu_key(code);
}
/** CONTROLLERBUTTONDOWN. */
export function button_down(b) {
    const state = game.g.state;
    if (state === "REMAP")
        return;
    if (state === "NAME_ENTRY") {
        if (b === "DPAD_UP")
            game.name_entry_move_cursor(-1, 0);
        else if (b === "DPAD_DOWN")
            game.name_entry_move_cursor(1, 0);
        else if (b === "DPAD_LEFT")
            game.name_entry_move_cursor(0, -1);
        else if (b === "DPAD_RIGHT")
            game.name_entry_move_cursor(0, 1);
        else if (b === "A") {
            game.name_entry_confirm_cell();
            if (game.g.state === "START_SCREEN")
                _set_text_input(false); // the DONE cell
        }
        return;
    }
    if (state === "PLAYING") {
        if (b === "START")
            game.g.state = "PAUSED";
        return;
    }
    if (state === "START_SCREEN" && b === "START") {
        game.reset();
        return;
    }
    if (_MENU_STATES.includes(state)) {
        if (b === "DPAD_UP")
            menu_navigate(-1);
        else if (b === "DPAD_DOWN")
            menu_navigate(1);
        else if (b === "DPAD_LEFT" || b === "DPAD_RIGHT")
            game.select_element(b === "DPAD_RIGHT" ? 1 : -1);
        else if (b === "A")
            _activate_highlighted();
        else if (b === "START" && state === "PAUSED")
            game.g.state = "PLAYING";
    }
}
/** The window closing (pygame.QUIT): record the run's concluded score
 *  if a run is under way, as the desktop game does. */
export function page_closing() {
    if (_RUN_STATES.includes(game.g.state))
        game.record_score_on_quit();
}
/** The score page_closing() would record now (0: none). */
export function closing_score() {
    if (!_RUN_STATES.includes(game.g.state))
        return 0;
    return game.score_recorded_on_quit() ?? 0;
}
/** The rest of one main.py frame, after its events. */
export function frame(dt, now, keys) {
    sync_menu_index();
    poll_stick_nav(now);
    if (game.g.state === "PLAYING")
        step_playing(dt, keys, now);
    step_backdrop(dt);
}
