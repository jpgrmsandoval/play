// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/config.py: every tunable constant the game
// rules read. Keep the values identical to the Python file (CLAUDE.md §51).
// The TypeScript game's own version (its line starts at v5.0.0, §51);
// shown on screen like the Python game's config.VERSION.
export const VERSION = "6.0.0";
export const TILE = 24;
export const COLS = 24;
export const ROWS = 24;
export const PLAY_W = TILE * COLS;
export const PLAY_H = TILE * ROWS;
export const SIDEBAR_W = 220;
export const WINDOW_W = PLAY_W + SIDEBAR_W;
export const WINDOW_H = PLAY_H;
export const TANK_SIZE = 22;
export const PLAYER_BASE_SPEED = 150.0; // pixels / second
export const ENEMY_BASE_SPEED = 80.0;
export const BULLET_BASE_SPEED = 420.0;
export const BULLET_SIZE = 5;
export const TOTAL_ENEMIES_PER_WAVE_BASE = 12;
export const MAX_ENEMIES_ON_FIELD = 4;
export const STARTING_LIVES = 3;
export const WAVES_TO_WIN = 5;
export const ENEMY_SPAWN_ROW = 1;
export const ENEMY_SPAWN_COLS = [1, Math.floor(COLS / 2), COLS - 3];
export const MAX_PICKUPS = 6;
export const FREEZE_DURATION = 6.0;
export const SHIELD_DURATION = 10.0;
export const FORTIFY_DURATION = 15.0;
export const PICKUP_LIFETIME = 8.0;
export const SPAWN_SHIELD_DURATION = 3.0;
export const NAME_MAX_LEN = 16;
export const STICK_THRESHOLD = 0.65;
export const MENU_STICK_REPEAT_FIRST = 0.4;
export const MENU_STICK_REPEAT_INTERVAL = 0.15;
export const STEEL_HITS_TO_DESTROY = 2;
export const FPS = 60;
export const GRACE_ROUND_MAX = 2;
export const HIGH_SCORE_MAX_ENTRIES = 5;
