// Copyright (c) 2026 jpgrms. All rights reserved.
// A run abandoned by closing the page still reaches the leaderboard
// (CLAUDE.md §51 step 4, owner's decision 2026-12-31). Phones often
// fire no close event (MDN pagehide; WebKit bug 199854), so:
// - going to the background: the score closing would record is kept
//   as "pending_score" in the save (with this page's id);
// - back in the foreground: the run goes on, the pending score goes;
// - the page closing (when the browser says so): recorded at once;
// - the next launch: a pending score left by a page that is gone is
//   recorded then. A page that is still open elsewhere (another tab)
//   holds a Web Lock named after its id, so its score is left alone.
// One entry per run either way.
import * as data_store from "../persistence/data_store.js";
import * as highscores from "../persistence/highscores.js";
const KEY = "pending_score";
export const LOCK_PREFIX = "battle-tank-masters/page/";
function get(data) {
    const p = data[KEY];
    if (!p || typeof p !== "object" || typeof p.name !== "string" || typeof p.score !== "number" || typeof p.page !== "string")
        return null;
    return p;
}
/** Going to the background: keep what closing would record now. */
export function hide(page, name, score) {
    const data = data_store.read();
    const old = get(data);
    if (score > 0)
        data[KEY] = { name, score, page };
    else if (old && old.page === page)
        delete data[KEY];
    else
        return;
    data_store.write(data);
}
/** Back in the foreground, or recorded on closing: drop this page's. */
export function clear(page) {
    const data = data_store.read();
    const old = get(data);
    if (!old || old.page !== page)
        return;
    delete data[KEY];
    data_store.write(data);
}
/** At launch: record a pending score whose page is gone. `alive`
 *  tells whether a page (by id) is still open. */
export async function recordLeftOver(alive) {
    const p = get(data_store.read());
    if (!p || (await alive(p.page)))
        return;
    // re-read: another tab may have recorded it meanwhile
    const again = get(data_store.read());
    if (!again || again.page !== p.page)
        return;
    highscores.load(); // what is stored now (other tabs record too)
    highscores.record_score(p.name, p.score);
    const data = data_store.read();
    delete data[KEY];
    data_store.write(data);
}
/** Whether the page with this id still holds its lock. Without Web
 *  Locks, assume it's gone. */
export async function pageAlive(page) {
    if (!navigator.locks)
        return false;
    const held = (await navigator.locks.query()).held ?? [];
    return held.some((l) => l.name === LOCK_PREFIX + page);
}
/** This page's lock, held for as long as the page lives. */
export function holdLock(page) {
    if (navigator.locks)
        void navigator.locks.request(LOCK_PREFIX + page, () => new Promise(() => { }));
}
