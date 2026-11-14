/**
 * CrackCMS's image library: original diagrams (frontend/public/diagrams/<id>.svg) with their licence record.
 *
 * Every entry records who made it, what it is based on, its licence and permission, the attribution to use, the alt
 * text and caption, and whether a doctor has reviewed it. The diagrams are drawn programmatically from published
 * equations and standard definitions (the generator lives in the release notes); none is a clinical image or a real
 * patient's record. Shown on the tools and articles that use them and listed at /diagrams.
 */
import type { Reference } from '@/lib/medcalc/types';

export interface Diagram {
    id: string;
    title: string;
    /** Describes what the image shows, for screen readers and search engines. */
    alt: string;
    /** Shown under the image. */
    caption: string;
    width: number;
    height: number;
    creator: string;
    /** What the drawing is computed from or based on. */
    basis: Reference[];
    license: 'CC BY-NC-SA 4.0';
    permission: string;
    attribution: string;
    /** Medical review of the diagram itself (never claimed without a recorded review). */
    reviewStatus: 'Not yet reviewed by a doctor';
    created: string;
    /** Tool slugs (/tools/<slug>) that show it. */
    tools: string[];
    /** Topic words that place it in articles. */
    topics: string[];
}

const CREATOR = 'CrackCMS editorial team (drawn programmatically, with AI assistance, from the stated basis)';
const PERMISSION = 'Original work owned by CrackCMS; reuse under the licence with attribution';
const LICENSE = 'CC BY-NC-SA 4.0' as const;
const REVIEW = 'Not yet reviewed by a doctor' as const;
const attribution = (title: string) => `"${title}" by CrackCMS (cracklabs.app), CC BY-NC-SA 4.0`;

