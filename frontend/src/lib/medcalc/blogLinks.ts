/**
 * Which /tools pages a blog article links to ("Tools for this topic"): keyword rules over the article's title,
 * category, subcategory and tags. Precise rules beat broad ones: a wrong tool on an article is worse than none.
 */
import { toolCard, type ToolCard } from './catalog';

const RULES: [RegExp, string[]][] = [
    [/\b(bmi|obesity|overweight|body mass index|metabolic syndrome)\b/, ['bmi-calculator']],
    [/\b(ckd|chronic kidney|renal failure|kidney disease|egfr|gfr|nephrology)\b/, ['egfr-calculator', 'creatinine-clearance-calculator']],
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
    [/\b(sore throat|pharyngitis|tonsillitis)\b/, ['centor-score-calculator']],
    [/\b(acid-base|acidosis|anion gap|electrolytes?)\b/, ['anion-gap-calculator', 'serum-osmolality-calculator']],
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
];

export interface BlogLinkInput {
    title: string;
    category?: string;
    subcategory?: string;
    tags?: string[];
}

/** Up to `limit` tools for an article, in rule order, each once. */
export function relatedToolsForPost(post: BlogLinkInput, limit = 3): ToolCard[] {
    const haystack = [post.title, post.category, post.subcategory, ...(post.tags ?? [])].filter(Boolean).join(' · ').toLowerCase();
    const seen = new Set<string>();
    const out: ToolCard[] = [];
    for (const [pattern, slugs] of RULES) {
        if (!pattern.test(haystack)) continue;
        for (const slug of slugs) {
            const card = toolCard(slug);
            if (card && !seen.has(slug)) {
                seen.add(slug);
                out.push(card);
            }
            if (out.length >= limit) return out;
        }
    }
    return out;
}
