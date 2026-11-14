"""The /tools pages readers can send feedback on (blog_engine.editorial_views.ToolFeedbackCreateView).

The same slugs as frontend/src/lib/medcalc/catalog.ts toolCards(): the calculators of medcalc/registry.ts and the
UPSC CMS tools with their own pages. frontend/tests/unit/medcalc.test.ts fails when the two lists differ, so a new
tool is added here in the same change.
"""

CALCULATOR_SLUGS = frozenset({
    "a-a-gradient-calculator",
    "alvarado-score-calculator",
    "anion-gap-calculator",
    "apgar-score-calculator",
    "bishop-score-calculator",
    "bmi-calculator",
    "body-surface-area-calculator",
    "burns-tbsa-calculator",
    "centor-score-calculator",
    "cha2ds2-vasc-calculator",
    "child-pugh-calculator",
    "cohens-kappa-calculator",
    "corrected-calcium-calculator",
    "corrected-sodium-calculator",
    "creatinine-clearance-calculator",
    "crl-gestational-age-calculator",
    "curb-65-calculator",
    "delta-ratio-calculator",
    "due-date-calculator",
    "ecg-heart-rate-calculator",
    "egfr-calculator",
    "exam-countdown",
    "fena-calculator",
    "glasgow-coma-scale-calculator",
    "has-bled-calculator",
    "ideal-body-weight-calculator",
    "mean-arterial-pressure-calculator",
    "mean-median-mode-sd-calculator",
    "medical-unit-converter",
    "meld-score-calculator",
    "mid-parental-height-calculator",
    "pf-ratio-calculator",
    "pomodoro-timer",
    "post-test-probability-calculator",
    "qsofa-calculator",
    "qtc-calculator",
    "relative-risk-odds-ratio-calculator",
    "reticulocyte-production-index-calculator",
    "revision-planner",
    "sample-size-calculator",
    "sensitivity-specificity-calculator",
    "serum-osmolality-calculator",
    "vital-statistics-calculator",
    "wells-score-dvt-calculator",
    "wells-score-pe-calculator",
    "winters-formula-calculator",
})

CMS_TOOL_SLUGS = frozenset({
    "category-rank-filter",
    "college-predictor",
    "cutoff-analyzer",
    "exam-readiness-score",
    "marks-vs-rank-predictor",
    "mock-test-analyzer",
    "preparation-time-estimator",
    "pyq-attempt-analyzer",
    "score-calculator",
    "study-plan-builder",
    "subject-weightage-analyzer",
    "upsc-cms-eligibility-checker",
    "upsc-cms-salary-calculator",
})

TOOL_SLUGS = CALCULATOR_SLUGS | CMS_TOOL_SLUGS
