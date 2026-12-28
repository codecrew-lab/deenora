// Rebuilds precache.js (the offline file list). Run after adding or removing files.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = ['./', 'manifest.webmanifest'];
(function walk(d) { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) walk(p); else if (e.name !== 'share.jpg') out.push(p); /* only link previews need that picture */ } })('assets');
fs.writeFileSync(path.join(root, 'precache.js'), `self.PRECACHE = ${JSON.stringify(out, null, 1)};\n`);
console.log(out.length, 'files');
