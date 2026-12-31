// Copyright (c) 2026 jpgrms. All rights reserved.
// One PLAYING step, in the exact order battle_tank_masters/main.py runs
// the modules each frame.
import * as game_mod from "./game.js";
import * as player_mod from "./player.js";
import * as enemy_mod from "./enemy.js";
import * as bullet_mod from "./bullet.js";
import * as pickup_mod from "./pickup.js";
export function step_playing(dt, keys, now) {
    player_mod.update(dt, keys, now);
    game_mod.update_timers(dt);
    enemy_mod.update(dt, now);
    game_mod.check_wave_cleared();
    bullet_mod.update(dt, now);
    pickup_mod.update(dt, now);
    if (!player_mod.player.alive)
        game_mod.handle_player_death();
}
