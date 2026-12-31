// Copyright (c) 2026 jpgrms. All rights reserved.
// main.py's drawing, in its order (CLAUDE.md §51): the menu screens over
// the animated backdrop, or the battlefield + sidebar + overlay.
import * as game from "../sim/game.js";
import * as emblem from "./emblem.js";
import * as entities from "./entities.js";
import * as hits from "./hits.js";
import * as level from "./level.js";
import * as menu_background from "./menu_background.js";
import * as overlays from "./overlays.js";
import * as screens from "./screens.js";
import * as sidebar from "./sidebar.js";
function in_menu_screens() {
    const s = game.g.state;
    return s === "NAME_ENTRY" || s === "START_SCREEN" || s === "REMAP";
}
/** main.py, once per frame after the rules: the backdrop animates
 *  behind the menu screens. */
export function step_backdrop(dt) {
    if (in_menu_screens()) {
        menu_background.build();
        menu_background.update(dt);
    }
}
export function render_frame(t, now, menu_index, remap_index) {
    hits.clear();
    const s = game.g.state;
    if (s === "NAME_ENTRY")
        return screens.render_name_entry_screen(t, now);
    if (s === "START_SCREEN")
        return screens.render_start_screen(t, now, menu_index);
    if (s === "REMAP")
        return screens.render_remap_screen(t, remap_index, now);
    // Python bakes the static background inside level.build()
    // (game._rebuild_level passes the element's plate badge).
    if (level.needs_rebuild())
        level.build_static_background(emblem.plate_badge(game.g.element));
    t.fill([10, 10, 12]);
    level.render(t);
    entities.render_pickups(t, now);
    entities.render_enemies(t);
    entities.render_player(t, now);
    entities.render_bullets(t);
    sidebar.render_sidebar(t, now);
    overlays.render_overlay(t, now, menu_index);
}
