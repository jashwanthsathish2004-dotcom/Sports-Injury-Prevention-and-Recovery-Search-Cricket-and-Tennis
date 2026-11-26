# Technical documentation

![Architecture](architecture.png)

## 1. Components

| Layer | Technology | Location | Responsibility |
|---|---|---|---|
| Search engine | OpenSearch 2.18.0 (Apache Lucene 9.12), single node, single shard | `docker-compose.yml` or tarball | Inverted index, text analysis, BM25 scoring, filtering, highlighting, aggregations |
| Indexing | Node.js 22, `@opensearch-project/opensearch` client | `indexing/` | Index definition (analysers, BM25 parameters, mapping) and bulk loading |
| API | Express 4 | `backend/server.mjs` | REST endpoints, validation, error handling, serves the built frontend |
| Query construction | — | `backend/search_service.mjs` | Builds the BM25 request; shared by the API **and** the evaluation |
| Frontend | React 18, Vite 5, plain CSS, bundled fonts | `frontend/` | Search, filters, results, saved list, about page |
| Collection pipeline | Node.js, jsdom, Mozilla Readability, pdf.js, Playwright | `dataset/scripts/` | Discovery, verification, extraction, labelling, validation |
| Evaluation | Node.js | `evaluation/` | Pooling, qrels, P@10, nDCG@10, significance test, user-study kit |
| Tests | `node:test` | `tests/` | 57 unit and integration tests |

No external services are called at query time; the system runs entirely on `localhost`.

## 2. Index design (`indexing/index_config.mjs`)

**Similarity.** A custom similarity `bm25_cc` of type `BM25` with `k1 = 1.2` and `b = 0.75` is assigned to every
full-text field (`title`, `summary`, `content`). These are the standard Lucene defaults, set explicitly so the model and
its parameters are visible and testable. The index has **one shard**, so document frequencies (IDF) and average field
lengths are computed over the whole collection rather than per shard.

**Analysis chains.**

| Analyzer | Used for | Chain |
|---|---|---|
| `en_index` | documents (index time) | standard tokenizer → possessive stemmer → lowercase → ASCII folding → English stop words → Porter stemmer |
| `en_search` | queries (deployed) | as above + **query-filler stop words** + **synonym graph** (before stop/stemming) |
| `en_search_plain` | queries (ablation) | as `en_search` without synonyms |

* Query-filler stop words: *how, what, which, why, who, when, where, can, could, do, does, did, should, would, information,
  available, resource(s), discuss(es), examine(s), find, tell, me, about, regarding, common, any*. Natural-language questions
  contain these words, but Lucene's English stop list does not remove them; left in, they match documents that merely use them.
* Synonyms (`indexing/synonyms.txt`, 12 groups) bridge athlete/coach vocabulary and clinical terminology, e.g.
  *tennis elbow ↔ lateral epicondylitis ↔ lateral epicondylalgia ↔ lateral elbow tendinopathy*, *lower back ↔ low back ↔ lumbar*,
  *fast bowler ↔ pace bowler*, *junior ↔ youth ↔ adolescent*. They are applied at **query time only** with
  `synonym_graph`, which handles multi-word synonyms correctly, and they do not alter index statistics. The list was written
  before the evaluation and was not tuned on the test queries.

**Mapping.** `title`, `summary`, `content` are BM25 text fields; `sport`, `injury_types`, `audience`, `doc_type`,
`content_scope` are `keyword` fields used for filtering and facet counts. The mapping is `strict`, so unexpected fields are rejected.

## 3. Query processing and ranking (`backend/search_service.mjs`)

1. **Validation** – the query is trimmed and whitespace-collapsed; an empty query returns HTTP 400 `empty_query`;
   queries longer than 300 characters are rejected; filters are parsed from comma-separated parameters.
2. **Scoring query** – `multi_match` of type `best_fields` over `title^3`, `summary^2`, `content`, with `tie_breaker 0.3`:

   score(d, q) = max_f [w_f · BM25_f(d, q)] + 0.3 · Σ_{other f} w_f · BM25_f(d, q)

   where, for each field f,

   BM25_f(d, q) = Σ_{t ∈ q} IDF(t) · tf(t,d) · (k1 + 1) / ( tf(t,d) + k1 · (1 − b + b · |d_f| / avgdl_f) ),
   IDF(t) = ln(1 + (N − n_t + 0.5) / (n_t + 0.5)).

   (Lucene omits the constant (k1 + 1) factor because it does not change the ranking.)
3. **Filters** – applied as a `post_filter` (Boolean `terms` clauses). Selections in different groups are combined with AND;
   selections within a group with OR. Because they are outside the scoring query, **filters never change a document's score
   or the relative order of the remaining documents** (verified by an integration test).
