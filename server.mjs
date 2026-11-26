// REST API for Crease & Court. Thin layer between the React frontend and OpenSearch.
//   GET /api/health          service + index status
//   GET /api/search          BM25 search: q, sport, injury, audience, doctype (comma-separated), page, size, explain
//   GET /api/facets          all filter values with document counts (whole collection)
//   GET /api/stats           collection statistics for the home page
//   GET /api/documents/:id   metadata for one document
// If frontend/dist exists (after `npm run build` in frontend/), it is served at "/".
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@opensearch-project/opensearch';
import { INDEX_NAME } from '../indexing/index_config.mjs';
import { search, ValidationError, FACETS } from './search_service.mjs';

const OPENSEARCH_URL = process.env.OPENSEARCH_URL ?? 'http://localhost:9200';
const PORT = Number(process.env.PORT ?? 8000);

export function createApp({ client = new Client({ node: OPENSEARCH_URL, requestTimeout: 10000 }), index = INDEX_NAME } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/] }));

  const unavailable = (res, err) => {
    console.error('[opensearch]', err.message);
    res.status(503).json({ error: 'search_unavailable', message: 'The search service is temporarily unavailable. Please check that OpenSearch is running and the index has been built.' });
  };

  app.get('/api/health', async (_req, res) => {
    try {
      const { body } = await client.count({ index });
      res.json({ status: 'ok', index, documents: body.count });
    } catch (err) {
      res.status(503).json({ status: 'unavailable', index, message: err.message });
    }
  });

  app.get('/api/search', async (req, res) => {
    try {
      res.json(await search(client, req.query, { index }));
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ error: err.code, message: err.message });
      return unavailable(res, err);
    }
  });

  app.get('/api/facets', async (_req, res) => {
    try {
      const aggs = Object.fromEntries(Object.values(FACETS).map((f) => [f, { terms: { field: f, size: 20 } }]));
      const { body } = await client.search({ index, body: { size: 0, aggs } });
      const out = {};
      for (const [param, field] of Object.entries(FACETS)) out[param] = body.aggregations[field].buckets.map((b) => ({ value: b.key, count: b.doc_count }));
      res.json(out);
    } catch (err) { unavailable(res, err); }
  });

  app.get('/api/stats', async (_req, res) => {
    try {
      const { body } = await client.search({ index, body: { size: 0, aggs: {
        sport: { terms: { field: 'sport' } }, doc_type: { terms: { field: 'doc_type' } },
        organisations: { cardinality: { field: 'organisation.raw' } }, scope: { terms: { field: 'content_scope' } },
        years: { stats: { field: 'year' } },
      } } });
      const a = body.aggregations;
      res.json({
        documents: body.hits.total.value,
        sport: Object.fromEntries(a.sport.buckets.map((b) => [b.key, b.doc_count])),
        doc_type: Object.fromEntries(a.doc_type.buckets.map((b) => [b.key, b.doc_count])),
        content_scope: Object.fromEntries(a.scope.buckets.map((b) => [b.key, b.doc_count])),
        organisations: a.organisations.value, year_min: a.years.min, year_max: a.years.max,
      });
    } catch (err) { unavailable(res, err); }
  });

  app.get('/api/documents/:id', async (req, res) => {
    if (!/^(CR|TN)-\d{3}$/.test(req.params.id)) return res.status(400).json({ error: 'bad_id', message: 'Document ids look like CR-001 or TN-042.' });
    try {
      const { body } = await client.get({ index, id: req.params.id, _source_excludes: 'content' });
      res.json(body._source);
    } catch (err) {
      if (err.meta?.statusCode === 404) return res.status(404).json({ error: 'not_found', message: 'No document with that id.' });
      unavailable(res, err);
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found', message: 'Unknown API endpoint.' }));

  // Serve the built React app (production mode) when available.
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createApp().listen(PORT, () => {
    console.log(`Crease & Court API listening on http://localhost:${PORT}  (OpenSearch: ${OPENSEARCH_URL}, index: ${INDEX_NAME})`);
  });
}
