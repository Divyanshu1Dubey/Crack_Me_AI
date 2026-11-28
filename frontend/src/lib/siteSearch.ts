/**
 * Site search (/search): one ranked list over the published articles, the medical tools, the diagrams and the
 * site's main pages. Pure functions; app/search/page.tsx builds the documents from the same data the sections use
 * (loadBlogCatalog for articles, the medcalc registry for tools, lib/diagrams for figures).
 *
 * Ranking: each query word scores by where it appears (title > keywords > label > description), whole words beat
 * word starts, and a result must contain at least two thirds of the query words. Spelling variants students type
 * (anemia, pediatrics, EKG) map to the site's British spelling.
 */
import type { BlogPost } from './blog';
import { CMS_TOOLS } from './medcalc/catalog';
import { CALCULATORS, CATEGORIES } from './medcalc/registry';
import { DIAGRAMS } from './diagrams';

export type SearchKind = 'page' | 'tool' | 'article' | 'diagram';

export interface SearchDoc {
    kind: SearchKind;
    title: string;
    href: string;
    description: string;
    /** Extra words that should find the item: tags, calculator keywords, topics. */
    keywords: string[];
    /** Shown with the result: the article category, the tool group. */
    label?: string;
}

export interface SearchHit extends SearchDoc {
    score: number;
}

export const MAX_QUERY_LENGTH = 100;
const MAX_QUERY_WORDS = 8;
export const KIND_LABELS: Record<SearchKind, string> = {
    page: 'Pages', tool: 'Tools and calculators', article: 'Articles', diagram: 'Diagrams',
};

const STOPWORDS = new Set([
    'a', 'an', 'and', 'the', 'of', 'in', 'on', 'for', 'to', 'with', 'by', 'is', 'are', 'what', 'how', 'or', 'at',
    'from', 'about', 'my', 'do', 'does', 'can', 'which', 'best', 'vs', 'versus',
]);
/** American spellings and abbreviations a student types, as the site spells them. */
const VARIANTS: Record<string, string> = {
    anemia: 'anaemia', anemic: 'anaemic', pediatrics: 'paediatrics', pediatric: 'paediatric', peds: 'paediatrics',
    hemoglobin: 'haemoglobin', hematology: 'haematology', hemorrhage: 'haemorrhage', gynecology: 'gynaecology',
    orthopedics: 'orthopaedics', orthopedic: 'orthopaedic', edema: 'oedema', esophageal: 'oesophageal',
    esophagus: 'oesophagus', ekg: 'ecg', leukemia: 'leukaemia', tumor: 'tumour', diarrhea: 'diarrhoea',
    anesthesia: 'anaesthesia', hyponatremia: 'hyponatraemia', hyperkalemia: 'hyperkalaemia', color: 'colour',
    ischemia: 'ischaemia', ischemic: 'ischaemic', cesarean: 'caesarean', fetus: 'foetus', estrogen: 'oestrogen',
    cutoff: 'cut', cutoffs: 'cut', pyqs: 'pyq', mcqs: 'mcq', calculators: 'calculator', obgyn: 'obg',
};

/** Lowercase words without accents or punctuation ("Light's" → "light s" is avoided: apostrophes are dropped). */
export function normalise(text: string): string {
    return text
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function stem(word: string): string {
    if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (word.length > 3 && word.endsWith('s') && !/(ss|us|is|as)$/.test(word)) return word.slice(0, -1);
    return word;
}

/** The searchable words of a text: variants mapped, plurals folded. */
export function words(text: string): string[] {
    return normalise(text).split(' ').filter((w) => w.length > 1 || /\d/.test(w)).map((w) => stem(VARIANTS[w] ?? w));
}

/** The words of a query that carry meaning (no stopwords, no repeats, at most eight). */
export function queryWords(query: string): string[] {
    const seen = new Set<string>();
    for (const w of words(query.slice(0, MAX_QUERY_LENGTH))) {
        if (!STOPWORDS.has(w)) seen.add(w);
        if (seen.size >= MAX_QUERY_WORDS) break;
    }
    return [...seen];
}

const FIELD_WEIGHTS = [['title', 6], ['keywords', 3], ['label', 2], ['description', 1]] as const;
const KIND_ORDER: SearchKind[] = ['page', 'tool', 'article', 'diagram'];

/** The ranked results of a query: every document scores per query word, and a phrase in the title adds more. */
export function searchSite(docs: SearchDoc[], query: string, limit = 60): SearchHit[] {
    const terms = queryWords(query);
    if (terms.length === 0) return [];
    const needed = Math.max(1, Math.ceil((terms.length * 2) / 3));
    const phrase = normalise(query.slice(0, MAX_QUERY_LENGTH));
    const hits: SearchHit[] = [];
    for (const doc of docs) {
        const fields = {
            title: new Set(words(doc.title)),
            keywords: new Set(doc.keywords.flatMap(words)),
            label: new Set(words(doc.label ?? '')),
            description: new Set(words(doc.description)),
        };
        let score = 0;
        let matched = 0;
        for (const term of terms) {
            let best = 0;
            for (const [name, weight] of FIELD_WEIGHTS) {
                const set = fields[name];
                if (set.has(term)) best = Math.max(best, weight);
                else if (term.length >= 3 && [...set].some((w) => w.startsWith(term))) best = Math.max(best, weight * 0.6);
            }
            if (best > 0) matched += 1;
            score += best;
        }
        if (matched < needed) continue;
        score *= matched / terms.length;
        if (phrase.includes(' ') && normalise(doc.title).includes(phrase)) score += 5;
        hits.push({ ...doc, score: Math.round(score * 100) / 100 });
    }
    return hits
        .sort((a, b) => b.score - a.score || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title))
        .slice(0, limit);
}

