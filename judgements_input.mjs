// Graded relevance judgements (2 = highly relevant, 1 = partially relevant).
// Made by the developer acting as assessor, reading title + abstract/summary
// (and checking the indexed text where noted) against the written criteria in
// test_queries.json, on the blind (shuffled, unscored) pools in pools.json.
// Every pooled document NOT listed here was judged 0 (not relevant).
// ASSESSOR lists relevant documents that were NOT in the pool but were found by
// the assessor scanning the full collection title list (TREC "manual run").
export const JUDGEMENTS = {
  Q01: { 2: ['CR-072', 'CR-037', 'CR-022', 'CR-015', 'CR-041', 'CR-058', 'CR-068', 'CR-057', 'CR-049', 'CR-029', 'CR-021', 'CR-043', 'CR-016', 'CR-038', 'CR-003', 'CR-063'],
         1: ['CR-075', 'CR-035', 'CR-074', 'CR-039', 'CR-034', 'CR-019', 'CR-053', 'CR-036', 'CR-056', 'CR-071', 'CR-040', 'CR-044', 'CR-024', 'CR-052', 'CR-062'] },
  Q02: { 2: ['TN-002', 'TN-074', 'TN-065', 'TN-029', 'TN-031', 'TN-069', 'TN-064', 'TN-072', 'TN-066', 'TN-048'],
         1: ['TN-040', 'TN-045', 'TN-028', 'TN-052', 'TN-068', 'TN-039', 'TN-043', 'TN-036', 'TN-037', 'TN-035', 'TN-038', 'TN-071', 'TN-042', 'TN-067', 'TN-020', 'TN-032', 'TN-026'] },
  Q03: { 2: ['CR-042', 'CR-006', 'CR-045'],
         1: ['CR-073', 'CR-075', 'CR-056', 'CR-012', 'CR-070', 'CR-019', 'CR-039', 'CR-069', 'CR-047', 'CR-005', 'CR-052'] },
  Q04: { 2: ['TN-058', 'TN-011', 'TN-022', 'TN-036', 'TN-030', 'TN-063'],
         1: ['TN-019', 'TN-025', 'TN-006', 'TN-035', 'TN-068', 'TN-008', 'TN-032', 'TN-053', 'TN-041', 'TN-015', 'TN-067', 'TN-056'] },
  Q05: { 2: ['CR-018', 'CR-027'],
         1: ['CR-013', 'CR-001', 'CR-033', 'CR-052'] },
  Q06: { 2: ['CR-031', 'CR-034', 'CR-030', 'CR-026', 'CR-048', 'CR-049', 'CR-036', 'CR-040', 'CR-035', 'CR-022'],
         1: ['CR-053', 'CR-003', 'CR-075', 'CR-039', 'CR-056', 'CR-015', 'CR-041', 'CR-052', 'CR-072', 'CR-028', 'CR-044'] },
  Q07: { 2: ['TN-034', 'TN-051', 'TN-033'],
         1: ['CR-073', 'TN-011', 'TN-008', 'TN-038', 'TN-039', 'TN-032', 'TN-035', 'TN-007', 'TN-049', 'TN-036'] },
  Q08: { 2: ['TN-041', 'TN-032', 'TN-038', 'TN-045', 'TN-014', 'TN-075'],
         1: ['TN-009', 'TN-068', 'TN-030', 'TN-074', 'TN-015', 'TN-027', 'TN-018', 'TN-036', 'TN-070', 'TN-029', 'TN-019', 'TN-063', 'TN-002', 'TN-011', 'TN-069'] },
  Q09: { 2: ['TN-005', 'TN-004', 'CR-032'],
         1: ['TN-023', 'CR-069', 'TN-067', 'TN-068', 'TN-070', 'CR-052', 'TN-053', 'TN-075'] },
  Q10: { 2: ['CR-052', 'CR-059', 'CR-019', 'CR-021', 'CR-018', 'CR-007', 'CR-041', 'CR-006', 'CR-070', 'CR-069'],
         1: ['CR-014', 'CR-075', 'CR-056', 'CR-028', 'CR-053', 'CR-047', 'CR-034', 'CR-008', 'CR-043', 'CR-023', 'CR-050', 'CR-022', 'CR-039', 'CR-055', 'CR-057'] },
};

// POST_HOC: documents added to the collection AFTER the pools were built
// (TN-076 replaced the withdrawn TN-055). Judged explicitly for every query.
export const POST_HOC = {
  'TN-076': { Q01: 0, Q02: 0, Q03: 0, Q04: 0, Q05: 0, Q06: 0, Q07: 0, Q08: 1, Q09: 0, Q10: 0 },
};

export const ASSESSOR = {
  Q06: { 2: ['CR-068', 'CR-063', 'CR-062'], note: 'Bowling-workload guidelines/directives for fast bowlers not retrieved in any top-20 run' },
  Q08: { 2: ['TN-039'], 1: ['TN-050', 'TN-057', 'TN-067'], note: 'General tennis injury reviews/guides missing from the pool' },
  Q10: { 2: ['CR-037'], 1: ['CR-062', 'CR-063', 'CR-068'], note: 'Prevention-principles paper and junior workload guidelines missing from the pool' },
};