export const DIAGRAMS: Diagram[] = [
    {
        id: 'ecg-normal-complex',
        title: 'Normal ECG complex with intervals',
        alt: 'Schematic single beat on ECG paper at 25 mm/s and 10 mm/mV showing the P wave, QRS complex, ST segment and T wave, with the PR interval (0.16 s), QRS duration (0.09 s) and QT interval (0.36 s) marked.',
        caption: 'One normal cardiac cycle on standard ECG paper (25 mm/s, 10 mm/mV): one small square is 0.04 s and 0.1 mV, one large square 0.20 s and 0.5 mV. Normal PR 0.12–0.20 s; QRS under 0.12 s.',
        width: 820, height: 640, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Normal ECG complex with intervals'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [
            { text: 'Kligfield P, Gettes LS, Bailey JJ, et al. Recommendations for the standardization and interpretation of the electrocardiogram: part I. Circulation. 2007.', pubmed: 'Recommendations for the standardization and interpretation of the electrocardiogram part I' },
        ],
        tools: ['qtc-calculator', 'ecg-heart-rate-calculator'], topics: ['ecg', 'electrocardiogram', 'qt interval', 'pr interval', 'arrhythmia'],
    },
    {
        id: 'oxyhaemoglobin-dissociation-curve',
        title: 'Oxyhaemoglobin dissociation curve',
        alt: 'Sigmoid curve of haemoglobin oxygen saturation against PO2 computed with the Severinghaus equation, P50 about 26.8 mmHg, with mixed venous (PO2 40 mmHg, about 75%) and arterial (PO2 100 mmHg, about 98%) points, and curves shifted right (P50 32) and left (P50 20).',
        caption: 'Oxyhaemoglobin dissociation curve computed from the Severinghaus equation (P50 ≈ 26.8 mmHg). A right shift (acidosis, hypercapnia, fever, raised 2,3-BPG) lowers oxygen affinity; a left shift (alkalosis, fetal haemoglobin, carbon monoxide) raises it.',
        width: 820, height: 520, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Oxyhaemoglobin dissociation curve'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [
            { text: 'Severinghaus JW. Simple, accurate equations for human blood O2 dissociation computations. J Appl Physiol. 1979.', pubmed: 'Simple, accurate equations for human blood O2 dissociation computations' },
        ],
        tools: ['a-a-gradient-calculator'], topics: ['oxygen dissociation', 'haemoglobin', 'hemoglobin', 'p50', 'bohr effect', 'oxygen transport'],
    },
    {
        id: 'normal-distribution',
        title: 'Normal distribution and standard deviations',
        alt: 'Bell-shaped standard normal curve with the mean, median and mode at the centre and shaded bands showing that mean plus or minus 1, 2 and 3 standard deviations contain 68.27, 95.45 and 99.73 percent of values.',
        caption: 'In a normal distribution the mean, median and mode coincide; μ ± 1σ holds 68.27% of values, μ ± 2σ 95.45% and μ ± 3σ 99.73% (μ ± 1.96σ: 95%).',
        width: 820, height: 530, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Normal distribution and standard deviations'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [{ text: 'The standard normal distribution (areas computed from its density function).' }],
        tools: ['mean-median-mode-sd-calculator', 'sample-size-calculator', 'z-score-percentile-calculator'], topics: ['normal distribution', 'standard deviation', 'gaussian', 'biostatistics'],
    },
    {
        id: 'diagnostic-test-2x2',
        title: 'Diagnostic test 2 × 2 table',
        alt: 'A 2 by 2 table with disease present or absent in the columns and test positive or negative in the rows: a true positive, b false positive, c false negative, d true negative, beside the formulas for sensitivity, specificity, predictive values, likelihood ratios and prevalence.',
        caption: 'The 2 × 2 table of a diagnostic test against a reference standard, with the formulas for sensitivity, specificity, predictive values, likelihood ratios and prevalence.',
        width: 820, height: 470, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Diagnostic test 2 × 2 table'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [
            { text: 'Altman DG, Bland JM. Diagnostic tests 1: Sensitivity and specificity. BMJ. 1994.', pubmed: 'Diagnostic tests 1 sensitivity and specificity Altman Bland' },
            { text: 'Altman DG, Bland JM. Diagnostic tests 2: Predictive values. BMJ. 1994.', pubmed: 'Diagnostic tests 2 predictive values Altman Bland' },
        ],
        tools: ['sensitivity-specificity-calculator', 'post-test-probability-calculator'], topics: ['sensitivity', 'specificity', 'predictive value', 'screening test', 'likelihood ratio'],
    },
    {
        id: 'levels-of-prevention',
        title: 'Levels of prevention',
        alt: 'Diagram of the natural history of disease (pre-pathogenesis and pathogenesis) with four levels of prevention beneath it: primordial, primary (health promotion and specific protection), secondary (early diagnosis and treatment) and tertiary (disability limitation and rehabilitation), each with examples.',
        caption: 'Levels of prevention along the natural history of disease, after Leavell and Clark, with primordial prevention added: each level acts at a later stage.',
        width: 860, height: 500, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Levels of prevention'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [{ text: 'Leavell HR, Clark EG. Preventive Medicine for the Doctor in His Community: an epidemiologic approach. 3rd ed. 1965.' }],
        tools: [], topics: ['levels of prevention', 'primary prevention', 'secondary prevention', 'natural history of disease', 'primordial'],
    },
    {
        id: 'epidemiological-triad',
        title: 'Epidemiological triad',
        alt: 'Triangle with agent at the apex and host and environment at the base corners, each with its main factors, and disease at the centre where they interact.',
        caption: 'The epidemiological triad: disease arises from the interaction of agent, host and environment (vector and time are often added).',
        width: 760, height: 600, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Epidemiological triad'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [{ text: 'Centers for Disease Control and Prevention. Principles of Epidemiology in Public Health Practice, 3rd edition, Lesson 1.' }],
        tools: [], topics: ['epidemiological triad', 'agent host environment', 'epidemiologic triangle'],
    },
    {
        id: 'iceberg-of-disease',
        title: 'Iceberg of disease',
        alt: 'An iceberg with clinical cases above the waterline and, below it, undiagnosed cases, subclinical infection, carriers and latent infection, and people exposed or at risk.',
        caption: 'The iceberg phenomenon of disease: the clinical cases a health service sees are a small part of the burden; undiagnosed and subclinical cases and carriers lie below the waterline.',
        width: 760, height: 540, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Iceberg of disease'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [{ text: 'Standard community medicine teaching on the "iceberg phenomenon" of disease.' }],
        tools: [], topics: ['iceberg phenomenon', 'iceberg of disease', 'subclinical infection', 'carriers'],
    },
    {
        id: 'demographic-transition',
        title: 'Demographic transition model',
        alt: 'Schematic of the five stages of the demographic transition: high birth and death rates, then falling death rates, then falling birth rates, then low stationary rates, and finally births below deaths, with the total population rising most in stages 2 and 3.',
        caption: 'The demographic transition model (schematic): death rates fall before birth rates, and the population grows fastest in the expanding stages.',
        width: 860, height: 500, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Demographic transition model'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [{ text: 'The classic demographic transition model (Thompson 1929; Notestein 1945), drawn as a schematic.' }],
        tools: ['vital-statistics-calculator'], topics: ['demographic transition', 'demography', 'birth rate', 'death rate', 'population'],
    },
    {
        id: 'acid-base-stepwise',
        title: 'Arterial blood gas: a stepwise approach',
        alt: "Five-step flowchart: check the pH, find the primary disorder from PaCO2 and bicarbonate, check compensation with Winter's formula in metabolic acidosis, calculate the anion gap with an albumin correction, and in a high anion gap acidosis calculate the delta ratio, with the meaning of its ranges.",
        caption: "A stepwise approach to an arterial blood gas: pH, primary disorder, compensation (Winter's formula), anion gap (albumin-corrected) and the delta ratio.",
        width: 860, height: 620, creator: CREATOR, license: LICENSE, permission: PERMISSION,
        attribution: attribution('Arterial blood gas: a stepwise approach'), reviewStatus: REVIEW, created: '2026-11-14',
        basis: [
            { text: 'Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med. 1967.', pubmed: 'Quantitative displacement of acid-base equilibrium in metabolic acidosis' },
            { text: 'Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol. 2007.', pubmed: 'Serum anion gap: its uses and limitations in clinical medicine' },
            { text: 'Wrenn K. The delta (delta) gap: an approach to mixed acid-base disorders. Ann Emerg Med. 1990.', pubmed: 'The delta gap: an approach to mixed acid-base disorders' },
        ],
        tools: ['anion-gap-calculator', 'winters-formula-calculator', 'delta-ratio-calculator'], topics: ['acid-base', 'acid base', 'blood gas', 'anion gap', 'metabolic acidosis'],
    },
];

export const diagramSrc = (d: Pick<Diagram, 'id'>) => `/diagrams/${d.id}.svg`;

export function getDiagram(id: string): Diagram | undefined {
    return DIAGRAMS.find((d) => d.id === id);
}

/** The diagrams a tool page shows. */
export function diagramsForTool(slug: string): Diagram[] {
    return DIAGRAMS.filter((d) => d.tools.includes(slug));
}