/** Results grouped by kind, in display order, empty groups left out. */
export function groupHits(hits: SearchHit[]): { kind: SearchKind; label: string; hits: SearchHit[] }[] {
    return KIND_ORDER
        .map((kind) => ({ kind, label: KIND_LABELS[kind], hits: hits.filter((h) => h.kind === kind) }))
        .filter((group) => group.hits.length > 0);
}

// ── documents ──────────────────────────────────────────────────────────────

/** The site's main public pages (each has a page.tsx; tests/unit/site-search.test.ts checks the routes). */
export const SITE_PAGES: SearchDoc[] = [
    { kind: 'page', href: '/cms', title: 'UPSC CMS preparation', description: 'The UPSC Combined Medical Services exam: pattern, syllabus, previous-year questions, mock tests and tools.', keywords: ['combined medical services', 'upsc cms exam'] },
    { kind: 'page', href: '/cms/exam-pattern', title: 'UPSC CMS exam pattern', description: 'Papers, marks, negative marking and the OMR answer sheet of the UPSC CMS written exam.', keywords: ['marking scheme', 'negative marking', 'omr', 'paper 1', 'paper 2', 'syllabus'] },
    { kind: 'page', href: '/cms/cutoff', title: 'UPSC CMS cut-off marks', description: 'UPSC CMS cut-off marks by year and category, from UPSC\'s published figures.', keywords: ['cut off', 'cutoff', 'category wise', 'qualifying marks'] },
    { kind: 'page', href: '/cms/pyq', title: 'UPSC CMS previous year questions by year', description: 'Past UPSC CMS papers by year with UPSC\'s official answer keys where published.', keywords: ['pyq', 'previous year papers', 'question paper', 'answer key'] },
    { kind: 'page', href: '/cms/salary', title: 'UPSC CMS salary', description: 'Pay and allowances of the services recruited through UPSC CMS.', keywords: ['pay', 'in hand salary', 'pay level', 'allowances'] },
    { kind: 'page', href: '/cms/strategy', title: 'UPSC CMS study plans', description: 'Six-month, three-month and last-week study plans for UPSC CMS.', keywords: ['preparation strategy', 'timetable', 'study plan', 'revision'] },
    { kind: 'page', href: '/cms/books', title: 'Best books for UPSC CMS', description: 'Subject-wise book recommendations for UPSC CMS preparation.', keywords: ['books', 'reference books', 'textbooks'] },
    { kind: 'page', href: '/cms/subject', title: 'UPSC CMS subject hubs', description: 'Medicine, surgery, obstetrics and gynaecology, PSM and paediatrics for UPSC CMS.', keywords: ['medicine', 'surgery', 'obg', 'psm', 'paediatrics', 'subjects'] },
    { kind: 'page', href: '/cms/vs-neet-pg', title: 'UPSC CMS vs NEET PG', description: 'How UPSC CMS and NEET PG differ in purpose, pattern and outcome.', keywords: ['comparison', 'which exam'] },
    { kind: 'page', href: '/cms/vs-ini-cet', title: 'UPSC CMS vs INI-CET', description: 'How UPSC CMS and INI-CET differ, for MBBS graduates choosing between them.', keywords: ['comparison', 'aiims'] },
    { kind: 'page', href: '/neet-pg', title: 'NEET PG preparation', description: 'NEET PG preparation with previous-year questions, mock tests and the AI tutor.', keywords: ['neet pg exam', 'md ms admission', 'nbems'] },
    { kind: 'page', href: '/neet-pg/vs-ini-cet', title: 'NEET PG vs INI-CET', description: 'How NEET PG and INI-CET compare for postgraduate medical admission.', keywords: ['comparison', 'aiims'] },
    { kind: 'page', href: '/neet-pg/vs-usmle', title: 'NEET PG vs USMLE', description: 'NEET PG in India compared with the USMLE route to the United States.', keywords: ['comparison', 'abroad'] },
    { kind: 'page', href: '/neet-pg/vs-upsc-cms', title: 'NEET PG vs UPSC CMS', description: 'Postgraduate entrance or a government medical service job: the two exams compared.', keywords: ['comparison', 'government job'] },
    { kind: 'page', href: '/ini-cet', title: 'INI-CET preparation', description: 'Preparation for INI-CET, the entrance for AIIMS, PGIMER, JIPMER and NIMHANS postgraduate seats.', keywords: ['aiims pg', 'pgimer', 'jipmer', 'nimhans'] },
    { kind: 'page', href: '/mbbs', title: 'MBBS students: all 19 subjects', description: 'Practice questions, calculators, diagrams and articles for each MBBS subject, from anatomy to radiodiagnosis.', keywords: ['mbbs', 'medical student', 'anatomy', 'physiology', 'biochemistry', 'pathology', 'pharmacology', 'microbiology', 'forensic medicine', 'subject wise mcq', 'professional exam'] },
    { kind: 'page', href: '/interns', title: 'Clinical calculators for interns and residents', description: 'Clinical scores and decision rules grouped by situation: chest pain, sepsis, injuries, the abdomen, labs, labour ward and mental health.', keywords: ['internship', 'intern', 'junior resident', 'house officer', 'clinical scores', 'decision rules', 'ward', 'emergency'] },
    { kind: 'page', href: '/institutions', title: 'For medical colleges and coaching institutes', description: 'Free embeds of the calculators and the daily question for teaching websites, and partnerships for group access.', keywords: ['college', 'coaching', 'institute', 'partnership', 'embed', 'widget', 'faculty', 'group access'] },
    { kind: 'page', href: '/fmge', title: 'FMGE preparation', description: 'Preparation for the FMGE screening test for foreign medical graduates.', keywords: ['foreign medical graduate', 'screening test', 'mci exam', 'fmg'] },
    { kind: 'page', href: '/fmge/vs-next', title: 'FMGE vs NExT', description: 'The FMGE screening test and the planned National Exit Test compared.', keywords: ['next exam', 'national exit test', 'comparison'] },
    { kind: 'page', href: '/usmle', title: 'USMLE Step 1 preparation', description: 'USMLE Step 1 guide, study plan and AI tutor for Indian medical graduates.', keywords: ['usmle', 'step 1', 'abroad', 'united states'] },
    { kind: 'page', href: '/medical-officer', title: 'Medical officer exam preparation', description: 'Preparation for state and central government medical officer recruitment exams.', keywords: ['mo exam', 'state psc', 'nhm', 'esic', 'government doctor'] },
    { kind: 'page', href: '/guides', title: 'Medical exam preparation guides', description: 'Complete guides to UPSC CMS, NEET PG, INI-CET, FMGE, USMLE and medical officer jobs.', keywords: ['guide', 'how to prepare'] },
    { kind: 'page', href: '/guides/upsc-cms-complete-guide', title: 'UPSC CMS complete guide', description: 'Everything about the UPSC CMS exam in one guide.', keywords: ['eligibility', 'pattern', 'syllabus', 'services'] },
    { kind: 'page', href: '/guides/neet-pg-complete-guide', title: 'NEET PG complete guide', description: 'Everything about NEET PG in one guide.', keywords: ['eligibility', 'pattern', 'counselling'] },
    { kind: 'page', href: '/guides/ini-cet-complete-guide', title: 'INI-CET complete guide', description: 'Everything about INI-CET in one guide.', keywords: ['aiims', 'pattern'] },
    { kind: 'page', href: '/guides/fmge-complete-guide', title: 'FMGE complete guide', description: 'Everything about the FMGE screening test in one guide.', keywords: ['foreign medical graduate', 'screening test'] },
    { kind: 'page', href: '/guides/usmle-step-1-guide', title: 'USMLE Step 1 guide', description: 'A guide to USMLE Step 1 for Indian medical graduates.', keywords: ['usmle', 'step 1', 'ecfmg'] },
    { kind: 'page', href: '/guides/medical-officer-jobs', title: 'Medical officer jobs guide', description: 'Central and state government medical officer posts for MBBS doctors, and how to apply.', keywords: ['government doctor jobs', 'mo jobs', 'mbbs jobs', 'vacancy'] },
    { kind: 'page', href: '/guides/ai-in-medical-education', title: 'AI in medical education', description: 'How to use AI tools for medical study, and their limits.', keywords: ['artificial intelligence', 'chatgpt', 'ai tutor'] },
    { kind: 'page', href: '/guides/study-plan-builder', title: 'Study plan builder guide', description: 'How to build a medical exam study plan around your exam date.', keywords: ['timetable', 'schedule', 'study plan'] },
    { kind: 'page', href: '/government-doctor-jobs', title: 'Government doctor jobs', description: 'Medical officer, specialist and GDMO posts in government service, with salaries and routes.', keywords: ['jobs', 'mbbs jobs', 'medical officer', 'gdmo', 'vacancy', 'recruitment'] },
    { kind: 'page', href: '/government-doctor-jobs/openings', title: 'Verified government doctor openings', description: 'Current government doctor openings, each checked against the official notification.', keywords: ['jobs', 'vacancy', 'recruitment', 'notification', 'openings', 'apply'] },
    { kind: 'page', href: '/daily-question', title: 'UPSC CMS question of the day', description: 'One UPSC CMS previous-year question a day, answered from UPSC\'s official answer key.', keywords: ['daily question', 'quiz', 'mcq', 'practice'] },
    { kind: 'page', href: '/diagrams', title: 'Medical diagrams for revision', description: 'Original diagrams for exam revision, free to reuse with credit.', keywords: ['diagram', 'figure', 'image', 'illustration'] },
    { kind: 'page', href: '/tools', title: 'Medical calculators and tools', description: 'Clinical calculators, PSM statistics and UPSC CMS planning tools, each with its formula and sources.', keywords: ['calculator', 'score', 'formula', 'medical tools'] },
    { kind: 'page', href: '/blog', title: 'Articles', description: 'Articles on UPSC CMS, NEET PG and medical subjects.', keywords: ['blog', 'articles', 'notes'] },
    { kind: 'page', href: '/resources', title: 'Exam resources', description: 'Official links and resources for medical entrance and recruitment exams.', keywords: ['official website', 'links', 'notification'] },
    { kind: 'page', href: '/corrections', title: 'Corrections log', description: 'Errors found in CrackCMS articles and tools, and how they were fixed.', keywords: ['errata', 'mistakes', 'fixed'] },
    { kind: 'page', href: '/editorial-policy', title: 'Editorial policy', description: 'How CrackCMS writes, sources, reviews and corrects its articles.', keywords: ['sources', 'review', 'accuracy'] },
];

