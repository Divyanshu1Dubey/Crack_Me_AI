/**
 * Study profile (Settings -> Study profile): the option lists match the backend (accounts/profile_options.py) and the
 * form's text values become the PATCH body the serializer validates.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/study-profile.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    EDUCATION_OPTIONS, INDIAN_STATES, MAX_PREFERRED_SUBJECTS, PROFILE_SUBJECTS, studyProfilePayload,
} from '../../src/lib/profileOptions.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const backend = readFileSync(path.join(ROOT, 'backend', 'accounts', 'profile_options.py'), 'utf8');

function pyList(name: string): string[] {
    const block = backend.match(new RegExp(`${name} = \\[([\\s\\S]*?)\\n\\]`));
    assert.ok(block, name);
    return [...block![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

test('the option lists are the backend lists', () => {
    assert.deepEqual(INDIAN_STATES, pyList('INDIAN_STATES'));
    assert.deepEqual(PROFILE_SUBJECTS, pyList('PROFILE_SUBJECTS'));
    const education = pyList('EDUCATION_CHOICES'); // value, label, value, label, ...
    assert.deepEqual(EDUCATION_OPTIONS.flatMap((o) => [o.value, o.label]), education);
    assert.match(backend, new RegExp(`MAX_PREFERRED_SUBJECTS = ${MAX_PREFERRED_SUBJECTS}\\b`));
});

test('form values become the PATCH body: empty numbers are null, subjects capped, bio trimmed', () => {
    const body = studyProfilePayload({
        education_status: 'intern', graduation_year: '2025', state: 'Kerala', exam_attempt: '',
        daily_study_hours: '6.5', preferred_subjects: PROFILE_SUBJECTS.slice(0, 10), bio: '  hello  ',
    });
    assert.equal(body.graduation_year, 2025);
    assert.equal(body.exam_attempt, null);
    assert.equal(body.daily_study_hours, 6.5);
    assert.equal(body.preferred_subjects.length, MAX_PREFERRED_SUBJECTS);
    assert.equal(body.bio, 'hello');
});

test('the settings page shows the study profile card', () => {
    const page = readFileSync(path.join(ROOT, 'frontend', 'src', 'app', 'settings', 'page.tsx'), 'utf8');
    assert.match(page, /<StudyProfileCard \/>/);
});
