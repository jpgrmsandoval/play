// Copyright (c) 2026 jpgrms. All rights reserved.
// rendering/sprite.py: the shared tank picture, drawn once per
// (direction, colours, barrel, flare) and cached (CLAUDE.md §30, §51).
import { TANK_SIZE } from "../sim/config.js";
import * as draw from "./draw.js";
import { Surface, blit } from "./surface.js";
export function _lighten(c, amt) {
    return [0, 1, 2].map((i) => Math.min(255, Math.trunc(c[i] + (255 - c[i]) * amt)));
}
export function _darken(c, amt) {
    return [0, 1, 2].map((i) => Math.max(0, Math.trunc(c[i] * (1 - amt))));
}
export function _mix(c1, c2, t) {
    return [0, 1, 2].map((i) => Math.trunc(c1[i] * (1 - t) + c2[i] * t));
}
function _tint_turret(base, body) {
    return _darken(_mix(base, body, 0.42), 0.05);
}
const _TRACK_COLOR = [35, 32, 28];
const _TICK_COLOR = [95, 85, 65];
const _HUB_COLOR = [58, 50, 42];
const _OUTLINE_COLOR = [48, 44, 40];
const _HALO_COLOR = [210, 198, 172];
export const _TANK_PAD = 6;
const _sprite_cache = new Map();
export function draw_tank(t, r, direction, body, turret, barrel_width = 4, muzzle_flare_width = 0) {
    t.blit(tank_image(direction, body, turret, barrel_width, muzzle_flare_width), r.x - _TANK_PAD, r.y - _TANK_PAD);
}
const _DIR_INDEX = { UP: 0, DOWN: 1, LEFT: 2, RIGHT: 3 };
const _rgb = (c) => ((c[0] ?? 0) << 16) | ((c[1] ?? 0) << 8) | (c[2] ?? 0);
export function tank_image(direction, body, turret, barrel_width = 4, muzzle_flare_width = 0) {
    // keyed by numbers, not a built string: looked up for every tank every
    // frame (colours are RGB - no tank colour has an alpha)
    const outer = (_DIR_INDEX[direction] * 64 + barrel_width) * 64 + muzzle_flare_width;
    let byColor = _sprite_cache.get(outer);
    if (!byColor) {
        byColor = new Map();
        _sprite_cache.set(outer, byColor);
    }
    const inner = _rgb(body) * 0x1000000 + _rgb(turret);
    let img = byColor.get(inner);
    if (!img) {
        img = _render_tank_image(direction, body, turret, barrel_width, muzzle_flare_width);
        byColor.set(inner, img);
    }
    return img;
}
function _render_tank_image(direction, body, turret_in, barrel_width, muzzle_flare_width) {
    const ts = TANK_SIZE;
    const s = new Surface(ts + _TANK_PAD * 2, ts + _TANK_PAD * 2, true);
    const rx = _TANK_PAD;
    const ry = _TANK_PAD;
    const right = rx + ts;
    const bottom = ry + ts;
    const cx = rx + Math.floor(ts / 2);
    const cy = ry + Math.floor(ts / 2);
    const edge = 2;
    const halo_pad = 2;
    draw.rect(s, _HALO_COLOR, { x: rx - halo_pad, y: ry - halo_pad, w: ts + halo_pad * 2, h: ts + halo_pad * 2 }, 0, 3);
    const shadow_w = Math.trunc(ts * 0.95);
    const shadow_h = Math.trunc(ts * 0.38);
    const shadow = new Surface(shadow_w, shadow_h, true);
    draw.ellipse(shadow, [0, 0, 0, 150], { x: 0, y: 0, w: shadow_w, h: shadow_h });
    blit(s, shadow, cx - Math.floor(shadow_w / 2) + 1, bottom - Math.floor(shadow_h / 2) + 1);
    const R = (x, y, w, h) => ({ x, y, w, h });
    draw.rect(s, body, R(rx, ry, ts, ts));
    const light_edge = _lighten(body, 0.35);
    const dark_edge = _darken(body, 0.35);
    draw.rect(s, light_edge, R(rx, ry, ts, edge));
    draw.rect(s, light_edge, R(rx, ry, edge, ts));
    draw.rect(s, dark_edge, R(rx, bottom - edge, ts, edge));
    draw.rect(s, dark_edge, R(right - edge, ry, edge, ts));
    const plate = _lighten(body, 0.7);
    const tab = 3;
    const inset = Math.trunc(ts * 0.22);
    if (direction === "UP") {
        draw.rect(s, plate, R(rx + inset, ry, tab, tab));
        draw.rect(s, plate, R(right - inset - tab, ry, tab, tab));
    }
    else if (direction === "DOWN") {
        draw.rect(s, plate, R(rx + inset, bottom - tab, tab, tab));
        draw.rect(s, plate, R(right - inset - tab, bottom - tab, tab, tab));
    }
    else if (direction === "LEFT") {
        draw.rect(s, plate, R(rx, ry + inset, tab, tab));
        draw.rect(s, plate, R(rx, bottom - inset - tab, tab, tab));
    }
    else {
        draw.rect(s, plate, R(right - tab, ry + inset, tab, tab));
        draw.rect(s, plate, R(right - tab, bottom - inset - tab, tab, tab));
    }
    const vertical = direction === "UP" || direction === "DOWN";
    const tracks = vertical
        ? [R(rx - 2, ry, 3, ts), R(rx + ts - 1, ry, 3, ts)]
        : [R(rx, ry - 2, ts, 3), R(rx, ry + ts - 1, ts, 3)];
    for (const tr of tracks)
        draw.rect(s, _TRACK_COLOR, tr);
    const n_ticks = 5;
    for (const tr of tracks) {
        for (let i = 0; i < n_ticks; i++) {
            const off = Math.trunc(((i + 0.5) * ts) / n_ticks) - Math.floor(edge / 2);
            if (vertical)
                draw.rect(s, _TICK_COLOR, R(tr.x, tr.y + off, tr.w, edge));
            else
                draw.rect(s, _TICK_COLOR, R(tr.x + off, tr.y, edge, tr.h));
        }
    }
    const turret = _tint_turret(turret_in, body);
    const hub = barrel_width + 3;
    const hub_rect = R(cx - Math.floor(hub / 2), cy - Math.floor(hub / 2), hub, hub);
    draw.rect(s, _HUB_COLOR, hub_rect, 0, 1);
    draw.rect(s, turret, hub_rect, 1, 1);
    const half = Math.floor(ts / 2) + 6;
    const half_bw = Math.floor(barrel_width / 2);
    const barrel = direction === "UP" ? R(cx - half_bw, ry - 6, barrel_width, half)
        : direction === "DOWN" ? R(cx - half_bw, cy, barrel_width, half)
            : direction === "LEFT" ? R(rx - 6, cy - half_bw, half, barrel_width)
                : R(cx, cy - half_bw, half, barrel_width);
    draw.rect(s, turret, barrel);
    if (muzzle_flare_width > 0) {
        const fl = 5;
        const hf = Math.floor(muzzle_flare_width / 2);
        const flare = direction === "UP" ? R(cx - hf, barrel.y, muzzle_flare_width, fl)
            : direction === "DOWN" ? R(cx - hf, barrel.y + barrel.h - fl, muzzle_flare_width, fl)
                : direction === "LEFT" ? R(barrel.x, cy - hf, fl, muzzle_flare_width)
                    : R(barrel.x + barrel.w - fl, cy - hf, fl, muzzle_flare_width);
        draw.rect(s, turret, flare);
    }
    const ow = edge + 1;
    if (vertical) {
        draw.rect(s, _OUTLINE_COLOR, R(rx, ry, ts, ow));
        draw.rect(s, _OUTLINE_COLOR, R(rx, bottom - ow, ts, ow));
    }
    else {
        draw.rect(s, _OUTLINE_COLOR, R(rx, ry, ow, ts));
        draw.rect(s, _OUTLINE_COLOR, R(right - ow, ry, ow, ts));
    }
    return s;
}
