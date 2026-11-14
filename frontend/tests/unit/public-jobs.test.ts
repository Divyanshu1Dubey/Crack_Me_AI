/**
 * Public verified openings (lib/publicJobs.ts): only complete API records with official https links become pages,
 * and each opening's JobPosting carries only facts the listing has.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/public-jobs.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jobFromRecord, jobPath, jobPostingSchema } from '../../src/lib/publicJobs.ts';
import { NO_FILTERS, filterOpenings, optionsOf } from '../../src/lib/jobFilters.ts';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const RECORD = {
    id: 12, title: 'Medical Officer (GDMO)', hospital: 'Employees’ State Insurance Corporation', location: 'New Delhi',
    category_name: 'Central government', description: 'Contract posts.\n\nWalk-in interview.', eligibility_summary: 'MBBS with internship',
    salary: 'As per notification', apply_link: 'https://esic.gov.in/recruitments', source_url: 'https://esic.gov.in/recruitments',
    posted_at: '2026-11-01T10:00:00Z', expires_at: '2026-11-30T18:30:00Z', last_verified_at: '2026-11-10T09:00:00Z',
};

test('only complete records with https links become public openings', () => {
    assert.equal(jobFromRecord({ ...RECORD, apply_link: 'http://esic.gov.in' }), null);
    assert.equal(jobFromRecord({ ...RECORD, source_url: '' }), null);
    assert.equal(jobFromRecord({ ...RECORD, title: '' }), null);
    assert.equal(jobFromRecord({ ...RECORD, id: '12' }), null);
    assert.equal(jobFromRecord(null), null);
    const job = jobFromRecord(RECORD)!;
    assert.equal(job.organisation, 'Employees’ State Insurance Corporation');
    assert.equal(jobPath(job), '/government-doctor-jobs/openings/12');
});

test('JobPosting carries the listing facts and nothing invented', () => {
    const schema = jobPostingSchema(jobFromRecord(RECORD)!);
    assert.equal(schema['@type'], 'JobPosting');
    assert.equal(schema.datePosted, '2026-11-01');
    assert.equal(schema.validThrough, '2026-11-30T18:30:00Z');
    assert.equal(schema.hiringOrganization.name, 'Employees’ State Insurance Corporation');
    assert.equal(schema.jobLocation.address.addressCountry, 'IN');
    assert.equal(schema.jobLocation.address.addressLocality, 'New Delhi');
    assert.equal(schema.description, '<p>Contract posts.</p><p>Walk-in interview.</p><p>Eligibility: MBBS with internship</p>');
    assert.ok(!('baseSalary' in schema) && !('employmentType' in schema));
    const open = jobPostingSchema(jobFromRecord({ ...RECORD, expires_at: null, description: '<b>x</b>' })!);
    assert.ok(!('validThrough' in open));
    assert.match(open.description, /&lt;b&gt;x&lt;\/b&gt;/);
});

test('the list page has no JobPosting; each opening page has it; the sitemap lists them', () => {
    const list = readFileSync(path.join(SRC, 'app', 'government-doctor-jobs', 'openings', 'page.tsx'), 'utf8');
    const detail = readFileSync(path.join(SRC, 'app', 'government-doctor-jobs', 'openings', '[id]', 'page.tsx'), 'utf8');
    assert.doesNotMatch(list, /jobPostingSchema/);
    assert.match(detail, /jobPostingSchema\(job\)/);
    assert.match(detail, /notFound\(\)/);
    const sitemap = readFileSync(path.join(SRC, 'app', 'sitemap.ts'), 'utf8');
    assert.match(sitemap, /'\/government-doctor-jobs\/openings'/);
    assert.match(sitemap, /\.\.\.jobRoutes/);
});

test('the openings list filters in the browser without hiding anything from the server render', () => {
    const now = new Date('2026-11-14T00:00:00Z');
    const base = jobFromRecord(RECORD)!;
    const jobs = [
        base,
        { ...base, id: 13, title: 'Senior Resident (Anaesthesia)', organisation: 'AIIMS New Delhi', location: 'New Delhi', category: 'Institute', expiresAt: '2027-01-15T00:00:00Z' },
        { ...base, id: 14, title: 'Assistant Surgeon', organisation: 'Tamil Nadu MRB', location: 'Chennai', category: 'State government', expiresAt: null },
    ];
    assert.equal(filterOpenings(jobs, NO_FILTERS, now).length, 3);
    assert.deepEqual(optionsOf(jobs, 'location'), ['Chennai', 'New Delhi']);
    assert.deepEqual(filterOpenings(jobs, { ...NO_FILTERS, location: 'New Delhi' }, now).map((j) => j.id), [12, 13]);
    assert.deepEqual(filterOpenings(jobs, { ...NO_FILTERS, category: 'State government' }, now).map((j) => j.id), [14]);
    // 16 days left for #12; an opening without a deadline is never "closing soon"
    assert.deepEqual(filterOpenings(jobs, { ...NO_FILTERS, closingWithinDays: 30 }, now).map((j) => j.id), [12]);
    assert.deepEqual(filterOpenings(jobs, { ...NO_FILTERS, q: 'senior anaesthesia' }, now).map((j) => j.id), [13]);
    assert.deepEqual(filterOpenings(jobs, { ...NO_FILTERS, q: 'walk-in' }, now).map((j) => j.id), [12, 13, 14]); // description words
    assert.equal(jobPath({ id: 13 }), '/government-doctor-jobs/openings/13');

    const page = readFileSync(path.join(SRC, 'app', 'government-doctor-jobs', 'openings', 'page.tsx'), 'utf8');
    assert.match(page, /<OpeningsList jobs=\{jobs\} \/>/);
    assert.match(page, /defaultTopics=\{\['jobs'\]\}/);
    const list = readFileSync(path.join(SRC, 'components', 'jobs', 'OpeningsList.tsx'), 'utf8');
    assert.doesNotMatch(list, /^import (?!type )[^\n]*from '@\/lib\/(blog|publicJobs)'/m, 'no heavy modules in the client bundle');
    assert.match(list, /import type \{ PublicJob \} from '@\/lib\/publicJobs'/);
});
