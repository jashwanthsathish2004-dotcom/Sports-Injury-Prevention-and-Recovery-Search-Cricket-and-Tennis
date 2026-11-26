// Unit tests for the evaluation metrics, using hand-computed examples.
import test from 'node:test';
import assert from 'node:assert/strict';
import { precisionAtK, ndcgAtK, dcgAtK, pairedRandomisationTest, parseQrels } from '../evaluation/metrics.mjs';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const qrel = new Map([['A', 2], ['B', 1], ['C', 0], ['D', 2], ['E', 1]]);

test('P@k counts grade >= 1 as relevant and divides by k', () => {
  assert.equal(precisionAtK(['A', 'C', 'B', 'X'], qrel, 4), 0.5);       // A, B relevant
  assert.equal(precisionAtK(['A', 'C', 'B', 'X'], qrel, 4, 2), 0.25);   // strict: only A
  assert.equal(precisionAtK(['A', 'B'], qrel, 10), 0.2);                // short list still divided by k
  assert.equal(precisionAtK([], qrel, 10), 0);
});

test('DCG uses exponential gain and log2(i+1) discount', () => {
  // grades [2,1,0] -> 3/log2(2) + 1/log2(3) + 0 = 3 + 0.6309298
  close(dcgAtK([2, 1, 0], 10), 3 + 1 / Math.log2(3));
});

test('nDCG@k against hand-computed value', () => {
  // ranking A(2) C(0) B(1): DCG = 3 + 0 + 1/log2(4) = 3.5
  // ideal: 2,2,1,1 -> 3 + 3/log2(3) + 1/2 + 1/log2(5)
  const idcg = 3 + 3 / Math.log2(3) + 0.5 + 1 / Math.log2(5);
  close(ndcgAtK(['A', 'C', 'B'], qrel, 10), 3.5 / idcg);
});

test('nDCG is 1 for the ideal ranking and 0 with no relevant documents', () => {
  close(ndcgAtK(['A', 'D', 'B', 'E', 'C'], qrel, 10), 1);
  assert.equal(ndcgAtK(['X', 'Y'], qrel, 10), 0);
  assert.equal(ndcgAtK(['A'], new Map([['A', 0]]), 10), 0);
});

test('nDCG@k only considers the top k for both DCG and IDCG', () => {
  // k = 1: best possible first document has grade 2
  close(ndcgAtK(['B'], qrel, 1), 1 / 3);
  close(ndcgAtK(['D'], qrel, 1), 1);
});

test('paired randomisation test: identical systems p = 1, consistent large difference small p', () => {
  const a = [0.5, 0.6, 0.7, 0.8, 0.9, 0.4, 0.5, 0.6, 0.7, 0.8];
  assert.equal(pairedRandomisationTest(a, a), 1);
  const b = a.map((x) => x - 0.3);
  close(pairedRandomisationTest(a, b), 2 / 1024); // only the observed and fully flipped assignments
});

test('parseQrels reads the CSV format', () => {
  const q = parseQrels('qid,doc_id,relevance,origin\nQ01,CR-001,2,pool\nQ01,CR-002,0,pool\nQ02,TN-001,1,pool\n');
  assert.equal(q.get('Q01').get('CR-001'), 2);
  assert.equal(q.get('Q02').get('TN-001'), 1);
  assert.equal(q.size, 2);
});