4. **Facet counts** – one `filter` aggregation per facet that applies every *other* selected filter (standard multi-select faceting).
5. **Ranking** – `sort: [_score desc, id asc]`; the id tie-break makes rankings deterministic.
6. **Snippets** – OpenSearch highlighting on `content` (fallback `summary`) with HTML encoding; only `<mark>` tags are rendered.
7. **Explanations** – with `explain=true`, Lucene's score explanation is condensed into per-term contributions (field, term,
   term frequency, IDF, contribution), shown in the UI as “Why this rank?”.

## 4. REST API

| Endpoint | Parameters | Response |
|---|---|---|
| `GET /api/search` | `q` (required), `sport`, `injury`, `audience`, `doctype` (comma-separated), `page`, `size` (≤ 50), `explain` | `{ query, filters, page, size, total, hits[], facets{} }`; each hit has `rank, score, id, title, authors, organisation, year, sport, injury_types, audience, doc_type, content_scope, source_url, licence, snippet, explanation?` |
| `GET /api/facets` | – | all filter values with document counts |
| `GET /api/stats` | – | collection statistics for the home page |
| `GET /api/documents/:id` | id such as `CR-001` | document metadata (no full text) |
| `GET /api/health` | – | `{ status, index, documents }` |

Errors: 400 (`empty_query`, `query_too_long`, `bad_id`), 404 (`not_found`), 503 (`search_unavailable` when OpenSearch is down).

## 5. Frontend

* **Routes** (History API, no router dependency): `/` home, `/search?q=…&sport=…` results, `/saved`, `/about`. All state is in the
  URL, so searches can be bookmarked and the Back button works.
* **Components:** `Header` (logo, compact search, saved count), `Home` (hero search, example queries, live collection
  statistics, SDG 3 panel), `Results` (sticky filter bar, active-filter chips, count, result rows, pagination, empty/no-result/error states),
  `Filters` (All/Cricket/Tennis switch + dropdown menus with live counts), `ResultCard`, `Saved`, `About`, `MedicalNotice`.
* **Design system (dark product-page style):** black `#000000` background with dark grey `#161617` panels, text `#F5F5F7`,
  link blue `#2997FF` and button blue `#0071E3`, orange `#FF8F40` for cricket and green `#3DD68C` for tennis; translucent frosted header, pill
  controls, rounded cards; motion (`frontend/src/motion.js` + the Motion block in `styles.css`): blur-in headline, scroll-scrubbed hero,
  IntersectionObserver section reveals, scroll-lit statement text, count-up statistics, sliding sport switch, staggered result cards,
  animated menus — no animation library, and fully disabled under `prefers-reduced-motion` (content is never hidden without it); system font stack with bundled Inter as the offline fallback. Report/slide charts use palettes
  checked with a colour-blindness validator (blue/orange for series, orange/green for sports). Text colours meet WCAG AA contrast on their
  backgrounds; visible focus rings; skip link; labelled form controls; `aria-live` result counts; responsive layout (tested at 390 px phone width); on
  mobile the filter bar wraps and dropdown menus open full-width.
* **Safety:** a persistent notice states that results are general information, not medical advice, and recommends consulting
  a qualified professional. The system never generates advice; every result is a link to the publisher's own document.

## 6. Collection pipeline (`dataset/scripts/`)

`collect_europepmc.mjs`, `collect_europepmc_cited.mjs` → candidates · `collect_itf_crossref.mjs` → ITF candidates ·
`fetch_web_sources.mjs` → verified web text · `fetch_papers.mjs` → verified paper records and open-access full text ·
`build_collection.mjs` → `documents.json` · `validate_dataset.mjs` → constraint checks · `verification_report.mjs` → link re-check.
See `dataset/DATASET_DOCUMENTATION.md`.

## 7. Evaluation pipeline (`evaluation/`)

`build_pools.mjs` (blind pools: top-20 of three BM25 configurations + metadata matches) → judgements
(`judging/judgements_input.mjs`) → `build_qrels.mjs` → `qrels.csv` → `run_evaluation.mjs` (P@10, strict P@10, nDCG@10,
paired randomisation test) → `results/`. See `evaluation/README.md`.

## 8. Design decisions

| Decision | Reason |
|---|---|
| OpenSearch rather than raw Lucene | Preferred by the brief; BM25 is the default Lucene similarity; gives analysis, highlighting and aggregations without custom Java code. |
| Node.js for every component | One runtime for collection, API, evaluation, tests and document generation; simpler installation for the marker. |
| Multi-field BM25 with boosts | Titles and abstracts are concise, information-dense summaries; full texts are long. Boosting avoids long papers dominating only through length. |
| Post-filter for facets | Keeps the ranking purely BM25 while letting users narrow results (requirement: filters must not replace the model). |
| Query-time synonyms only | Avoids inflating index statistics; easy to switch off for ablation. |
| Bounded extracts for unlicensed pages | Respects copyright while keeping pages searchable; original always linked. |
| Stable document ids | Relevance judgements stay valid when the collection changes. |
