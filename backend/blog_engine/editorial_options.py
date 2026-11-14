"""Editorial workflow values of the blog (BlogPost.editorial_status / article_type, BlogFeedback.reason).

Plain Python, no Django imports: the frontend mirrors these lists in src/lib/blogEditorial.ts and a unit test
(frontend/tests/unit/blog-editorial.test.ts) compares the two files.

Visibility is still ``BlogPost.is_published``. The editorial status says where a post is in the workflow and
always agrees with it (blog_engine.editorial.sync_status): a live post is 'published' or 'needs_update', any
other post is in one of the other states.
"""
import re

EDITORIAL_STATUS_CHOICES = [
    ('researching', 'Researching'),
    ('draft', 'Draft'),
    ('source_verified', 'Source verified'),
    ('awaiting_medical_review', 'Awaiting medical review'),
    ('medically_reviewed', 'Medically reviewed'),
    ('editorial_approved', 'Editorial approved'),
    ('published', 'Published'),
    ('needs_update', 'Needs update'),
    ('archived', 'Archived'),
]

# States of a post readers can see (is_published = True).
LIVE_STATUSES = ['published', 'needs_update']

ARTICLE_TYPE_CHOICES = [
    ('medical_explainer', 'Medical explainer'),
    ('disease_guide', 'Disease guide'),
    ('clinical_concept', 'Clinical concept'),
    ('exam_guide', 'Exam preparation guide'),
    ('case_discussion', 'Clinical case discussion'),
    ('research_summary', 'Research summary'),
    ('guideline_explainer', 'Guideline explainer'),
    ('drug_class_guide', 'Drug-class guide'),
    ('diagnostic_approach', 'Diagnostic approach'),
    ('differential_diagnosis', 'Differential diagnosis'),
    ('terminology', 'Medical terminology'),
    ('public_health', 'Public health explainer'),
    ('career_guidance', 'Career guidance'),
    ('recruitment_update', 'Recruitment update'),
    ('comparison', 'Comparison'),
    ('revision_notes', 'Revision notes'),
    ('faq', 'Frequently asked questions'),
    ('evidence_based_practice', 'Evidence-based practice'),
    ('medical_technology', 'Medical technology'),
    ('infographic', 'Educational infographic'),
]

# How often a live post is due for an editorial review, in months, by article type (blog_engine.review_schedule):
# recruitment, exam and career facts go out of date faster than clinical explainers; reference-style pages slower.
REVIEW_INTERVAL_MONTHS = {
    'recruitment_update': 3,
    'exam_guide': 6,
    'career_guidance': 6,
    'comparison': 6,
    'faq': 6,
    'terminology': 24,
    'revision_notes': 24,
    'infographic': 24,
}
DEFAULT_REVIEW_INTERVAL_MONTHS = 12

# "Was this article helpful?" (BlogFeedback.reason): why a reader answered no, or what they report.
FEEDBACK_REASON_CHOICES = [
    ('inaccurate', 'Something is wrong'),
    ('outdated', 'It is out of date'),
    ('unclear', 'It is hard to follow'),
    ('missing', 'Something is missing'),
    ('other', 'Other'),
]

FEEDBACK_COMMENT_MAX = 1000

# Article type of a post that has none, from its category / subcategory / slug (the data migration and new posts
# saved without one). First match wins; the fallback is 'medical_explainer'.
TYPE_RULES = [
    ('slug', r'(^|-)vs(-|$)', 'comparison'),
    ('subcategory', r'comparison|vs|exam choice', 'comparison'),
    ('category', r'^career$', 'career_guidance'),
    ('subcategory', r'^psm$|public health|nutrition', 'public_health'),
    ('subcategory', r'paper analysis|topic-wise pyqs', 'exam_guide'),
    ('category', r'exam strategy|upsc cms|neet pg|ini-cet', 'exam_guide'),
    ('slug', r'^deep-dive-', 'disease_guide'),
    ('category', r'clinical concepts|clinical skills', 'clinical_concept'),
    ('category', r'subject prep', 'revision_notes'),
]


def infer_article_type(category: str, subcategory: str, slug: str) -> str:
    """The first TYPE_RULES match for a post, else 'medical_explainer'."""
    values = {'category': category or '', 'subcategory': subcategory or '', 'slug': slug or ''}
    for field, pattern, article_type in TYPE_RULES:
        if re.search(pattern, values[field].strip(), flags=re.IGNORECASE):
            return article_type
    return 'medical_explainer'
