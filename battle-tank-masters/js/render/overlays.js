// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/overlays.py: the PAUSED / STAGE_CLEAR / GAME_OVER / WIN
// overlays - baked once per state (§32), the menu and blinking blocks
// drawn live on top (CLAUDE.md §51).
import * as config from "../sim/config.js";
import * as controls from "../sim/controls.js";
import * as game from "../sim/game.js";
import { modFloat } from "../sim/pymath.js";
import * as card from "./card.js";
import * as font from "./font.js";
import * as menu_widget from "./menu_widget.js";
import * as screens from "./screens.js";
import { Surface } from "./surface.js";
import { SurfaceTarget, blitBaked } from "./target.js";
const _OVERLAY_STATES = ["PAUSED", "STAGE_CLEAR", "GAME_OVER", "WIN"];
const _overlay_cache = new Map();
let _overlay_prev_state = null;
let _overlay_ctrl_sig = null;
function _draw_overlay_cards(t, tint, blocks, bottom_extra = 0) {
    const style = card.style({ color: tint, pad_x: 22 });
    const stack_gap = 12;
    const card_pad = style.pad_top + style.pad_bottom;
    const menu_size = 16;
    const buttons = controls.touch;
    const menu_row_gap = buttons ? menu_widget.TOUCH_ROW_GAP : 30;
    const measured = blocks.map((b) => "menu" in b ? menu_widget.menu_block_size(b.menu, menu_size, menu_row_gap, buttons) : font.text_block_size(b.lines, b.gaps));
    const total_h = measured.reduce((a, [, h]) => a + card_pad + h, 0) + stack_gap * (blocks.length - 1) + bottom_extra;
    const half = Math.floor(config.PLAY_W / 2);
    const stack = new card.CardStack({ y: Math.floor((config.PLAY_H - total_h) / 2), cx: half });
    const blink = [];
    let menu_layout = null;
    blocks.forEach((b, i) => {
        const [w, h] = measured[i];
        const cy = stack.next(t, h, { content_width: w, style, gap: stack_gap });
        if ("menu" in b) {
            const card_w = w + style.pad_x * 2;
            const left = half - Math.floor(card_w / 2);
            menu_layout = [half, cy, left + 6, left + card_w - 6, menu_size, menu_row_gap];
        }
        else if (b.blink) {
            blink.push([b.lines, b.gaps, half, cy]);
        }
        else {
            font.draw_text_block(t, b.lines, half, cy, b.gaps, "top");
        }
    });
    return [blink, menu_layout, stack.last_bottom];
}
function _build_overlay(state) {
    const g = game.g;
    const surf = new Surface(config.PLAY_W, config.PLAY_H, true);
    const t = new SurfaceTarget(surf);
    const has_pad = controls.controller !== null;
    const legend_extra = has_pad ? 26 : 0;
    let res = [[], null, 0];
    const menu = { menu: game.current_menu() };
    if (state === "PAUSED") {
        t.fill([10, 10, 20, 170]);
        res = _draw_overlay_cards(t, [34, 34, 48], [{ lines: [["PAUSED", 30, [240, 240, 245]]], gaps: [], blink: true }, menu], legend_extra);
    }
    else if (state === "STAGE_CLEAR") {
        t.fill([20, 60, 120, 160]);
        res = _draw_overlay_cards(t, [36, 58, 92], [{ lines: [[`STAGE ${g.wave} CLEARED`, 24, [255, 255, 255]]], gaps: [], blink: false }, menu], legend_extra);
    }
    else if (state === "GAME_OVER") {
        t.fill([120, 20, 20, 160]);
        const header = [["GAME OVER", 30, [255, 220, 220]]];
        if (game.grace_retry_available()) {
            header.push([`ATTEMPT ${g.losses_this_round} OF ${config.GRACE_ROUND_MAX + 1} FAILED`, 14, [230, 200, 200]]);
        }
        else {
            header.push(["NO MORE RETRIES FOR THIS ROUND", 14, [230, 200, 200]]);
        }
        res = _draw_overlay_cards(t, [72, 34, 34], [{ lines: header, gaps: [40], blink: false }, menu], legend_extra);
    }
    else if (state === "WIN") {
        t.fill([20, 120, 40, 160]);
        const b = g.win_score_breakdown;
        const header = [["YOU WIN", 30, [220, 255, 220]]];
        let header_gaps = [];
        if (b) {
            header.push([`SCORE ${b.base_score}`, 16, [220, 255, 220]], [`LIVES BONUS ${b.lives} X ${b.bonus_per_life} = ${b.bonus_total}`, 16, [220, 255, 220]], [`FINAL SCORE ${b.final_score}`, 22, [255, 235, 130]]);
            header_gaps = [42, 24, 30];
        }
        const top = game.hooks.top_scores();
        const this_run = b ? b.final_score : null;
        const lb_lines = [["TOP 5 SCORES", 14, [200, 230, 200]]];
        let lb_gaps;
        if (top.length) {
            const rows = top.map((e, i) => [
                `${i + 1}. ${screens.lb_name(e.name)}`, String(e.score), 14,
                e.name === g.player_name && e.score === this_run ? [255, 235, 130] : [220, 255, 220],
            ]);
            const [lines, gaps] = menu_widget.build_dash_fill_table_lines(rows, 20);
            lb_lines.push(...lines);
            lb_gaps = [22, ...gaps];
        }
        else {
            lb_lines.push(["NO SCORES YET", 14, [200, 230, 200]]);
            lb_gaps = [22];
        }
        res = _draw_overlay_cards(t, [34, 64, 44], [{ lines: header, gaps: header_gaps, blink: false }, menu, { lines: lb_lines, gaps: lb_gaps, blink: true }], legend_extra);
    }
    if (has_pad) {
        const legend = state === "PAUSED" ? "STICK / D-PAD: MOVE     A: SELECT     START: RESUME" : "STICK / D-PAD: MOVE     A: SELECT";
        font.draw_text_centered(t, legend, Math.floor(config.PLAY_W / 2), res[2] + 8, 11, [150, 150, 160]);
    }
    return { baked: { img: surf, texts: t.texts }, blink: res[0], menu_layout: res[1] };
}
/** Forget every baked overlay (parity tests: rebuilt per frame, as the
 *  Python recorder does, so the overlay text is logged every frame). */
export function _reset_cache() {
    _overlay_cache.clear();
    _overlay_prev_state = null;
}
export function render_overlay(t, now, menu_index) {
    const state = game.g.state;
    if (!_OVERLAY_STATES.includes(state)) {
        _overlay_prev_state = state;
        return;
    }
    const sig = `${controls.controller !== null}|${controls.touch}`;
    if (sig !== _overlay_ctrl_sig) {
        _overlay_cache.clear();
        _overlay_ctrl_sig = sig;
    }
    let o = _overlay_cache.get(state);
    if (state !== _overlay_prev_state || !o) {
        o = _build_overlay(state);
        _overlay_cache.set(state, o);
    }
    _overlay_prev_state = state;
    blitBaked(t, o.baked);
    if (o.menu_layout) {
        const [cx, ty, il, ir, size, rg] = o.menu_layout;
        menu_widget.draw_menu(t, game.current_menu(), menu_index, cx, ty, il, ir, size, rg, controls.touch);
    }
    if (o.blink.length && modFloat(now, 1.0) < 0.6) {
        for (const [lines, gaps, bcx, y] of o.blink)
            font.draw_text_block(t, lines, bcx, y, gaps, "top");
    }
}
