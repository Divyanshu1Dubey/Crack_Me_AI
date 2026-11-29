# Original question banks (written for CrackCMS)

Banks that are **our own writing**, not past papers or recalls: the nursing bank (`nursing/`) and the BCBR
research-methods bank (`bcbr/`). They are loaded by `python manage.py load_original_bank` (release step, idempotent:
it adds new questions, never overwrites one an editor has changed, never deletes).

## File format

One JSON file per subject: `backend/fixtures/original/<bank>/<SUBJECT_CODE>.json`.

```json
{
  "bank": "nursing",
  "subject": {"code": "NUR-FON", "name": "Fundamentals of Nursing (Nursing)"},
  "questions": [
    {
      "id": "NUR-FON-001",
      "topic": "Vital signs",
      "difficulty": "easy",
      "question": "Question stem, complete and self-contained.",
      "options": {"A": "...", "B": "...", "C": "...", "D": "..."},
      "answer": "B",
      "explanation": "Why B is correct and why A, C and D are not, in 2 to 5 sentences.",
      "reference": "A real, existing source: title, edition, chapter or section (no invented page numbers)",
      "verified": false,
      "verification_note": ""
    }
  ]
}
```

- `id`: `<SUBJECT_CODE>-<3 digits>`, unique, never reused or renumbered.
- `difficulty`: `easy`, `medium` or `hard` (aim for about 30 / 50 / 20 %).
- `answer`: exactly one of `A`, `B`, `C`, `D`. Spread keys evenly (each letter about a quarter).
- `verified` / `verification_note`: written only by the independent checker (see below). The loader imports only
  questions with `"verified": true`.
- `duplicate_of` (optional): the id of the question this one repeats. Set when the banks are compared across files
  (two writers can cover the same fact); the loader skips it, so a practice test never serves both twins. The
  checker's `verified` verdict stays as it was.
- `reference`: separate several sources with `"; "`. Students see as many whole sources as fit in 200 characters;
  every source is kept (`Question.textbook_references`).

## Writing rules

1. **Original.** Write every question yourself. Never copy, translate or closely paraphrase a question from a past
   paper (NORCET, AIIMS, state nursing exams, NPTEL/BCBR assignments, UPSC), a coaching test series, a question
   bank, a dataset (MedMCQA, MedQA) or a textbook's exercises. Facts are free; wording and question design are not.
2. **One best answer.** Exactly one option is correct; the other three are plausible but clearly wrong for a
   reason the explanation states. No "all of the above", "none of the above" or "both A and B".
3. **Accurate and current.** Use current standard practice and current Indian guidance where it applies (Indian
   Nursing Council syllabus areas; MoHFW/NHM programmes; the Universal Immunization Programme schedule; NTEP; ICMR
   ethical guidelines 2017; New Drugs and Clinical Trials Rules 2019; CTRI registration). If a fact changed
   recently, use the current one and say so in the explanation. If you are not sure a fact is right, leave the
   question out.
4. **Safe.** No question may teach an unsafe practice as correct. Drug doses only where they are standard and
   unambiguous (e.g. a drip-rate or dose calculation with the numbers given in the stem).
5. **Clear stems.** Complete sentences, no trick wording, no double negatives. Clinical vignettes are welcome.
   Write "Which of the following ...?" or a direct question; avoid "Not" questions unless the NOT is in capitals.
6. **References.** Name a real source a student could find: preferably an openly licensed one (Open RN textbooks,
   CC BY 4.0; WHO, ICMR, MoHFW, NTEP, CDC guidance) or a standard textbook by title and chapter. Never invent a
   source, edition, chapter or page.
7. **No personal data, no images**, plain text only (Unicode symbols such as ≥, µ, ° are fine).

## Checking rules (the independent checker)

For each question: is the key correct, the only defensible answer, and current? Is the explanation right? Is the
stem clear? Does the reference exist? Does the question look copied from a known source? Then:

- correct → set `"verified": true` and a short `verification_note` ("Key and explanation checked against ...");
- fixable → fix the stem, options, key or explanation, set `"verified": true`, and say what was changed;
- doubtful or wrong → set `"verified": false` with the reason (the loader skips it).

Never mark a question verified on the writer's word alone. AI-drafted and AI-checked questions are labelled as
such on the site (`explanation_origin = ai`); they are not "reviewed by a nurse educator" until one has.
