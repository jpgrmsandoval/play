// Copyright (c) 2026 jpgrms. All rights reserved.
// CPython's random.Random (Mersenne Twister MT19937), for the few
// pictures the Python game draws with a privately seeded generator (the
// floor texture: random.Random(seed) per tile). Same seeding
// (init_by_array of the seed's 32-bit words), random(), randint() and
// _randbelow() as CPython 3.10-3.13 (CLAUDE.md §51). Game RULES never
// use this - they use the shared generator in sim/random.ts.
const N = 624;
const M = 397;
export class PyRandom {
    mt = new Uint32Array(N);
    mti = N;
    /** Words of the current round already twisted (the twist runs only as
     *  far as words are used - same words, same order, less work). */
    done = N;
    /** random.Random(seed) for 0 <= seed < 2**32 (the floor's seeds). */
    constructor(seed) {
        this.initBySeed(seed >>> 0);
    }
    /** init_genrand(19650218): the same for every seed, so made once. */
    static base = null;
    static initGenrand(s) {
        const mt = new Uint32Array(N);
        mt[0] = s >>> 0;
        for (let i = 1; i < N; i++) {
            const prev = mt[i - 1] ^ (mt[i - 1] >>> 30);
            mt[i] = (Math.imul(1812433253, prev) + i) >>> 0;
        }
        return mt;
    }
    /** init_by_array([seed]) - CPython's seeding for one 32-bit word,
     *  with the loops' wrap-arounds written out. */
    initBySeed(seed) {
        const mt = this.mt;
        mt.set((PyRandom.base ??= PyRandom.initGenrand(19650218)));
        let v = mt[0];
        for (let i = 1; i < N; i++) {
            v = ((mt[i] ^ Math.imul(v ^ (v >>> 30), 1664525)) + seed) >>> 0;
            mt[i] = v;
        }
        mt[0] = v;
        v = ((mt[1] ^ Math.imul(v ^ (v >>> 30), 1664525)) + seed) >>> 0;
        mt[1] = v;
        for (let i = 2; i < N; i++) {
            v = ((mt[i] ^ Math.imul(v ^ (v >>> 30), 1566083941)) - i) >>> 0;
            mt[i] = v;
        }
        mt[0] = v;
        mt[1] = ((mt[1] ^ Math.imul(v ^ (v >>> 30), 1566083941)) - 1) >>> 0;
        mt[0] = 0x80000000;
    }
    /** MT19937's twist for words [done, upTo), in the usual order. */
    twist(upTo) {
        const mt = this.mt;
        let kk = this.done;
        for (; kk < upTo && kk < N - M; kk++) {
            const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
            mt[kk] = mt[kk + M] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        }
        for (; kk < upTo && kk < N - 1; kk++) {
            const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
            mt[kk] = mt[kk + (M - N)] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        }
        if (kk < upTo) {
            const y = (mt[N - 1] & 0x80000000) | (mt[0] & 0x7fffffff);
            mt[N - 1] = mt[M - 1] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
            kk = N;
        }
        this.done = kk;
    }
    genrandUint32() {
        const mt = this.mt;
        if (this.mti >= N) {
            this.mti = 0;
            this.done = 0;
        }
        if (this.mti >= this.done)
            this.twist(Math.min(this.mti + 16, N));
        let y = mt[this.mti++];
        y ^= y >>> 11;
        y ^= (y << 7) & 0x9d2c5680;
        y ^= (y << 15) & 0xefc60000;
        y ^= y >>> 18;
        return y >>> 0;
    }
    /** Float in [0, 1) with 53 random bits, as CPython. */
    random() {
        const a = this.genrandUint32() >>> 5;
        const b = this.genrandUint32() >>> 6;
        return (a * 67108864 + b) * (1 / 9007199254740992);
    }
    /** getrandbits(k) for 0 <= k <= 32. */
    getrandbits(k) {
        if (k === 0)
            return 0;
        return this.genrandUint32() >>> (32 - k);
    }
    /** _randbelow_with_getrandbits(n), n < 2**32. */
    randbelow(n) {
        if (!n)
            return 0;
        const k = 32 - Math.clz32(n);
        let r = this.getrandbits(k);
        while (r >= n)
            r = this.getrandbits(k);
        return r;
    }
    /** randint(a, b), both ends included. */
    randint(a, b) {
        return a + this.randbelow(b - a + 1);
    }
}
