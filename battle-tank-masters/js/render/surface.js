// Copyright (c) 2026 jpgrms. All rights reserved.
// A software pygame.Surface (CLAUDE.md §51, stage 1 step 3): RGBA bytes
// plus the two pygame flags the game uses - SRCALPHA (per-pixel alpha)
// and set_alpha() (whole-surface alpha). Every blend below was matched
// against real pygame 2.6.1 over millions of random pixels; combinations
// the game never uses (and so were never checked) throw instead of
// guessing. Checked frame for frame by the parity harness (python-reference tag) (draw vectors).
//
// Images are built once with these and cached (sprites, tiles, badges,
// cards, overlays), as the Python game does (§30); the browser then
// draws the cached images with the canvas.
/** A pixel word with only the alpha byte set (either byte order). */
const _OPAQUE = new Uint32Array(new Uint8Array([0, 0, 0, 255]).buffer)[0];
const _c32 = new Uint32Array(1);
const _c8 = new Uint8ClampedArray(_c32.buffer);
export class Surface {
    w;
    h;
    /** pygame.SRCALPHA: the alpha byte is real. Without it every pixel's
     *  alpha byte is 255 and drawing ignores a colour's alpha. */
    srcAlpha;
    px;
    /** The same pixels as one 32-bit word each (byte order as px). */
    words;
    /** set_alpha(); null = never set. */
    alpha = null;
    constructor(w, h, srcAlpha = false) {
        this.w = w;
        this.h = h;
        this.srcAlpha = srcAlpha;
        this.px = new Uint8ClampedArray(w * h * 4);
        this.words = new Uint32Array(this.px.buffer);
        if (!srcAlpha)
            this.words.fill(_OPAQUE); // alpha bytes 255
    }
}
/** The four bytes a colour writes into `s` (pygame's map_rgb). */
export function mapColor(s, c) {
    return [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, s.srcAlpha ? (c[3] ?? 255) : 255];
}
/** One pixel, clipped to the surface (pygame draw.c set_at). */
export function setAt(s, x, y, c) {
    if (x < 0 || x >= s.w || y < 0 || y >= s.h)
        return;
    const i = (y * s.w + x) * 4;
    const p = s.px;
    p[i] = c[0];
    p[i + 1] = c[1];
    p[i + 2] = c[2];
    p[i + 3] = c[3];
}
/** Horizontal run x1..x2 (either order) on row y, clipped
 *  (pygame draw.c drawhorzlineclip). */
export function hline(s, x1, y, x2, c) {
    if (y < 0 || y >= s.h)
        return;
    if (x2 < x1) {
        const t = x1;
        x1 = x2;
        x2 = t;
    }
    if (x1 < 0)
        x1 = 0;
    if (x2 > s.w - 1)
        x2 = s.w - 1;
    if (x2 < 0 || x1 >= s.w)
        return;
    // one native fill of whole pixels; the clamped scratch turns the
    // colour into bytes exactly as writing it into s.px would
    _c8[0] = c[0];
    _c8[1] = c[1];
    _c8[2] = c[2];
    _c8[3] = c[3];
    s.words.fill(_c32[0], y * s.w + x1, y * s.w + x2 + 1);
}
export const BLEND_RGB_MULT = 1;
export const BLEND_RGBA_MULT = 2;
/** Surface.fill(color, rect, special_flags). The rect is clipped to the
 *  surface; null = the whole surface. MULT flags: x = (x*c + 255) >> 8. */
/** The area pygame's Surface.fill covers, as [x0, y0, x1, y1], or null.
 *  pygame's own clip (surface.c surf_fill): a negative x/y moves to 0
 *  WITHOUT shrinking the width/height. */
export function fillBox(sw, sh, rect) {
    if (!rect)
        return [0, 0, sw, sh];
    const { x, y, w, h } = rect;
    if (w < 0 || h < 0 || x > sw || y > sh || x + w <= 0 || y + h <= 0)
        return null;
    const x0 = Math.max(x, 0);
    const y0 = Math.max(y, 0);
    const x1 = Math.min(x0 + w, sw);
    const y1 = Math.min(y0 + h, sh);
    return x1 <= x0 || y1 <= y0 ? null : [x0, y0, x1, y1];
}
export function fill(s, color, rect = null, flags = 0) {
    const box = fillBox(s.w, s.h, rect);
    if (!box)
        return;
    const [x0, y0, x1, y1] = box;
    const p = s.px;
    if (flags === 0) {
        const c = mapColor(s, color);
        for (let y = y0; y < y1; y++)
            hline(s, x0, y, x1 - 1, c);
        return;
    }
    const r = color[0] ?? 0;
    const g = color[1] ?? 0;
    const b = color[2] ?? 0;
    const a = color[3] ?? 255;
    const withAlpha = flags === BLEND_RGBA_MULT && s.srcAlpha;
    for (let y = y0; y < y1; y++) {
        for (let i = (y * s.w + x0) * 4, end = (y * s.w + x1) * 4; i < end; i += 4) {
            p[i] = (p[i] * r + 255) >> 8;
            p[i + 1] = (p[i + 1] * g + 255) >> 8;
            p[i + 2] = (p[i + 2] * b + 255) >> 8;
            if (withAlpha)
                p[i + 3] = (p[i + 3] * a + 255) >> 8;
        }
    }
}
/** dst.blit(src, (x, y), area): area is a rect of `src` (null = all of
 *  it). Clipping follows SDL: cutting the source rect moves the
 *  destination by the same amount. */
