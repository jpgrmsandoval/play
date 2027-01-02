// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/screens.py: the name-entry, start ("GOOD LUCK") and remap
// screens, drawn over the menu backdrop (CLAUDE.md §33, §41, §51).
import * as config from "../sim/config.js";
import * as controls from "../sim/controls.js";
import { ELEMENTS } from "../sim/enums.js";
import * as game from "../sim/game.js";
import { modFloat } from "../sim/pymath.js";
import * as card from "./card.js";
import * as emblem from "./emblem.js";
import * as font from "./font.js";
import * as hits from "./hits.js";
import * as menu_background from "./menu_background.js";
import * as menu_widget from "./menu_widget.js";
/** update_check's result, set by the platform layer: a newer version
 *  string, and the line under the notice that says how to update (the
 *  desktop host picks it per package format; null = none, as on Windows,
 *  which offers GET UPDATE instead). */
export const update_status = { newer_version: null, hint: null };
const _TITLE_LINE_1 = "BATTLE TANK MASTERS";
const _TITLE_LINE_2 = "DEFENDER OF THE ELEMENTS";
const _TITLE_SIZE = 34;
const _TITLE_LINE2_DY = 34;
const _TITLE_RULE_DY = 35;
const _TITLE_RULE_H = 2;
const W2 = Math.floor(config.WINDOW_W / 2);
/** A name in a score list: other alphabets can be wider than 16 Latin
 *  letters; those are cut to that width (web only - Latin never is). */
