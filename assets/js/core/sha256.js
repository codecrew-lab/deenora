// SHA-256 as hex. Browsers offer theirs only on secure (https) pages, so plain addresses use the standard algorithm here.
const primes = (() => { const p = []; for (let n = 2; p.length < 64; n++) if (p.every((x) => n % x)) p.push(n); return p; })();
const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
const K = primes.map((p) => frac(Math.cbrt(p))), H0 = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
export function sha256js(buf) {
  const src = new Uint8Array(buf), len = src.length, all = new Uint8Array(((len + 72) >> 6) << 6); all.set(src); all[len] = 128;
  const dv = new DataView(all.buffer); dv.setUint32(all.length - 8, Math.floor(len / 536870912)); dv.setUint32(all.length - 4, (len << 3) >>> 0);
  const H = H0.slice(), w = new Int32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < all.length; o += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? dv.getInt32(o + i * 4) : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const x = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, y = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + x) | 0; d = c; c = b; b = a; a = (x + y) | 0; }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
export async function sha256(buf) {
  if (!globalThis.crypto?.subtle) return sha256js(buf);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
