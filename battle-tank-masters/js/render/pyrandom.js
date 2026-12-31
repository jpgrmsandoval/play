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
    mti = N + 1;
    /** random.Random(seed) for 0 <= seed < 2**32 (the floor's seeds). */
    constructor(seed) {
        this.initByArray([seed >>> 0]);
    }
    initGenrand(s) {
        const mt = this.mt;
        mt[0] = s >>> 0;
        for (let i = 1; i < N; i++) {
            const prev = mt[i - 1] ^ (mt[i - 1] >>> 30);
            mt[i] = (Math.imul(1812433253, prev) + i) >>> 0;
        }
        this.mti = N;
    }
    initByArray(key) {
        const mt = this.mt;
        this.initGenrand(19650218);
        let i = 1;
        let j = 0;
        for (let k = Math.max(N, key.length); k; k--) {
            const prev = mt[i - 1] ^ (mt[i - 1] >>> 30);
            mt[i] = ((mt[i] ^ Math.imul(prev, 1664525)) + key[j] + j) >>> 0;
            i++;
            j++;
            if (i >= N) {
                mt[0] = mt[N - 1];
                i = 1;
            }
            if (j >= key.length)
                j = 0;
        }
        for (let k = N - 1; k; k--) {
            const prev = mt[i - 1] ^ (mt[i - 1] >>> 30);
            mt[i] = ((mt[i] ^ Math.imul(prev, 1566083941)) - i) >>> 0;
            i++;
            if (i >= N) {
                mt[0] = mt[N - 1];
                i = 1;
            }
        }
        mt[0] = 0x80000000;
    }
    genrandUint32() {
        const mt = this.mt;
        if (this.mti >= N) {
            let kk = 0;
            for (; kk < N - M; kk++) {
                const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
                mt[kk] = mt[kk + M] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
            }
            for (; kk < N - 1; kk++) {
                const y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
                mt[kk] = mt[kk + (M - N)] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
            }
            const y = (mt[N - 1] & 0x80000000) | (mt[0] & 0x7fffffff);
            mt[N - 1] = mt[M - 1] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
            this.mti = 0;
        }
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
