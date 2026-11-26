// Builds the judging pools for the relevance assessment (TREC-style pooling).
// Pool for each query = union of
//   (a) the top-20 documents from each of the three BM25 configurations, and
//   (b) every document whose metadata matches the query's sport and injury category
//       (adds documents the systems might miss, reducing pooling bias).
// The pool is written in a deterministic pseudo-random order WITHOUT ranks or
// scores, so that judging is blind to the systems' output.
// Output: evaluation/judging/pools.json and judging_sheet.md
import fs from 'node:fs/promises';
import { Client } from '@opensearch-project/opensearch';
import { rankedIds, VARIANTS } from '../backend/search_service.mjs';

const client = new Client({ node: process.env.OPENSEARCH_URL ?? 'http://localhost:9200' });
const { queries } = JSON.parse(await fs.readFile(new URL('./test_queries.json', import.meta.url)));
const docs = JSON.parse(await fs.readFile(new URL('../dataset/collection/documents.json', import.meta.url)));
const byId = new Map(docs.map((d) => [d.id, d]));
const POOL_DEPTH = 20;

const META = {
  Q01: (d) => d.sport.includes('Cricket') && d.injury_types.includes('Back & spine'),
  Q02: (d) => d.sport.includes('Tennis') && d.injury_types.includes('Elbow'),
  Q03: (d) => d.sport.includes('Cricket') && d.injury_types.includes('Shoulder'),
  Q04: (d) => d.sport.includes('Tennis') && d.audience.includes('Parents & junior players'),
  Q05: (d) => d.injury_types.includes('Muscle injuries'),
  Q07: (d) => d.sport.includes('Tennis') && d.injury_types.includes('Shoulder'),
  Q09: (d) => d.injury_types.includes('Knee & ankle'),
};

// deterministic shuffle (mulberry32) so the sheet order is reproducible but unrelated to rank
function shuffle(arr, seed) {
  let s = seed >>> 0;
  const rnd = () => { s += 0x6d2b79f5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const pools = {};
const sheet = ['# Relevance judging sheet (blind: shuffled order, no ranks or scores)\n'];
for (const [qi, q] of queries.entries()) {
  const ids = new Set();
  const sources = {};
  for (const variant of Object.keys(VARIANTS)) {
    for (const { id } of await rankedIds(client, q.query, { k: POOL_DEPTH, variant })) { ids.add(id); (sources[id] ??= []).push(variant); }
  }
  let metaAdded = 0;
  if (META[q.qid]) for (const d of docs) if (META[q.qid](d)) { if (!ids.has(d.id)) metaAdded++; ids.add(d.id); (sources[d.id] ??= []).push('metadata'); }
  const order = shuffle([...ids].sort(), 1000 + qi);
  pools[q.qid] = { query: q.query, size: order.length, added_by_metadata_only: metaAdded, docs: order, pooled_by: sources };
  sheet.push(`\n## ${q.qid} — ${q.query}\n\n**Need:** ${q.narrative}\n\n**2:** ${q.grade_2}\n\n**1:** ${q.grade_1}\n\n**0:** ${q.grade_0}\n`);
  for (const id of order) {
    const d = byId.get(id);
    sheet.push(`- **${id}** | ${d.sport.join('/')} | ${d.doc_type} | ${d.title}\n  > ${d.summary.replace(/\s+/g, ' ').slice(0, 420)}`);
  }
  console.log(q.qid, 'pool size', order.length, `(+${metaAdded} from metadata only)`);
}
await fs.mkdir(new URL('./judging/', import.meta.url), { recursive: true });
await fs.writeFile(new URL('./judging/pools.json', import.meta.url), JSON.stringify({ pool_depth: POOL_DEPTH, variants: Object.keys(VARIANTS), pools }, null, 1));
await fs.writeFile(new URL('./judging/judging_sheet.md', import.meta.url), sheet.join('\n'));
