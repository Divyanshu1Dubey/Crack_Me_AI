/**
 * Editorial workflow values of the blog: the mirror of backend/blog_engine/editorial_options.py
 * (tests/unit/blog-editorial.test.ts compares the two files).
 *
 * Visibility is `is_published`; the editorial status always agrees with it: a live post is Published or Needs
 * update, any other post is in one of the other states. "Medically reviewed" needs a recorded review by a verified
 * reviewer (POST /api/blog/posts/<id>/medical-review/), never just a status.
 */

export type EditorialStatus =
    | 'researching' | 'draft' | 'source_verified' | 'awaiting_medical_review' | 'medically_reviewed'
    | 'editorial_approved' | 'published' | 'needs_update' | 'archived';

export const EDITORIAL_STATUSES: { value: EditorialStatus; label: string }[] = [
    { value: 'researching', label: 'Researching' },
    { value: 'draft', label: 'Draft' },
    { value: 'source_verified', label: 'Source verified' },
    { value: 'awaiting_medical_review', label: 'Awaiting medical review' },
    { value: 'medically_reviewed', label: 'Medically reviewed' },
    { value: 'editorial_approved', label: 'Editorial approved' },
    { value: 'published', label: 'Published' },
    { value: 'needs_update', label: 'Needs update' },
    { value: 'archived', label: 'Archived' },
];

export const LIVE_STATUSES: EditorialStatus[] = ['published', 'needs_update'];

export const ARTICLE_TYPES: { value: string; label: string }[] = [
    { value: 'medical_explainer', label: 'Medical explainer' },
    { value: 'disease_guide', label: 'Disease guide' },
    { value: 'clinical_concept', label: 'Clinical concept' },
    { value: 'exam_guide', label: 'Exam preparation guide' },
    { value: 'case_discussion', label: 'Clinical case discussion' },
    { value: 'research_summary', label: 'Research summary' },
    { value: 'guideline_explainer', label: 'Guideline explainer' },
    { value: 'drug_class_guide', label: 'Drug-class guide' },
    { value: 'diagnostic_approach', label: 'Diagnostic approach' },
    { value: 'differential_diagnosis', label: 'Differential diagnosis' },
    { value: 'terminology', label: 'Medical terminology' },
    { value: 'public_health', label: 'Public health explainer' },
    { value: 'career_guidance', label: 'Career guidance' },
    { value: 'recruitment_update', label: 'Recruitment update' },
    { value: 'comparison', label: 'Comparison' },
    { value: 'revision_notes', label: 'Revision notes' },
    { value: 'faq', label: 'Frequently asked questions' },
    { value: 'evidence_based_practice', label: 'Evidence-based practice' },
    { value: 'medical_technology', label: 'Medical technology' },
    { value: 'infographic', label: 'Educational infographic' },
];

export const FEEDBACK_REASONS: { value: string; label: string }[] = [
    { value: 'inaccurate', label: 'Something is wrong' },
    { value: 'outdated', label: 'It is out of date' },
    { value: 'unclear', label: 'It is hard to follow' },
    { value: 'missing', label: 'Something is missing' },
    { value: 'other', label: 'Other' },
];

export const FEEDBACK_COMMENT_MAX = 1000;

export function articleTypeLabel(value: string | undefined): string {
    return ARTICLE_TYPES.find((t) => t.value === value)?.label ?? '';
}

export function statusLabel(value: string | undefined): string {
    return EDITORIAL_STATUSES.find((s) => s.value === value)?.label ?? '';
}

/**
 * The statuses an editor may choose for a post in this publish state (the backend's check_status_change):
 * Published / Needs update while live; otherwise the pre-publication states and Archived, with Medically reviewed
 * only while a current review is recorded.
 */
export function statusChoices(isPublished: boolean, hasCurrentReview: boolean): { value: EditorialStatus; label: string }[] {
    if (isPublished) return EDITORIAL_STATUSES.filter((s) => LIVE_STATUSES.includes(s.value));
    return EDITORIAL_STATUSES.filter(
        (s) => !LIVE_STATUSES.includes(s.value) && (s.value !== 'medically_reviewed' || hasCurrentReview),
    );
}

/**
 * The revision-history note an admin starts from when applying a proposal (/admin/blog/revisions). A new article's
 * first text (backend seed_data/drafts/) is not a rewrite; AI-assisted research is always disclosed.
 */
export function defaultApplyNote(revision: { ai_assisted: boolean; is_new_article?: boolean }): string {
    if (revision.is_new_article) {
        return revision.ai_assisted
            ? 'Article written with AI-assisted research, with references; edited by the CrackCMS team.'
            : 'First version of the article, with references.';
    }
    return revision.ai_assisted
        ? 'Article rewritten and expanded with AI-assisted research, with references; edited by the CrackCMS team.'
        : 'Article rewritten and expanded, with references.';
}

/** The status that agrees with the publish checkbox (the backend's synced_status). */
export function syncedStatus(isPublished: boolean, status: EditorialStatus): EditorialStatus {
    const live = LIVE_STATUSES.includes(status);
    if (isPublished && !live) return 'published';
    if (!isPublished && live) return 'draft';
    return status;
}

/** A doctor's review shown on an article (the API's `medical_review`; null when there is none to show). */
export interface MedicalReview {
    slug: string;
    name: string;
    qualifications: string;
    specialty: string;
    registration: string;
    profileUrl: string;
    reviewedOn: string;
}

export function medicalReviewFromRecord(value: unknown): MedicalReview | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const r = value as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const name = text(r.name);
    const reviewedOn = text(r.reviewed_on);
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn)) return undefined;
    const profileUrl = text(r.profile_url);
    return {
        slug: text(r.slug),
        name,
        qualifications: text(r.qualifications),
        specialty: text(r.specialty),
        registration: text(r.registration),
        profileUrl: /^https:\/\/\S+$/i.test(profileUrl) ? profileUrl : '',
        reviewedOn,
    };
}
