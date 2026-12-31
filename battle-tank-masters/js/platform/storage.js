// Copyright (c) 2026 jpgrms. All rights reserved.
// Where the browser keeps the save (CLAUDE.md §51 step 4): the same
// signed envelope as the desktop game's game_data.json
// (persistence/data_store.ts), as text in localStorage. The key is
// namespaced: play.jpgrms.com is meant for more than one game, and all
// of them share one origin's storage.
export const KEY = "battle-tank-masters/game_data";
function stamp(d) {
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
export const localBackend = {
    load: () => localStorage.getItem(KEY),
    store: (text) => localStorage.setItem(KEY, text),
    setAside(text) {
        let kept = `${KEY}.bad-${stamp(new Date())}`;
        for (let n = 2; localStorage.getItem(kept) !== null; n++)
            kept = `${KEY}.bad-${stamp(new Date())}-${n}`;
        localStorage.setItem(kept, text);
        localStorage.removeItem(KEY);
        return kept;
    },
    warn: (m) => console.warn(`Battle Tank Masters: ${m}`),
};
