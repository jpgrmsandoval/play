// Copyright (c) 2026 jpgrms. All rights reserved.
// battle_tank_masters/input/controls.py: the five rebindable gameplay
// actions (keyboard, saved under the save's "controls" key) and the
// fixed game-pad layout (D-pad + A, left stick as a 4-way switch). Keys
// are KeyboardEvent.code strings; reading real devices is the platform
// layer's job (platform/input.ts).
import * as config from "./config.js";
import * as data_store from "../persistence/data_store.js";
export const ACTIONS = ["MOVE_UP", "MOVE_DOWN", "MOVE_LEFT", "MOVE_RIGHT", "FIRE"];
export const DEFAULT_KEY_BINDINGS = {
    MOVE_UP: "ArrowUp",
    MOVE_DOWN: "ArrowDown",
    MOVE_LEFT: "ArrowLeft",
    MOVE_RIGHT: "ArrowRight",
    FIRE: "Space",
};
export const key_bindings = { ...DEFAULT_KEY_BINDINGS };
const _FIXED_CONTROLLER_BUTTONS = {
    MOVE_UP: "DPAD_UP",
    MOVE_DOWN: "DPAD_DOWN",
    MOVE_LEFT: "DPAD_LEFT",
    MOVE_RIGHT: "DPAD_RIGHT",
    FIRE: "A",
};
export let controller = null;
/** Web only: the last input was a touch (CLAUDE.md §51 step 4). The
 *  screens then show touch wording and button-style menu rows; a key
 *  press or pad button switches them back. */
export let touch = false;
export function set_touch(v) {
    touch = v;
}
export function set_controller(c) {
    controller = c;
}
/** The left stick as a 4-way switch: [dx, dy], at most one non-zero
 *  (the dominant axis wins); [0, 0] below config.STICK_THRESHOLD. */
export function stick_dir() {
    if (controller === null)
        return [0, 0];
    const x = controller.get_axis_x();
    const y = controller.get_axis_y();
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    if (ax < config.STICK_THRESHOLD && ay < config.STICK_THRESHOLD)
        return [0, 0];
    if (ax >= ay)
        return [x > 0 ? 1 : -1, 0];
    return [0, y > 0 ? 1 : -1];
}
/** True if the action's bound key is held, or (with a pad connected)
 *  its fixed D-pad / A button, or - for movement - the left stick. */
export function is_pressed(action, keys) {
    if (keys.has(key_bindings[action]))
        return true;
    if (controller !== null) {
        if (controller.get_button(_FIXED_CONTROLLER_BUTTONS[action]))
            return true;
        const [dx, dy] = stick_dir();
        if (action === "MOVE_UP" && dy < 0)
            return true;
        if (action === "MOVE_DOWN" && dy > 0)
            return true;
        if (action === "MOVE_LEFT" && dx < 0)
            return true;
        if (action === "MOVE_RIGHT" && dx > 0)
            return true;
    }
    return false;
}
/** True if `code` is the key bound to `action` (menu navigation also
 *  takes the bound MOVE_UP/DOWN keys). */
export function is_action_key(action, code) {
    return key_bindings[action] === code;
}
export function rebind_key(action, code) {
    key_bindings[action] = code;
}
export function set_bindings(b) {
    Object.assign(key_bindings, b);
}
export function reset_to_defaults() {
    set_bindings(DEFAULT_KEY_BINDINGS);
}
/** Saves the keyboard bindings under "controls", keeping the rest. */
export function save() {
    const data = data_store.read();
    data["controls"] = { keys: { ...key_bindings } };
    data_store.write(data);
}
/** Loads saved bindings; an action missing from the save keeps its
 *  default. Bindings that aren't key codes (e.g. a desktop save's pygame
 *  key numbers) leave every binding as it was, as Python's int() failure
 *  does. */
export function load() {
    const c = data_store.read()["controls"] ?? {};
    if (!c || typeof c !== "object" || Array.isArray(c))
        return; // Python: .get() fails, kept
    const keys = c["keys"];
    if (keys === undefined) {
        reset_to_defaults();
        return;
    }
    if (!keys || typeof keys !== "object" || Array.isArray(keys))
        return;
    const loaded = {};
    for (const [k, v] of Object.entries(keys)) {
        if (typeof v !== "string")
            return;
        loaded[k] = v;
    }
    for (const a of ACTIONS)
        key_bindings[a] = loaded[a] ?? DEFAULT_KEY_BINDINGS[a];
}
const _ACTION_LABELS = {
    MOVE_UP: "MOVE UP",
    MOVE_DOWN: "MOVE DOWN",
    MOVE_LEFT: "MOVE LEFT",
    MOVE_RIGHT: "MOVE RIGHT",
    FIRE: "FIRE",
};
export function label(action) {
    return _ACTION_LABELS[action];
}
/** The on-screen GAME PAD CONTROLS card: (action, input). */
export const CONTROLLER_LAYOUT = [
    ["MOVE", "STICK / D-PAD"],
    ["FIRE / SELECT", "A"],
    ["PAUSE", "START"],
];
// pygame.key.name(...).upper() for the keys a player is likely to bind,
// keyed by KeyboardEvent.code; anything else shows its code in capitals.
const _CODE_NAMES = {
    ArrowUp: "UP", ArrowDown: "DOWN", ArrowLeft: "LEFT", ArrowRight: "RIGHT",
    Space: "SPACE", Enter: "RETURN", Tab: "TAB", Backspace: "BACKSPACE",
    ShiftLeft: "LEFT SHIFT", ShiftRight: "RIGHT SHIFT",
    ControlLeft: "LEFT CTRL", ControlRight: "RIGHT CTRL",
    AltLeft: "LEFT ALT", AltRight: "RIGHT ALT",
    Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
    Semicolon: ";", Quote: "'", Backquote: "`", Comma: ",", Period: ".", Slash: "/",
    Insert: "INSERT", Delete: "DELETE", Home: "HOME", End: "END", PageUp: "PAGE UP", PageDown: "PAGE DOWN",
    NumpadEnter: "KEYPAD ENTER", NumpadAdd: "[+]", NumpadSubtract: "[-]", NumpadMultiply: "[*]",
    NumpadDivide: "[/]", NumpadDecimal: "[.]",
};
/** controls.key_name(action): the bound key's name, as pygame shows it. */
export function key_name(action) {
    const code = key_bindings[action];
    const named = _CODE_NAMES[code];
    if (named)
        return named;
    let m = /^Key([A-Z])$/.exec(code) ?? /^Digit([0-9])$/.exec(code);
    if (m)
        return m[1];
    m = /^Numpad([0-9])$/.exec(code);
    if (m)
        return `[${m[1]}]`;
    if (/^F[0-9]{1,2}$/.test(code))
        return code;
    return code.toUpperCase();
}
