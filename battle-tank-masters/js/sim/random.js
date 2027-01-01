// Copyright (c) 2026 jpgrms. All rights reserved.
// The game's one shared random generator - stands in for Python's
// module-level `random` state, which the parity harness replaces with
// the same Mulberry32 (python-reference:tools/web-parity/prng.py install()). Visual-only
// randomness (floor texture, menu backdrop) must NOT draw from this.
import { Mulberry32 } from "./rng.js";
export let random = new Mulberry32(Date.now() >>> 0);
/** Restart the shared sequence (replays, tests). */
export function seed(s) {
    random = new Mulberry32(s);
}
