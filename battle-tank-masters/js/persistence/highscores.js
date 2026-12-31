// Copyright (c) 2026 jpgrms. All rights reserved.
// battle_tank_masters/persistence/highscores.py: the Top 5 leaderboard,
// kept under the save's "high_scores" key (read-modify-write, so the
// "controls" key is never touched).
import * as config from "../sim/config.js";
import * as data_store from "./data_store.js";
export let scores = [];
/** Python int() of a saved score: an integer, or null if it isn't one. */
function toInt(v) {
    if (typeof v === "boolean")
        return v ? 1 : 0;
    if (typeof v === "number")
        return Number.isFinite(v) ? Math.trunc(v) : null;
    if (typeof v === "string" && /^\s*[-+]?\d+\s*$/.test(v))
        return parseInt(v, 10);
    return null;
}
/** Python str() of a saved name (in practice always a string). */
function toStr(v) {
    if (v === null)
        return "None";
    if (typeof v === "boolean")
        return v ? "True" : "False";
    return typeof v === "string" ? v : JSON.stringify(v) ?? String(v);
}
function sortTop(list) {
    return list.sort((a, b) => b.score - a.score).slice(0, config.HIGH_SCORE_MAX_ENTRIES);
}
export function load() {
    const raw = data_store.read()["high_scores"] ?? [];
    const cleaned = [];
    if (Array.isArray(raw)) {
        for (const e of raw) {
            if (!e || typeof e !== "object" || !("name" in e) || !("score" in e))
                continue;
            const score = toInt(e["score"]);
            if (score === null)
                continue;
            cleaned.push({ name: toStr(e["name"]), score });
        }
    }
    scores = sortTop(cleaned);
}
export function save() {
    const data = data_store.read();
    data["high_scores"] = scores;
    data_store.write(data);
}
export function record_score(name, score) {
    if (score <= 0)
        return;
    const display_name = (name || "").trim() || "PLAYER";
    scores.push({ name: display_name, score: Math.trunc(score) });
    scores = sortTop(scores);
    save();
}
export function get_top_scores() {
    return scores.map((e) => ({ ...e }));
}
