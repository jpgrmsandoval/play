// Copyright (c) 2026 jpgrms. All rights reserved.
// The browser's input devices (CLAUDE.md §51 step 4), turned into the
// events main.ts takes - in order, at the start of the next game step,
// as main.py reads its event queue at the start of each frame:
// - keyboard: KEYDOWN (no auto-repeat, as pygame), TEXTINPUT (the typed
//   character), and what is held;
// - game pad: the W3C "standard" mapping, the browser's equivalent of
//   SDL's recognised controllers (others are ignored, as on desktop);
//   polled once per step, presses become button_down events;
// - touch: the fixed four-way pad and FIRE (held actions), pause (= P),
//   and taps / clicks on the screen (menu rows, element arrows, cells);
//   the name typed on the device's keyboard into a text box over the
//   drawn name box.
import * as main from "../main.js";
import * as controls from "../sim/controls.js";
import * as game from "../sim/game.js";
const queue = [];
const held = new Set();
/** Actions held on the touch pad / FIRE button. */
export const touchHeld = new Set();
/** What is held: keyboard keys, plus the touch controls' actions as
 *  their bound keys (so a remap applies to them too). */
export const keys = {
    has(code) {
        if (held.has(code))
            return true;
        for (const a of touchHeld)
            if (controls.key_bindings[a] === code)
                return true;
        return false;
    },
};
/** When something else has the input (the close-the-app card). */
export let blocked = () => false;
export function set_blocked(f) {
    blocked = f;
}
/** Browser shortcuts keep working (reload, full screen, dev tools...). */
function isShortcut(e) {
    return e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.code);
}
let onBlocked = () => { };
/** onBlockedInput: a key / pad button pressed while blocked (it goes
 *  no further - it only dismisses whatever is blocking).
 *  nameInput: the text box the device's keyboard types the name into
 *  (touch screens); its keys are its own, Enter / Done finishes. */
export function listen(onBlockedInput, nameInput) {
    onBlocked = onBlockedInput;
    nameInput.addEventListener("input", (e) => {
        main.set_name_text(nameInput.value);
        // show what the game keeps (upper case, letters only), except while
        // an input method is still composing
        if (!e.isComposing)
            nameInput.value = game.g.player_name;
    });
    nameInput.addEventListener("keydown", (e) => {
        e.stopPropagation();
        // 229: Safari can finish composing before this keydown (MDN)
        if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
            e.preventDefault();
            queue.push({ k: "done" });
        }
    });
    // the last input decides the wording: a touch switches to touch
    // wording, a key or pad button back (a mouse changes nothing)
    window.addEventListener("pointerdown", (e) => {
        switched = (e.pointerType === "touch" || e.pointerType === "pen") && !controls.touch;
        if (switched)
            controls.set_touch(true);
    }, true);
    window.addEventListener("keydown", (e) => {
        if (isShortcut(e))
            return;
        e.preventDefault();
        controls.set_touch(false);
        if (blocked()) {
            if (!e.repeat)
                onBlocked();
            return;
        }
        held.add(e.code);
        if (!e.repeat)
            queue.push({ k: "key", code: e.code });
        // the typed character (TEXTINPUT repeats while held, as the OS does),
        // only while typing is on - decided now, when the key is pressed, as
        // SDL does, not when the queue runs (after N has opened the name screen)
        if (main.text_input && [...e.key].length === 1)
            queue.push({ k: "text", text: e.key });
    });
    window.addEventListener("keyup", (e) => {
        held.delete(e.code);
    });
    // a key released while the page wasn't looking must not stay held
    window.addEventListener("blur", () => {
        held.clear();
        touchHeld.clear();
    });
}
/** The touch that switched to touch wording: the screen it saw was laid
 *  out for keys (other rows), so it only switches - it taps nothing. */
export let switched = false;
export function pushTap(x, y) {
    if (switched)
        return;
    queue.push({ k: "tap", x, y });
}
export function pushKey(code) {
    queue.push({ k: "key", code });
}
// ---- game pad ----
const BUTTON_INDEX = {
    A: 0, START: 9, DPAD_UP: 12, DPAD_DOWN: 13, DPAD_LEFT: 14, DPAD_RIGHT: 15,
};
const BUTTONS = Object.keys(BUTTON_INDEX);
let padIndex = -1;
let pad = null;
const wasDown = new Map();
const padController = {
    get_button: (b) => pad?.buttons[BUTTON_INDEX[b]]?.pressed ?? false,
    get_axis_x: () => pad?.axes[0] ?? 0,
    get_axis_y: () => pad?.axes[1] ?? 0,
};
/** Reads the pad: attaches the first standard pad, drops it when it's
 *  gone (CONTROLLERDEVICEADDED / REMOVED), and returns new presses. */
function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (padIndex >= 0) {
        const p = pads[padIndex];
        if (!p || !p.connected) {
            padIndex = -1;
            pad = null;
            if (controls.controller === padController)
                controls.set_controller(null);
        }
        else
            pad = p;
    }
    if (padIndex < 0) {
        for (const p of pads) {
            if (p && p.connected && p.mapping === "standard") {
                padIndex = p.index;
                pad = p;
                wasDown.clear();
                controls.set_controller(padController);
                break;
            }
        }
    }
    if (!pad)
        return;
    for (const b of BUTTONS) {
        const down = pad.buttons[BUTTON_INDEX[b]]?.pressed ?? false;
        if (down && !wasDown.get(b)) {
            controls.set_touch(false);
            if (blocked())
                onBlocked();
            else
                main.button_down(b);
        }
        wasDown.set(b, down);
    }
}
/** At the start of each game step: the queued events, then the pad. */
export function dispatch() {
    for (let i = 0; i < queue.length; i++) {
        const e = queue[i];
        if (e.k === "key")
            main.key_down(e.code);
        else if (e.k === "text")
            main.text(e.text);
        else if (e.k === "tap")
            main.tap(e.x, e.y);
        else
            main.finish_name();
    }
    queue.length = 0;
    pollPad();
}
