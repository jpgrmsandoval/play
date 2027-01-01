// Copyright (c) 2026 jpgrms. All rights reserved.
// The browser's Target (CLAUDE.md §51, stage 1 step 3c): a frame put
// together on an opaque 796x576 canvas, scaled up by CSS.
// - Cached pictures (software Surfaces, exact pygame pixels) become a
//   canvas once each (putImageData) and are drawn with drawImage.
// - Plain filled rects are fillRect. Outlines, rounded rects, polygons
//   and lines are drawn once as small exact pictures (render/raster.ts).
// - Text: each run (string, size, colour) is drawn once into its own
//   small canvas - glyphs from the device's font, each placed at the
//   Python game's pen positions (font_metrics.ts) - then drawImage'd.
// - Small pictures are drawn from one big sheet (Atlas): in WebKit,
//   drawing many different small canvases is slow (measured in the Tauri
//   build: 17 small pictures took 2.0 of 3.0 ms a frame), drawing parts
//   of one big canvas is not. Chrome: same speed either way.
// Translucent pixels may differ by about 1 level from pygame (the canvas
// premultiplies alpha); everything opaque is exact.
import * as config from "../sim/config.js";
import { foreign, glyph, metrics, set_run_measure } from "../render/font.js";
import * as raster from "../render/raster.js";
import { fillBox } from "../render/surface.js";
/** pygame asks for "couriernew,monospace" bold; these are Courier New
 *  or a font with the same glyph widths, else the device's monospace. */
export const FONT_FAMILY = '"Courier New", "Liberation Mono", Cousine, monospace';
function newCanvas(w, h) {
    if (typeof OffscreenCanvas !== "undefined")
        return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
}
function context(c) {
    const ctx = c.getContext("2d");
    if (!ctx)
        throw new Error("canvas: no 2d context");
    return ctx;
}
/** At most this many text runs per (size, colour) are kept; the oldest
 *  goes first. Live numbers (score, timers) make new runs all the time. */
const RUNS_PER_STYLE = 128;
const _measureCtx = context(newCanvas(1, 1));
const _measured = new Map();
/** Width of a foreign run (font.set_run_measure), kept for the names
 *  drawn every frame. */
function measureRun(text, size) {
    const key = `${size}|${text}`;
    let w = _measured.get(key);
    if (w === undefined) {
        _measureCtx.font = `bold ${size}px ${FONT_FAMILY}`;
        w = Math.ceil(_measureCtx.measureText(text).width);
        if (_measured.size >= 512)
            _measured.delete(_measured.keys().next().value);
        _measured.set(key, w);
    }
    return w;
}
/** Pictures smaller than this area go on the sheet; the few big ones
 *  (backgrounds, sidebar, overlay cards) keep their own canvas - they
 *  were cheap to draw as they are. */
const ATLAS_MAX_AREA = 257 * 256;
const ATLAS_SIZE = 2048;
/** One big sheet holding copies of the small pictures, placed in rows
 *  as they are first drawn. When it is full it is cleared and refilled
 *  as pictures are drawn again (the pictures themselves are kept), so
 *  text runs that come and go (live numbers) never fill it for good. */
