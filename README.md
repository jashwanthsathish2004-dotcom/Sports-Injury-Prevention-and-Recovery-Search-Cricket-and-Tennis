# Evaluation

## A. Retrieval effectiveness (completed)

| File | Purpose |
|---|---|
| `test_queries.json` | 10 test queries from the approved proposal, each with an information need and graded relevance criteria written **before** any results were inspected |
| `build_pools.mjs` → `judging/pools.json`, `judging/judging_sheet.md` | Blind judging pools (shuffled, no ranks or scores) |
| `judging/judgements_input.mjs` | The graded judgements (2 / 1; unlisted pooled documents = 0), assessor additions and post-hoc additions |
| `build_qrels.mjs` → `qrels.csv` | 346 graded query–document judgements |
| `metrics.mjs` | P@k, DCG, nDCG@k, paired randomisation test (unit-tested in `tests/metrics.test.mjs`) |
| `run_evaluation.mjs` → `results/` | Runs every query on the live index and scores it |

```bash
npm run evaluate          # requires OpenSearch running and the index built
```

### Method

* **Pooling (TREC-style):** for each query, the top 20 results of three BM25 configurations (deployed; no synonyms;
  content-only) plus every document whose metadata matched the query's sport/injury category. Pools contain 26–41 documents.
* **Assessor search:** the assessor also scanned the full title list for relevant documents missing from the pool
  (11 added across Q06, Q08 and Q10 — e.g. the bowling-workload guidelines that BM25 ranked 31st–43rd for Q06).
* **Grades:** 2 = highly relevant, 1 = partially relevant, 0 = not relevant, applied with the per-query criteria.
* **Assessor:** one assessor (the developer), judging titles and abstracts/summaries, blind to rank and score.
  This is a limitation: judgements by the system's developer may be biased, and there is no second assessor to measure
  agreement. The judgements are plain data in `judging/judgements_input.mjs` and can be revised; re-run
  `node evaluation/build_qrels.mjs && npm run evaluate` afterwards.
* **Metrics:**
  * **Precision@10** = (number of documents in the top 10 with grade ≥ 1) / 10. A “strict” variant counts only grade 2.
    It answers: *of the first page of results, what fraction is useful?* It ignores order within the page and the number of
    relevant documents that exist.
  * **nDCG@10** = DCG@10 / IDCG@10 with DCG@10 = Σ_{i=1..10} (2^{rel_i} − 1) / log2(i + 1). Highly relevant documents
    gain 3, partially relevant 1, and gains are discounted the lower they appear. IDCG is the DCG of the ideal ordering of
    all judged documents for the query, so 1.0 means a perfect top 10. It rewards placing the best documents first.
  * Unjudged documents count as not relevant (none occurred in any evaluated top 10).
  * **Paired randomisation test** (exact, 2^10 sign flips) for configuration comparisons — reported only as indicative.

### Results (generated `results/evaluation_results.md`)

| Configuration | P@10 | Strict P@10 | nDCG@10 |
|---|---|---|---|
| **Deployed: BM25 multi-field + synonyms** | **0.74** | **0.36** | **0.69** |
| BM25 multi-field, no synonyms | 0.73 | 0.38 | 0.70 |
| BM25 single field (content), no synonyms | 0.75 | 0.32 | 0.66 |
| Deployed + Sport filter (single-sport queries) | 0.81 | 0.37 | 0.72 |

No configuration difference is statistically significant with 10 queries (all p ≥ 0.125). See the report for the analysis.

## B. User evaluation (materials ready — **not yet conducted**)

See `user_study/PROTOCOL.md`. No participant data exists; the analysis script refuses to report results from empty templates.
