// Renders documentation/architecture.svg to PNG (used in the report and slides).
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const svg = await fs.readFile(new URL('./architecture.svg', import.meta.url), 'utf8');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
const font = (pkg, file) => new URL(`../frontend/node_modules/@fontsource/${pkg}/files/${file}`, import.meta.url).href;
await p.setContent(`<style>
@font-face{font-family:'Inter';src:url(${font('inter', 'inter-latin-400-normal.woff2')})}
@font-face{font-family:'Inter';font-weight:700;src:url(${font('inter', 'inter-latin-700-normal.woff2')})}
body{margin:0}</style>${svg}`, { waitUntil: 'networkidle' });
await p.waitForTimeout(300);
await p.screenshot({ path: new URL('./architecture.png', import.meta.url).pathname, clip: { x: 0, y: 0, width: 1600, height: 900 } });
await b.close();
console.log('wrote documentation/architecture.png');
