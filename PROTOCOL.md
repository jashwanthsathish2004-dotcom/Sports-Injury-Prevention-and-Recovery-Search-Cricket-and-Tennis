# User evaluation protocol (within-subject, ≈5 classmates)

**Status: materials prepared; no participant sessions have been run yet.**
No user-study results exist in this project. Do not report SUS scores, times or
feedback until real sessions have been conducted and recorded with the templates below.

## 1. Aim

To assess whether Crease & Court helps people find reliable cricket and tennis
injury-prevention information more effectively than a general-purpose web search
engine, and how usable the interface is (System Usability Scale).

## 2. Participants and ethics (CS888 coursework requirements)

| Requirement | How it is met |
|---|---|
| Voluntary | Classmates from the CS888 module are invited verbally; nobody is pressured; anyone may stop at any time without giving a reason. |
| Module only | Only students enrolled in CS888. No external participants. |
| Anonymous | No names, emails, student numbers or contact details are recorded. Participants are coded P1–P5. |
| Informed | The information sheet (`information_sheet.md`) is read to/by each participant before starting; verbal agreement is noted as “Yes” on the record sheet. |
| No health data | Participants are **not** asked about their own injuries or health. Tasks are hypothetical information needs. |
| Short | ≈15–20 minutes per session. |
| Data handling | Anonymous CSV files kept in this folder only; used solely for the coursework report. |

## 3. Design

* **Within-subject**: every participant uses both systems.
  * **System A** – Crease & Court (this project, running locally).
  * **System B** – a general web search engine of the participant's usual choice (e.g. Google), in a fresh browser window.
* **Two task sets** of matched difficulty (`tasks.md`): Set 1 (cricket back + tennis elbow) and Set 2 (tennis shoulder + cricket concussion).
* **Counterbalancing** (system order × task set) to limit learning and fatigue effects:

| Participant | First | Second |
|---|---|---|
| P1 | A with Set 1 | B with Set 2 |
| P2 | B with Set 1 | A with Set 2 |
| P3 | A with Set 2 | B with Set 1 |
| P4 | B with Set 2 | A with Set 1 |
| P5 | A with Set 1 | B with Set 2 |

## 4. Measures (as proposed)

| Measure | How it is recorded |
|---|---|
| Task completion time | Observer starts a stopwatch when the task card is read and stops when the participant says “done” (cap: 4 minutes per task). |
| Number of clicks | Observer tallies clicks that open a result/document or apply a filter/page change. |
| Relevant documents saved | System A: the ☆ Save list (count shown in the header). System B: links pasted into a blank note. Observer then checks each saved item against the task's relevance criteria and records how many are relevant. |
| Task success | Whether at least the requested number of relevant documents was saved within 4 minutes. |
| Subjective feedback | Short questionnaire after each system (3 items) + final preference and comments. |
| Usability | System Usability Scale (10 items, 1–5) after each system. |

## 5. Session script (≈18 minutes)

1. (2 min) Read the information sheet; answer questions; confirm the participant is happy to continue. Assign the next code (P1…P5).
2. (1 min) Demonstrate nothing beyond: “type a question, results open the original source, ☆ Save keeps a result”.
3. (≈6 min) First system: two tasks (max 4 min each), then SUS + 3 questions (2 min).
4. (≈6 min) Second system: two tasks, then SUS + 3 questions.
5. (2 min) Final preference and open comments. Clear the Saved list (“Saved” page → Clear saved list) before the next participant.

## 6. Analysis

Fill `recording_template.csv` and `questionnaire_responses_template.csv` (save copies as `recording.csv` and `questionnaire_responses.csv`), then run:

```bash
node evaluation/user_study/analyse_user_study.mjs
```

The script computes SUS per participant and system (standard Brooke 1996 scoring),
mean task time, clicks, relevant documents saved and success rate per system, and
the paired differences. With five participants the results are **descriptive only**;
no statistical significance should be claimed.
