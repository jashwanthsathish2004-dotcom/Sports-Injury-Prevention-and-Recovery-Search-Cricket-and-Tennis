// Converts the judgements into evaluation/qrels.csv (one row per judged pair).
import fs from 'node:fs/promises';
import { JUDGEMENTS, ASSESSOR, POST_HOC } from './judging/judgements_input.mjs';

const pools = JSON.parse(await fs.readFile(new URL('./judging/pools.json', import.meta.url))).pools;
const docs = new Map(JSON.parse(await fs.readFile(new URL('../dataset/collection/documents.json', import.meta.url))).map((d) => [d.id, d]));
const rows = [['qid', 'doc_id', 'relevance', 'origin', 'source_key', 'title']];
const stats = [];
for (const [qid, pool] of Object.entries(pools)) {
  const grade = new Map();
  for (const g of [2, 1]) for (const id of JUDGEMENTS[qid][g] ?? []) {
    if (!pool.docs.includes(id)) throw new Error(`${qid}: ${id} judged but not in pool`);
    if (grade.has(id)) throw new Error(`${qid}: ${id} judged twice`);
    grade.set(id, g);
  }
  for (const id of pool.docs) {
    if (!docs.has(id)) { console.log(`${qid}: ${id} was withdrawn from the collection after pooling (judged ${grade.get(id) ?? 0}); not included`); continue; }
    rows.push([qid, id, grade.get(id) ?? 0, 'pool', docs.get(id).source_key, docs.get(id).title]);
  }
  for (const [id, g] of Object.entries(POST_HOC)) rows.push([qid, id, g[qid], 'post_hoc_addition', docs.get(id).source_key, docs.get(id).title]);
  let added = 0;
  for (const g of [2, 1]) for (const id of ASSESSOR[qid]?.[g] ?? []) {
    if (pool.docs.includes(id)) throw new Error(`${qid}: assessor doc ${id} already pooled`);
    if (!docs.has(id)) throw new Error(`unknown doc ${id}`);
    rows.push([qid, id, g, 'assessor_search', docs.get(id).source_key, docs.get(id).title]); added++;
  }
  const qrows = rows.filter((r) => r[0] === qid);
  stats.push({ qid, judged: qrows.length, rel2: qrows.filter((r) => r[2] === 2).length, rel1: qrows.filter((r) => r[2] === 1).length, assessor_added: added });
}
const csv = rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\n');
await fs.writeFile(new URL('./qrels.csv', import.meta.url), csv + '\n');
console.table(stats);
