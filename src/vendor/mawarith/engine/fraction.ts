// Exact rational numbers on BigInt. Never use floating point for shares or money.

const babs = (a: bigint) => (a < 0n ? -a : a);
export const gcd = (a: bigint, b: bigint): bigint => {
  a = babs(a);
  b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: bigint, b: bigint): bigint => (a === 0n || b === 0n ? 0n : babs(a * b) / gcd(a, b));

export class Fraction {
  readonly n: bigint;
  readonly d: bigint;
  private constructor(n: bigint, d: bigint) {
    if (d === 0n) throw new RangeError('Fraction with zero denominator');
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }
  static of(n: number | bigint, d: number | bigint = 1): Fraction {
    if (typeof n === 'number' && !Number.isInteger(n)) throw new TypeError('Fraction.of needs integers');
    if (typeof d === 'number' && !Number.isInteger(d)) throw new TypeError('Fraction.of needs integers');
    return new Fraction(BigInt(n), BigInt(d));
  }
  static readonly ZERO = Fraction.of(0);
  static readonly ONE = Fraction.of(1);
  add(o: Fraction) { return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o: Fraction) { return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o: Fraction) { return new Fraction(this.n * o.n, this.d * o.d); }
  div(o: Fraction) {
    if (o.n === 0n) throw new RangeError('Division by zero fraction');
    return new Fraction(this.n * o.d, this.d * o.n);
  }
  mulInt(k: number | bigint) { return new Fraction(this.n * BigInt(k), this.d); }
  divInt(k: number | bigint) { return new Fraction(this.n, this.d * BigInt(k)); }
  cmp(o: Fraction): -1 | 0 | 1 {
    const l = this.n * o.d, r = o.n * this.d;
    return l < r ? -1 : l > r ? 1 : 0;
  }
  eq(o: Fraction) { return this.n === o.n && this.d === o.d; }
  gt(o: Fraction) { return this.cmp(o) > 0; }
  lt(o: Fraction) { return this.cmp(o) < 0; }
  isZero() { return this.n === 0n; }
  static max(...xs: Fraction[]) { return xs.reduce((a, b) => (b.gt(a) ? b : a)); }
  static sum(xs: Fraction[]) { return xs.reduce((a, b) => a.add(b), Fraction.ZERO); }
  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}

export const F = (n: number, d = 1) => Fraction.of(n, d);
