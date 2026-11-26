// Creates the submission ZIP (without dependencies or scratch files).
//   node scripts/package_submission.mjs [output.zip]
// Raw web captures in dataset/raw/web/ contain complete page text of sources that are NOT
// openly licensed; in the packaged copy their "text" field is removed (verification metadata
// is kept) so the submission only contains the bounded extracts used for indexing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] ?? path.join(root, '..', 'Sports-Injury-Prevention-Search.zip'));
const stage = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'cc-pack-'));
const dest = path.join(stage, 'Sports-Injury-Prevention-Search');
const EXCLUDE = new Set(['node_modules', '.scratch', '.DS_Store', '.git']);

(function copy(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (EXCLUDE.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copy(s, d); else fs.copyFileSync(s, d);
  }
})(root, dest);

const webDir = path.join(dest, 'dataset', 'raw', 'web');
let stripped = 0;
for (const f of fs.readdirSync(webDir)) {
  const p = path.join(webDir, f); const r = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (r.text) { r.text = `[page text removed from the submission copy for copyright reasons; ${r.word_count} words were captured on ${r.fetched_at?.slice(0, 10)}; see dataset/collection/documents.json for the indexed extract]`; stripped++; }
  fs.writeFileSync(p, JSON.stringify(r, null, 1));
}
if (fs.existsSync(out)) fs.unlinkSync(out);
execFileSync('zip', ['-r', '-q', '-X', out, 'Sports-Injury-Prevention-Search'], { cwd: stage });
fs.rmSync(stage, { recursive: true, force: true });
console.log(`wrote ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB); raw web texts stripped: ${stripped}`);
