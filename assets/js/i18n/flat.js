/** { nav: { home: 'Home' } } -> { 'nav.home': 'Home' } */
export function flat(o, pre = '', out = {}) { for (const [k, v] of Object.entries(o)) { if (typeof v === 'object') flat(v, pre + k + '.', out); else out[pre + k] = v; } return out; }
