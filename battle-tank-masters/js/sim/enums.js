// Copyright (c) 2026 jpgrms. All rights reserved.
// Mirrors battle_tank_masters/enums.py. No TypeScript `enum` (erasable
// syntax only, CLAUDE.md §51): each Python Enum becomes a string union
// plus a list in the Python definition order - iteration order matters,
// e.g. `random.choice(list(Dir))` must pick from the same order.
export const TileType = { EMPTY: 0, BRICK: 1, STEEL: 2, BASE: 3, BORDER: 4 };
export const DIRS = ["UP", "DOWN", "LEFT", "RIGHT"];
/** Dir.value in Python: the (dx, dy) unit step. */
export const DIR_DX = { UP: 0, DOWN: 0, LEFT: -1, RIGHT: 1 };
export const DIR_DY = { UP: -1, DOWN: 1, LEFT: 0, RIGHT: 0 };
export const ELEMENTS = ["AIR", "WATER", "EARTH", "FIRE"];
export const ENEMY_KINDS = ["GRUNT", "SCOUT", "HEAVY", "ELITE"];
/** Python's max(lo, min(v, hi)). */
export function clampf(v, lo, hi) {
    const m = v <= hi ? v : hi; // min(v, hi) keeps v on a tie
    return lo >= m ? lo : m; // max(lo, m) keeps lo on a tie
}