export function lb_name(name) {
    return font.clip_to_width(name, 14, font.text_width("W".repeat(config.NAME_MAX_LEN), 14));
}
function _title_text_width() {
    return font.text_width(_TITLE_LINE_2, _TITLE_SIZE);
}
function _draw_title(t, cx, top_y, color, rule_w) {
    font.draw_text_centered(t, _TITLE_LINE_1, cx, top_y, _TITLE_SIZE, color);
    font.draw_text_centered(t, _TITLE_LINE_2, cx, top_y + _TITLE_LINE2_DY, _TITLE_SIZE, color);
    t.rect(color, { x: cx - Math.floor(rule_w / 2), y: top_y + _TITLE_RULE_DY, w: rule_w, h: _TITLE_RULE_H });
}
const _ELEM_HEADER = "SELECT YOUR ELEMENT";
const _ELEM_LABEL_GAP = 12;
const _ELEM_CHEVRON = [200, 200, 210];
const _ELEM_GHOST_GAP = 6;
function _element_block_size(header_gap) {
    const w = Math.max(font.text_width(_ELEM_HEADER, 14), Math.max(...ELEMENTS.map((e) => font.text_width(e, 16))));
    return [w, 14 + header_gap + emblem.EMBLEM_SIZE + _ELEM_LABEL_GAP + 16];
}
function _element_neighbors(el) {
    const i = ELEMENTS.indexOf(el);
    return [ELEMENTS[(i + ELEMENTS.length - 1) % ELEMENTS.length], ELEMENTS[(i + 1) % ELEMENTS.length]];
}
const centerx = (r) => r.x + Math.floor(r.w / 2);
const right = (r) => r.x + r.w;
const bottom = (r) => r.y + r.h;
/** pygame Rect(0, y, w, h) with centerx = cx. */
const centered = (cx, y, w, h) => ({ x: cx - Math.floor(w / 2), y, w, h });
function _draw_element_card(t, r, style, header_gap, grey, white, el) {
    font.draw_text_centered(t, _ELEM_HEADER, centerx(r), r.y + style.pad_top, 14, grey);
    const size = emblem.EMBLEM_SIZE;
    const body_top = r.y + style.pad_top + 14 + header_gap;
    const body_bottom = bottom(r) - style.pad_bottom;
    const group_h = size + _ELEM_LABEL_GAP + 16;
    const emb_y = body_top + Math.floor((body_bottom - body_top - group_h) / 2);
    const main_left = centerx(r) - Math.floor(size / 2);
    const [prev_el, next_el] = _element_neighbors(el);
    const gw = emblem.GHOST_WIDTH;
    t.blit(emblem.ghost_badge(prev_el, true), main_left - _ELEM_GHOST_GAP - gw, emb_y);
    t.blit(emblem.ghost_badge(next_el, false), main_left + size + _ELEM_GHOST_GAP, emb_y);
    t.blit(emblem.plate_badge(el), main_left, emb_y);
    const cy = emb_y + Math.floor(size / 2);
    t.polygon(_ELEM_CHEVRON, [[r.x + 14, cy], [r.x + 24, cy - 8], [r.x + 24, cy + 8]]);
    t.polygon(_ELEM_CHEVRON, [[right(r) - 14, cy], [right(r) - 24, cy - 8], [right(r) - 24, cy + 8]]);
    // tap areas: the card's outer thirds step the carousel
    const third = Math.floor(r.w / 3);
    hits.add("element", -1, 0, r.x, r.y, third, r.h);
    hits.add("element", 1, 0, right(r) - third, r.y, third, r.h);
    font.draw_text_centered(t, el, centerx(r), emb_y + size + _ELEM_LABEL_GAP, 16, white);
}
function _draw_corner_info_card(t, grey) {
    const text1 = "© 2026-2027 jpgrms";
    const text2 = `v${config.VERSION}`;
    const corner_w = Math.max(font.text_width(text1, 12), font.text_width(text2, 12));
    const gap = 16;
    const content_h = gap + 12;
    const style = card.style({ color: [32, 34, 42], alpha: 200, pad_x: 8, pad_top: 4, pad_bottom: 4 });
    const w = corner_w + style.pad_x * 2;
    const h = content_h + style.pad_top + style.pad_bottom;
    const r = { x: config.WINDOW_W - 2 - w, y: config.WINDOW_H - 2 - h, w, h };
    card.draw_card(t, r, style);
    const line1_y = r.y + style.pad_top;
    font.draw_text_right_aligned(t, text1, config.WINDOW_W - 8, line1_y, 12, grey);
    font.draw_text_right_aligned(t, text2, config.WINDOW_W - 8, line1_y + gap, 12, grey);
}
export function render_name_entry_screen(t, now) {
    const g = game.g;
    menu_background.render(t);
    const gold = [230, 200, 60];
    const white = [230, 230, 230];
    const grey = [140, 140, 150];
    const highlight = [90, 220, 255];
    const _PAD_X = 24;
    const name_card_style = card.style({ color: [32, 34, 42], alpha: 200 });
    const has_pad = controls.controller !== null;
    if (!has_pad && controls.touch) {
        _render_touch_name_entry(t, now);
        return;
    }
    const grid = game.NAME_ENTRY_GRID;
    const cell_w = 70;
    const cell_h = 34;
    const grid_width = grid[0].length * cell_w;
    const dpad_text = "D-PAD / STICK: PICK A LETTER     (A): SELECT";
    const name_w = font.text_width("W".repeat(config.NAME_MAX_LEN) + "_", 28);
    let content_w;
    let title_y;
    let enter_name_y;
    let name_y;
    let card_top;
    let card_bottom;
    let dpad_y = 0;
    let start_x = 0;
    let start_y = 0;
    let type_a_name_y = 0;
    let press_enter_y = 0;
    const lb_header_gap = 22;
    const lb_entry_spacing = 20;
    const lb_style = card.style({ color: [32, 34, 42], alpha: 200, pad_top: 8, pad_bottom: 4 });
    let lb_card_width = 0;
    let lb_rect_height = 0;
    let lb_rect_top = 0;
    let lb_header_y = 0;
    if (has_pad) {
        content_w = Math.max(_title_text_width(), name_w, font.text_width(dpad_text, 13), grid_width);
        title_y = 0;
        enter_name_y = title_y + 100;
        name_y = enter_name_y + 60;
        dpad_y = name_y + 36;
        start_x = Math.floor((config.WINDOW_W - grid_width) / 2);
        start_y = dpad_y + 24;
        card_top = title_y - 8;
        card_bottom = start_y + grid.length * cell_h + 8;
        const shift = Math.floor((config.WINDOW_H - (card_bottom - card_top)) / 2) - card_top;
        title_y += shift;
        enter_name_y += shift;
        name_y += shift;
        dpad_y += shift;
        start_y += shift;
        card_top += shift;
        card_bottom += shift;
    }
    else {
        content_w = Math.max(_title_text_width(), name_w, font.text_width("TYPE A NAME - BACKSPACE TO EDIT", 16), font.text_width("PRESS ENTER TO CONTINUE", 16));
        title_y = 70;
        enter_name_y = title_y + 100;
        name_y = enter_name_y + 60;
        type_a_name_y = name_y + 62;
        press_enter_y = type_a_name_y + 22;
        card_bottom = press_enter_y + 16 + 8;
        card_top = title_y - 8;
        const lb_content_h = lb_header_gap + 4 * lb_entry_spacing + 14;
        lb_card_width = Math.max(font.text_width("TOP 5 SCORES", 16), 208) + _PAD_X * 2;
        lb_rect_height = lb_content_h + lb_style.pad_top + lb_style.pad_bottom;
        const card_to_lb_gap = 27;
        const total_h = card_bottom - card_top + card_to_lb_gap + lb_rect_height;
        const shift = Math.floor((config.WINDOW_H - total_h) / 2) - card_top;
        title_y += shift;
        enter_name_y += shift;
        name_y += shift;
        type_a_name_y += shift;
        press_enter_y += shift;
        card_top += shift;
        card_bottom += shift;
        lb_rect_top = card_bottom + card_to_lb_gap;
        lb_header_y = lb_rect_top + lb_style.pad_top;
    }
    const card_width = content_w + _PAD_X * 2;
    card.draw_card(t, centered(W2, card_top, card_width, card_bottom - card_top), name_card_style);
    if (!has_pad)
        card.draw_card(t, centered(W2, lb_rect_top, lb_card_width, lb_rect_height), lb_style);
    _draw_title(t, W2, title_y, gold, card_width);
    font.draw_text_centered(t, "ENTER YOUR NAME", W2, enter_name_y, 22, white);
    let shown = g.player_name;
    if (modFloat(now, 1.0) < 0.5 && g.name_len < config.NAME_MAX_LEN)
        shown += "_";
    font.draw_text_fit(t, shown || " ", W2, name_y, 28, [90, 190, 250], name_w);
    if (has_pad) {
        font.draw_text_centered(t, dpad_text, W2, dpad_y, 13, grey);
        grid.forEach((row, ri) => {
            row.forEach((cell, ci) => {
                const cx = start_x + ci * cell_w + Math.floor(cell_w / 2);
                const cy = start_y + ri * cell_h;
                const is_cursor = ri === g.name_entry_cursor_row && ci === g.name_entry_cursor_col;
                if (is_cursor) {
                    const box = { x: start_x + ci * cell_w + 4, y: cy - 4, w: cell_w - 8, h: cell_h - 6 };
                    t.rect([35, 60, 75], box);
                    t.rect(highlight, box, 2);
                }
                font.draw_text_centered(t, cell, cx, cy, cell.length <= 2 ? 16 : 11, is_cursor ? highlight : white);
                hits.add("cell", ri, ci, start_x + ci * cell_w, cy - 6, cell_w, cell_h);
            });
        });
    }
    else {
        font.draw_text_centered(t, "TYPE A NAME - BACKSPACE TO EDIT", W2, type_a_name_y, 16, grey);
        font.draw_text_centered(t, "PRESS ENTER TO CONTINUE", W2, press_enter_y, 16, grey);
        const top = game.hooks.top_scores();
        if (modFloat(now, 1.0) < 0.6) {
            const lines = [["TOP 5 SCORES", 16, gold]];
            const gaps = [];
            if (top.length) {
                const rows = top.map((e, i) => [`${i + 1}. ${lb_name(e.name)}`, String(e.score), 14, white]);
                const [el, eg] = menu_widget.build_dash_fill_table_lines(rows, lb_entry_spacing);
                lines.push(...el);
                gaps.push(lb_header_gap, ...eg);
            }
            else {
                lines.push(["NO SCORES YET - BE THE FIRST!", 14, grey]);
                gaps.push(lb_header_gap);
            }
            font.draw_text_block(t, lines, W2, lb_header_y, gaps, "top");
        }
    }
    _draw_corner_info_card(t, grey);
}
/** Web, touch screens: the device's own keyboard types the name, and
 *  covers roughly the lower half of a sideways phone - so the title, the
 *  name and DONE all sit in the upper half; the scores go below. */
