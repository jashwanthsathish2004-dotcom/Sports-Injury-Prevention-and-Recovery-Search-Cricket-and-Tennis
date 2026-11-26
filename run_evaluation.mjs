// Runs the 10 test queries against the live OpenSearch index for each BM25
// configuration, scores the rankings against qrels.csv and writes the results.
//   npm run evaluate
// Outputs (evaluation/results/):
//   runs_<variant>.json      top-10 ranking per query (id + BM25 score)
//   per_query.csv            P@10, strict P@10 and nDCG@10 per query and variant
//   summary.json             means, wins/ties/losses and randomisation-test p-values
//   evaluation_results.md    human-readable tables (used in the report)
import fs from 'node:fs/promises';
import { Client } from '@opensearch-project/opensearch';
import { rankedIds, VARIANTS } from '../backend/search_service.mjs';
import { precisionAtK, ndcgAtK, mean, pairedRandomisationTest, parseQrels } from './metrics.mjs';

const K = 10;
const client = new Client({ node: process.env.OPENSEARCH_URL ?? 'http://localhost:9200' });
const { queries } = JSON.parse(await fs.readFile(new URL('./test_queries.json', import.meta.url)));
const qrels = parseQrels(await fs.readFile(new URL('./qrels.csv', import.meta.url), 'utf8'));
const docs = new Map(JSON.parse(await fs.readFile(new URL('../dataset/collection/documents.json', import.meta.url))).map((d) => [d.id, d]));
const OUT = new URL('./results/', import.meta.url);
await fs.mkdir(OUT, { recursive: true });

// Runs = the three BM25 configurations, plus the deployed configuration with the
// interface's Sport filter applied for queries about a single sport (Q05 and Q09
// cover both sports and are run unfiltered). This measures the effect of the
// filter a user would apply in the web application.
const RUNS = { ...Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, { label: v.label, variant: k }])),
  deployed_sport_filter: { label: 'Deployed + Sport filter (single-sport queries)', variant: 'deployed', sportFilter: true } };

const results = {}; // run -> qid -> metrics
for (const [runName, run] of Object.entries(RUNS)) {
  const variant = runName;
  results[variant] = {};
  const runs = {};
  for (const q of queries) {
    const filters = run.sportFilter && q.sport !== 'Both' ? { sport: [q.sport] } : {};
    const ranking = await rankedIds(client, q.query, { k: K, variant: run.variant, filters });
    const ids = ranking.map((r) => r.id);
    const qrel = qrels.get(q.qid);
    const unjudged = ids.filter((id) => !qrel.has(id));
    runs[q.qid] = ranking.map((r, i) => ({ rank: i + 1, id: r.id, score: Number(r.score.toFixed(4)), grade: qrel.get(r.id) ?? null, title: docs.get(r.id).title }));
    results[variant][q.qid] = {
      p10: precisionAtK(ids, qrel, K, 1), p10_strict: precisionAtK(ids, qrel, K, 2), ndcg10: ndcgAtK(ids, qrel, K), unjudged: unjudged.length,
    };
  }
  await fs.writeFile(new URL(`runs_${variant}.json`, OUT), JSON.stringify(runs, null, 1));
}

// ---- summary
const metrics = ['p10', 'p10_strict', 'ndcg10'];
const summary = { k: K, queries: queries.length, judged_pairs: [...qrels.values()].reduce((n, m) => n + m.size, 0), variants: {}, comparisons: {} };
for (const [variant, perQ] of Object.entries(results)) {
  summary.variants[variant] = { label: RUNS[variant].label };
  for (const m of metrics) summary.variants[variant][m] = Number(mean(Object.values(perQ).map((r) => r[m])).toFixed(4));
  summary.variants[variant].unjudged_in_top10 = Object.values(perQ).reduce((n, r) => n + r.unjudged, 0);
}
const base = 'deployed';
for (const other of Object.keys(RUNS).filter((v) => v !== base)) {
  summary.comparisons[`${base}_vs_${other}`] = {};
  for (const m of ['p10', 'ndcg10']) {
    const a = queries.map((q) => results[base][q.qid][m]);
    const b = queries.map((q) => results[other][q.qid][m]);
    const wins = a.filter((x, i) => x > b[i] + 1e-9).length;
    const losses = a.filter((x, i) => x < b[i] - 1e-9).length;
    summary.comparisons[`${base}_vs_${other}`][m] = { mean_difference: Number((mean(a) - mean(b)).toFixed(4)), wins, ties: a.length - wins - losses, losses, p_value: Number(pairedRandomisationTest(a, b).toFixed(4)) };
  }
}
await fs.writeFile(new URL('summary.json', OUT), JSON.stringify(summary, null, 1));

