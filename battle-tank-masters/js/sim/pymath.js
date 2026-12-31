// Copyright (c) 2026 jpgrms. All rights reserved.
// Python number semantics the game rules depend on (CLAUDE.md §51).
// JavaScript's own operators differ in ways that silently change game
// behaviour: Math.round rounds .5 up (Python: to even), `%` keeps the
// dividend's sign (Python: the divisor's), and there is no `//`.
// Checked against values from real Python in test/pymath.test.ts.
/** Python's round(x) for a float: nearest integer, ties to even. */
export function pyRound(x) {
    const f = Math.floor(x);
    const diff = x - f; // exact for any finite double
    if (diff < 0.5)
        return f + 0; // + 0 turns -0 into 0: Python ints have no -0
    if (diff > 0.5)
        return f + 1;
    return f % 2 === 0 ? f + 0 : f + 1;
}
/** Python's int(x) for a float: drop the fraction (toward zero). */
export function pyInt(x) {
    return Math.trunc(x) + 0;
}
/** Python's math.floor(x): an integer (never -0). */
export function pyFloor(x) {
    return Math.floor(x) + 0;
}
/** Python's `a // b` for two integers: floor of the quotient. */
export function floorDivInt(a, b) {
    return Math.floor(a / b) + 0;
}
/** Python's `a % b` for two integers: result has the divisor's sign. */
export function modInt(a, b) {
    const m = a % b;
    return m !== 0 && (m < 0) !== (b < 0) ? m + b : m + 0;
}
/** CPython's float divmod (Objects/floatobject.c), so float `//` and
 *  `%` match bit for bit - e.g. 1.0 // 0.1 is 9.0 in Python, while
 *  Math.floor(1 / 0.1) is 10. */
function floatDivmod(vx, wx) {
    let mod = vx % wx; // fmod
    let div = (vx - mod) / wx;
    if (mod !== 0) {
        if ((wx < 0) !== (mod < 0)) {
            mod += wx;
            div -= 1.0;
        }
    }
    else {
        mod = Math.sign(1 / wx) < 0 ? -0 : 0; // copysign(0.0, wx)
    }
    let floordiv;
    if (div !== 0) {
        floordiv = Math.floor(div);
        if (div - floordiv > 0.5)
            floordiv += 1.0;
    }
    else {
        floordiv = Math.sign(1 / (vx / wx)) < 0 ? -0 : 0; // copysign(0.0, vx / wx)
    }
    return [floordiv, mod];
}
/** Python's `a // b` for floats. */
export function floorDivFloat(a, b) {
    return floatDivmod(a, b)[0];
}
/** Python's `a % b` for floats. */
export function modFloat(a, b) {
    return floatDivmod(a, b)[1];
}
