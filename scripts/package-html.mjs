import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('deliverables', { recursive: true });
await copyFile('dist-standalone/index.html', 'deliverables/radicle.html');
console.log('Offline HTML ready: deliverables/radicle.html');
