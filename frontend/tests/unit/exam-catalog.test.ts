/**
 * The exam catalogue (src/lib/examCatalog.ts) that opens the app to every exam: it matches the backend's
 * (backend/questions/exam_catalog.py), the chosen exam follows the profile (the old bug: a "cms" saved in the
 * browser before the profile loaded overrode it), and the onboarding, switcher and Settings use it.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/exam-catalog.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    BANK_SOURCE, EXAMS, EXAM_KEYS, PYQ_BANKS, examKey, mockCardsFor, negativeMarkingLabel, practiceHref, resolveExam,
} from '../../src/lib/examCatalog.ts';
import { EXAM_CODES, EXAM_LABELS } from '../../src/lib/appShellRoutes.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('the frontend catalogue matches the backend one: keys, names, banks and mock patterns', () => {
    const py = read('..', 'backend', 'questions', 'exam_catalog.py');
    const keys = py.match(/EXAM_KEYS = \(([^)]*)\)/)![1].match(/'([a-z_]+)'/g)!.map((k) => k.slice(1, -1));
    assert.deepEqual(keys, [...EXAM_KEYS]);
    for (const key of EXAM_KEYS) {
        const block = py.match(new RegExp(`'${key}': Exam\\(([\\s\\S]*?)\\n    \\),`))![1];
        const exam = EXAMS[key];
        assert.match(block, new RegExp(`name='${exam.name}'`), `${key} name`);
        assert.match(block, new RegExp(`profile_label='${exam.profileLabel}'`), `${key} profile label`);
        assert.match(block, new RegExp(`bank=${exam.bank === null ? 'None' : `'${exam.bank}'`}`), `${key} bank`);
        const mock = block.match(/MockPattern\(questions=(\d+), minutes=(\d+), negative_fraction=([^,]+)(?:, parts=(\d+))?/);
        if (!exam.mock) {
            assert.equal(mock, null, `${key} has no mock`);
            continue;
        }
        assert.ok(mock, `${key} mock`);
        assert.equal(Number(mock![1]), exam.mock.questions, `${key} questions`);
        assert.equal(Number(mock![2]), exam.mock.minutes, `${key} minutes`);
        // "1 / 3" or "0.25"
        const [num, den] = mock![3].split('/').map((part) => Number(part.trim()));
        const fraction = den === undefined ? num : num / den;
        assert.ok(Math.abs(fraction - exam.mock.negativeFraction) < 1e-9, `${key} negative marking`);
        assert.equal(Number(mock![4] ?? 1), exam.mock.parts, `${key} parts`);
    }
    // NEET PG 2026: 180 questions in 210 minutes (PIB, 1 Aug 2026).
    assert.deepEqual([EXAMS.neet_pg.mock!.questions, EXAMS.neet_pg.mock!.minutes], [180, 210]);
});

test('labels, slugs and keys all resolve; the app lists every exam', () => {
    assert.equal(examKey('NEET PG'), 'neet_pg');
    assert.equal(examKey('neet-pg'), 'neet_pg');
    assert.equal(examKey('INI-CET'), 'ini_cet');
    assert.equal(examKey('Medical Officer'), 'cms');
    assert.equal(examKey('MBBS'), 'mbbs');
    assert.equal(examKey('something else'), 'cms');
    assert.equal(examKey(undefined, 'fmge'), 'fmge');
    assert.deepEqual(Object.keys(EXAM_LABELS), [...EXAM_KEYS]);
    assert.equal(EXAM_LABELS.mbbs, 'MBBS');
    assert.equal(EXAM_CODES.neet_pg, 'NEET');
    // FMGE and MBBS practise from the NEET PG bank; USMLE (no bank) opens its page.
    assert.equal(practiceHref('fmge'), '/questions/neet-pg/practice');
    assert.equal(practiceHref('mbbs'), '/questions/neet-pg/practice');
    assert.equal(practiceHref('usmle'), '/usmle');
    assert.equal(practiceHref('cms'), '/questions');
});

test('the profile decides the exam; a browser copy only rescues an old switcher choice over the default', () => {
    // The old bug: "cms" saved in the browser before the profile loaded overrode the profile's NEET PG.
    assert.deepEqual(resolveExam('NEET PG', 'cms'), { exam: 'neet_pg', sync: false });
    // The old switcher saved only in the browser: its choice beats the untouched default and is saved to the profile.
    assert.deepEqual(resolveExam('UPSC CMS', 'fmge'), { exam: 'fmge', sync: true });
    assert.deepEqual(resolveExam('UPSC CMS', 'cms'), { exam: 'cms', sync: false });
    assert.deepEqual(resolveExam('UPSC CMS', null), { exam: 'cms', sync: false });
    assert.deepEqual(resolveExam(null, 'mbbs'), { exam: 'mbbs', sync: false });
    assert.deepEqual(resolveExam('INI-CET', 'neet_pg'), { exam: 'ini_cet', sync: false });
    assert.deepEqual(resolveExam(undefined, 'not-an-exam'), { exam: 'cms', sync: false });
});

test('new accounts choose their exam; the switcher and Settings save it to the profile', () => {
    const register = read('src', 'app', 'register', 'page.tsx');
    assert.match(register, /navigateAfterAuthChange\('\/welcome'\)/);
    assert.match(register, /isAdmin \? '\/admin' : '\/welcome'/);
    assert.match(read('src', 'utils', 'supabase', 'middleware.ts'), /'\/welcome',/);
    const welcome = read('src', 'app', 'welcome', 'page.tsx');
    assert.match(welcome, /EXAM_KEYS\.map/);
    assert.match(welcome, /setActiveTrack\(exam\)/);
    // Only same-site paths are followed after the choice (the sign-in pages' guard: `/\evil.com` is refused).
    assert.match(welcome, /safeInternalPath\(raw, '\/dashboard'\)/);
    const provider = read('src', 'components', 'ExamTrackProvider.tsx');
    assert.match(provider, /authAPI\.updateProfile\(\{ target_exam: EXAMS\[track\]\.profileLabel \}\)/);
    assert.match(provider, /resolveExam\(profileLabel, readCached\(\)\)/);
    assert.match(read('src', 'app', 'settings', 'page.tsx'), /EXAM_KEYS\.map\(\(key\) => \(\s*<option key=\{key\} value=\{EXAMS\[key\]\.profileLabel\}/);
    // '/questions?exam=fmge' opened an empty bank.
    assert.doesNotMatch(read('src', 'components', 'ExamSwitcher.tsx'), /\/questions\?exam=fmge/);
});

test('each exam offers its own full mocks in the official pattern', () => {
    assert.deepEqual(mockCardsFor('neet_pg'), [
        { part: undefined, label: 'NEET PG Full Mock', desc: '180 Qs · 210 min · −¼ of the marks per wrong answer' },
    ]);
    assert.deepEqual(mockCardsFor('ini_cet').map((c) => c.desc), ['200 Qs · 180 min · −⅓ of the marks per wrong answer']);
    // FMGE: two parts of 150 questions, no negative marking.
    assert.deepEqual(mockCardsFor('fmge').map((c) => [c.part, c.label, c.desc]), [
        [1, 'FMGE Mock, Part 1', '150 Qs · 150 min · No negative marking'],
        [2, 'FMGE Mock, Part 2', '150 Qs · 150 min · No negative marking'],
    ]);
    assert.deepEqual(mockCardsFor('mbbs'), []);
    assert.deepEqual(mockCardsFor('usmle'), []);
    assert.equal(negativeMarkingLabel(0), 'No negative marking');
    assert.equal(negativeMarkingLabel(1 / 3), '−⅓ of the marks per wrong answer');
    // The stats endpoint's exam_source labels; INI-CET has its own bank (it was folded into NEET PG on the dashboard).
    assert.deepEqual(BANK_SOURCE, { cms: 'UPSC CMS', neet_pg: 'NEET PG', ini_cet: 'INI-CET', nursing: 'Nursing', bcbr: 'BCBR' });
    assert.deepEqual([...PYQ_BANKS], ['cms', 'neet_pg', 'ini_cet']);
});

test('the state MO, nursing and BCBR tracks: their banks, pages and practice (no unverified pattern)', () => {
    assert.equal(EXAMS.state_mo.bank, 'neet_pg');
    assert.equal(EXAMS.nursing.bank, 'nursing');
    assert.equal(EXAMS.bcbr.bank, 'bcbr');
    for (const key of ['state_mo', 'nursing', 'bcbr'] as const) {
        // No official pattern was verified for these exams: practice tests only.
        assert.equal(EXAMS[key].mock, null, key);
        assert.deepEqual(mockCardsFor(key), [], key);
        assert.ok(existsSync(path.join(FRONTEND, 'src', 'app', ...EXAMS[key].landing.split('/').filter(Boolean), 'page.tsx')), key);
    }
    assert.equal(examKey('NORCET'), 'nursing');
    assert.equal(examKey('State Medical Officer'), 'state_mo');
    assert.equal(examKey('Basic Course in Biomedical Research'), 'bcbr');
    // "Medical Officer" alone stays UPSC CMS, the central medical officer exam.
    assert.equal(examKey('Medical Officer'), 'cms');
    assert.equal(practiceHref('nursing'), '/questions?exam=nursing');
    const welcome = read('src', 'app', 'welcome', 'page.tsx');
    for (const key of ['state_mo', 'nursing', 'bcbr']) assert.match(welcome, new RegExp(`\\n    ${key}: '`), key);
    const simulator = read('src', 'app', 'simulator', 'page.tsx');
    assert.match(simulator, /const mockExam: ExamKey = exam\.mock \? examType : examType === 'mbbs' \? 'neet_pg' : examType;/);
    assert.match(simulator, /test_type: 'mixed', num_questions: practiceCount, exam_type: examType/);
    assert.match(read('src', 'app', 'tests', 'page.tsx'), /const libraryExam = examType === 'fmge' \|\| examType === 'mbbs' \? bankExam : examType;/);
    const sitemap = read('src', 'app', 'sitemap.ts');
    for (const route of ['/nursing', '/bcbr', '/free-medical-books']) assert.match(sitemap, new RegExp(`path: '${route}'`), route);
});

test('the Test Center, simulator, dashboard and AI pages follow the chosen exam', () => {
    const tests = read('src', 'app', 'tests', 'page.tsx');
    assert.match(tests, /useExamTrack\(\)/);
    assert.match(tests, /mockCardsFor\(examKey\)/);
    assert.match(tests, /\{ test_type: type, exam: examType, exam_type: examType \}/);
    // A free student is offered the upgrade instead of a mock the server would refuse to start.
    assert.match(tests, /type === 'full_mock' && !isPremium\) \{\s*showPaywall\('Mock Tests'\)/);
    assert.doesNotMatch(tests, /crack_target_exam/);
    const simulator = read('src', 'app', 'simulator', 'page.tsx');
    assert.doesNotMatch(simulator, /SIMULATOR_EXAM/);
    assert.match(simulator, /test_type: 'full_mock', exam: mockExam/);
    assert.match(simulator, /if \(!isPremium\) \{\s*showPaywall\('Mock Tests'\)/);
    assert.match(simulator, /pyqSimulation\(\{ year: pyqYear, exam_type: bank \}\)/);
    const dashboard = read('src', 'app', 'dashboard', 'page.tsx');
    assert.match(dashboard, /practiceHref\(exam\.key\)/);
    assert.match(dashboard, /Object\.values\(BANK_SOURCE\)\.map/);
    assert.match(read('src', 'app', 'ai-tutor', 'page.tsx'), /exam: examType \}/);
    assert.match(read('src', 'components', 'QuestionComposer', 'useGenerate.ts'), /generateQuestions\(\{ \.\.\.payload, exam: activeTrack \}\)/);
    assert.match(read('src', 'app', 'roadmap', 'page.tsx'), /getHighYieldTopics\(\{ exam: examType \}\)/);
    // /practice draws from the student's bank (questions/views.py practice_queue).
    assert.match(read('src', 'app', 'practice', 'page.tsx'), /\{ mode, count, exam: activeTrack \}/);
});
