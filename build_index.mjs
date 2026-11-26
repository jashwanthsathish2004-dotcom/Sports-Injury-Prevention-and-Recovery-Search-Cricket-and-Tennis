// Creates the OpenSearch index (BM25 similarity + English analysis chain) and
// bulk-loads dataset/collection/documents.json.
//   node indexing/build_index.mjs            (uses OPENSEARCH_URL, default http://localhost:9200)
import fs from 'node:fs/promises';
import { Client } from '@opensearch-project/opensearch';
import { INDEX_NAME, indexBody } from './index_config.mjs';

export const OPENSEARCH_URL = process.env.OPENSEARCH_URL ?? 'http://localhost:9200';
const INDEXED_FIELDS = ['id', 'title', 'summary', 'content', 'authors', 'organisation', 'journal', 'year', 'date_label', 'sport', 'injury_types', 'audience', 'doc_type', 'content_scope', 'source_collection', 'source_url', 'doi', 'pmid', 'pmcid', 'licence', 'word_count'];

export async function buildIndex({ client = new Client({ node: OPENSEARCH_URL }), index = INDEX_NAME, quiet = false } = {}) {
  const log = quiet ? () => {} : console.log;
  const docs = JSON.parse(await fs.readFile(new URL('../dataset/collection/documents.json', import.meta.url)));

  if ((await client.indices.exists({ index })).body) {
    await client.indices.delete({ index });
    log(`deleted existing index "${index}"`);
  }
  await client.indices.create({ index, body: indexBody() });
  log(`created index "${index}" (BM25 k1=1.2, b=0.75; english analyzer; query-time synonyms)`);

  const body = docs.flatMap((d) => [{ index: { _index: index, _id: d.id } }, Object.fromEntries(INDEXED_FIELDS.map((f) => [f, d[f] ?? null]))]);
  const res = await client.bulk({ body, refresh: 'wait_for' });
  if (res.body.errors) {
    const firstErr = res.body.items.find((i) => i.index.error);
    throw new Error(`bulk indexing failed: ${JSON.stringify(firstErr.index.error)}`);
  }
  const { body: count } = await client.count({ index });
  log(`indexed ${count.count} documents`);

  if (!quiet) {
    // Show the analysis chain on a sample query so the preprocessing is transparent.
    const sample = "How can fast bowlers prevent lower-back injuries?";
    for (const analyzer of ['en_search_plain', 'en_search']) {
      const { body: a } = await client.indices.analyze({ index, body: { analyzer, text: sample } });
      log(`${analyzer.padEnd(16)} "${sample}" -> [${a.tokens.map((t) => t.token).join(', ')}]`);
    }
  }
  return count.count;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildIndex().catch((e) => { console.error('Indexing failed:', e.message, '\nIs OpenSearch running at', OPENSEARCH_URL, '?'); process.exit(1); });
}