const CATEGORY_TITLES = new Map(CATEGORIES.map((c) => [c.id, c.title]));

/** Every tool page: the medcalc calculators (with their keywords) and the UPSC CMS planning tools. */
export function toolDocs(): SearchDoc[] {
    return [
        ...CALCULATORS.map((c) => ({
            kind: 'tool' as const, title: c.title, href: `/tools/${c.slug}`, description: c.summary,
            keywords: [...(c.keywords ?? []), 'calculator'], label: CATEGORY_TITLES.get(c.category) ?? '',
        })),
        ...CMS_TOOLS.map((t) => ({
            kind: 'tool' as const, title: t.title, href: t.href, description: t.summary, keywords: ['upsc cms', 'tool'],
            label: 'UPSC CMS planning',
        })),
    ];
}

/** The original diagrams, each linked to its place on /diagrams. */
export function diagramDocs(): SearchDoc[] {
    return DIAGRAMS.map((d) => ({
        kind: 'diagram' as const, title: d.title, href: `/diagrams#${d.id}`, description: d.caption,
        keywords: d.topics ?? [], label: 'Diagram',
    }));
}

/** The published articles of the catalog (drafts never reach loadBlogCatalog). */
export function articleDocs(posts: Pick<BlogPost, 'slug' | 'title' | 'description' | 'excerpt' | 'category' | 'subcategory' | 'tags'>[]): SearchDoc[] {
    return posts.map((p) => ({
        kind: 'article' as const, title: p.title, href: `/blog/${p.slug}`, description: p.description || p.excerpt,
        keywords: [...(p.tags ?? []), p.subcategory ?? ''].filter(Boolean), label: p.category,
    }));
}
