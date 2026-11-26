// Integration tests against the live OpenSearch index and the Express API.
// Requires OpenSearch running and the index built (npm run index).
// If OpenSearch is unreachable these tests are SKIPPED (reported as skipped).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@opensearch-project/opensearch';
import { createApp } from '../backend/server.mjs';
import { INDEX_NAME } from '../indexing/index_config.mjs';

const client = new Client({ node: process.env.OPENSEARCH_URL ?? 'http://localhost:9200' });
let available = false;
try { available = (await client.count({ index: INDEX_NAME })).body.count > 0; } catch { available = false; }
const skip = available ? false : 'OpenSearch index not available (start OpenSearch and run npm run index)';

let server, base;
if (available) {
  server = createApp({ client }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
}
test.after(() => server?.close());

const api = async (path) => { const r = await fetch(base + path); return { status: r.status, body: await r.json() }; };
const search = (q, extra = '') => api(`/api/search?q=${encodeURIComponent(q)}${extra}`);

test('index really uses the BM25 similarity with the configured parameters', { skip }, async () => {
  const { body } = await client.indices.getSettings({ index: INDEX_NAME });
  const sim = body[INDEX_NAME].settings.index.similarity.bm25_cc;
  assert.deepEqual({ type: sim.type, k1: sim.k1, b: sim.b }, { type: 'BM25', k1: '1.2', b: '0.75' });
});

test('analysis chain stems and removes question words', { skip }, async () => {
  const { body } = await client.indices.analyze({ index: INDEX_NAME, body: { analyzer: 'en_search_plain', text: 'What injuries do fast bowlers get?' } });
  assert.deepEqual(body.tokens.map((t) => t.token), ['injuri', 'fast', 'bowler', 'get']);
});

test('API health reports 150 indexed documents', { skip }, async () => {
  const { status, body } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(body.documents, 150);
});

for (const [q, check] of [
  ['How can fast bowlers prevent lower-back injuries?', (h) => h.sport.includes('Cricket') && h.injury_types.includes('Back & spine')],
  ['cricket shoulder injury', (h) => h.injury_types.includes('Shoulder')],
  ['hamstring strain cricket', (h) => h.injury_types.includes('Muscle injuries')],
  ['concussion guidelines community cricket', (h) => h.injury_types.includes('Head & concussion') && h.sport.includes('Cricket')],
]) {
  test(`cricket query "${q}" returns on-topic top-3 results`, { skip }, async () => {
    const { body } = await search(q);
    assert.ok(body.total > 0);
    for (const h of body.hits.slice(0, 3)) assert.ok(check(h), `${h.id} ${h.title}`);
  });
}

for (const [q, check] of [
  ['What causes tennis elbow?', (h) => h.injury_types.includes('Elbow')],
  ['lateral epicondylitis treatment', (h) => h.injury_types.includes('Elbow')],
  ['ankle sprain tennis', (h) => h.injury_types.includes('Knee & ankle')],
  ['tennis shoulder injury', (h) => h.injury_types.includes('Shoulder')],
]) {
  test(`tennis query "${q}" returns on-topic top-3 results`, { skip }, async () => {
    const { body } = await search(q);
    for (const h of body.hits.slice(0, 3)) assert.ok(check(h), `${h.id} ${h.title}`);
  });
}

test('synonym expansion: "tennis elbow" finds documents that only say "lateral elbow tendinopathy"', { skip }, async () => {
  const { body } = await search('tennis elbow', '&size=50');
  const target = body.hits.find((h) => h.title.startsWith('Management of Lateral Elbow Tendinopathy'));
  assert.ok(target, 'document using only clinical terminology should be retrieved');
});

test('results are in non-increasing BM25 score order across pages', { skip }, async () => {
  const p1 = (await search('injury prevention')).body.hits;
  const p2 = (await search('injury prevention', '&page=2')).body.hits;
  const scores = [...p1, ...p2].map((h) => h.score);
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] <= scores[i - 1] + 1e-9);
  assert.equal(p2[0].rank, 11);
  assert.ok(!p1.some((h) => p2.some((g) => g.id === h.id)), 'pages do not overlap');
});

