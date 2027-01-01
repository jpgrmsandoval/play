// Copyright (c) 2026 jpgrms. All rights reserved.
// pygame.draw, ported line for line from pygame 2.6.1's src_c/draw.c
// (CLAUDE.md §51): rect (fill, outline, rounded), line, lines, filled
// circle, filled ellipse, polygon. Only the branches the game reaches
// are ported; the others throw. pygame.draw never blends: it writes the
// colour (with its alpha on a SRCALPHA surface). Checked pixel for
// pixel against real pygame by the parity harness (python-reference tag) (draw vectors).
import { hline, mapColor, setAt } from "./surface.js";
/** pygame.draw.rect(surface, color, rect, width=0, border_radius=0). */
export function rect(s, color, r, width = 0, radius = 0) {
    if (width < 0)
        return;
    const c = mapColor(s, color);
    let { x, y, w, h } = r;
    if (radius <= 0 || Math.abs(w) < 2 || Math.abs(h) < 2) {
        // SDL_IntersectRect with the clip rect (the whole surface)
        if (w <= 0 || h <= 0)
            return;
        const cx0 = Math.max(x, 0);
        const cy0 = Math.max(y, 0);
        const cx1 = Math.min(x + w, s.w);
        const cy1 = Math.min(y + h, s.h);
        const cw = cx1 - cx0;
        const ch = cy1 - cy0;
        if (cw <= 0 || ch <= 0)
            return;
        if (width > 0 && width * 2 < cw && width * 2 < ch) {
            drawRect(s, x, y, x + w - 1, y + h - 1, width, c);
        }
        else {
            for (let yy = cy0; yy < cy1; yy++)
                hline(s, cx0, yy, cx1 - 1, c);
        }
        return;
    }
    if (w < 0) {
        x += w;
        w = -w;
    }
    if (h < 0) {
        y += h;
        h = -h;
    }
    if (width > Math.trunc(w / 2) || width > Math.trunc(h / 2)) {
        width = Math.max(Math.trunc(w / 2), Math.trunc(h / 2));
    }
    drawRoundRect(s, x, y, x + w - 1, y + h - 1, radius, width, c);
}
/** pygame.draw.line(surface, color, start, end, width=1). */
export function line(s, color, a, b, width = 1) {
    if (width < 1)
        return;
    drawLineWidth(s, mapColor(s, color), a[0], a[1], b[0], b[1], width);
}
/** pygame.draw.lines(surface, color, closed, points, width=1). */
export function lines(s, color, closed, pts, width = 1) {
    if (pts.length < 2)
        throw new Error("lines: 2 or more points");
    if (width < 1)
        return;
    const c = mapColor(s, color);
    for (let i = 1; i < pts.length; i++) {
        drawLineWidth(s, c, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], width);
    }
    if (closed && pts.length > 2) {
        const l = pts[pts.length - 1];
        drawLineWidth(s, c, l[0], l[1], pts[0][0], pts[0][1], width);
    }
}
/** pygame.draw.circle(surface, color, center, radius) - filled only. */
export function circle(s, color, center, radius) {
    if (radius < 1)
        return;
    const [px, py] = center;
    if (px > s.w + radius || px < -radius || py > s.h + radius || py < -radius)
        return;
    const c = mapColor(s, color);
    let f = 1 - radius;
    let ddFx = 0;
    let ddFy = -2 * radius;
    let x = 0;
    let y = radius;
    while (x < y) {
        if (f >= 0) {
            y--;
            ddFy += 2;
            f += ddFy;
        }
        x++;
        ddFx += 2;
        f += ddFx + 1;
        if (f >= 0) {
            hline(s, px - x, py + y - 1, px + x - 1, c);
            hline(s, px - x, py - y, px + x - 1, c);
        }
        hline(s, px - y, py + x - 1, px + y - 1, c);
        hline(s, px - y, py - x, px + y - 1, c);
    }
}
/** pygame.draw.ellipse(surface, color, rect) - filled only. */
export function ellipse(s, color, r) {
    const c = mapColor(s, color);
    let x0 = r.x;
    let y0 = r.y;
    let width = r.w;
    let height = r.h;
    if (width === 1) {
        drawLine(s, x0, y0, x0, y0 + height - 1, c);
        return;
    }
    if (height === 1) {
        hline(s, x0, y0, x0 + width - 1, c);
        return;
    }
    x0 = x0 + Math.trunc(width / 2);
    y0 = y0 + Math.trunc(height / 2);
    const xOff = (width + 1) % 2;
    const yOff = (height + 1) % 2;
    width = Math.trunc(width / 2);
    height = Math.trunc(height / 2);
    let x = 0;
    let y = height;
    let d1 = height * height - width * width * height + 0.25 * width * width;
    let dx = 2 * height * height * x;
    let dy = 2 * width * width * y;
    while (dx < dy) {
        hline(s, x0 - x, y0 - y, x0 + x - xOff, c);
        hline(s, x0 - x, y0 + y - yOff, x0 + x - xOff, c);
        if (d1 < 0) {
            x++;
            dx = dx + 2 * height * height;
            d1 = d1 + dx + height * height;
        }
        else {
            x++;
            y--;
            dx = dx + 2 * height * height;
            dy = dy - 2 * width * width;
            d1 = d1 + dx - dy + height * height;
        }
    }
    let d2 = height * height * ((x + 0.5) * (x + 0.5)) + width * width * ((y - 1) * (y - 1)) - width * width * height * height;
    while (y >= 0) {
        hline(s, x0 - x, y0 - y, x0 + x - xOff, c);
        hline(s, x0 - x, y0 + y - yOff, x0 + x - xOff, c);
        if (d2 > 0) {
            y--;
            dy = dy - 2 * width * width;
            d2 = d2 + width * width - dy;
        }
        else {
            y--;
            x++;
            dx = dx + 2 * height * height;
            dy = dy - 2 * width * width;
            d2 = d2 + dx - dy + width * width;
        }
    }
}
/** pygame.draw.polygon(surface, color, points, width=0). */
export function polygon(s, color, pts, width = 0) {
    if (width) {
        lines(s, color, true, pts, width);
        return;
    }
    if (pts.length < 3)
        throw new Error("polygon: more than 2 points");
    fillPoly(s, pts.map((p) => p[0]), pts.map((p) => p[1]), mapColor(s, color));
}
// ---- draw.c internals ------------------------------------------------
function drawRect(s, x1, y1, x2, y2, width, c) {
    for (let i = 0; i < width; i++) {
        hline(s, x1, y1 + i, x2, c);
        hline(s, x1, y2 - i, x2, c);
    }
    for (let i = 0; i < y2 - y1 - 2 * width + 1; i++) {
        hline(s, x1, y1 + width + i, x1 + width - 1, c);
        hline(s, x2 - width + 1, y1 + width + i, x2, c);
    }
}
function drawRoundRect(s, x1, y1, x2, y2, radius, width, c) {
    // Per-corner radii default to -1 in pygame, i.e. `radius`.
    let tl = radius;
    let tr = radius;
    let bl = radius;
    let br = radius;
    const fr = Math.fround;
    if (tl + tr > x2 - x1 + 1 || bl + br > x2 - x1 + 1 || tl + bl > y2 - y1 + 1 || tr + br > y2 - y1 + 1) {
        // C float (32-bit) arithmetic
        const qTop = fr((x2 - x1 + 1) / fr(tl + tr));
        const qLeft = fr((y2 - y1 + 1) / fr(tl + bl));
        const qBottom = fr((x2 - x1 + 1) / fr(bl + br));
        const qRight = fr((y2 - y1 + 1) / fr(tr + br));
        const f = Math.min(Math.min(Math.min(qTop, qLeft), qBottom), qRight);
        tl = Math.trunc(fr(tl * f));
        tr = Math.trunc(fr(tr * f));
        bl = Math.trunc(fr(bl * f));
        br = Math.trunc(fr(br * f));
    }
    if (width === 0) {
        fillPoly(s, [x1, x1 + tl, x2 - tr, x2, x2, x2 - br, x1 + bl, x1], [y1 + tl, y1, y1, y1 + tr, y2 - br, y2, y2, y2 - bl], c);
        circleQuadrant(s, x2 - tr + 1, y1 + tr, tr, 0, c, 1, 0, 0, 0);
        circleQuadrant(s, x1 + tl, y1 + tl, tl, 0, c, 0, 1, 0, 0);
        circleQuadrant(s, x1 + bl, y2 - bl + 1, bl, 0, c, 0, 0, 1, 0);
        circleQuadrant(s, x2 - br + 1, y2 - br + 1, br, 0, c, 0, 0, 0, 1);
        return;
    }
    const half = Math.trunc(width / 2);
    const odd = width % 2;
    if (x2 - tr === x1 + tl) {
        for (let i = 0; i < width; i++)
            setAt(s, x1 + tl, y1 + i, c);
    }
    else {
        drawLineWidth(s, c, x1 + tl, y1 + half - 1 + odd, x2 - tr, y1 + half - 1 + odd, width);
    }
    if (y2 - bl === y1 + tl) {
        for (let i = 0; i < width; i++)
            setAt(s, x1 + i, y1 + tl, c);
    }
    else {
        drawLineWidth(s, c, x1 + half - 1 + odd, y1 + tl, x1 + half - 1 + odd, y2 - bl, width);
    }
    if (x2 - br === x1 + bl) {
        for (let i = 0; i < width; i++)
            setAt(s, x1 + bl, y2 - i, c);
    }
    else {
        drawLineWidth(s, c, x1 + bl, y2 - half, x2 - br, y2 - half, width);
    }
    if (y2 - br === y1 + tr) {
        for (let i = 0; i < width; i++)
            setAt(s, x2 - i, y1 + tr, c);
    }
    else {
        drawLineWidth(s, c, x2 - half, y1 + tr, x2 - half, y2 - br, width);
    }
    circleQuadrant(s, x2 - tr + 1, y1 + tr, tr, width, c, 1, 0, 0, 0);
    circleQuadrant(s, x1 + tl, y1 + tl, tl, width, c, 0, 1, 0, 0);
    circleQuadrant(s, x1 + bl, y2 - bl + 1, bl, width, c, 0, 0, 1, 0);
    circleQuadrant(s, x2 - br + 1, y2 - br + 1, br, width, c, 0, 0, 0, 1);
}
function circleQuadrant(s, x0, y0, radius, thickness, c, topRight, topLeft, bottomLeft, bottomRight) {
    let f = 1 - radius;
    let ddFx = 0;
    let ddFy = -2 * radius;
    let x = 0;
    let y = radius;
    let iy = radius - thickness;
    let iF = 1 - iy;
    let iddFx = 0;
    let iddFy = -2 * iy;
    if (radius === 1) {
        if (topRight > 0)
            setAt(s, x0, y0 - 1, c);
        if (topLeft > 0)
            setAt(s, x0 - 1, y0 - 1, c);
        if (bottomLeft > 0)
            setAt(s, x0 - 1, y0, c);
        if (bottomRight > 0)
            setAt(s, x0, y0, c);
        return;
    }
    if (thickness !== 0) {
        while (x < y) {
            if (f >= 0) {
                y--;
                ddFy += 2;
                f += ddFy;
            }
            if (iF >= 0) {
                iy--;
                iddFy += 2;
                iF += iddFy;
            }
            x++;
            ddFx += 2;
            f += ddFx + 1;
            iddFx += 2;
            iF += iddFx + 1;
            if (thickness > 1)
                thickness = y - iy;
            if (topRight > 0) {
                for (let i = 0; i < thickness; i++) {
                    const y1 = y - i;
                    if (y0 - y1 < y0 - x)
                        setAt(s, x0 + x - 1, y0 - y1, c);
                    if (x0 + y1 - 1 >= x0 + x - 1)
                        setAt(s, x0 + y1 - 1, y0 - x, c);
                }
            }
            if (topLeft > 0) {
                for (let i = 0; i < thickness; i++) {
                    const y1 = y - i;
                    if (y0 - y1 <= y0 - x)
                        setAt(s, x0 - x, y0 - y1, c);
                    if (x0 - y1 < x0 - x)
                        setAt(s, x0 - y1, y0 - x, c);
                }
            }
            if (bottomLeft > 0) {
                for (let i = 0; i < thickness; i++) {
                    const y1 = y - i;
                    if (x0 - y1 <= x0 - x)
                        setAt(s, x0 - y1, y0 + x - 1, c);
                    if (y0 + y1 - 1 > y0 + x - 1)
                        setAt(s, x0 - x, y0 + y1 - 1, c);
                }
            }
            if (bottomRight > 0) {
                for (let i = 0; i < thickness; i++) {
                    const y1 = y - i;
                    if (y0 + y1 - 1 >= y0 + x - 1)
                        setAt(s, x0 + x - 1, y0 + y1 - 1, c);
                    if (x0 + y1 - 1 > x0 + x - 1)
                        setAt(s, x0 + y1 - 1, y0 + x - 1, c);
                }
            }
        }
        return;
    }
    while (x < y) {
        if (f >= 0) {
            y--;
            ddFy += 2;
            f += ddFy;
        }
        x++;
        ddFx += 2;
        f += ddFx + 1;
        if (topRight > 0) {
            for (let y1 = y0 - x; y1 <= y0; y1++)
                setAt(s, x0 + y - 1, y1, c);
            for (let y1 = y0 - y; y1 <= y0; y1++)
                setAt(s, x0 + x - 1, y1, c);
        }
        if (topLeft > 0) {
            for (let y1 = y0 - x; y1 <= y0; y1++)
                setAt(s, x0 - y, y1, c);
            for (let y1 = y0 - y; y1 <= y0; y1++)
                setAt(s, x0 - x, y1, c);
        }
        if (bottomLeft > 0) {
            for (let y1 = y0; y1 < y0 + x; y1++)
                setAt(s, x0 - y, y1, c);
            for (let y1 = y0; y1 < y0 + y; y1++)
                setAt(s, x0 - x, y1, c);
        }
        if (bottomRight > 0) {
            for (let y1 = y0; y1 < y0 + x; y1++)
                setAt(s, x0 + y - 1, y1, c);
            for (let y1 = y0; y1 < y0 + y; y1++)
                setAt(s, x0 + x - 1, y1, c);
        }
    }
}
function fillPoly(s, px, py, c) {
    const n = px.length;
    let miny = py[0];
    let maxy = py[0];
    for (let i = 1; i < n; i++) {
        miny = Math.min(miny, py[i]);
        maxy = Math.max(maxy, py[i]);
    }
    if (miny === maxy) {
        let minx = px[0];
        let maxx = px[0];
        for (let i = 1; i < n; i++) {
            minx = Math.min(minx, px[i]);
            maxx = Math.max(maxx, px[i]);
        }
        hline(s, minx, miny, maxx, c);
        return;
    }
    const xs = new Int32Array(n);
    for (let y = miny; y <= maxy; y++) {
        let k = 0;
        for (let i = 0; i < n; i++) {
            const ip = i ? i - 1 : n - 1;
            let y1 = py[ip];
            let y2 = py[i];
            let x1;
            let x2;
            if (y1 < y2) {
                x1 = px[ip];
                x2 = px[i];
            }
            else if (y1 > y2) {
                y2 = py[ip];
                y1 = py[i];
                x2 = px[ip];
                x1 = px[i];
            }
            else {
                continue;
            }
            if ((y >= y1 && y < y2) || (y === maxy && y2 === maxy)) {
                xs[k++] = Math.trunc(((y - y1) * (x2 - x1)) / (y2 - y1) + x1);
            }
        }
        const sorted = xs.subarray(0, k).sort();
        for (let i = 0; i + 1 < k; i += 2)
            hline(s, sorted[i], y, sorted[i + 1], c);
    }
    for (let i = 0; i < n; i++) {
        const ip = i ? i - 1 : n - 1;
        const y = py[i];
        if (miny < y && py[ip] === y && y < maxy)
            hline(s, px[i], y, px[ip], c);
    }
}
function sign(v, dflt) {
    return v > 0 ? 1 : v < 0 ? -1 : dflt;
}
function insideClip(s, x, y) {
    return x >= 0 && x < s.w && y >= 0 && y < s.h;
}
/** Liang-Barsky clip to the surface; null when nothing is left. */
function clipLine(s, x1, y1, x2, y2) {
    const p1 = x1 - x2;
    const p2 = -p1;
    const p3 = y1 - y2;
    const p4 = -p3;
    const q1 = x1;
    const q2 = s.w - x1;
    const q3 = y1;
    const q4 = s.h - y1;
    let nmax = 0;
    let pmin = 1;
    if ((p1 === 0 && q1 < 0) || (p2 === 0 && q2 < 0) || (p3 === 0 && q3 < 0) || (p4 === 0 && q4 < 0))
        return null;
    if (p1) {
        const r1 = q1 / p1;
        const r2 = q2 / p2;
        if (p1 < 0) {
            if (r1 > nmax)
                nmax = r1;
            if (r2 < pmin)
                pmin = r2;
        }
        else {
            if (r2 > nmax)
                nmax = r2;
            if (r1 < pmin)
                pmin = r1;
        }
    }
    if (p3) {
        const r1 = q3 / p3;
        const r2 = q4 / p4;
        if (p3 < 0) {
            if (r1 > nmax)
                nmax = r1;
            if (r2 < pmin)
                pmin = r2;
        }
        else {
            if (r2 > nmax)
                nmax = r2;
            if (r1 < pmin)
                pmin = r1;
        }
    }
    if (nmax > pmin)
        return null;
    const rnd = (v) => Math.trunc(v < 0 ? v - 0.5 : v + 0.5);
    return [x1 + rnd(p2 * nmax), y1 + rnd(p4 * nmax), x1 + rnd(p2 * pmin), y1 + rnd(p4 * pmin)];
}
function drawLine(s, x1, y1, x2, y2, c) {
    if (x1 === x2 && y1 === y2) {
        setAt(s, x1, y1, c);
        return;
    }
    if (y1 === y2) {
        const d = x1 < x2 ? 1 : -1;
        for (let i = 0; i <= Math.abs(x1 - x2); i++)
            setAt(s, x1 + d * i, y1, c);
        return;
    }
    if (x1 === x2) {
        const d = y1 < y2 ? 1 : -1;
        for (let i = 0; i <= Math.abs(y1 - y2); i++)
            setAt(s, x1, y1 + d * i, c);
        return;
    }
    const dx = Math.abs(x2 - x1);
    const sx = x1 < x2 ? 1 : -1;
    const dy = Math.abs(y2 - y1);
    const sy = y1 < y2 ? 1 : -1;
    let err = Math.trunc((dx > dy ? dx : -dy) / 2);
    while (x1 !== x2 || y1 !== y2) {
        setAt(s, x1, y1, c);
        const e2 = err;
        if (e2 > -dx) {
            err -= dy;
            x1 += sx;
        }
        if (e2 < dy) {
            err += dx;
            y1 += sy;
        }
    }
    setAt(s, x2, y2, c);
}
function drawLineWidth(s, c, x1, y1, x2, y2, width) {
    const endX = x2;
    const endY = y2;
    const xinc = Math.abs(x1 - x2) <= Math.abs(y1 - y2);
    const dx = Math.abs(x2 - x1);
    const sx = x1 < x2 ? 1 : -1;
    const dy = Math.abs(y2 - y1);
    const sy = y1 < y2 ? 1 : -1;
    let err = Math.trunc((dx > dy ? dx : -dy) / 2);
    const clipped = clipLine(s, x1, y1, x2, y2);
    if (!clipped)
        return;
    [x1, y1, x2, y2] = clipped;
    if (width === 1) {
        drawLine(s, x1, y1, x2, y2, c);
        return;
    }
    let lt;
    let rb;
    if (xinc) {
        lt = x1 - Math.trunc((width - 1) / 2);
        rb = x1 + Math.trunc(width / 2);
    }
    else {
        lt = y1 - Math.trunc((width - 1) / 2);
        rb = y1 + Math.trunc(width / 2);
    }
    while (sign(x1 - x2, sx) !== sx || sign(y1 - y2, sy) !== sy) {
        if (xinc)
            hline(s, lt, y1, rb, c);
        else
            for (let y = lt; y <= rb; y++)
                setAt(s, x1, y, c);
        const e2 = err;
        if (e2 > -dx) {
            err -= dy;
            x1 += sx;
            if (xinc) {
                lt += sx;
                rb += sx;
            }
        }
        if (e2 < dy) {
            err += dx;
            y1 += sy;
            if (!xinc) {
                lt += sy;
                rb += sy;
            }
        }
    }
    if (xinc) {
        while (y1 !== endY && (insideClip(s, lt, y1) || insideClip(s, rb, y1))) {
            hline(s, lt, y1, rb, c);
            const e2 = err;
            if (e2 > -dx) {
                err -= dy;
                x1 += sx;
                lt += sx;
                rb += sx;
            }
            if (e2 < dy) {
                err += dx;
                y1 += sy;
            }
        }
        hline(s, lt, y1, rb, c);
    }
    else {
        while (x1 !== endX && (insideClip(s, x1, lt) || insideClip(s, x1, rb))) {
            for (let y = lt; y <= rb; y++)
                setAt(s, x1, y, c);
            const e2 = err;
            if (e2 > -dx) {
                err -= dy;
                x1 += sx;
            }
            if (e2 < dy) {
                err += dx;
                y1 += sy;
                lt += sy;
                rb += sy;
            }
        }
        for (let y = lt; y <= rb; y++)
            setAt(s, x1, y, c);
    }
}