const _TOUCH_TITLE_Y = 16;
const _TOUCH_ENTER_Y = _TOUCH_TITLE_Y + 90;
/** Web: where the touch name screen's name box is. The page puts a real
 *  text box over it (the device's keyboard and input methods type into
 *  it natively), and then the name itself isn't drawn here. */
export function touch_name_box() {
    const name_w = font.text_width("W".repeat(config.NAME_MAX_LEN) + "_", 28);
    return { x: W2 - Math.floor((name_w + 32) / 2), y: _TOUCH_ENTER_Y + 36, w: name_w + 32, h: 44 };
}
export let name_overlay = false;
export function set_name_overlay(v) {
    name_overlay = v;
}
function _render_touch_name_entry(t, now) {
    const g = game.g;
    const gold = [230, 200, 60];
    const white = [230, 230, 230];
    const grey = [140, 140, 150];
    const blue = [90, 190, 250];
    const style = card.style({ color: [32, 34, 42], alpha: 200 });
    const lb_style = card.style({ color: [32, 34, 42], alpha: 200, pad_top: 8, pad_bottom: 4 });
    const box = touch_name_box();
    const card_w = Math.max(_title_text_width(), box.w) + 48;
    const title_y = _TOUCH_TITLE_Y;
    const enter_y = _TOUCH_ENTER_Y;
    const hint_y = bottom(box) + 8;
    const done = { x: W2 - 70, y: hint_y + 24, w: 140, h: 34 };
    const card_top = title_y - 8;
    const card_bottom = bottom(done) + 12;
    menu_background.render(t);
    card.draw_card(t, centered(W2, card_top, card_w, card_bottom - card_top), style);
    _draw_title(t, W2, title_y, gold, card_w);
    font.draw_text_centered(t, "ENTER YOUR NAME", W2, enter_y, 22, white);
    card.draw_card(t, box, card.style({ color: [10, 12, 18], alpha: 200, radius: 6 }));
    t.rect([60, 110, 150], box, 1, 6);
    if (!name_overlay) {
        let shown = g.player_name;
        if (modFloat(now, 1.0) < 0.5 && g.name_len < config.NAME_MAX_LEN)
            shown += "_";
        font.draw_text_fit(t, shown || " ", W2, box.y + 8, 28, blue, box.w - 16);
    }
    font.draw_text_centered(t, "TAP YOUR NAME TO TYPE", W2, hint_y, 13, grey);
    card.draw_card(t, done, card.style({ color: [255, 255, 255], alpha: 20, radius: 6 }));
    t.rect([45, 100, 54], done, 1, 6);
    font.draw_text_centered(t, "DONE", W2, done.y + 8, 18, [90, 220, 120]);
    hits.add("done", 0, 0, done.x, done.y, done.w, done.h);
    // the scores, as on the keyboard screen
    const lb_header_gap = 22;
    const lb_entry_spacing = 20;
    const lb_w = Math.max(font.text_width("TOP 5 SCORES", 16), 208) + 48;
    const lb_h = lb_header_gap + 4 * lb_entry_spacing + 14 + lb_style.pad_top + lb_style.pad_bottom;
    const lb_top = card_bottom + 20;
    card.draw_card(t, centered(W2, lb_top, lb_w, lb_h), lb_style);
    if (modFloat(now, 1.0) < 0.6) {
        const top = game.hooks.top_scores();
        const lines = [["TOP 5 SCORES", 16, gold]];
        const gaps = [];
        if (top.length) {
            const rows = top.map((e, i) => [`${i + 1}. ${lb_name(e.name)}`, String(e.score), 14, white]);
            const [el, eg] = menu_widget.build_dash_fill_table_lines(rows, lb_entry_spacing);
            lines.push(...el);
            gaps.push(lb_header_gap, ...eg);
        }
        else {
            lines.push(["NO SCORES YET - BE THE FIRST!", 14, grey]);
            gaps.push(lb_header_gap);
        }
        font.draw_text_block(t, lines, W2, lb_top + lb_style.pad_top, gaps, "top");
    }
    _draw_corner_info_card(t, grey);
}
export function render_start_screen(t, now, menu_index) {
    const g = game.g;
    menu_background.render(t);
    const gold = [230, 200, 60];
    const white = [230, 230, 230];
    const grey = [140, 140, 150];
    const green = [90, 220, 120];
    _draw_corner_info_card(t, grey);
    const name = g.name_len > 0 ? g.player_name : "PLAYER";
    const has_pad = controls.controller !== null;
    const style = card.style({ color: [32, 34, 42], alpha: 200 });
    const pad_x = style.pad_x;
    const card_pad = style.pad_top + style.pad_bottom;
    const stack_gap = 12;
    const header_gap = 22;
    const row_gap = 28;
    const cx = W2;
    const title_text = `GOOD LUCK ${name}`;
    const title_lines = [[title_text, font.fit_size(title_text, 26, config.WINDOW_W - 80), gold]];
    const title_gaps = [];
    if (update_status.newer_version !== null) {
        title_lines.push([`UPDATE AVAILABLE: v${update_status.newer_version}`, 16, [90, 220, 255]]);
        title_gaps.push(38);
        if (update_status.hint !== null) {
            title_lines.push([update_status.hint, 14, [140, 140, 150]]);
            title_gaps.push(22);
        }
    }
    const [title_w, title_h] = font.text_block_size(title_lines, title_gaps);
    const move_keys = ["MOVE_UP", "MOVE_DOWN", "MOVE_LEFT", "MOVE_RIGHT"].map((a) => controls.key_name(a)).join(" ");
    const [kb_entry, kb_egaps] = menu_widget.build_dash_fill_table_lines([[move_keys, "MOVE", 16, white], [controls.key_name("FIRE"), "FIRE", 16, white]], row_gap);
    let kb_lines = [["KEYBOARD CONTROLS", 14, grey], ...kb_entry];
    let kb_gaps = [header_gap, ...kb_egaps];
    const touch_words = controls.touch;
    if (touch_words) {
        const [t_entry, t_egaps] = menu_widget.build_dash_fill_table_lines([["PAD", "MOVE", 16, white], ["FIRE", "FIRE", 16, white], ["II", "PAUSE", 16, white]], row_gap);
        kb_lines = [["TOUCH CONTROLS", 14, grey], ...t_entry];
        kb_gaps = [header_gap, ...t_egaps];
    }
    const [kb_w, kb_h] = font.text_block_size(kb_lines, kb_gaps);
    let gp_lines = [];
    let gp_gaps = [];
    let gp_w = 0;
    let controls_row_h = kb_h;
    if (has_pad) {
        const [gp_entry, gp_egaps] = menu_widget.build_dash_fill_table_lines(controls.CONTROLLER_LAYOUT.map(([act, inp]) => [inp, act, 16, white]), row_gap);
        gp_lines = [["GAME PAD CONTROLS", 14, grey], ...gp_entry];
        gp_gaps = [header_gap, ...gp_egaps];
        const [w, h] = font.text_block_size(gp_lines, gp_gaps);
        gp_w = w;
        controls_row_h = Math.max(kb_h, h);
    }
    const opts = game.current_menu();
    const menu_gap = touch_words ? menu_widget.TOUCH_ROW_GAP : row_gap;
    const [menu_w, menu_h] = menu_widget.menu_block_size(opts, 16, menu_gap, touch_words);
    const opts_block_w = Math.max(font.text_width("OPTIONS", 14), menu_w);
    const opts_block_h = 14 + header_gap + menu_h;
    const [elem_block_w, elem_block_h] = _element_block_size(header_gap);
    const row_block_w = Math.max(opts_block_w, elem_block_w);
    const row_block_h = Math.max(opts_block_h, elem_block_h);
    const hint_lines = ["KILL ENEMIES FOR PERKS", "UPGRADES BOOST YOUR TANK", "DEFEND THE BASE"].map((l) => [l, 16, grey]);
    const hint_gaps = [24, 24];
    const prompt_text = has_pad ? "PRESS START TO BEGIN" : touch_words ? "TAP TO BEGIN" : "PRESS R TO BEGIN";
    hint_lines.push([prompt_text, 22, green]);
    hint_gaps.push(30);
    const [hint_w, hint_h] = font.text_block_size(hint_lines, hint_gaps);
    const total_h = card_pad + title_h + stack_gap + (card_pad + controls_row_h) + stack_gap + (card_pad + row_block_h) + stack_gap + (card_pad + hint_h);
    let y = Math.floor((config.WINDOW_H - total_h) / 2);
    const tc = centered(cx, y, title_w + pad_x * 2, title_h + card_pad);
    card.draw_card(t, tc, style);
    font.draw_text_block(t, title_lines, cx, tc.y + style.pad_top, title_gaps, "top");
    y = bottom(tc) + stack_gap;
    const row_card_h = controls_row_h + card_pad;
    if (has_pad) {
        const kb_cw = kb_w + pad_x * 2;
        const gp_cw = gp_w + pad_x * 2;
        const between = 16;
        const left = Math.floor((config.WINDOW_W - (kb_cw + between + gp_cw)) / 2);
        const kb_rect = { x: left, y, w: kb_cw, h: row_card_h };
        const gp_rect = { x: left + kb_cw + between, y, w: gp_cw, h: row_card_h };
        card.draw_card(t, kb_rect, style);
        card.draw_card(t, gp_rect, style);
        font.draw_text_block(t, kb_lines, centerx(kb_rect), kb_rect.y + style.pad_top, kb_gaps, "top");
        font.draw_text_block(t, gp_lines, centerx(gp_rect), gp_rect.y + style.pad_top, gp_gaps, "top");
        y = bottom(kb_rect) + stack_gap;
    }
    else {
        const kb_rect = centered(cx, y, kb_w + pad_x * 2, row_card_h);
        card.draw_card(t, kb_rect, style);
        font.draw_text_block(t, kb_lines, cx, kb_rect.y + style.pad_top, kb_gaps, "top");
        y = bottom(kb_rect) + stack_gap;
    }
    const between = 16;
    const row_cw = row_block_w + pad_x * 2;
    const row_ch = row_block_h + card_pad;
    const left = Math.floor((config.WINDOW_W - (row_cw * 2 + between)) / 2);
    const oc = { x: left, y, w: row_cw, h: row_ch };
    const ec = { x: right(oc) + between, y, w: row_cw, h: row_ch };
    card.draw_card(t, oc, style);
    font.draw_text_centered(t, "OPTIONS", centerx(oc), oc.y + style.pad_top, 14, grey);
    menu_widget.draw_menu(t, opts, menu_index, centerx(oc), oc.y + style.pad_top + 14 + header_gap, oc.x + 8, right(oc) - 8, 16, menu_gap, touch_words);
    card.draw_card(t, ec, style);
    _draw_element_card(t, ec, style, header_gap, grey, white, g.element);
    y = bottom(oc) + stack_gap;
    const hc = centered(cx, y, hint_w + pad_x * 2, hint_h + card_pad);
    card.draw_card(t, hc, style);
    if (touch_words)
        hits.add("begin", 0, 0, hc.x, hc.y, hc.w, hc.h);
    font.draw_text_block(t, hint_lines.slice(0, -1), cx, hc.y + style.pad_top, hint_gaps.slice(0, -1), "top");
    if (modFloat(now, 1.0) < 0.6) {
        font.draw_text_centered(t, prompt_text, cx, hc.y + style.pad_top + hint_gaps.reduce((a, b) => a + b, 0), 22, green);
    }
}
export function render_remap_screen(t, current_index, now) {
    menu_background.render(t);
    const gold = [230, 200, 60];
    const white = [230, 230, 230];
    const grey = [140, 140, 150];
    const highlight = [90, 220, 255];
    const card_style = card.style({ color: [32, 34, 42], alpha: 200 });
    const row_gap = 34;
    const rows = controls.ACTIONS.map((a, i) => [
        controls.label(a), controls.key_name(a), 20, i === current_index ? highlight : white
    ]);
    const [list_lines, list_gaps] = menu_widget.build_dash_fill_table_lines(rows, row_gap);
    const finished = current_index >= controls.ACTIONS.length;
    let status;
    let status_blinks;
    let esc_line;
    if (finished) {
        status = ["CONTROLS SAVED", 20, [120, 220, 140]];
        status_blinks = false;
        esc_line = ["RETURNING...", 14, grey];
    }
    else {
        status = [`PRESS A KEY FOR ${controls.label(controls.ACTIONS[current_index])}`, 16, highlight];
        status_blinks = true;
        esc_line = ["ESC - CANCEL AND RETURN", 14, grey];
    }
    const main_lines = [["REMAP CONTROLS", 26, gold], ...list_lines, status];
    const main_gaps = [42, ...list_gaps, 40];
    const [main_w, main_h] = font.text_block_size(main_lines, main_gaps);
    const esc_lines = [esc_line];
    const [esc_w, esc_h] = font.text_block_size(esc_lines, []);
    const card_pad = card_style.pad_top + card_style.pad_bottom;
    const stack_gap = 12;
    const total_h = card_pad + main_h + stack_gap + (card_pad + esc_h);
    const stack = new card.CardStack({ y: Math.floor((config.WINDOW_H - total_h) / 2), cx: W2 });
    const main_y = stack.next(t, main_h, { content_width: main_w, style: card_style, gap: stack_gap });
    if (status_blinks && modFloat(now, 1.0) >= 0.7) {
        font.draw_text_block(t, main_lines.slice(0, -1), W2, main_y, main_gaps.slice(0, -1), "top");
    }
    else {
        font.draw_text_block(t, main_lines, W2, main_y, main_gaps, "top");
    }
    const esc_y = stack.next(t, esc_h, { content_width: esc_w, style: card_style, gap: stack_gap });
    font.draw_text_block(t, esc_lines, W2, esc_y, [], "top");
    _draw_corner_info_card(t, grey);
}
