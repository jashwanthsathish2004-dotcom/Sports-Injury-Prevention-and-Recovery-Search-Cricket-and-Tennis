// Search service: turns a user query + filters into an OpenSearch BM25 request
// and maps the response for the API. The SAME builder is used by the
// evaluation scripts, so the evaluated ranking is exactly the deployed ranking.
import { INDEX_NAME } from '../indexing/index_config.mjs';

export const FACETS = { sport: 'sport', injury: 'injury_types', audience: 'audience', doctype: 'doc_type' };
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_QUERY_LENGTH = 300;

// Retrieval configurations. "deployed" is what the web application uses;
// the others are ablations reported in the evaluation.
export const VARIANTS = {
  deployed: { label: 'BM25 multi-field + synonyms (deployed)', fields: ['title^3', 'summary^2', 'content'], analyzer: 'en_search' },
  multifield_nosyn: { label: 'BM25 multi-field, no synonyms', fields: ['title^3', 'summary^2', 'content'], analyzer: 'en_search_plain' },
  content_only: { label: 'BM25 single field (content), no synonyms', fields: ['content'], analyzer: 'en_search_plain' },
};

export class ValidationError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Normalise raw request input into a validated search specification. */
export function parseSearchParams(raw = {}) {
  const q = String(raw.q ?? '').trim().replace(/\s+/g, ' ');
  if (!q) throw new ValidationError('empty_query', 'Please enter a search query, for example "fast bowler back injury".');
  if (q.length > MAX_QUERY_LENGTH) throw new ValidationError('query_too_long', `Queries are limited to ${MAX_QUERY_LENGTH} characters.`);
  const filters = {};
  for (const [param, field] of Object.entries(FACETS)) {
    const v = raw[param];
    const values = (Array.isArray(v) ? v : v ? String(v).split(',') : []).map((s) => s.trim()).filter(Boolean);
    if (values.length) filters[field] = [...new Set(values)];
  }
  const size = Math.min(Math.max(parseInt(raw.size ?? DEFAULT_PAGE_SIZE, 10) || DEFAULT_PAGE_SIZE, 1), 50);
  const page = Math.max(parseInt(raw.page ?? 1, 10) || 1, 1);
  return { q, filters, size, page, explain: raw.explain === 'true' || raw.explain === true };
}

/**
 * Build the OpenSearch request body.
 * - The BM25 relevance score comes only from the multi_match clause (scoring context).
 * - Filters are applied as a post_filter (non-scoring), so they narrow the result
 *   set without changing any document's BM25 score, and facet counts can be
 *   computed per facet with all *other* filters applied (standard faceted search).
 */
export function buildSearchBody({ q, filters = {}, size = DEFAULT_PAGE_SIZE, page = 1, explain = false }, variant = 'deployed') {
  const v = VARIANTS[variant];
  if (!v) throw new Error(`unknown variant ${variant}`);
  const filterClauses = (exclude) => Object.entries(filters).filter(([f]) => f !== exclude).map(([f, vals]) => ({ terms: { [f]: vals } }));
  const aggs = {};
  for (const field of Object.values(FACETS)) {
    aggs[field] = { filter: { bool: { filter: filterClauses(field) } }, aggs: { values: { terms: { field, size: 20 } } } };
  }
  return {
    from: (page - 1) * size,
    size,
    track_total_hits: true,
    explain,
    query: {
      multi_match: {
        query: q,
        fields: v.fields,
        type: 'best_fields', // score = best field's BM25 + 0.3 x the other fields' BM25
        tie_breaker: 0.3,
        analyzer: v.analyzer,
      },
    },
    post_filter: { bool: { filter: filterClauses(null) } },
    aggs,
    sort: [{ _score: 'desc' }, { id: 'asc' }], // deterministic tie-break
    _source: { excludes: ['content'] },
    highlight: {
      pre_tags: ['<mark>'], post_tags: ['</mark>'], encoder: 'html',
      fields: {
        content: { fragment_size: 240, number_of_fragments: 1, no_match_size: 0 },
        summary: { fragment_size: 240, number_of_fragments: 1, no_match_size: 240 },
      },
    },
  };
}

/** Condense a Lucene explanation tree into the BM25 components per matched term. */
export function summariseExplanation(expl) {
  const terms = [];
  const walk = (node, field) => {
    const m = node.description.match(/^weight\((\w+):(.+?) in \d+\)/);
    if (m) {
      const get = (re) => {
        let found = null;
        const find = (n) => { if (found == null && re.test(n.description)) found = n.value; (n.details ?? []).forEach(find); };
        find(node); return found;
      };
      terms.push({ field: m[1], term: m[2], score: node.value, idf: get(/^idf,/), tf: get(/^(freq|phraseFreq)[,=]/), dl: get(/^dl,/), avgdl: get(/^avgdl,/) });
      return;
    }
    (node.details ?? []).forEach((d) => walk(d, field));
  };
  walk(expl);
  return terms.sort((a, b) => b.score - a.score).slice(0, 8);
}

export function mapResponse(body, spec) {
  const hits = body.hits.hits.map((h, i) => ({
    rank: (spec.page - 1) * spec.size + i + 1,
    score: h._score,
    ...h._source,
    snippet: h.highlight?.content?.[0] ?? h.highlight?.summary?.[0] ?? null,
    ...(h._explanation ? { explanation: summariseExplanation(h._explanation) } : {}),
  }));
  const facets = {};
  for (const [param, field] of Object.entries(FACETS)) {
    facets[param] = body.aggregations[field].values.buckets.map((b) => ({ value: b.key, count: b.doc_count }));
  }
  return { query: spec.q, filters: spec.filters, page: spec.page, size: spec.size, total: body.hits.total.value, hits, facets };
}

export async function search(client, rawParams, { index = INDEX_NAME, variant = 'deployed' } = {}) {
  const spec = parseSearchParams(rawParams);
  const { body } = await client.search({ index, body: buildSearchBody(spec, variant) });
  return mapResponse(body, spec);
}

/** Ranked list of document ids only (used by the evaluation). */
export async function rankedIds(client, q, { k = 10, variant = 'deployed', index = INDEX_NAME, filters = {} } = {}) {
  const { body } = await client.search({ index, body: { ...buildSearchBody({ q, filters, size: k, page: 1 }, variant), aggs: undefined, highlight: undefined, _source: ['id'] } });
  return body.hits.hits.map((h) => ({ id: h._id, score: h._score }));
}