// ---- per-query CSV
const csv = [['qid', 'query', ...Object.keys(RUNS).flatMap((v) => [`${v}_p10`, `${v}_p10_strict`, `${v}_ndcg10`])].join(',')];
for (const q of queries) csv.push([q.qid, `"${q.query}"`, ...Object.keys(RUNS).flatMap((v) => metrics.map((m) => results[v][q.qid][m].toFixed(4)))].join(','));
await fs.writeFile(new URL('per_query.csv', OUT), csv.join('\n') + '\n');

// ---- markdown report
const f = (x) => x.toFixed(2);
const md = [];
md.push('# Retrieval evaluation results', '', `Generated ${new Date().toISOString().slice(0, 10)} from the live OpenSearch index. ${queries.length} queries; ${summary.judged_pairs} graded relevance judgements (0/1/2); cut-off k = ${K}. P@10 counts grade ≥ 1 as relevant; "strict" P@10 counts only grade 2. Unjudged documents are treated as not relevant.`, '');
md.push('## Per-query results — deployed system (BM25 multi-field + synonyms)', '', '| Query | Text | P@10 | Strict P@10 | nDCG@10 |', '|---|---|---|---|---|');
for (const q of queries) { const r = results.deployed[q.qid]; md.push(`| ${q.qid} | ${q.query} | ${f(r.p10)} | ${f(r.p10_strict)} | ${f(r.ndcg10)} |`); }
const d = summary.variants.deployed;
md.push(`| **Mean** | | **${f(d.p10)}** | **${f(d.p10_strict)}** | **${f(d.ndcg10)}** |`, '');
md.push('## Comparison of BM25 configurations (means over 10 queries)', '', '| Configuration | P@10 | Strict P@10 | nDCG@10 | Unjudged docs in top-10 (all queries) |', '|---|---|---|---|---|');
for (const v of Object.values(summary.variants)) md.push(`| ${v.label} | ${f(v.p10)} | ${f(v.p10_strict)} | ${f(v.ndcg10)} | ${v.unjudged_in_top10} |`);
md.push('', '## Paired comparison with the deployed configuration', '', '| Comparison | Metric | Mean difference | Wins / ties / losses | Randomisation-test p |', '|---|---|---|---|---|');
for (const [name, c] of Object.entries(summary.comparisons)) for (const [m, s] of Object.entries(c)) md.push(`| ${name.replace('deployed_vs_', 'deployed vs ')} | ${m === 'p10' ? 'P@10' : 'nDCG@10'} | ${s.mean_difference >= 0 ? '+' : ''}${s.mean_difference.toFixed(3)} | ${s.wins} / ${s.ties} / ${s.losses} | ${s.p_value.toFixed(3)} |`);
md.push('', '## Per-query nDCG@10 by configuration', '', `| Query | ${Object.values(RUNS).map((v) => v.label).join(' | ')} |`, `|---|${Object.keys(RUNS).map(() => '---').join('|')}|`);
for (const q of queries) md.push(`| ${q.qid} | ${Object.keys(RUNS).map((v) => f(results[v][q.qid].ndcg10)).join(' | ')} |`);
await fs.writeFile(new URL('evaluation_results.md', OUT), md.join('\n') + '\n');

console.log(md.join('\n'));
