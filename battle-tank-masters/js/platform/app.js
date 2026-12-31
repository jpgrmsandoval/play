// Copyright (c) 2026 jpgrms. All rights reserved.
// The browser game (web/index.html, CLAUDE.md §51 step 4): main.py's
// run() for the web.
// - Saves: localStorage (storage.ts), the desktop game's signed format.
// - Loop: a fixed 1/60 s step on requestAnimationFrame with an
//   accumulator (the same game at 60/120/144 Hz); no step, no redraw.
//   Hidden page: the browser stops the loop; a run in play pauses.
// - QUIT AND EXIT shows the close-the-app card; the run's score is
//   recorded when the page actually closes (pagehide), as the desktop
//   game records on its window closing.
// - Touch screens: the fixed four-way pad and FIRE in the side strips
//   during play, pause top left, taps on the screen for menus, the
//   device's keyboard for the name, typed upright. After the name the
//   game goes sideways by itself (see "sideways" below).
// - Installed (built site only): offline play and updates via sw.js.
import * as config from "../sim/config.js";
import * as controls from "../sim/controls.js";
import * as game from "../sim/game.js";
import * as main from "../main.js";
import * as data_store from "../persistence/data_store.js";
import * as highscores from "../persistence/highscores.js";
import { render_frame } from "../render/frame.js";
import * as font from "../render/font.js";
import * as screens from "../render/screens.js";
import { CanvasTarget } from "./canvas_target.js";
import * as input from "./input.js";
import * as pending from "./pending.js";
import { KEY, localBackend } from "./storage.js";
const DT = 1.0 / 60.0;
const W = config.WINDOW_W;
const H = config.WINDOW_H;
const $ = (id) => document.getElementById(id);
const canvas = $("screen");
const stage = $("stage");
const closeCard = $("close-card");
const flipBtn = $("flip");
const dpad = $("dpad");
const fire = $("fire");
const pauseBtn = $("pause");
const nameInput = $("name-input");
const safe = $("safe");
const touch = matchMedia("(pointer: coarse)");
const portrait = matchMedia("(orientation: portrait)");
// installed (the manifest asks for full screen; iOS gives standalone)
const standalone = matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
// a touch-only device starts with touch wording (CLAUDE.md §51 step 4)
controls.set_touch(matchMedia("(hover: none) and (pointer: coarse)").matches);
// ---- saves and the game's hooks ----
data_store.set_backend(localBackend);
controls.load();
highscores.load();
// Other tabs share the save: start from what is stored now, so an entry
// another tab recorded is never written over (one process on desktop).
game.hooks.record_score = (name, score) => {
    highscores.load();
    highscores.record_score(name, score);
};
addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null)
        highscores.load(); // shown up to date
});
game.hooks.top_scores = highscores.get_top_scores;
game.hooks.update_offered = () => false; // the service worker updates the web game
main.hooks.quit = () => showCloseCard();
game.g.state = "NAME_ENTRY";
// ---- the close-the-app card ----
function showCloseCard() {
    $("close-text").textContent = standalone.matches ? "TO QUIT, CLOSE THE APP" : "TO QUIT, CLOSE THIS TAB";
    closeCard.hidden = false;
}
function hideCloseCard() {
    closeCard.hidden = true;
}
input.set_blocked(() => !closeCard.hidden);
input.listen(hideCloseCard, nameInput);
closeCard.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    hideCloseCard();
});
// The page closing is the window closing: record a run in progress.
// Unlike a desktop window, a page can close and come back (the
// back/forward cache): the same concluded score is recorded only once
// per run. Phones often don't say when a page closes, so going to the
// background also leaves the score as pending, recorded at the next
// launch if this page never comes back (pending.ts).
const PAGE = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
pending.holdLock(PAGE);
let recordedOnHide = null;
/** What closing now would record (0: nothing, or already recorded). */
function closingScore() {
    const s = main.closing_score();
    return s > 0 && recordedOnHide !== game.g.last_concluded_score ? s : 0;
}
window.addEventListener("pagehide", () => {
    if (closingScore() > 0) {
        main.page_closing();
        recordedOnHide = game.g.last_concluded_score;
    }
    pending.clear(PAGE);
});
// A run left pending by a page that is gone (killed in the background).
const recordLeftOver = () => pending.recordLeftOver(pending.pageAlive);
if (navigator.locks)
    void navigator.locks.request("battle-tank-masters/pending", recordLeftOver);
else
    void recordLeftOver();
