// Unit tests for query parsing and OpenSearch request construction (no services required).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSearchParams, buildSearchBody, summariseExplanation, ValidationError, VARIANTS } from '../backend/search_service.mjs';
import { indexBody, BM25_PARAMS } from '../indexing/index_config.mjs';

test('empty or whitespace-only queries are rejected with a helpful message', () => {
  for (const q of ['', '   ', undefined]) {
    assert.throws(() => parseSearchParams({ q }), (e) => e instanceof ValidationError && e.code === 'empty_query');
  }
});

test('over-long queries are rejected', () => {
  assert.throws(() => parseSearchParams({ q: 'x'.repeat(301) }), (e) => e.code === 'query_too_long');
});

test('filters are parsed from comma-separated parameters and de-duplicated', () => {
  const s = parseSearchParams({ q: ' tennis  elbow ', sport: 'Tennis', injury: 'Elbow,Elbow', doctype: 'Research article,Report', page: '2', size: '500' });
  assert.equal(s.q, 'tennis elbow');
  assert.deepEqual(s.filters, { sport: ['Tennis'], injury_types: ['Elbow'], doc_type: ['Research article', 'Report'] });
  assert.equal(s.page, 2);
  assert.equal(s.size, 50); // capped
});

test('the scoring query is a BM25 multi_match; filters are non-scoring post_filters', () => {
  const body = buildSearchBody({ q: 'shoulder', filters: { sport: ['Cricket'] }, size: 10, page: 1 });
  assert.equal(body.query.multi_match.query, 'shoulder');
  assert.deepEqual(body.query.multi_match.fields, ['title^3', 'summary^2', 'content']);
  assert.equal(body.query.multi_match.type, 'best_fields');
  assert.ok(!JSON.stringify(body.query).includes('Cricket'), 'filters must not enter the scoring query');
  assert.deepEqual(body.post_filter.bool.filter, [{ terms: { sport: ['Cricket'] } }]);
  assert.deepEqual(body.sort[0], { _score: 'desc' });
});

test('facet aggregations exclude their own filter (multi-select faceting)', () => {
  const body = buildSearchBody({ q: 'x', filters: { sport: ['Tennis'], injury_types: ['Elbow'] } });
  assert.deepEqual(body.aggs.sport.filter.bool.filter, [{ terms: { injury_types: ['Elbow'] } }]);
  assert.deepEqual(body.aggs.injury_types.filter.bool.filter, [{ terms: { sport: ['Tennis'] } }]);
});

test('pagination offsets', () => {
  assert.equal(buildSearchBody({ q: 'x', size: 10, page: 3 }).from, 20);
});

test('evaluation variants differ only in fields and analyzer', () => {
  assert.equal(buildSearchBody({ q: 'x' }, 'content_only').query.multi_match.fields.join(), 'content');
  assert.equal(buildSearchBody({ q: 'x' }, 'multifield_nosyn').query.multi_match.analyzer, 'en_search_plain');
  assert.equal(Object.keys(VARIANTS).length, 3);
});

test('index definition uses BM25 with k1=1.2, b=0.75 on every text field', () => {
  const body = indexBody({ synonyms: ['a, b'] });
  assert.deepEqual(body.settings.similarity.bm25_cc, { type: 'BM25', k1: BM25_PARAMS.k1, b: BM25_PARAMS.b });
  for (const f of ['title', 'summary', 'content']) assert.equal(body.mappings.properties[f].similarity, 'bm25_cc');
  assert.equal(body.settings.number_of_shards, 1);
});

test('explanations are summarised into per-term BM25 components', () => {
  const tree = { value: 5, description: 'max plus 0.3 times others of:', details: [
    { value: 4, description: 'weight(title:elbow in 3) [PerFieldSimilarity], result of:', details: [
      { value: 4, description: 'score(freq=1.0), computed as boost * idf * tf from:', details: [
        { value: 3, description: 'boost', details: [] },
        { value: 2.5, description: 'idf, computed as log(1 + (N - n + 0.5) / (n + 0.5)) from:', details: [] },
        { value: 0.53, description: 'tf, computed as freq / (freq + k1 * (1 - b + b * dl / avgdl)) from:', details: [
          { value: 1, description: 'freq, occurrences of term within document', details: [] },
          { value: 4, description: 'dl, length of field', details: [] },
          { value: 9.1, description: 'avgdl, average length of field', details: [] }] }] }] }] };
  const [t] = summariseExplanation(tree);
  assert.deepEqual({ field: t.field, term: t.term, idf: t.idf, tf: t.tf, dl: t.dl }, { field: 'title', term: 'elbow', idf: 2.5, tf: 1, dl: 4 });
});
