// Analyses the user study once real data has been recorded.
//   node evaluation/user_study/analyse_user_study.mjs
// Reads recording.csv and questionnaire_responses.csv (copies of the templates,
// filled in during sessions). Rows with empty measurements are ignored. If no
// data has been entered the script says so and exits — it never invents values.
import fs from 'node:fs';

/** Standard SUS scoring (Brooke, 1996). responses: array of 10 integers 1..5. */
export function susScore(responses) {
  if (responses.length !== 10 || responses.some((r) => !Number.isInteger(r) || r < 1 || r > 5)) throw new Error('SUS needs ten responses between 1 and 5');
  const sum = responses.reduce((s, r, i) => s + (i % 2 === 0 ? r - 1 : 5 - r), 0);
  return sum * 2.5;
}

export function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.filter(Boolean).map((l) => {
    const cells = []; let cur = ''; let q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch; }
    cells.push(cur);
    return Object.fromEntries(cols.map((c, i) => [c, (cells[i] ?? '').trim()]));
  });
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const sd = (xs) => { const m = mean(xs); return xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : NaN; };

export function analyse(recordRows, questRows) {
  const tasks = recordRows.filter((r) => r.seconds !== '');
  const quest = questRows.filter((r) => r.sus1 !== '');
  if (!tasks.length && !quest.length) return null;
  const out = { participants: new Set([...tasks, ...quest].map((r) => r.participant)).size, systems: {} };
  for (const sys of ['A', 'B']) {
    const t = tasks.filter((r) => r.system === sys);
    const q = quest.filter((r) => r.system === sys);
    const sus = q.map((r) => susScore([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => Number(r[`sus${i}`]))));
    out.systems[sys] = {
      tasks: t.length,
      mean_seconds: mean(t.map((r) => Number(r.seconds))), sd_seconds: sd(t.map((r) => Number(r.seconds))),
      mean_clicks: mean(t.map((r) => Number(r.clicks))),
      mean_relevant_saved: mean(t.map((r) => Number(r.saved_relevant))),
      success_rate: mean(t.map((r) => (/^(1|yes|true|y)$/i.test(r.success) ? 1 : 0))),
      sus_per_participant: Object.fromEntries(q.map((r, i) => [r.participant, sus[i]])),
      mean_sus: mean(sus), sd_sus: sd(sus),
      mean_q1_relevant: mean(q.map((r) => Number(r.q1_relevant))), mean_q2_trust: mean(q.map((r) => Number(r.q2_trustworthy))), mean_q3_confident: mean(q.map((r) => Number(r.q3_confident))),
    };
  }
  out.preferences = quest.filter((r) => r.preference).reduce((m, r) => ({ ...m, [r.preference]: (m[r.preference] ?? 0) + 1 }), {});
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = new URL('./', import.meta.url);
  const read = (name) => (fs.existsSync(new URL(name, dir)) ? parseCsv(fs.readFileSync(new URL(name, dir), 'utf8')) : []);
  const result = analyse(read('recording.csv'), read('questionnaire_responses.csv'));
  if (!result) {
    console.log('No user-study data found. Copy the templates to recording.csv and questionnaire_responses.csv,');
    console.log('fill them in during real sessions, then run this script again. (No results are reported.)');
    process.exit(0);
  }
  console.log(JSON.stringify(result, null, 2));
  fs.writeFileSync(new URL('./user_study_results.json', dir), JSON.stringify(result, null, 2));
  console.log('\nDescriptive only: with ~5 participants no significance testing is appropriate.');
}
