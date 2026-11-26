// Retrieval-effectiveness metrics (pure functions, unit-tested in tests/metrics.test.mjs).
//
// Precision@k:  P@k = |{relevant documents in the top k}| / k
//               A document counts as relevant if its graded judgement >= minRel
//               (default 1, i.e. partially or highly relevant). Unjudged = 0.
//
// nDCG@k (Järvelin & Kekäläinen 2002, exponential gain as used by Burges et al. 2005):
//   DCG@k  = sum_{i=1..k} (2^{rel_i} - 1) / log2(i + 1)
//   IDCG@k = DCG@k of the ideal ranking (all judged documents sorted by grade)
//   nDCG@k = DCG@k / IDCG@k          (0 if the query has no relevant documents)

export function precisionAtK(ranking, qrel, k = 10, minRel = 1) {
  let hits = 0;
  for (const id of ranking.slice(0, k)) if ((qrel.get(id) ?? 0) >= minRel) hits++;
  return hits / k;
}

export const gain = (rel) => 2 ** rel - 1;

export function dcgAtK(grades, k = 10) {
  let s = 0;
  grades.slice(0, k).forEach((rel, i) => { s += gain(rel) / Math.log2(i + 2); });
  return s;
}

export function ndcgAtK(ranking, qrel, k = 10) {
  const grades = ranking.slice(0, k).map((id) => qrel.get(id) ?? 0);
  const ideal = [...qrel.values()].filter((g) => g > 0).sort((a, b) => b - a);
  const idcg = dcgAtK(ideal, k);
  return idcg === 0 ? 0 : dcgAtK(grades, k) / idcg;
}

export const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Exact two-sided paired randomisation (permutation) test on per-query
 * differences: enumerates all 2^n sign flips (n = 10 -> 1024 permutations).
 */
export function pairedRandomisationTest(a, b) {
  const d = a.map((x, i) => x - b[i]);
  const n = d.length;
  const observed = Math.abs(mean(d));
  let extreme = 0;
  for (let mask = 0; mask < 2 ** n; mask++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += (mask >> i) & 1 ? -d[i] : d[i];
    if (Math.abs(s / n) >= observed - 1e-12) extreme++;
  }
  return extreme / 2 ** n;
}

/** Parse qrels.csv into Map<qid, Map<docId, grade>>. */
export function parseQrels(csvText) {
  const qrels = new Map();
  const lines = csvText.trim().split('\n').slice(1);
  for (const line of lines) {
    const [qid, docId, rel] = line.split(',');
    if (!qrels.has(qid)) qrels.set(qid, new Map());
    qrels.get(qid).set(docId, Number(rel));
  }
  return qrels;
}
