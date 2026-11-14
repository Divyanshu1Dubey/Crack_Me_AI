/**
 * Which /tools pages a blog article links to ("Tools for this topic"): keyword rules over the article's title,
 * category, subcategory and tags. Precise rules beat broad ones: a wrong tool on an article is worse than none.
 */
import { toolCard, type ToolCard } from './catalog';

const RULES: [RegExp, string[]][] = [
    [/\b(bmi|obesity|overweight|body mass index|metabolic syndrome)\b/, ['bmi-calculator']],
    [/\b(acute kidney injury|aki|acute renal failure|acute tubular necrosis|prerenal|oliguri\w*)\b/, ['fena-calculator']],
    [/\b(ckd|chronic kidney|renal failure|kidney disease|egfr|gfr|nephrology)\b/, ['egfr-calculator', 'creatinine-clearance-calculator']],
    [/\b(first trimester|dating scan|crown-?rump|nuchal translucency)\b/, ['crl-gestational-age-calculator']],
    [/\b(pregnancy|pregnant|antenatal|gestational age|due date|naegele)\b/, ['due-date-calculator']],
    [/\b(newborn|neonat\w*|apgar)\b/, ['apgar-score-calculator']],
    [/\b(head injury|coma|glasgow|gcs|unconscious\w*)\b/, ['glasgow-coma-scale-calculator']],
    [/\b(pneumonia|curb-65)\b/, ['curb-65-calculator']],
    [/\b(appendicitis|appendix|acute abdomen)\b/, ['alvarado-score-calculator']],
    [/\b(induction of labou?r|bishop score|cervical ripening)\b/, ['bishop-score-calculator']],
    [/\b(cirrhosis|portal hypertension|liver failure|chronic liver disease)\b/, ['child-pugh-calculator', 'meld-score-calculator']],
    [/\b(liver transplant\w*|meld)\b/, ['meld-score-calculator']],
    [/\b(short stature|growth charts?|growth and development|growth milestones?)\b/, ['mid-parental-height-calculator']],
    [/\b(burns?|rule of nines)\b/, ['burns-tbsa-calculator']],
    [/\b(sepsis|septic shock)\b/, ['qsofa-calculator', 'mean-arterial-pressure-calculator']],
    [/\b(atrial fibrillation|anticoagulation)\b/, ['cha2ds2-vasc-calculator', 'has-bled-calculator']],
    [/\b(deep vein thrombosis|dvt|pulmonary embolism|venous thromboembolism)\b/, ['wells-score-dvt-calculator', 'wells-score-pe-calculator']],
    [/\b(qt interval|qtc|long qt)\b/, ['qtc-calculator']],
    [/\b(ecg|electrocardiogra\w*|arrhythmias?)\b/, ['ecg-heart-rate-calculator', 'qtc-calculator']],
    [/\b(sore throat|pharyngitis|tonsillitis)\b/, ['centor-score-calculator']],
    [/\b(ards|acute respiratory distress|respiratory failure|hypox\w*emia|hypoxaemia|oxygenation)\b/, ['pf-ratio-calculator', 'a-a-gradient-calculator']],
    [/\b(arterial blood gas|blood gas|abg|acid-base|metabolic acidosis)\b/, ['anion-gap-calculator', 'winters-formula-calculator', 'delta-ratio-calculator']],
    [/\b(acid-base|acidosis|anion gap|electrolytes?)\b/, ['anion-gap-calculator', 'serum-osmolality-calculator']],
    [/\b(anaemia|anemia|haemoly\w*|hemoly\w*|reticulocytes?)\b/, ['reticulocyte-production-index-calculator']],
    [/\b(hyponatrem\w*|hyponatraem\w*|diabetic ketoacidosis|dka|hyperglycem\w*|hyperglycaem\w*)\b/, ['corrected-sodium-calculator']],
    [/\b(hypocalcem\w*|hypocalcaem\w*|hypercalcem\w*|hypercalcaem\w*|parathyroid)\b/, ['corrected-calcium-calculator']],
    [/\b(biostatistics?|screening tests?|sensitivity|specificity|predictive value)\b/, ['sensitivity-specificity-calculator', 'mean-median-mode-sd-calculator']],
    [/\b(epidemiology|cohort stud\w*|case-control|relative risk|odds ratio|clinical trials?)\b/, ['relative-risk-odds-ratio-calculator']],
    [/\b(sample size|research methodology)\b/, ['sample-size-calculator']],
    [/\b(psm|preventive and social medicine|community medicine|demography|vital statistics|infant mortality|maternal mortality)\b/, ['vital-statistics-calculator']],
    [/\b(hypertension|blood pressure)\b/, ['mean-arterial-pressure-calculator']],
    [/\b(salary|pay scale|in-hand|npa)\b/, ['upsc-cms-salary-calculator']],
    [/\b(eligibility|age limit|number of attempts)\b/, ['upsc-cms-eligibility-checker']],
    [/\b(cut-?offs?|cut offs?)\b/, ['cutoff-analyzer', 'marks-vs-rank-predictor']],
    [/\b(upsc cms|cms exam|cms preparation|cms strategy)\b/, ['score-calculator', 'subject-weightage-analyzer']],
    [/\b(revision|study plan|timetable|time table|preparation strategy)\b/, ['revision-planner', 'pomodoro-timer']],
    [/\b(likelihood ratios?|bayes\w*|pre-?test probability|post-?test probability)\b/, ['post-test-probability-calculator']],
    [/\b(kappa|inter-?observer|inter-?rater|observer (variation|agreement|error))\b/, ['cohens-kappa-calculator']],
];

export interface BlogLinkInput {
    title: string;
    category?: string;
    subcategory?: string;
    tags?: string[];
}

/** Every tool slug the rules give an article, in rule order, each once. */
function matchingToolSlugs(post: BlogLinkInput): string[] {
    const haystack = [post.title, post.category, post.subcategory, ...(post.tags ?? [])].filter(Boolean).join(' · ').toLowerCase();
    const out: string[] = [];
    for (const [pattern, slugs] of RULES) {
        if (!pattern.test(haystack)) continue;
        for (const slug of slugs) if (!out.includes(slug) && toolCard(slug)) out.push(slug);
    }
    return out;
}

/** Up to `limit` tools for an article, in rule order, each once. */
export function relatedToolsForPost(post: BlogLinkInput, limit = 3): ToolCard[] {
    return matchingToolSlugs(post).slice(0, limit).map((slug) => toolCard(slug)!);
}

/**
 * The articles a tool page links to ("Read more on this topic"), by the same rules seen from the tool's side: first
 * the articles that list this tool among their own three, then the ones that match it further down; newest first
 * within each group (input order is kept for equal dates).
 */
export function postsForTool<T extends BlogLinkInput & { slug: string; datePublished?: string }>(toolSlug: string, posts: T[], limit = 3): T[] {
    const ranked: { post: T; rank: number; time: number }[] = [];
    for (const post of posts) {
        const position = matchingToolSlugs(post).indexOf(toolSlug);
        if (position < 0) continue;
        const time = Date.parse(post.datePublished ?? '');
        ranked.push({ post, rank: position < 3 ? 0 : 1, time: Number.isNaN(time) ? 0 : time });
    }
    ranked.sort((a, b) => a.rank - b.rank || b.time - a.time);
    return ranked.slice(0, limit).map((r) => r.post);
}