// ---- sideways ----
// Phones start upright (the name is typed on the device's keyboard,
// which can't turn), but the game is played sideways - and auto-rotate
// may be off, and in-app browsers may not turn at all. So, after the
// name (owner's decision 2027-01-01, from a mockup):
// - where the browser allows it (Chrome / Samsung Internet on Android),
//   the page goes full screen and locks itself sideways (Screen
//   Orientation API: a lock needs full screen or an installed app, and
//   it overrides auto-rotate being off);
// - otherwise, while the phone is upright the page turns its own
//   picture a quarter turn (#stage), so the player only turns the phone;
// - the flip button turns the picture the other way round.
const FLIP_KEY = "battle-tank-masters/flip";
let flipped = false;
try {
    flipped = localStorage.getItem(FLIP_KEY) === "1";
}
catch { /* no storage: not kept */ }
function setFlipped(f) {
    flipped = f;
    try {
        if (f)
            localStorage.setItem(FLIP_KEY, "1");
        else
            localStorage.removeItem(FLIP_KEY);
    }
    catch { /* not kept */ }
}
let locked = false; // our sideways lock holds the screen
let lockFailed = false; // this browser can't: turn the picture instead
let wantLock = false; // asked for after the name, waiting for a gesture
/** Full screen + sideways lock, at most once per name entry; needs a
 *  user gesture (the one that finished the name, or the next one). */
