// Tests for the SUS calculation and the user-study analysis script (synthetic inputs only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { susScore, analyse, parseCsv } from '../evaluation/user_study/analyse_user_study.mjs';

test('SUS scoring follows Brooke (1996)', () => {
  assert.equal(susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);   // neutral everywhere
  assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);  // best possible
  assert.equal(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);    // worst possible
  assert.equal(susScore([4, 2, 4, 1, 4, 2, 5, 2, 4, 2]), 80);   // (3+3+3+4+3+3+4+3+3+3) * 2.5
  assert.throws(() => susScore([3, 3, 3]));
  assert.throws(() => susScore([0, 3, 3, 3, 3, 3, 3, 3, 3, 3]));
});

test('analysis refuses to report anything from the empty templates', () => {
  const rec = parseCsv('participant,consent_given,system,task_set,task,seconds,clicks,saved_total,saved_relevant,success,notes\nP1,,A,1,1.1,,,,,,\n');
  const q = parseCsv('participant,system,sus1,sus2,sus3,sus4,sus5,sus6,sus7,sus8,sus9,sus10,q1_relevant,q2_trustworthy,q3_confident,preference,most_useful,improve\nP1,A,,,,,,,,,,,,,,,,\n');
  assert.equal(analyse(rec, q), null);
});

test('analysis aggregates synthetic data correctly (unit-test fixture, not study data)', () => {
  const rec = parseCsv('participant,consent_given,system,task_set,task,seconds,clicks,saved_total,saved_relevant,success,notes\nX1,Yes,A,1,1.1,100,4,2,2,yes,\nX1,Yes,B,2,2.1,200,8,2,1,no,\n');
  const q = parseCsv('participant,system,sus1,sus2,sus3,sus4,sus5,sus6,sus7,sus8,sus9,sus10,q1_relevant,q2_trustworthy,q3_confident,preference,most_useful,improve\nX1,A,3,3,3,3,3,3,3,3,3,3,4,4,4,A,,\n');
  const r = analyse(rec, q);
  assert.equal(r.systems.A.mean_seconds, 100);
  assert.equal(r.systems.B.success_rate, 0);
  assert.equal(r.systems.A.mean_sus, 50);
  assert.deepEqual(r.preferences, { A: 1 });
});
