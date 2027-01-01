// Copyright (c) 2026 jpgrms. All rights reserved.
// Seeded random numbers (CLAUDE.md §51). The same Mulberry32 algorithm
// and the same call semantics as python-reference:tools/web-parity/prng.py, so a replay
// recorded from the Python game draws the identical sequence here.
// Checked against Python's output in test/rng.test.ts.
export class Mulberry32 {
    state;
    constructor(seed) {
        this.state = seed >>> 0;
    }
    nextU32() {
        this.state = (this.state + 0x6d2b79f5) >>> 0;
        const a = this.state;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = ((t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t) >>> 0;
        return (t ^ (t >>> 14)) >>> 0;
    }
    /** Float in [0, 1): nextU32() / 2**32. */
    random() {
        return this.nextU32() / 4294967296;
    }
    /** Integer in [a, b], both ends included (Python's randint). */
    randint(a, b) {
        return a + Math.trunc(this.random() * (b - a + 1));
    }
    choice(seq) {
        return seq[Math.trunc(this.random() * seq.length)];
    }
    uniform(a, b) {
        return a + (b - a) * this.random();
    }
    /** In place, Fisher-Yates from the end (as prng.py / CPython). */
    shuffle(seq) {
        for (let i = seq.length - 1; i > 0; i--) {
            const j = Math.trunc(this.random() * (i + 1));
            const tmp = seq[i];
            seq[i] = seq[j];
            seq[j] = tmp;
        }
    }
}