function tryLock() {
    if (!wantLock || locked || lockFailed)
        return;
    const ua = navigator.userActivation;
    if (ua && !ua.isActive)
        return; // wait for the next tap or key
    wantLock = false;
    void lockSideways();
}
async function lockSideways() {
    const o = screen.orientation;
    if (!o || typeof o.lock !== "function") {
        lockFailed = true;
        return;
    }
    const el = document.documentElement;
    let entered = false;
    try {
        if (!document.fullscreenElement && !standalone.matches && typeof el.requestFullscreen === "function") {
            await el.requestFullscreen({ navigationUI: "hide" });
            entered = true;
        }
        await o.lock(flipped ? "landscape-secondary" : "landscape");
        locked = true;
        layout();
    }
    catch {
        lockFailed = true; // e.g. iPad: full screen yes, lock no - leave it
        if (entered && document.fullscreenElement)
            void document.exitFullscreen().catch(() => { });
    }
}
document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && locked && !standalone.matches) {
        locked = false; // the back gesture left full screen: the lock went too
        layout();
    }
});
addEventListener("pointerup", tryLock, true);
addEventListener("keyup", tryLock, true);
// ---- layout: the 796x576 screen scaled to fit ----
// With touch controls, the battlefield (the screen's left part) is never
// under the direction pad: phones keep the screen centred when the pad
// fits beside it, else move it right and shrink it only if they must
// (FIRE may then cover the sidebar's foot, never the battlefield);
// tablets keep it centred with equal strips for the pad and FIRE.
// Agreed with the owner and a Google AI Mode second opinion (Android's
// large-screen letterboxing guidance: controls outside the play area).
// Everything is laid out in #stage's own directions: turned, its width
// is the phone's height, and the notch insets turn with it.
let shownTouch = null;
let shownNoPad = null;
let turn = 0;
let screenX = 0; // the canvas in #stage
let screenY = 0;
let scale = 1;
function wantTurn() {
    if (!touch.matches || !portrait.matches || game.g.state === "NAME_ENTRY")
        return 0;
    return flipped ? -90 : 90;
}
function layout() {
    const was = turn;
    turn = wantTurn();
    if (turn !== was)
        pauseIfPlaying(); // the picture moved under the player
    const iw = innerWidth;
    const ih = innerHeight;
    const w = turn ? ih : iw;
    const h = turn ? iw : ih;
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    // +90: the phone's top is on the player's left; -90: on the right
    stage.style.transform = turn === 90 ? `translateX(${iw}px) rotate(90deg)`
        : turn === -90 ? `translateY(${ih}px) rotate(-90deg)` : "";
    document.body.classList.toggle("turned", turn !== 0 || locked);
    const cs = getComputedStyle(safe);
    const T = parseFloat(cs.paddingTop) || 0;
    const R = parseFloat(cs.paddingRight) || 0;
    const B = parseFloat(cs.paddingBottom) || 0;
    const L = parseFloat(cs.paddingLeft) || 0;
    const [sl, sr, st, sb] = turn === 90 ? [T, B, R, L] : turn === -90 ? [B, T, L, R] : [L, R, T, B];
    const padSize = Math.min(150, h * 0.38);
    const fireSize = Math.min(96, h * 0.26);
    const st_ = stage.style;
    st_.setProperty("--sl", `${sl}px`);
    st_.setProperty("--sr", `${sr}px`);
    st_.setProperty("--st", `${st}px`);
    st_.setProperty("--sb", `${sb}px`);
    st_.setProperty("--pad", `${padSize}px`);
    st_.setProperty("--fire", `${fireSize}px`);
    let s = Math.min(w / W, h / H);
    let left = (w - W * s) / 2;
    let top = (h - H * s) / 2;
    shownTouch = controls.touch;
    document.body.classList.toggle("touch", controls.touch);
    const uprightName = turn === 0 && touch.matches && portrait.matches;
    if (uprightName) {
        top = Math.max(12, st); // the name at the top, the keyboard below
    }
    else if (controls.touch) {
        const padStrip = Math.max(12, sl) + padSize + 8; // as #dpad's CSS, + a gap
        const fireStrip = Math.max(16, sr) + fireSize + 8;
        if (Math.min(w, h) >= 600) {
            const strip = Math.max(padStrip, fireStrip); // a tablet
            s = Math.min(h / H, (w - strip * 2) / W);
            left = (w - W * s) / 2;
        }
        else if (left < padStrip) {
            s = Math.min(s, (w - padStrip) / W); // a phone too narrow to centre
            left = padStrip;
        }
        top = (h - H * s) / 2;
    }
    scale = Math.floor(W * s) / W;
    screenX = Math.floor(left);
    screenY = Math.floor(top);
    canvas.style.width = `${Math.floor(W * s)}px`;
    canvas.style.height = `${Math.floor(H * s)}px`;
    canvas.style.left = `${screenX}px`;
    canvas.style.top = `${screenY}px`;
    document.body.style.setProperty("--s", String(s)); // the close card scales with the screen
    placeNameInput();
}
/** A point on the page, in #stage's own (perhaps turned) directions. */
function toStage(cx, cy) {
    const r = stage.getBoundingClientRect();
    if (turn === 90)
        return [cy - r.top, r.right - cx];
    if (turn === -90)
        return [r.bottom - cy, cx - r.left];
    return [cx - r.left, cy - r.top];
}
// The name on touch screens: a real text box over the drawn name box, so
// a tap opens the device's keyboard natively and input methods (Chinese,
// Japanese...) show their candidates beside it. (Google AI Mode's advice,
// adopted over a hidden box focused from script: the HTML standard
// counts a touch's pointerdown as no user gesture, so iOS may refuse.)
function placeNameInput() {
    const on = controls.touch && controls.controller === null && game.g.state === "NAME_ENTRY";
    screens.set_name_overlay(on);
    nameInput.hidden = !on;
    if (!on) {
        nameInput.blur(); // closes the device's keyboard
        return;
    }
    const r = canvas.getBoundingClientRect();
    const k = r.width / W;
    const b = screens.touch_name_box();
    nameInput.style.left = `${r.left + b.x * k}px`;
    nameInput.style.top = `${r.top + b.y * k}px`;
    nameInput.style.width = `${b.w * k}px`;
    nameInput.style.height = `${b.h * k}px`;
    // a wide name shrinks to fit, as it does when drawn (16px+: iOS zooms
    // into smaller text boxes)
    const size = font.fit_size(game.g.player_name || " ", 28, b.w - 16);
    nameInput.style.fontSize = `${Math.max(16, size * k)}px`;
    if (document.activeElement !== nameInput)
        nameInput.value = game.g.player_name;
}
nameInput.addEventListener("input", placeNameInput); // after input.ts takes the name
addEventListener("resize", layout);
layout();
// ---- pointer: taps on the screen, the touch pad, FIRE, pause ----
canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!closeCard.hidden)
        return;
    const [sx, sy] = toStage(e.clientX, e.clientY);
    input.pushTap(Math.floor((sx - screenX) / scale), Math.floor((sy - screenY) / scale));
});
const MOVES = ["MOVE_UP", "MOVE_DOWN", "MOVE_LEFT", "MOVE_RIGHT"];
function dpadAt(e) {
    const [sx, sy] = toStage(e.clientX, e.clientY);
    const size = dpad.offsetWidth;
    const dx = sx - (dpad.offsetLeft + size / 2);
    const dy = sy - (dpad.offsetTop + size / 2);
    let a = null;
    if (Math.hypot(dx, dy) >= size * 0.12) {
        if (Math.abs(dx) >= Math.abs(dy))
            a = dx > 0 ? "MOVE_RIGHT" : "MOVE_LEFT";
        else
            a = dy > 0 ? "MOVE_DOWN" : "MOVE_UP";
    }
    for (const m of MOVES)
        input.touchHeld.delete(m);
    if (a)
        input.touchHeld.add(a);
    dpad.dataset["dir"] = a ?? "";
}
function dpadUp() {
    for (const m of MOVES)
        input.touchHeld.delete(m);
    dpad.dataset["dir"] = "";
}
dpad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dpad.setPointerCapture(e.pointerId);
    dpadAt(e);
});
dpad.addEventListener("pointermove", (e) => {
    if (dpad.hasPointerCapture(e.pointerId))
        dpadAt(e);
});
dpad.addEventListener("pointerup", dpadUp);
dpad.addEventListener("pointercancel", dpadUp);
fire.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    fire.setPointerCapture(e.pointerId);
    input.touchHeld.add("FIRE");
    fire.classList.add("down");
});
for (const ev of ["pointerup", "pointercancel"]) {
    fire.addEventListener(ev, () => {
        input.touchHeld.delete("FIRE");
        fire.classList.remove("down");
    });
}
pauseBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    input.pushKey("KeyP"); // P: pause in play, RESUME on the pause menu
});
// flip: pointerup, a user gesture (a new lock needs one)
flipBtn.addEventListener("pointerdown", (e) => e.preventDefault());
flipBtn.addEventListener("pointerup", (e) => {
    e.preventDefault();
    if (locked) {
        const next = screen.orientation.type === "landscape-secondary" ? "landscape-primary" : "landscape-secondary";
        setFlipped(next === "landscape-secondary");
        void screen.orientation.lock(next).catch(() => { });
    }
    else {
        setFlipped(!flipped);
        layout();
    }
});
document.addEventListener("contextmenu", (e) => e.preventDefault());
// ---- pausing: page hidden, picture turned ----
function pauseIfPlaying() {
    if (game.g.state === "PLAYING")
        game.g.state = "PAUSED";
}
// ---- the loop ----
const target = new CanvasTarget(canvas);
let now = 0.0;
let acc = 0.0;
let last = -1;
let shownState = null;
function step() {
    input.dispatch();
    now += DT;
    main.frame(DT, now, input.keys);
}
function draw() {
    if (controls.touch !== shownTouch || (controls.controller === null) !== shownNoPad) {
        shownNoPad = controls.controller === null;
        layout();
    }
    render_frame(target, now, main.menu_index, main.remap_index);
    const s = game.g.state;
    if (s !== shownState) {
        const fromName = shownState === "NAME_ENTRY";
        shownState = s; // the touch controls show in play only (CSS)
        document.body.dataset["state"] = s;
        layout(); // the name is upright; the rest may turn
        if (fromName && s !== "NAME_ENTRY" && touch.matches) {
            wantLock = true; // the gesture that finished the name may still count
            tryLock();
        }
        if (s === "NAME_ENTRY")
            recordedOnHide = null; // a new run
        if (s !== "PLAYING") {
            input.touchHeld.clear();
            fire.classList.remove("down");
            dpad.dataset["dir"] = "";
        }
    }
}
function tick(ts) {
    requestAnimationFrame(tick);
    if (last < 0) {
        last = ts;
        return;
    }
    acc += Math.min((ts - last) / 1000, 0.25);
    last = ts;
    let steps = 0;
    while (acc >= DT && steps < 5) {
        step();
        acc -= DT;
        steps++;
    }
    if (steps === 5)
        acc = 0; // too slow to keep up: drop the backlog
    if (steps)
        draw();
}
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        pauseIfPlaying();
        pending.hide(PAGE, game.g.player_name, closingScore());
    }
    else {
        pending.clear(PAGE); // the same run goes on
        last = -1; // the time away is not played
    }
});
// ---- installed app: offline play and updates (sw.js) ----
// Only the built site registers the worker (tools/site.ts adds the
// marker); the development page never does, so it never serves stale
// files. A new version normally waits until every window of the game is
// closed. While the game is still on its first screen with nothing
// typed, it takes over at once and this page reloads - nothing is lost.
// Another window of the game mid-run isn't reloaded (its code is all
// loaded already); it runs the new version from its next launch.
function nothingToLose() {
    return game.g.state === "NAME_ENTRY" && game.g.name_len === 0;
}
const swMeta = document.querySelector('meta[name="btm-sw"]');
if (swMeta && "serviceWorker" in navigator) {
    const sw = navigator.serviceWorker;
    const hadController = sw.controller !== null; // the first visit has no update to apply
    let reloading = false;
    sw.addEventListener("controllerchange", () => {
        if (!hadController || reloading || !nothingToLose())
            return;
        reloading = true;
        location.reload();
    });
    const takeOver = (w) => {
        if (w && sw.controller && nothingToLose())
            w.postMessage("skipWaiting");
    };
    sw.register(swMeta.content, { scope: "./", updateViaCache: "none" }).then((reg) => {
        takeOver(reg.waiting); // downloaded on an earlier launch
        reg.addEventListener("updatefound", () => {
            const w = reg.installing;
            w?.addEventListener("statechange", () => {
                if (w.state === "installed")
                    takeOver(w);
            });
        });
    }, () => { }); // no worker: the game still plays, online
    // installed: ask the browser to keep the saves (Chrome decides by
    // itself; only asked when installed, where no prompt is shown)
    if (standalone.matches)
        void navigator.storage?.persist?.();
}
draw();
requestAnimationFrame(tick);