export function blit(dst, src, x, y, area = null) {
    let sx = 0;
    let sy = 0;
    let w = src.w;
    let h = src.h;
    if (area) {
        sx = area.x;
        sy = area.y;
        w = area.w;
        h = area.h;
        if (sx < 0) {
            w += sx;
            x -= sx;
            sx = 0;
        }
        if (sy < 0) {
            h += sy;
            y -= sy;
            sy = 0;
        }
        w = Math.min(w, src.w - sx);
        h = Math.min(h, src.h - sy);
    }
    if (x < 0) {
        sx -= x;
        w += x;
        x = 0;
    }
    if (y < 0) {
        sy -= y;
        h += y;
        y = 0;
    }
    w = Math.min(w, dst.w - x);
    h = Math.min(h, dst.h - y);
    if (w <= 0 || h <= 0)
        return;
    const sp = src.px;
    const dp = dst.px;
    const m = src.alpha;
    if (src.srcAlpha) {
        if (m !== null && !dst.srcAlpha)
            throw new Error("blit: set_alpha SRCALPHA onto opaque is not ported");
        for (let row = 0; row < h; row++) {
            let si = ((sy + row) * src.w + sx) * 4;
            let di = ((y + row) * dst.w + x) * 4;
            for (let col = 0; col < w; col++, si += 4, di += 4) {
                const sa = m === null ? sp[si + 3] : ((sp[si + 3] * m) / 255) | 0;
                const da = dp[di + 3];
                if (dst.srcAlpha && da === 0) {
                    dp[di] = sp[si];
                    dp[di + 1] = sp[si + 1];
                    dp[di + 2] = sp[si + 2];
                    dp[di + 3] = sa;
                    continue;
                }
                // pygame's ALPHA_BLEND: d + (((s - d) * a + s) >> 8)
                for (let k = 0; k < 3; k++) {
                    const s = sp[si + k];
                    const d = dp[di + k];
                    dp[di + k] = d + (((s - d) * sa + s) >> 8);
                }
                if (dst.srcAlpha)
                    dp[di + 3] = sa + da - (((sa * da) / 255) | 0);
            }
        }
        return;
    }
    if (m !== null && m !== 255) {
        // (set_alpha(255) on an opaque surface is a plain copy in SDL)
        if (dst.srcAlpha)
            throw new Error("blit: set_alpha opaque onto SRCALPHA is not ported");
        // SDL's surface-alpha blend: d + (((s - d) * a) >> 8)
        for (let row = 0; row < h; row++) {
            let si = ((sy + row) * src.w + sx) * 4;
            let di = ((y + row) * dst.w + x) * 4;
            for (let col = 0; col < w; col++, si += 4, di += 4) {
                for (let k = 0; k < 3; k++) {
                    const d = dp[di + k];
                    dp[di + k] = d + (((sp[si + k] - d) * m) >> 8);
                }
            }
        }
        return;
    }
    // Opaque copy (alpha byte of an opaque source is always 255).
    for (let row = 0; row < h; row++) {
        const si = ((sy + row) * src.w + sx) * 4;
        dp.set(sp.subarray(si, si + w * 4), ((y + row) * dst.w + x) * 4);
    }
}
/** pygame.transform.grayscale: int(0.299 R + 0.587 G + 0.114 B) in
 *  doubles, alpha kept; same flags as the input. */
export function grayscale(s) {
    const out = new Surface(s.w, s.h, s.srcAlpha);
    const p = s.px;
    const o = out.px;
    for (let i = 0; i < p.length; i += 4) {
        const v = Math.trunc(p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114);
        o[i] = v;
        o[i + 1] = v;
        o[i + 2] = v;
        o[i + 3] = p[i + 3];
    }
    return out;
}
/** surface.subsurface(rect).convert(): an opaque copy of a region
 *  (colour bytes kept, alpha dropped). */
export function cropOpaque(s, x, y, w, h) {
    const out = new Surface(w, h, false);
    for (let row = 0; row < h; row++) {
        for (let col = 0; col < w; col++) {
            const si = ((y + row) * s.w + x + col) * 4;
            const di = (row * w + col) * 4;
            out.px[di] = s.px[si];
            out.px[di + 1] = s.px[si + 1];
            out.px[di + 2] = s.px[si + 2];
        }
    }
    return out;
}
