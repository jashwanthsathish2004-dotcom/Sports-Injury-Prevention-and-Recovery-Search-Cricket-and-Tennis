// OpenSearch index definition for the Crease & Court collection.
//
// Retrieval model: Okapi BM25 (Lucene BM25Similarity), configured explicitly
// with the standard parameters k1 = 1.2 (term-frequency saturation) and
// b = 0.75 (document-length normalisation) on every full-text field.
//
// Text pipeline (identical for documents and queries, except for synonyms):
//   standard tokenizer (Unicode word boundaries)
//   -> possessive stripping ("bowler's" -> "bowler")
//   -> lowercasing -> ASCII folding ("Achilles" / accents)
//   -> English stop-word removal
//   -> Porter stemming ("injuries" -> "injuri", "prevention" -> "prevent")
// At query time only:
//   - question/filler words typical of natural-language queries ("how", "what",
//     "information", "available", "resources", ...) are removed, because they are
//     not in Lucene's English stop list but carry no topical meaning;
//   - a small curated synonym graph expands clinical and colloquial terms
//     (e.g. "tennis elbow" <-> "lateral epicondylitis").
import fs from 'node:fs';

export const INDEX_NAME = process.env.INDEX_NAME ?? 'sports_injury_docs';

export const BM25_PARAMS = { k1: 1.2, b: 0.75 };

// Query-only stop words for question-style queries (see report, section 2.7).
export const QUERY_FILLER_WORDS = ['how', 'what', 'which', 'why', 'who', 'when', 'where', 'can', 'could', 'do', 'does', 'did', 'should', 'would', 'information', 'available', 'resource', 'resources', 'discuss', 'discusses', 'examine', 'examines', 'find', 'tell', 'me', 'about', 'regarding', 'common', 'any'];

export function loadSynonyms(file = new URL('./synonyms.txt', import.meta.url)) {
  return fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

export function indexBody({ synonyms = loadSynonyms(), useSynonyms = true, bm25 = BM25_PARAMS } = {}) {
  const searchFilters = ['english_possessive', 'lowercase', 'asciifolding', 'query_filler_stop'];
  if (useSynonyms) searchFilters.push('injury_synonyms');
  searchFilters.push('english_stop', 'english_porter');
  const text = { type: 'text', analyzer: 'en_index', search_analyzer: 'en_search', similarity: 'bm25_cc' };
  return {
    settings: {
      number_of_shards: 1, // single shard => collection-wide (exact) IDF statistics
      number_of_replicas: 0,
      similarity: { bm25_cc: { type: 'BM25', k1: bm25.k1, b: bm25.b } },
      analysis: {
        filter: {
          english_possessive: { type: 'stemmer', language: 'possessive_english' },
          english_stop: { type: 'stop', stopwords: '_english_' },
          query_filler_stop: { type: 'stop', stopwords: QUERY_FILLER_WORDS },
          english_porter: { type: 'stemmer', language: 'english' },
          injury_synonyms: { type: 'synonym_graph', synonyms, expand: true, lenient: false },
        },
        analyzer: {
          en_index: { type: 'custom', tokenizer: 'standard', filter: ['english_possessive', 'lowercase', 'asciifolding', 'english_stop', 'english_porter'] },
          en_search: { type: 'custom', tokenizer: 'standard', filter: searchFilters },
          // Same chain without synonym expansion; used by the evaluation to
          // measure the contribution of the synonym list (ablation).
          en_search_plain: { type: 'custom', tokenizer: 'standard', filter: ['english_possessive', 'lowercase', 'asciifolding', 'query_filler_stop', 'english_stop', 'english_porter'] },
        },
      },
    },
    mappings: {
      dynamic: 'strict',
      properties: {
        id: { type: 'keyword' },
        title: { ...text, fields: { raw: { type: 'keyword' } } },
        summary: text,
        content: text,
        authors: { type: 'text', analyzer: 'standard' },
        organisation: { type: 'text', analyzer: 'standard', fields: { raw: { type: 'keyword' } } },
        journal: { type: 'keyword' },
        year: { type: 'integer' },
        date_label: { type: 'keyword', index: false },
        sport: { type: 'keyword' },
        injury_types: { type: 'keyword' },
        audience: { type: 'keyword' },
        doc_type: { type: 'keyword' },
        content_scope: { type: 'keyword' },
        source_collection: { type: 'keyword' },
        source_url: { type: 'keyword', index: false },
        doi: { type: 'keyword' },
        pmid: { type: 'keyword' },
        pmcid: { type: 'keyword' },
        licence: { type: 'keyword', index: false },
        word_count: { type: 'integer' },
      },
    },
  };
}
