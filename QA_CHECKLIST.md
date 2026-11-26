# Final quality-assurance record

Run on 19 November 2026 (macOS arm64, Node.js 22.11.0, OpenSearch 2.18.0 tarball with Temurin JDK 21.0.5).

| # | Check | How it was verified | Result |
|---|---|---|---|
| 1 | Collection has 100–150 documents | `npm run validate-dataset` | ✅ 150 |
| 2 | Both sports covered | validator + `tests/dataset.test.mjs` | ✅ 75 cricket, 76 tennis (1 both) |
| 3 | Source authenticity and URLs | `npm run verify-sources` (DOI registry, PubMed, live HTTP) | ✅ 150/150 verified (10 bot-protected pages verified with a headless browser) |
| 4 | Metadata and classifications | rule labels + manual review of all 150 (`collection/label_review.txt`); vocabulary checks in validator | ✅ 64 corrections recorded |
| 5 | Duplicates and irrelevant records removed | DOI de-duplication; manual screening; validator sport/injury evidence check | ✅ 9 web candidates excluded, 1 withdrawn after validation (logged) |
| 6 | BM25 genuinely used | index settings read back in an integration test; Lucene explanations shown in UI | ✅ BM25, k1 = 1.2, b = 0.75 |
| 7 | Multiple cricket queries | integration tests (4) + evaluation (Q01, Q03, Q06, Q10) | ✅ |
| 8 | Multiple tennis queries | integration tests (4) + evaluation (Q02, Q04, Q07, Q08) | ✅ |
| 9 | Every filter | integration tests for 9 filter values across all 4 groups + combined filters | ✅ |
| 10 | Ranking order | test: non-increasing scores across pages; deterministic tie-break | ✅ |
| 11 | Filters do not change scores | test: identical scores and order with/without Sport filter | ✅ |
| 12 | Empty search | API test (HTTP 400 `empty_query`); UI shows inline prompt (screenshot checked) | ✅ |
| 13 | Unsuccessful queries | API test (0 results, HTTP 200); UI no-results message (screenshot `07_no_results.png`) | ✅ |
| 14 | Search unavailable | test: API returns 503 when OpenSearch is unreachable | ✅ |
| 15 | Links open original sources | source URLs re-verified (item 3); “Open original source” uses those URLs | ✅ |
| 16 | Automated tests | `npm test` | ✅ 57 / 57 pass |
| 17 | P@10 and nDCG calculations | unit tests against hand-computed values (`tests/metrics.test.mjs`) | ✅ |
| 18 | Evaluation reproducible | `npm run evaluate` re-run after final rebuild and in a clean copy | ✅ identical (P@10 0.74, nDCG@10 0.69) |
| 19 | Report consistent with system | every number in the report checked against `evaluation/results/` and `dataset/` | ✅ |
| 20 | References | each checked against Crossref / publisher records; 4 memory errors corrected | ✅ |
| 21 | Slides use genuine screenshots | screenshots captured from the running app by `presentation/scripts/capture_screenshots.mjs` after the final build; slides rendered and inspected | ✅ |
| 22 | Five-minute script | ≈ 690 spoken words; demo steps re-run against the live system | ✅ |
| 23 | All deliverables present | folder structure in README | ✅ |
| 24 | Clean setup from README | ZIP extracted to an empty folder → `npm run setup` → `npm run index` → `npm test` → `npm start` → search → `npm run evaluate` | ✅ all steps succeeded |
| 25 | Docker route | `docker-compose.yml` provided | ⚠️ **not tested** (Docker not available on the development machine); the tarball route was used and tested |
| 26 | User evaluation | materials, templates, analysis script and tests | ⚠️ **not conducted** — no participant data exists; no results are reported |
| 27 | Personal data | no names, emails or participant data in the project; author fields are placeholders | ✅ |
