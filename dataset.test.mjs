// Dataset validation tests (no services required).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validate, loadDocuments } from '../dataset/scripts/validate_dataset.mjs';

const docs = loadDocuments();

test('collection passes all validation rules (size 100-150, fields, vocabularies, uniqueness, sport evidence)', () => {
  const r = validate(docs);
  assert.deepEqual(r.errors, []);
  assert.ok(r.counts.documents >= 100 && r.counts.documents <= 150);
});

test('both sports are well represented', () => {
  const cricket = docs.filter((d) => d.sport.includes('Cricket')).length;
  const tennis = docs.filter((d) => d.sport.includes('Tennis')).length;
  assert.ok(cricket >= 60 && tennis >= 60, `cricket ${cricket}, tennis ${tennis}`);
});

test('every document records provenance and verification', () => {
  for (const d of docs) {
    assert.ok(d.source_collection, `${d.id} source_collection`);
    assert.ok(d.verification?.method, `${d.id} verification method`);
    assert.ok(d.licence, `${d.id} licence`);
  }
  const papers = docs.filter((d) => d.source_collection.startsWith('Europe PMC'));
  for (const p of papers) assert.ok(p.doi ? p.verification.doi_registered === true : p.pmid, `${p.id} has a registered DOI or a PubMed id`);
});

test('web sources were fetched successfully (HTTP 2xx) when verified', () => {
  for (const d of docs.filter((x) => x.source_collection.startsWith('Web'))) {
    assert.ok(d.verification.http_status >= 200 && d.verification.http_status < 300, `${d.id} HTTP ${d.verification.http_status}`);
  }
});

test('ids are stable: every document id is recorded in the id map and none is reused', () => {
  const map = JSON.parse(fs.readFileSync(new URL('../dataset/sources/id_map.json', import.meta.url)));
  for (const d of docs) assert.equal(map.ids[d.source_key], d.id);
  for (const retired of Object.keys(map.retired)) assert.ok(!docs.some((d) => d.id === retired), `retired id ${retired} reused`);
});

test('relevance judgements only reference documents that exist', () => {
  const ids = new Set(docs.map((d) => d.id));
  const rows = fs.readFileSync(new URL('../evaluation/qrels.csv', import.meta.url), 'utf8').trim().split('\n').slice(1);
  assert.ok(rows.length > 300);
  for (const r of rows) { const [, id, rel] = r.split(','); assert.ok(ids.has(id), id); assert.ok(['0', '1', '2'].includes(rel)); }
});
