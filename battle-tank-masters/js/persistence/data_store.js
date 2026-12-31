// Copyright (c) 2026 jpgrms. All rights reserved.
// battle_tank_masters/persistence/data_store.py: the save's FORMAT - the
// same obfuscated (XOR), HMAC-SHA256-signed envelope, so a save from the
// desktop game reads here and back (stage 3 imports existing saves).
// Where the text is kept is the platform's job (a Backend): the browser
// keeps it in localStorage (platform/storage.ts); tests use memory.
// Neither read() nor write() throws - problems go to backend.warn().
//
// Not real protection (see data_store.py's docstring): it stops casual
// tampering with a local leaderboard, nothing more.
import { hex, hmacSha256 } from "./sha256.js";
const _SECRET = new TextEncoder().encode("BattleTankMasters-save-key-v1-see-data_store.py-docstring");
export const FORMAT = 1;
let backend = null;
export function set_backend(b) {
    backend = b;
}
function _xor(data) {
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++)
        out[i] = data[i] ^ _SECRET[i % _SECRET.length];
    return out;
}
function _sign(payload) {
    return hex(hmacSha256(_SECRET, new TextEncoder().encode(payload)));
}
function fromBase64(s) {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s.trim()))
        throw new SyntaxError("not base64");
    const bin = atob(s.trim());
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        out[i] = bin.charCodeAt(i);
    return out;
}
function toBase64(b) {
    let bin = "";
    for (let i = 0; i < b.length; i += 0x8000)
        bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(bin);
}
/** Decodes and verifies a save's text: the data, or the reason it
 *  can't be used. */
export function decode(text) {
    try {
        const envelope = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(_xor(fromBase64(text))));
        if (!envelope || typeof envelope !== "object")
            return "damaged, or not a save file";
        const { payload, sig } = envelope;
        if (typeof payload !== "string" || typeof sig !== "string")
            return "damaged, or not a save file";
        if (_sign(payload) !== sig)
            return "signature does not match";
        const data = JSON.parse(payload);
        if (!data || typeof data !== "object" || Array.isArray(data))
            return "damaged, or not a save file";
        return data;
    }
    catch {
        return "damaged, or not a save file";
    }
}
export function encode(data) {
    const payload = JSON.stringify(data);
    const envelope = { format: FORMAT, payload, sig: _sign(payload) };
    return toBase64(_xor(new TextEncoder().encode(JSON.stringify(envelope))));
}
/** The saved data, or {} when there's nothing usable (a damaged or
 *  forged save is set aside first, so the next write can't destroy it). */
export function read() {
    if (!backend)
        return {};
    let text;
    try {
        text = backend.load();
    }
    catch (e) {
        backend.warn(`could not read the save: ${String(e)}`);
        return {};
    }
    if (text === null)
        return {};
    const r = decode(text);
    if (typeof r !== "string")
        return r;
    try {
        const kept = backend.setAside(text);
        backend.warn(`save was unreadable (${r}); kept it as ${kept} and started fresh`);
    }
    catch (e) {
        backend.warn(`save was unreadable (${r}) and could not be set aside: ${String(e)}`);
    }
    return {};
}
export function write(data) {
    if (!backend)
        return;
    try {
        backend.store(encode(data));
    }
    catch (e) {
        backend.warn(`could not save: ${String(e)}`);
    }
}
