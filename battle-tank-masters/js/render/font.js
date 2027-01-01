// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/font.py: text placement with the Python game's exact
// metrics (font_metrics.ts), drawn through a Target (CLAUDE.md §51).
import { FONT_CHARS, FONT_METRICS } from "./font_metrics.js";
const _FONT_SET = new Set(FONT_CHARS);
/** Web only: true if the text has a character the game font lacks (a
 *  name typed in another alphabet). Such text is measured and drawn by
 *  the platform as one run, in the device's font. */
export function foreign(text) {
    for (const ch of text)
        if (!_FONT_SET.has(ch))
            return true;
    return false;
}
let _measure_run = null;
/** The browser's measure for foreign text (none in Node: there it is
 *  measured as the Python game would, a "?" per unknown character). */
export function set_run_measure(f) {
    _measure_run = f;
    _widths.clear();
}
export function metrics(size) {
    const m = FONT_METRICS[size];
    if (!m)
        throw new Error(`font: no metrics for size ${size}`);
    return m;
}
/** Character -> its index in FONT_CHARS (a fixed table, built once:
 *  searching the string per letter was a real cost in the desktop
 *  build's interpreter). */
const _INDEX = new Map([...FONT_CHARS].map((ch, i) => [ch, i]));
const _UNKNOWN = _INDEX.get("?");
export function glyph(m, ch) {
    return m.glyphs[_INDEX.get(ch) ?? _UNKNOWN];
}
/** Widths already worked out, per size: text_width is a pure function
 *  of (text, size) (set_run_measure, called once at start-up, clears
 *  it), and the same texts are measured every frame. Live numbers make
 *  new texts all the time, so at most _WIDTHS_PER_SIZE are kept per size
 *  (oldest first out). */
const _WIDTHS_PER_SIZE = 512;
const _widths = new Map();
/** pygame Font.size(text)[0]. */
export function text_width(text, size) {
    let sized = _widths.get(size);
    if (!sized) {
        sized = new Map();
        _widths.set(size, sized);
    }
    let w = sized.get(text);
    if (w === undefined) {
        w = _text_width(text, size);
        if (sized.size >= _WIDTHS_PER_SIZE)
            sized.delete(sized.keys().next().value);
        sized.set(text, w);
    }
    return w;
}
function _text_width(text, size) {
    if (_measure_run && foreign(text))
        return _measure_run(text, size);
    const m = metrics(size);
    let x = 0;
    let lo = 0;
    let hi = 0;
    for (const ch of text) {
        const [minx, maxx, adv] = glyph(m, ch);
        lo = Math.min(lo, x + minx);
        hi = Math.max(hi, x + maxx);
        x += adv;
        hi = Math.max(hi, x);
    }
    return hi - lo;
}
/** Font height (pygame Font.get_height / size()[1]). */
export function text_height(size) {
    return metrics(size).height;
}
export function draw_text(t, text, x, y, size, color) {
    t.text(text, x, y, size, color);
    return text_width(text, size);
}
export function draw_text_right_aligned(t, text, right_x, y, size, color) {
    const x = right_x - text_width(text, size);
    t.text(text, x, y, size, color);
    return x;
}
export function draw_text_centered(t, text, cx, y, size, color) {
    t.text(text, cx - Math.floor(text_width(text, size) / 2), y, size, color);
}
/** The largest size, at most `size`, at which the text fits max_w
 *  (names in wide alphabets; Latin names always fit at full size). */
export function fit_size(text, size, max_w) {
    let s = size;
    while (s > 10 && text_width(text, s) > max_w)
        s--;
    return s;
}
/** draw_text_centered, shrunk to fit max_w and kept on the same middle. */
export function draw_text_fit(t, text, cx, y, size, color, max_w) {
    const s = fit_size(text, size, max_w);
    draw_text_centered(t, text, cx, y + Math.floor((text_height(size) - text_height(s)) / 2), s, color);
}
/** The text cut to max_w with ".." (other players' names in the score
 *  lists; a name of up to 16 Latin letters is never cut). */
export function clip_to_width(text, size, max_w) {
    if (text_width(text, size) <= max_w)
        return text;
    const chars = [...text];
    while (chars.length && text_width(chars.join("") + "..", size) > max_w)
        chars.pop();
    return chars.join("") + "..";
}
export function draw_number(t, n, x, y, size, color) {
    draw_text(t, String(n), x, y, size, color);
}
export function draw_letter(t, letter, x, y, size, color) {
    draw_text(t, letter, x, y, size, color);
}
export function text_block_size(lines, gaps) {
    if (!lines.length)
        return [0, 0];
    const width = Math.max(...lines.map(([text, size]) => text_width(text, size)));
    const height = gaps.reduce((a, b) => a + b, 0) + lines[lines.length - 1][1];
    return [width, height];
}
export function draw_text_block(t, lines, cx, anchor_y, gaps, anchor = "top") {
    if (gaps.length !== lines.length - 1) {
        throw new Error(`draw_text_block: ${lines.length} lines need ${lines.length - 1} gaps, got ${gaps.length}`);
    }
    const first_y = anchor === "bottom" ? anchor_y - gaps.reduce((a, b) => a + b, 0) : anchor_y;
    let y = first_y;
    lines.forEach(([text, size, color], i) => {
        draw_text_centered(t, text, cx, y, size, color);
        if (i < gaps.length)
            y += gaps[i];
    });
    return first_y;
}
