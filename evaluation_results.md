# Retrieval evaluation results

Generated 2026-11-19 from the live OpenSearch index. 10 queries; 346 graded relevance judgements (0/1/2); cut-off k = 10. P@10 counts grade ≥ 1 as relevant; "strict" P@10 counts only grade 2. Unjudged documents are treated as not relevant.

## Per-query results — deployed system (BM25 multi-field + synonyms)

| Query | Text | P@10 | Strict P@10 | nDCG@10 |
|---|---|---|---|---|
| Q01 | How can fast bowlers prevent lower-back injuries? | 0.90 | 0.50 | 0.68 |
| Q02 | What are common causes of tennis elbow? | 1.00 | 0.50 | 0.75 |
| Q03 | What information is available about shoulder injury prevention in cricket? | 0.70 | 0.20 | 0.74 |
| Q04 | How can junior tennis players reduce injury risks? | 0.60 | 0.50 | 0.81 |
| Q05 | What resources discuss hamstring injury prevention? | 0.50 | 0.20 | 0.95 |
| Q06 | What information is available about workload management in fast bowlers? | 0.90 | 0.60 | 0.66 |
| Q07 | What resources discuss recovery following tennis-related shoulder injuries? | 0.60 | 0.00 | 0.32 |
| Q08 | What are the common overuse injuries in tennis? | 0.90 | 0.30 | 0.71 |
| Q09 | What guidance is available for ankle injury prevention? | 0.50 | 0.30 | 0.59 |
| Q10 | What research examines injury prevention in cricket? | 0.80 | 0.50 | 0.67 |
| **Mean** | | **0.74** | **0.36** | **0.69** |

## Comparison of BM25 configurations (means over 10 queries)

| Configuration | P@10 | Strict P@10 | nDCG@10 | Unjudged docs in top-10 (all queries) |
|---|---|---|---|---|
| BM25 multi-field + synonyms (deployed) | 0.74 | 0.36 | 0.69 | 0 |
| BM25 multi-field, no synonyms | 0.73 | 0.38 | 0.70 | 0 |
| BM25 single field (content), no synonyms | 0.75 | 0.32 | 0.66 | 0 |
| Deployed + Sport filter (single-sport queries) | 0.81 | 0.37 | 0.72 | 0 |

## Paired comparison with the deployed configuration

| Comparison | Metric | Mean difference | Wins / ties / losses | Randomisation-test p |
|---|---|---|---|---|
| deployed vs multifield_nosyn | P@10 | +0.010 | 1 / 9 / 0 | 1.000 |
| deployed vs multifield_nosyn | nDCG@10 | -0.015 | 1 / 6 / 3 | 0.625 |
| deployed vs content_only | P@10 | -0.010 | 5 / 1 / 4 | 1.000 |
| deployed vs content_only | nDCG@10 | +0.025 | 5 / 0 / 5 | 0.643 |
| deployed vs deployed_sport_filter | P@10 | -0.070 | 0 / 6 / 4 | 0.125 |
| deployed vs deployed_sport_filter | nDCG@10 | -0.034 | 0 / 6 / 4 | 0.125 |

## Per-query nDCG@10 by configuration

| Query | BM25 multi-field + synonyms (deployed) | BM25 multi-field, no synonyms | BM25 single field (content), no synonyms | Deployed + Sport filter (single-sport queries) |
|---|---|---|---|---|
| Q01 | 0.68 | 0.84 | 0.71 | 0.68 |
| Q02 | 0.75 | 0.78 | 0.78 | 0.75 |
| Q03 | 0.74 | 0.74 | 0.82 | 0.78 |
| Q04 | 0.81 | 0.64 | 0.54 | 0.90 |
| Q05 | 0.95 | 0.95 | 0.87 | 0.95 |
| Q06 | 0.66 | 0.79 | 0.53 | 0.66 |
| Q07 | 0.32 | 0.32 | 0.66 | 0.40 |
| Q08 | 0.71 | 0.71 | 0.58 | 0.71 |
| Q09 | 0.59 | 0.59 | 0.46 | 0.59 |
| Q10 | 0.67 | 0.67 | 0.68 | 0.80 |