for (const [param, field, value] of [
  ['sport', 'sport', 'Tennis'], ['sport', 'sport', 'Cricket'],
  ['injury', 'injury_types', 'Back & spine'], ['injury', 'injury_types', 'Elbow'], ['injury', 'injury_types', 'Head & concussion'],
  ['audience', 'audience', 'Coaches'], ['audience', 'audience', 'Athletes & players'],
  ['doctype', 'doc_type', 'Governing-body resource'], ['doctype', 'doc_type', 'Research article'],
]) {
  test(`filter ${param}=${value} restricts every result`, { skip }, async () => {
    const { body } = await search('injury', `&${param}=${encodeURIComponent(value)}&size=50`);
    assert.ok(body.total > 0);
    for (const h of body.hits) assert.ok([].concat(h[field]).includes(value), `${h.id} lacks ${value}`);
    assert.equal(body.total, body.facets[param].find((f) => f.value === value).count);
  });
}

test('filters narrow results without changing BM25 scores or relative order', { skip }, async () => {
  const all = (await search('shoulder injury prevention', '&size=50')).body.hits;
  const filtered = (await search('shoulder injury prevention', '&sport=Tennis&size=50')).body.hits;
  const expected = all.filter((h) => h.sport.includes('Tennis'));
  // The tennis documents inside the unfiltered top-50 must appear first, in the same order, after filtering.
  assert.ok(expected.length > 5);
  assert.deepEqual(filtered.slice(0, expected.length).map((h) => h.id), expected.map((h) => h.id));
  for (const h of expected) assert.equal(filtered.find((f) => f.id === h.id).score, h.score);
});

test('combined filters are ANDed across groups and ORed within a group', { skip }, async () => {
  const { body } = await search('injury', '&sport=Cricket&doctype=Research%20article,Report&size=50');
  for (const h of body.hits) {
    assert.ok(h.sport.includes('Cricket'));
    assert.ok(['Research article', 'Report'].includes(h.doc_type));
  }
});

test('empty search returns HTTP 400 with an explanatory message', { skip }, async () => {
  const { status, body } = await api('/api/search?q=%20%20');
  assert.equal(status, 400);
  assert.equal(body.error, 'empty_query');
  assert.match(body.message, /enter a search query/i);
});

test('unsuccessful query returns zero results, not an error', { skip }, async () => {
  const { status, body } = await search('xylophone quantum zebra');
  assert.equal(status, 200);
  assert.equal(body.total, 0);
  assert.deepEqual(body.hits, []);
});

test('filter combination with no matches returns zero results', { skip }, async () => {
  const { body } = await search('tennis elbow', '&sport=Cricket&injury=Elbow');
  assert.equal(body.total, 0);
});

test('every result carries the fields the interface displays, and an https source link', { skip }, async () => {
  const { body } = await search('injury', '&size=50');
  for (const h of body.hits) {
    for (const f of ['id', 'title', 'organisation', 'sport', 'injury_types', 'audience', 'doc_type', 'source_url', 'content_scope']) assert.ok(h[f], `${h.id} missing ${f}`);
    assert.match(h.source_url, /^https:\/\//);
  }
});

test('snippets contain only <mark> markup (HTML-encoded otherwise)', { skip }, async () => {
  const { body } = await search('tennis elbow <script>');
  for (const h of body.hits) if (h.snippet) assert.ok(!/<(?!\/?mark>)/.test(h.snippet), h.snippet);
});

test('explain mode returns BM25 term contributions', { skip }, async () => {
  const { body } = await api('/api/search?q=tennis%20elbow&explain=true');
  const ex = body.hits[0].explanation;
  assert.ok(ex.length > 0);
  assert.ok(ex.every((t) => t.idf > 0 && t.score > 0));
});

test('document, facets and stats endpoints; unknown ids and endpoints are handled', { skip }, async () => {
  assert.equal((await api('/api/documents/CR-001')).body.id, 'CR-001');
  assert.equal((await api('/api/documents/CR-999')).status, 404);
  assert.equal((await api('/api/documents/abc')).status, 400);
  assert.equal((await api('/api/nope')).status, 404);
  const facets = (await api('/api/facets')).body;
  assert.equal(facets.sport.reduce((n, f) => n + f.count, 0), 151); // one document is labelled with both sports
  const stats = (await api('/api/stats')).body;
  assert.equal(stats.documents, 150);
});

test('API returns 503 (not a crash) when OpenSearch is unreachable', async () => {
  const down = createApp({ client: new Client({ node: 'http://127.0.0.1:9', requestTimeout: 500 }) }).listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${down.address().port}/api/search?q=elbow`);
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, 'search_unavailable');
  } finally { down.close(); }
});