class Atlas {
    canvas = newCanvas(ATLAS_SIZE, ATLAS_SIZE);
    ctx = context(this.canvas);
    slots = new WeakMap();
    gen = 0;
    x = 0;
    y = 0;
    rowH = 0;
    /** Draw src (small) at (dx, dy) on ctx, from the sheet. */
    draw(ctx, src, dx, dy) {
        const w = src.width;
        const h = src.height;
        let s = this.slots.get(src);
        if (!s || s.gen !== this.gen) {
            if (this.x + w > ATLAS_SIZE) {
                this.x = 0;
                this.y += this.rowH + 1;
                this.rowH = 0;
            }
            if (this.y + h > ATLAS_SIZE) {
                this.ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
                this.gen++;
                this.x = this.y = this.rowH = 0;
            }
            s = { gen: this.gen, x: this.x, y: this.y };
            this.ctx.drawImage(src, s.x, s.y);
            this.slots.set(src, s);
            this.x += w + 1;
            this.rowH = Math.max(this.rowH, h);
        }
        ctx.drawImage(this.canvas, s.x, s.y, w, h, dx, dy, w, h);
    }
}
export class CanvasTarget {
    ctx;
    /** false: text is skipped (the pixel check against Python's frames,
     *  which are recorded without text). */
    drawText = true;
    images = new WeakMap();
    styles = new Map();
    runs = new Map();
    fillStyle = -1;
    atlas = new Atlas();
    constructor(canvas) {
        canvas.width = config.WINDOW_W;
        canvas.height = config.WINDOW_H;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx)
            throw new Error("canvas: no 2d context");
        ctx.imageSmoothingEnabled = false;
        this.ctx = ctx;
        set_run_measure(measureRun);
    }
    image(img) {
        let c = this.images.get(img);
        if (!c) {
            const px = new Uint8ClampedArray(img.px);
            if (!img.srcAlpha)
                for (let i = 3; i < px.length; i += 4)
                    px[i] = 255;
            c = newCanvas(img.w, img.h);
            context(c).putImageData(new ImageData(px, img.w, img.h), 0, 0);
            this.images.set(img, c);
        }
        return c;
    }
    /** Copy a cached picture to the screen: small ones from the sheet. */
    put(c, x, y) {
        if (c.width * c.height < ATLAS_MAX_AREA)
            this.atlas.draw(this.ctx, c, x, y);
        else
            this.ctx.drawImage(c, x, y);
    }
    color(c) {
        const key = ((c[0] ?? 0) << 16) | ((c[1] ?? 0) << 8) | (c[2] ?? 0);
        if (key === this.fillStyle)
            return;
        let s = this.styles.get(key);
        if (s === undefined) {
            s = `rgb(${c[0] ?? 0},${c[1] ?? 0},${c[2] ?? 0})`;
            this.styles.set(key, s);
        }
        this.ctx.fillStyle = s;
        this.fillStyle = key;
    }
    fill(color, r = null) {
        const b = fillBox(config.WINDOW_W, config.WINDOW_H, r);
        if (!b)
            return;
        this.color(color);
        this.ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    }
    blit(img, x, y, area = null) {
        if (area)
            throw new Error("CanvasTarget.blit: area is not used on the screen");
        const ctx = this.ctx;
        if (img.alpha !== null && img.alpha !== 255) {
            ctx.globalAlpha = img.alpha / 255;
            this.put(this.image(img), x, y);
            ctx.globalAlpha = 1;
        }
        else {
            this.put(this.image(img), x, y);
        }
    }
    shape(s) {
        if (s)
            this.put(this.image(s.img), s.x, s.y);
    }
    rect(color, r, width = 0, radius = 0) {
        if (width === 0 && radius === 0) {
            // pygame.draw.rect, filled: the rect cut to the screen
            const x0 = Math.max(r.x, 0);
            const y0 = Math.max(r.y, 0);
            const x1 = Math.min(r.x + r.w, config.WINDOW_W);
            const y1 = Math.min(r.y + r.h, config.WINDOW_H);
            if (x1 <= x0 || y1 <= y0)
                return;
            this.color(color);
            this.ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
            return;
        }
        this.shape(raster.rect(config.WINDOW_W, config.WINDOW_H, color, r, width, radius));
    }
    line(color, a, b, width = 1) {
        this.shape(raster.line(config.WINDOW_W, config.WINDOW_H, color, a, b, width));
    }
    polygon(color, pts) {
        this.shape(raster.polygon(config.WINDOW_W, config.WINDOW_H, color, pts));
    }
    text(text, x, y, size, color) {
        if (!this.drawText || text === "")
            return;
        const style = size * 0x1000000 + (((color[0] ?? 0) << 16) | ((color[1] ?? 0) << 8) | (color[2] ?? 0));
        let runs = this.runs.get(style);
        if (!runs) {
            runs = new Map();
            this.runs.set(style, runs);
        }
        let c = runs.get(text);
        if (!c) {
            c = this.textRun(text, size, color);
            if (runs.size >= RUNS_PER_STYLE)
                runs.delete(runs.keys().next().value);
            runs.set(text, c);
        }
        this.put(c, x, y - (c.padY ?? 0));
    }
    /** The run as pygame's Font.render lays it out: the image's left edge
     *  is the leftmost glyph edge (or the pen start), the baseline at the
     *  font's ascent, each glyph at its own pen position. */
    textRun(text, size, color) {
        const m = metrics(size);
        if (foreign(text)) {
            // another alphabet: one run in the device's font (so joined and
            // combined letters shape properly), with room above and below
            const pad = Math.ceil(size / 4);
            const c = newCanvas(Math.max(measureRun(text, size), 1), m.height + pad * 2);
            const ctx = context(c);
            ctx.font = `bold ${size}px ${FONT_FAMILY}`;
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = `rgb(${color[0] ?? 0},${color[1] ?? 0},${color[2] ?? 0})`;
            ctx.fillText(text, 0, m.ascent + pad);
            return Object.assign(c, { padY: pad });
        }
        let pen = 0;
        let lo = 0;
        let hi = 0;
        for (const ch of text) {
            const [minx, maxx, adv] = glyph(m, ch);
            lo = Math.min(lo, pen + minx);
            hi = Math.max(hi, pen + maxx);
            pen += adv;
            hi = Math.max(hi, pen);
        }
        const c = newCanvas(Math.max(hi - lo, 1), m.height);
        const ctx = context(c);
        ctx.font = `bold ${size}px ${FONT_FAMILY}`;
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = `rgb(${color[0] ?? 0},${color[1] ?? 0},${color[2] ?? 0})`;
        pen = -lo;
        for (const ch of text) {
            ctx.fillText(ch, pen, m.ascent);
            pen += glyph(m, ch)[2];
        }
        return c;
    }
}
