// Sanity check: every shader string we generate should have balanced braces
// and no duplicate varying/uniform declarations (a common three.js gotcha).
import fs from 'node:fs';
const src = fs.readFileSync('src/shaders/coat.js', 'utf8');
const dup = [...src.matchAll(/varying\s+\w+\s+(\w+)/g)].map((m) => m[1]);
const counts = {};
for (const d of dup) counts[d] = (counts[d] || 0) + 1;
console.log('varying declarations:', counts);
// brace balance per template literal
const fn = src.slice(src.indexOf('coatFunctions'), src.indexOf('export function applyCoat'));
const open = (fn.match(/{/g) || []).length, close = (fn.match(/}/g) || []).length;
console.log('brace balance in coatFunctions:', open, close, open === close ? 'OK' : 'MISMATCH');
