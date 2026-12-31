// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/menu_widget.py: dash-filled "LEFT --- RIGHT" rows and the
// navigable menu (CLAUDE.md §33, §34, §51).
import { pyRound } from "../sim/pymath.js";
import * as card from "./card.js";
import * as font from "./font.js";
import * as hits from "./hits.js";
export function dash_pairs_width(pairs, min_dashes = 3) {
    if (!pairs.length)
        return 0;
    return Math.max(...pairs.map(([l, r]) => l.length + 1 + min_dashes + 1 + r.length));
}
export function dash_fill(left, right, table_width) {
    const n = table_width - left.length - right.length - 2;
    return `${left} ${"-".repeat(Math.max(0, n))} ${right}`;
}
export function build_dash_fill_table_lines(rows, gap, min_dashes = 3) {
    if (!rows.length)
        return [[], []];
    const w = dash_pairs_width(rows.map(([l, r]) => [l, r]), min_dashes);
    const lines = rows.map(([l, r, size, color]) => [dash_fill(l, r, w), size, color]);
    return [lines, new Array(rows.length - 1).fill(gap)];
}
export const _MENU_ROW_COLOR = {
    begin: [205, 250, 205],
    get_update: [170, 235, 255],
    resume: [235, 235, 240],
    restart_round: [210, 245, 210],
    continue: [210, 245, 210],
    retry: [255, 205, 205],
    play_again: [205, 250, 205],
    remap: [225, 225, 235],
    reset: [255, 228, 150],
    quit: [255, 185, 185],
};
export function _brighten(c, f = 0.45) {
    return Array.from(c, (v) => pyRound(v + (255 - v) * f));
}
/** Touch screens: the row pitch (each row's tap area). 46 px is 28+ pt
 *  on a 16:9 phone, Apple's minimum tap size (HIG, games). */
export const TOUCH_ROW_GAP = 46;
const _BUTTON_STYLE = card.style({ color: [255, 255, 255], alpha: 20, radius: 6 });
function _menu_dash_rows(options, buttons = false) {
    if (buttons)
        return options.map((o) => o.label);
    const pairs = options.map((o) => [o.key, o.label]);
    const w = dash_pairs_width(pairs);
    return pairs.map(([k, l]) => dash_fill(k, l, w));
}
/** Touch buttons: how far each button reaches above and below its words. */
function _button_pad(size, row_gap) {
    return Math.floor((row_gap - size) / 2) - 3;
}
export function menu_block_size(options, size, row_gap, buttons = false) {
    const rows = _menu_dash_rows(options, buttons);
    if (!rows.length)
        return [0, 0];
    const pad = buttons ? _button_pad(size, row_gap) * 2 : 0; // the buttons' own edges
    return [Math.max(...rows.map((r) => font.text_width(r, size))), row_gap * (rows.length - 1) + size + pad];
}
export function draw_menu(t, options, menu_index, cx, top_y, inner_left, inner_right, size = 16, row_gap = 30, buttons = false) {
    const rows = _menu_dash_rows(options, buttons);
    const pad = _button_pad(size, row_gap);
    let y = buttons ? top_y + pad : top_y;
    options.forEach((opt, i) => {
        const base = !opt.enabled ? [120, 120, 130] : (_MENU_ROW_COLOR[opt.id] ?? [230, 230, 235]);
        let color = base;
        if (buttons) {
            // web, touch screens: each row a faint button, words only, no highlight
            const box = { x: inner_left, y: y - pad, w: inner_right - inner_left, h: size + pad * 2 };
            card.draw_card(t, box, _BUTTON_STYLE);
            t.rect(base.map((c) => Math.floor(c * 0.45)), box, 1, 6);
        }
        else if (i === menu_index && opt.enabled) {
            color = _brighten(base);
            t.rect(color, { x: inner_left, y: y - 5, w: inner_right - inner_left, h: size + 10 }, 2, 4);
        }
        font.draw_text_centered(t, rows[i], cx, y, size, color);
        // the row's tap area: its full pitch, so the rows tile without gaps
        hits.add("menu", i, 0, inner_left, y - Math.floor((row_gap - size) / 2), inner_right - inner_left, row_gap);
        y += row_gap;
    });
}
