/**
 * The calculators of /tools: inputs, the calculation (formulas.ts), how to read the result, limitations, sources and
 * FAQs. One definition drives the widget, the page text, the metadata and the FAQ structured data.
 *
 * Rules: every formula has its published source; results are educational, never a diagnosis or a treatment
 * recommendation (scores stop at the published risk category); references are real citations, linked to a PubMed
 * search rather than to a guessed URL. Tests: tests/unit/medcalc.test.ts.
 */
import { UPSC_CMS_PATTERN } from '../examPatterns';
import * as F from './formulas';
import type { CalcResult, CalculatorDef, CategoryId, Computed, InputDef, Level, Values } from './types';

export type { CalculatorDef, CategoryId } from './types';

export const CATEGORIES: { id: CategoryId; title: string; blurb: string }[] = [
    { id: 'body', title: 'Body measurements', blurb: 'BMI with Indian cut-offs, body surface area, dosing weights, mid-parental height and resting energy expenditure (Mifflin-St Jeor).' },
    { id: 'pregnancy', title: 'Pregnancy & newborn dating', blurb: "Due date by Naegele's rule, gestational age, dating by crown–rump length and the corrected age of babies born preterm." },
    { id: 'labs', title: 'Labs & electrolytes', blurb: "Corrected calcium and sodium, anion gap, urine anion gap, osmolality, Light's criteria, SAAG, Mentzer index, LDL, iron saturation, reticulocyte index and a unit converter." },
    { id: 'respiratory', title: 'Blood gases & respiratory', blurb: "Winter's formula, the delta ratio, the A–a gradient, the P/F ratio (Berlin ARDS) and the ROX index for high-flow oxygen." },
    { id: 'kidney', title: 'Kidney function', blurb: 'eGFR (CKD-EPI 2021), Cockcroft-Gault creatinine clearance and fractional excretion (FENa, FEUrea).' },
    { id: 'cardio', title: 'Cardiovascular', blurb: 'MAP, QTc, ECG heart rate, HEART score, shock index, ankle–brachial index and atrial fibrillation risk scores.' },
    { id: 'scores', title: 'Clinical scores', blurb: 'GCS, APGAR, Bishop, CURB-65, Wells, revised Geneva, PERC, sPESI, Padua, SIRS, Centor, qSOFA, NEWS2, Alvarado, Ranson, BISAP, Glasgow–Blatchford, ABCD², RCRI, Child-Pugh, MELD, Ottawa ankle, Canadian CT head, Westley croup, burns and pack-years.' },
    { id: 'mental', title: 'Mental health screening', blurb: 'PHQ-9 for depression, GAD-7 for anxiety and AUDIT-C for alcohol use: free, validated questionnaires with their score bands and a safety prompt.' },
    { id: 'biostat', title: 'Biostatistics & PSM', blurb: "Diagnostic tests, post-test probability, kappa, risk ratios, chi-square, confidence intervals, z-scores, sample size, herd immunity and vital statistics." },
    { id: 'study', title: 'Study tools', blurb: 'UPSC CMS score, whether to guess under negative marking, study plan, revision dates, countdown and a focus timer.' },
];

// ── helpers ──────────────────────────────────────────────────────────────────

const fmt = (x: number, digits = 1) =>
    Number.isFinite(x) ? x.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 }) : '–';
const pct = (x: number, digits = 1) => (Number.isFinite(x) ? `${fmt(x * 100, digits)}%` : '–');
const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const flag = (v: Values, id: string) => v[id] === true;
const str = (v: Values, id: string) => (typeof v[id] === 'string' ? (v[id] as string) : '');

/**
 * Today's calendar date where the reader is, as UTC midnight: the date tools count whole UTC days, and reading the
 * UTC date of `new Date()` made "today" yesterday in India between midnight and 05:30.
 */
export function todayUtc(now: Date = new Date()): Date {
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function parseDate(raw: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    const d = new Date(`${raw}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
}

/** Read and range-check the numeric inputs `ids`; an error message when one is missing or out of range. */
function numbers(inputs: InputDef[], v: Values, ids: string[]): Record<string, number> | string {
    const out: Record<string, number> = {};
    for (const id of ids) {
        const input = inputs.find((i) => i.id === id);
        if (!input || input.kind !== 'number') continue;
        const raw = str(v, id).trim();
        if (raw === '') {
            if (input.optional) continue;
            return `Enter the ${input.label.toLowerCase()}.`;
        }
        const x = Number(raw);
        if (!Number.isFinite(x)) return `The ${input.label.toLowerCase()} must be a number.`;
        if ((input.min !== undefined && x < input.min) || (input.max !== undefined && x > input.max)) {
            return `The ${input.label.toLowerCase()} must be between ${input.min} and ${input.max}${input.unit ? ` ${input.unit}` : ''}.`;
        }
        out[id] = x;
    }
    return out;
}

function withNumbers(inputs: InputDef[], v: Values, ids: string[], body: (x: Record<string, number>) => Computed): Computed {
    const x = numbers(inputs, v, ids);
    return typeof x === 'string' ? { error: x } : body(x);
}

/** A point score: toggles add their points, selects add the number in their value. */
function scorePoints(inputs: InputDef[], v: Values): number {
    let total = 0;
    for (const input of inputs) {
        if (input.kind === 'toggle' && flag(v, input.id)) total += input.points ?? 1;
        if (input.kind === 'select') {
            const p = Number(str(v, input.id));
            if (Number.isFinite(p)) total += p;
        }
    }
    return total;
}

const yes = (id: string, label: string, points = 1, help?: string): InputDef => ({ kind: 'toggle', id, label, points, help });
const sexInput: InputDef = { kind: 'select', id: 'sex', label: 'Sex', options: [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] };
const sexOf = (v: Values): 'male' | 'female' => (str(v, 'sex') === 'female' ? 'female' : 'male');

const EDU = 'For learning and exam preparation; it does not replace clinical assessment or local protocols.';

// ── definitions ──────────────────────────────────────────────────────────────

const bmiInputs: InputDef[] = [
    { kind: 'number', id: 'weight', label: 'Weight', unit: 'kg', min: 2, max: 400, step: 0.1 },
    { kind: 'number', id: 'height', label: 'Height', unit: 'cm', min: 40, max: 250, step: 0.1 },
];

const bsaInputs = bmiInputs;

const ibwInputs: InputDef[] = [
    { kind: 'number', id: 'height', label: 'Height', unit: 'cm', min: 120, max: 250, step: 0.1 },
    { kind: 'number', id: 'weight', label: 'Actual body weight', unit: 'kg', min: 20, max: 400, step: 0.1, optional: true,
      help: 'Optional: gives the adjusted body weight too.' },
    sexInput,
];

const dueInputs: InputDef[] = [
    { kind: 'date', id: 'lmp', label: 'First day of the last menstrual period' },
    { kind: 'number', id: 'cycle', label: 'Usual cycle length', unit: 'days', min: 20, max: 45, step: 1 },
    { kind: 'date', id: 'on', label: 'Gestational age on (date)', optional: true, help: 'Leave empty for today.' },
];

const calciumInputs: InputDef[] = [
    { kind: 'select', id: 'units', label: 'Units', options: [{ value: 'conv', label: 'mg/dL and g/dL' }, { value: 'si', label: 'mmol/L and g/L' }] },
    { kind: 'number', id: 'ca', label: 'Total serum calcium', min: 0.5, max: 20, step: 0.01, help: 'mg/dL, or mmol/L with SI units.' },
    { kind: 'number', id: 'alb', label: 'Serum albumin', min: 0.5, max: 60, step: 0.1, help: 'g/dL, or g/L with SI units.' },
];

const agInputs: InputDef[] = [
    { kind: 'number', id: 'na', label: 'Sodium', unit: 'mEq/L', min: 90, max: 200, step: 0.1 },
    { kind: 'number', id: 'cl', label: 'Chloride', unit: 'mEq/L', min: 50, max: 160, step: 0.1 },
    { kind: 'number', id: 'hco3', label: 'Bicarbonate', unit: 'mEq/L', min: 1, max: 60, step: 0.1 },
    { kind: 'number', id: 'k', label: 'Potassium', unit: 'mEq/L', min: 1, max: 10, step: 0.1, optional: true, help: 'Optional: most labs leave potassium out.' },
    { kind: 'number', id: 'alb', label: 'Albumin', unit: 'g/dL', min: 0.5, max: 6, step: 0.1, optional: true, help: 'Optional: for the albumin-corrected gap.' },
];

const osmInputs: InputDef[] = [
    { kind: 'number', id: 'na', label: 'Sodium', unit: 'mEq/L', min: 90, max: 200, step: 0.1 },
    { kind: 'number', id: 'glucose', label: 'Glucose', unit: 'mg/dL', min: 10, max: 3000, step: 1 },
    { kind: 'number', id: 'bun', label: 'Blood urea nitrogen (BUN)', unit: 'mg/dL', min: 1, max: 300, step: 0.1,
      help: 'BUN, not urea: urea (mg/dL) ÷ 2.14 = BUN.' },
    { kind: 'number', id: 'measured', label: 'Measured osmolality', unit: 'mOsm/kg', min: 150, max: 500, step: 1, optional: true,
      help: 'Optional: gives the osmolal gap.' },
];

const naInputs: InputDef[] = [
    { kind: 'number', id: 'na', label: 'Measured sodium', unit: 'mEq/L', min: 90, max: 200, step: 0.1 },
    { kind: 'number', id: 'glucose', label: 'Glucose', unit: 'mg/dL', min: 10, max: 3000, step: 1 },
];

const egfrInputs: InputDef[] = [
    { kind: 'number', id: 'scr', label: 'Serum creatinine', unit: 'mg/dL', min: 0.1, max: 25, step: 0.01, help: 'µmol/L ÷ 88.4 = mg/dL.' },
    { kind: 'number', id: 'age', label: 'Age', unit: 'years', min: 18, max: 110, step: 1 },
    sexInput,
];

const crclInputs: InputDef[] = [
    { kind: 'number', id: 'age', label: 'Age', unit: 'years', min: 18, max: 110, step: 1 },
    { kind: 'number', id: 'weight', label: 'Weight', unit: 'kg', min: 20, max: 300, step: 0.1 },
    { kind: 'number', id: 'scr', label: 'Serum creatinine', unit: 'mg/dL', min: 0.1, max: 25, step: 0.01 },
    sexInput,
];

const bpInputs: InputDef[] = [
    { kind: 'number', id: 'sbp', label: 'Systolic blood pressure', unit: 'mmHg', min: 40, max: 300, step: 1 },
    { kind: 'number', id: 'dbp', label: 'Diastolic blood pressure', unit: 'mmHg', min: 20, max: 200, step: 1 },
];

const qtcInputs: InputDef[] = [
    { kind: 'number', id: 'qt', label: 'Measured QT interval', unit: 'ms', min: 200, max: 800, step: 1 },
    { kind: 'number', id: 'hr', label: 'Heart rate', unit: 'beats/min', min: 30, max: 220, step: 1 },
];

const gcsInputs: InputDef[] = [
    { kind: 'select', id: 'eye', label: 'Eye opening', options: [
        { value: '4', label: '4 · Spontaneous' }, { value: '3', label: '3 · To sound' },
        { value: '2', label: '2 · To pressure' }, { value: '1', label: '1 · None' }] },
    { kind: 'select', id: 'verbal', label: 'Verbal response', options: [
        { value: '5', label: '5 · Oriented' }, { value: '4', label: '4 · Confused' }, { value: '3', label: '3 · Words' },
        { value: '2', label: '2 · Sounds' }, { value: '1', label: '1 · None' }, { value: 'T', label: 'Not testable (e.g. intubated)' }] },
    { kind: 'select', id: 'motor', label: 'Best motor response', options: [
        { value: '6', label: '6 · Obeys commands' }, { value: '5', label: '5 · Localising' },
        { value: '4', label: '4 · Normal flexion' }, { value: '3', label: '3 · Abnormal flexion' },
        { value: '2', label: '2 · Extension' }, { value: '1', label: '1 · None' }] },
];

const apgarInputs: InputDef[] = [
    { kind: 'select', id: 'appearance', label: 'Appearance (colour)', options: [
        { value: '2', label: '2 · Pink all over' }, { value: '1', label: '1 · Body pink, extremities blue' }, { value: '0', label: '0 · Blue or pale all over' }] },
    { kind: 'select', id: 'pulse', label: 'Pulse (heart rate)', options: [
        { value: '2', label: '2 · 100/min or more' }, { value: '1', label: '1 · Below 100/min' }, { value: '0', label: '0 · Absent' }] },
    { kind: 'select', id: 'grimace', label: 'Grimace (reflex irritability)', options: [
        { value: '2', label: '2 · Cry, cough or pulls away' }, { value: '1', label: '1 · Grimace' }, { value: '0', label: '0 · No response' }] },
    { kind: 'select', id: 'activity', label: 'Activity (muscle tone)', options: [
        { value: '2', label: '2 · Active movement' }, { value: '1', label: '1 · Some flexion' }, { value: '0', label: '0 · Limp' }] },
    { kind: 'select', id: 'respiration', label: 'Respiration', options: [
        { value: '2', label: '2 · Good, crying' }, { value: '1', label: '1 · Slow or irregular' }, { value: '0', label: '0 · Absent' }] },
];

// PHQ-9 and GAD-7: "Over the last 2 weeks, how often have you been bothered by the following problems?", each item
// 0-3. Item wording as published by the developers (Kroenke 2001; Spitzer 2006); Pfizer, the copyright holder,
// states that no permission is required to reproduce, translate, display or distribute them.
const OFTEN_OPTIONS = [
    { value: '0', label: '0 · Not at all' },
    { value: '1', label: '1 · Several days' },
    { value: '2', label: '2 · More than half the days' },
    { value: '3', label: '3 · Nearly every day' },
];
const STEM = 'Over the last 2 weeks, how often have you been bothered by the following problems?';
const often = (id: string, label: string, help?: string): InputDef => ({ kind: 'select', id, label, options: OFTEN_OPTIONS, help });

const phq9Inputs: InputDef[] = [
    often('phq1', 'Little interest or pleasure in doing things', STEM),
    often('phq2', 'Feeling down, depressed or hopeless'),
    often('phq3', 'Trouble falling asleep, staying asleep, or sleeping too much'),
    often('phq4', 'Feeling tired or having little energy'),
    often('phq5', 'Poor appetite or overeating'),
    often('phq6', 'Feeling bad about yourself – or that you\'re a failure or have let yourself or your family down'),
    often('phq7', 'Trouble concentrating on things, such as reading the newspaper or watching television'),
    often('phq8', 'Moving or speaking so slowly that other people could have noticed. Or the opposite – being so fidgety or restless that you have been moving around a lot more than usual'),
    often('phq9', 'Thoughts that you would be better off dead or of hurting yourself in some way'),
];

const gad7Inputs: InputDef[] = [
    often('gad1', 'Feeling nervous, anxious or on edge', STEM),
    often('gad2', 'Not being able to stop or control worrying'),
    often('gad3', 'Worrying too much about different things'),
    often('gad4', 'Trouble relaxing'),
    often('gad5', 'Being so restless that it is hard to sit still'),
    often('gad6', 'Becoming easily annoyed or irritable'),
    often('gad7', 'Feeling afraid as if something awful might happen'),
];

// The national tele-mental-health helpline (DGHS, National Mental Health Programme) and the single emergency number (ERSS).
const HELPLINE = 'In India, Tele-MANAS gives free mental health support on 14416 or 1800-89-14416, 24 × 7; in an emergency, call 112.';
const SCREEN_NOTE = 'A screening score, not a diagnosis: the diagnosis needs a clinical interview.';

const curbInputs: InputDef[] = [
    yes('confusion', 'Confusion (new disorientation in person, place or time)'),
    yes('urea', 'Urea above 7 mmol/L (BUN above 19 mg/dL)'),
    yes('rr', 'Respiratory rate 30/min or more'),
    yes('bp', 'Systolic BP below 90 mmHg or diastolic 60 mmHg or less'),
    yes('age', 'Age 65 years or more'),
];

const wellsDvtInputs: InputDef[] = [
    yes('cancer', 'Active cancer (treatment ongoing, within 6 months, or palliative)'),
    yes('paralysis', 'Paralysis, paresis or recent plaster immobilisation of the leg'),
    yes('bedridden', 'Bedridden 3 days or more, or major surgery within 12 weeks'),
    yes('tenderness', 'Localised tenderness along the deep venous system'),
    yes('swollen', 'Entire leg swollen'),
    yes('calf', 'Calf swelling more than 3 cm compared with the other leg'),
    yes('pitting', 'Pitting oedema confined to the symptomatic leg'),
    yes('collaterals', 'Collateral superficial veins (not varicose)'),
    yes('previous', 'Previously documented DVT'),
    yes('alternative', 'Alternative diagnosis at least as likely as DVT', -2),
];

const wellsPeInputs: InputDef[] = [
    yes('dvtSigns', 'Clinical signs and symptoms of DVT', 3),
    yes('peLikely', 'PE is the most likely diagnosis', 3),
    yes('hr', 'Heart rate above 100/min', 1.5),
    yes('immobile', 'Immobilisation 3 days or more, or surgery in the previous 4 weeks', 1.5),
    yes('previous', 'Previous DVT or PE', 1.5),
    yes('haemoptysis', 'Haemoptysis', 1),
    yes('cancer', 'Malignancy (treatment within 6 months or palliative)', 1),
];

const chadsInputs: InputDef[] = [
    yes('chf', 'Congestive heart failure or LV dysfunction'),
    yes('htn', 'Hypertension'),
    { kind: 'select', id: 'age', label: 'Age', options: [
        { value: '0', label: 'Under 65 years' }, { value: '1', label: '65–74 years' }, { value: '2', label: '75 years or more' }] },
    yes('dm', 'Diabetes mellitus'),
    yes('stroke', 'Prior stroke, TIA or thromboembolism', 2),
    yes('vascular', 'Vascular disease (prior MI, peripheral artery disease or aortic plaque)'),
    { kind: 'select', id: 'sex', label: 'Sex category', options: [{ value: '0', label: 'Male' }, { value: '1', label: 'Female' }] },
];

const hasBledInputs: InputDef[] = [
    yes('h', 'Hypertension (uncontrolled, systolic above 160 mmHg)'),
    yes('renal', 'Abnormal renal function (dialysis, transplant or creatinine 2.26 mg/dL or more)'),
    yes('liver', 'Abnormal liver function (cirrhosis, or bilirubin above 2× and AST/ALT above 3× normal)'),
    yes('stroke', 'Prior stroke'),
    yes('bleeding', 'Prior major bleeding or predisposition to bleeding'),
    yes('inr', 'Labile INR (time in therapeutic range below 60%)'),
    yes('elderly', 'Age above 65 years'),
    yes('drugs', 'Antiplatelet drugs or NSAIDs'),
    yes('alcohol', 'Alcohol use (8 or more drinks a week)'),
];

const centorInputs: InputDef[] = [
    yes('exudate', 'Tonsillar exudate or swelling'),
    yes('nodes', 'Tender or swollen anterior cervical lymph nodes'),
    yes('fever', 'Temperature above 38 °C'),
    yes('cough', 'Cough absent'),
    { kind: 'select', id: 'age', label: 'Age (McIsaac modification)', options: [
        { value: '1', label: '3–14 years (+1)' }, { value: '0', label: '15–44 years (0)' }, { value: '-1', label: '45 years or more (−1)' }] },
];

const qsofaInputs: InputDef[] = [
    yes('rr', 'Respiratory rate 22/min or more'),
    yes('mentation', 'Altered mentation (GCS below 15)'),
    yes('sbp', 'Systolic blood pressure 100 mmHg or less'),
];

const dxInputs: InputDef[] = [
    { kind: 'number', id: 'a', label: 'True positives (a)', min: 0, max: 1e9, step: 1, help: 'Test positive, disease present.' },
    { kind: 'number', id: 'b', label: 'False positives (b)', min: 0, max: 1e9, step: 1, help: 'Test positive, disease absent.' },
    { kind: 'number', id: 'c', label: 'False negatives (c)', min: 0, max: 1e9, step: 1, help: 'Test negative, disease present.' },
    { kind: 'number', id: 'd', label: 'True negatives (d)', min: 0, max: 1e9, step: 1, help: 'Test negative, disease absent.' },
];

const riskInputs: InputDef[] = [
    { kind: 'number', id: 'e1', label: 'Events in group 1', min: 0, max: 1e9, step: 1, help: 'Exposed or treated group.' },
    { kind: 'number', id: 'n1', label: 'Total in group 1', min: 1, max: 1e9, step: 1 },
    { kind: 'number', id: 'e2', label: 'Events in group 2', min: 0, max: 1e9, step: 1, help: 'Unexposed or control group.' },
    { kind: 'number', id: 'n2', label: 'Total in group 2', min: 1, max: 1e9, step: 1 },
];

const ssInputs: InputDef[] = [
    { kind: 'select', id: 'mode', label: 'Estimating', options: [{ value: 'proportion', label: 'A proportion (prevalence)' }, { value: 'mean', label: 'A mean' }] },
    { kind: 'select', id: 'confidence', label: 'Confidence level', options: [{ value: '95', label: '95%' }, { value: '90', label: '90%' }, { value: '99', label: '99%' }] },
    { kind: 'number', id: 'p', label: 'Expected proportion', unit: '%', min: 0.1, max: 99.9, step: 0.1, optional: true, help: 'For a proportion; 50% if unknown (largest sample).' },
    { kind: 'number', id: 'sd', label: 'Expected standard deviation', min: 0.0001, max: 1e9, step: 0.01, optional: true, help: 'For a mean, in the unit of the measurement.' },
    { kind: 'number', id: 'd', label: 'Absolute precision (margin of error)', min: 0.0001, max: 1e9, step: 0.01,
      help: 'Percentage points for a proportion (e.g. 5), or the unit of the mean.' },
    { kind: 'number', id: 'population', label: 'Population size', min: 1, max: 1e10, step: 1, optional: true, help: 'Optional: finite population correction.' },
];

const RATES: Record<string, { label: string; numerator: string; denominator: string; per: number; unit: string }> = {
    cbr: { label: 'Crude birth rate', numerator: 'live births in the year', denominator: 'mid-year population', per: 1000, unit: 'per 1,000 population' },
    cdr: { label: 'Crude death rate', numerator: 'deaths in the year', denominator: 'mid-year population', per: 1000, unit: 'per 1,000 population' },
    imr: { label: 'Infant mortality rate', numerator: 'deaths under 1 year of age', denominator: 'live births in the year', per: 1000, unit: 'per 1,000 live births' },
    nmr: { label: 'Neonatal mortality rate', numerator: 'deaths in the first 28 days', denominator: 'live births in the year', per: 1000, unit: 'per 1,000 live births' },
    mmr: { label: 'Maternal mortality ratio', numerator: 'maternal deaths', denominator: 'live births in the same period', per: 100000, unit: 'per 100,000 live births' },
    gfr: { label: 'General fertility rate', numerator: 'live births in the year', denominator: 'women aged 15–49 at mid-year', per: 1000, unit: 'per 1,000 women aged 15–49' },
    cfr: { label: 'Case fatality rate', numerator: 'deaths from the disease', denominator: 'cases of the disease', per: 100, unit: '%' },
    incidence: { label: 'Incidence (cumulative)', numerator: 'new cases in the period', denominator: 'population at risk at the start', per: 1000, unit: 'per 1,000 at risk' },
    prevalence: { label: 'Point prevalence', numerator: 'existing cases at a point in time', denominator: 'population at that time', per: 1000, unit: 'per 1,000 population' },
    attack: { label: 'Attack rate', numerator: 'new cases during the outbreak', denominator: 'population at risk', per: 100, unit: '%' },
    sar: { label: 'Secondary attack rate', numerator: 'new cases among susceptible contacts within one incubation period of the primary case', denominator: 'susceptible contacts of the primary case', per: 100, unit: '%' },
};

const rateInputs: InputDef[] = [
    { kind: 'select', id: 'type', label: 'Measure', options: Object.entries(RATES).map(([value, r]) => ({ value, label: r.label })) },
    { kind: 'number', id: 'num', label: 'Numerator', min: 0, max: 1e12, step: 1, help: 'The events named in the definition below.' },
    { kind: 'number', id: 'den', label: 'Denominator', min: 1, max: 1e13, step: 1 },
];

const bishopInputs: InputDef[] = [
    { kind: 'select', id: 'dilation', label: 'Cervical dilation', options: [
        { value: '0', label: 'Closed (0 cm)' }, { value: '1', label: '1–2 cm' }, { value: '2', label: '3–4 cm' }, { value: '3', label: '5 cm or more' }] },
    { kind: 'select', id: 'effacement', label: 'Effacement', options: [
        { value: '0', label: '0–30%' }, { value: '1', label: '40–50%' }, { value: '2', label: '60–70%' }, { value: '3', label: '80% or more' }] },
    { kind: 'select', id: 'station', label: 'Station of the presenting part', options: [
        { value: '0', label: '−3' }, { value: '1', label: '−2' }, { value: '2', label: '−1 or 0' }, { value: '3', label: '+1 or +2' }] },
    { kind: 'select', id: 'consistency', label: 'Cervical consistency', options: [
        { value: '0', label: 'Firm' }, { value: '1', label: 'Medium' }, { value: '2', label: 'Soft' }] },
    { kind: 'select', id: 'position', label: 'Cervical position', options: [
        { value: '0', label: 'Posterior' }, { value: '1', label: 'Mid-position' }, { value: '2', label: 'Anterior' }] },
];

const alvaradoInputs: InputDef[] = [
    yes('migration', 'Migration of pain to the right iliac fossa'),
    yes('anorexia', 'Anorexia'),
    yes('nausea', 'Nausea or vomiting'),
    yes('tenderness', 'Tenderness in the right iliac fossa', 2),
    yes('rebound', 'Rebound tenderness'),
    yes('fever', 'Temperature 37.3 °C or more'),
    yes('leucocytosis', 'Leucocytosis (above 10,000/µL)', 2),
    yes('shift', 'Shift to the left (neutrophils above 75%)'),
];

const childPughInputs: InputDef[] = [
    { kind: 'select', id: 'bilirubin', label: 'Total bilirubin', options: [
        { value: '1', label: 'Below 2 mg/dL (below 34 µmol/L)' }, { value: '2', label: '2–3 mg/dL (34–50 µmol/L)' }, { value: '3', label: 'Above 3 mg/dL (above 50 µmol/L)' }] },
    { kind: 'select', id: 'albumin', label: 'Serum albumin', options: [
        { value: '1', label: 'Above 3.5 g/dL' }, { value: '2', label: '2.8–3.5 g/dL' }, { value: '3', label: 'Below 2.8 g/dL' }] },
    { kind: 'select', id: 'inr', label: 'INR', options: [
        { value: '1', label: 'Below 1.7' }, { value: '2', label: '1.7–2.3' }, { value: '3', label: 'Above 2.3' }] },
    { kind: 'select', id: 'ascites', label: 'Ascites', options: [
        { value: '1', label: 'None' }, { value: '2', label: 'Mild, or controlled with diuretics' }, { value: '3', label: 'Moderate to severe, or refractory' }] },
    { kind: 'select', id: 'encephalopathy', label: 'Hepatic encephalopathy', options: [
        { value: '1', label: 'None' }, { value: '2', label: 'Grade 1–2, or controlled with treatment' }, { value: '3', label: 'Grade 3–4, or refractory' }] },
];

const meldInputs: InputDef[] = [
    { kind: 'number', id: 'creatinine', label: 'Serum creatinine', unit: 'mg/dL', min: 0.1, max: 25, step: 0.01, help: 'µmol/L ÷ 88.4 = mg/dL.' },
    { kind: 'number', id: 'bilirubin', label: 'Total bilirubin', unit: 'mg/dL', min: 0.1, max: 80, step: 0.1, help: 'µmol/L ÷ 17.1 = mg/dL.' },
    { kind: 'number', id: 'inr', label: 'INR', min: 0.5, max: 20, step: 0.01 },
    { kind: 'number', id: 'sodium', label: 'Serum sodium', unit: 'mEq/L', min: 100, max: 180, step: 0.1 },
    { kind: 'number', id: 'albumin', label: 'Serum albumin', unit: 'g/dL', min: 0.5, max: 7, step: 0.1, optional: true, help: 'Optional: needed for MELD 3.0.' },
    sexInput,
    yes('dialysis', 'Dialysis at least twice, or 24 hours of continuous dialysis, in the past week', 0),
];

const UNIT_ANALYTES = [
    ...F.LAB_UNITS.map((u) => ({ value: u.id as string, label: `${u.label} (${u.conventional} ↔ ${u.si})` })),
    { value: 'hba1c', label: 'HbA1c (% ↔ mmol/mol)' },
    { value: 'temperature', label: 'Body temperature (°F ↔ °C)' },
];

const unitInputs: InputDef[] = [
    { kind: 'select', id: 'analyte', label: 'Test', options: UNIT_ANALYTES },
    { kind: 'select', id: 'direction', label: 'Convert', options: [
        { value: 'toSi', label: 'Conventional → SI (e.g. mg/dL → mmol/L)' },
        { value: 'toConventional', label: 'SI → conventional (e.g. mmol/L → mg/dL)' },
    ], help: 'HbA1c: % (NGSP) is conventional and mmol/mol (IFCC) SI; temperature: °F to °C counts as conventional to SI.' },
    { kind: 'number', id: 'value', label: 'Value', min: 0, max: 100000, step: 0.01 },
];

const mphInputs: InputDef[] = [
    { kind: 'number', id: 'father', label: "Father's height", unit: 'cm', min: 120, max: 230, step: 0.1 },
    { kind: 'number', id: 'mother', label: "Mother's height", unit: 'cm', min: 120, max: 230, step: 0.1 },
    { kind: 'select', id: 'sex', label: "Child's sex", options: [{ value: 'male', label: 'Boy' }, { value: 'female', label: 'Girl' }] },
];

const wintersInputs: InputDef[] = [
    { kind: 'number', id: 'hco3', label: 'Bicarbonate (HCO₃⁻)', unit: 'mEq/L', min: 1, max: 40, step: 0.1 },
    { kind: 'number', id: 'paco2', label: 'Measured PaCO₂', unit: 'mmHg', min: 5, max: 150, step: 0.1, optional: true,
      help: 'Optional: checks whether the compensation is appropriate.' },
];

const deltaInputs: InputDef[] = [
    { kind: 'number', id: 'na', label: 'Sodium', unit: 'mEq/L', min: 90, max: 200, step: 0.1 },
    { kind: 'number', id: 'cl', label: 'Chloride', unit: 'mEq/L', min: 50, max: 160, step: 0.1 },
    { kind: 'number', id: 'hco3', label: 'Bicarbonate', unit: 'mEq/L', min: 1, max: 60, step: 0.1 },
    { kind: 'number', id: 'alb', label: 'Albumin', unit: 'g/dL', min: 0.5, max: 6, step: 0.1, optional: true,
      help: 'Optional: corrects the anion gap for low albumin.' },
    { kind: 'number', id: 'normal', label: 'Normal anion gap of your laboratory', unit: 'mEq/L', min: 3, max: 20, step: 0.1,
      help: '12 is the traditional value; many modern analysers read lower.' },
];

const aaInputs: InputDef[] = [
    { kind: 'number', id: 'fio2', label: 'Inspired oxygen (FiO₂)', unit: '%', min: 21, max: 100, step: 1, help: 'Room air is 21%.' },
    { kind: 'number', id: 'pao2', label: 'Arterial PO₂ (PaO₂)', unit: 'mmHg', min: 20, max: 700, step: 0.1, help: 'kPa × 7.5 = mmHg.' },
    { kind: 'number', id: 'paco2', label: 'Arterial PCO₂ (PaCO₂)', unit: 'mmHg', min: 5, max: 150, step: 0.1 },
    { kind: 'number', id: 'age', label: 'Age', unit: 'years', min: 1, max: 110, step: 1, optional: true, help: 'Optional: gives the expected gradient.' },
    { kind: 'number', id: 'patm', label: 'Barometric pressure', unit: 'mmHg', min: 350, max: 800, step: 1, optional: true,
      help: 'Optional: leave empty for sea level (760 mmHg).' },
];

const pfInputs: InputDef[] = [
    { kind: 'number', id: 'pao2', label: 'Arterial PO₂ (PaO₂)', unit: 'mmHg', min: 20, max: 700, step: 0.1, help: 'kPa × 7.5 = mmHg.' },
    { kind: 'number', id: 'fio2', label: 'Inspired oxygen (FiO₂)', unit: '%', min: 21, max: 100, step: 1 },
    yes('peep', 'On PEEP or CPAP of 5 cmH₂O or more', 0, 'The Berlin categories apply only then.'),
];

const fenaInputs: InputDef[] = [
    { kind: 'number', id: 'pna', label: 'Plasma sodium', unit: 'mEq/L', min: 90, max: 200, step: 0.1 },
    { kind: 'number', id: 'una', label: 'Urine sodium', unit: 'mEq/L', min: 1, max: 300, step: 0.1 },
    { kind: 'number', id: 'pcr', label: 'Plasma creatinine', unit: 'mg/dL', min: 0.1, max: 25, step: 0.01, help: 'µmol/L ÷ 88.4 = mg/dL.' },
    { kind: 'number', id: 'ucr', label: 'Urine creatinine', unit: 'mg/dL', min: 1, max: 1000, step: 0.1, help: 'µmol/L ÷ 88.4 = mg/dL.' },
    { kind: 'number', id: 'purea', label: 'Plasma urea or BUN', unit: 'mg/dL', min: 1, max: 600, step: 0.1, optional: true,
      help: 'Optional, for FEUrea: plasma and urine must both be urea or both BUN.' },
    { kind: 'number', id: 'uurea', label: 'Urine urea or BUN', unit: 'mg/dL', min: 1, max: 20000, step: 1, optional: true },
    yes('diuretic', 'Diuretic given in the past 24 hours', 0),
];

const reticInputs: InputDef[] = [
    { kind: 'number', id: 'retic', label: 'Reticulocyte count', unit: '%', min: 0.1, max: 50, step: 0.1 },
    { kind: 'number', id: 'hct', label: 'Haematocrit', unit: '%', min: 5, max: 70, step: 0.1, help: 'Roughly 3 × haemoglobin (g/dL) if only Hb is known.' },
    { kind: 'number', id: 'normalHct', label: 'Normal haematocrit', unit: '%', min: 30, max: 55, step: 0.1, help: '45% by convention.' },
];

const postTestInputs: InputDef[] = [
    { kind: 'number', id: 'pretest', label: 'Pre-test probability', unit: '%', min: 0.1, max: 99.9, step: 0.1,
      help: 'Your estimate before the test, e.g. the prevalence in similar patients.' },
    { kind: 'select', id: 'mode', label: 'Test described by', options: [
        { value: 'lr', label: 'A likelihood ratio' }, { value: 'sesp', label: 'Sensitivity and specificity' }] },
    { kind: 'number', id: 'lr', label: 'Likelihood ratio', min: 0.001, max: 1000, step: 0.01, optional: true },
    { kind: 'number', id: 'sens', label: 'Sensitivity', unit: '%', min: 0.1, max: 99.9, step: 0.1, optional: true },
    { kind: 'number', id: 'spec', label: 'Specificity', unit: '%', min: 0.1, max: 99.9, step: 0.1, optional: true },
    { kind: 'select', id: 'result', label: 'Test result', options: [{ value: 'positive', label: 'Positive' }, { value: 'negative', label: 'Negative' }],
      help: 'Used with sensitivity and specificity.' },
];

const kappaInputs: InputDef[] = [
    { kind: 'number', id: 'a', label: 'Both observers: yes (a)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'b', label: 'Observer 1 yes, observer 2 no (b)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'c', label: 'Observer 1 no, observer 2 yes (c)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'd', label: 'Both observers: no (d)', min: 0, max: 1e9, step: 1 },
];

const ecgRateInputs: InputDef[] = [
    { kind: 'select', id: 'method', label: 'Method', options: [
        { value: 'large', label: 'Large squares between two R waves (regular rhythm)' },
        { value: 'small', label: 'Small squares between two R waves (regular rhythm)' },
        { value: 'count10', label: 'QRS complexes in a 10-second strip (any rhythm)' },
        { value: 'count6', label: 'QRS complexes in 6 seconds (any rhythm)' }] },
    { kind: 'number', id: 'value', label: 'Squares or QRS complexes', min: 0.5, max: 300, step: 0.1 },
    { kind: 'select', id: 'speed', label: 'Paper speed', options: [{ value: '25', label: '25 mm/s (standard)' }, { value: '50', label: '50 mm/s' }],
      help: 'Only changes the square methods.' },
];

const crlInputs: InputDef[] = [
    { kind: 'number', id: 'crl', label: 'Crown–rump length (CRL)', unit: 'mm', min: 5, max: 84, step: 0.1,
      help: 'CRL dating is used up to 84 mm (about 13+6 weeks).' },
    { kind: 'date', id: 'scan', label: 'Date of the scan', optional: true, help: 'Optional: gives the due date.' },
    { kind: 'date', id: 'lmp', label: 'First day of the last menstrual period', optional: true,
      help: 'Optional, with the scan date: compares the two datings.' },
];

const lightsInputs: InputDef[] = [
    { kind: 'number', id: 'pProtein', label: 'Pleural fluid protein', unit: 'g/dL', min: 0.1, max: 15, step: 0.1 },
    { kind: 'number', id: 'sProtein', label: 'Serum protein', unit: 'g/dL', min: 1, max: 15, step: 0.1 },
    { kind: 'number', id: 'pLdh', label: 'Pleural fluid LDH', unit: 'U/L', min: 1, max: 20000, step: 1 },
    { kind: 'number', id: 'sLdh', label: 'Serum LDH', unit: 'U/L', min: 1, max: 20000, step: 1 },
    { kind: 'number', id: 'uln', label: 'Upper limit of normal serum LDH (your lab)', unit: 'U/L', min: 50, max: 2000, step: 1 },
];

const saagInputs: InputDef[] = [
    { kind: 'number', id: 'serum', label: 'Serum albumin', unit: 'g/dL', min: 0.5, max: 7, step: 0.1, help: 'Taken on the same day as the tap.' },
    { kind: 'number', id: 'ascites', label: 'Ascitic fluid albumin', unit: 'g/dL', min: 0, max: 7, step: 0.1 },
];

const mentzerInputs: InputDef[] = [
    { kind: 'number', id: 'mcv', label: 'Mean corpuscular volume (MCV)', unit: 'fL', min: 40, max: 140, step: 0.1 },
    { kind: 'number', id: 'rbc', label: 'Red cell count', unit: 'million/µL', min: 1, max: 9, step: 0.01 },
];

const ldlInputs: InputDef[] = [
    { kind: 'select', id: 'unit', label: 'Units', options: [{ value: 'mgdl', label: 'mg/dL' }, { value: 'mmol', label: 'mmol/L' }] },
    { kind: 'number', id: 'tc', label: 'Total cholesterol', min: 0.5, max: 1000, step: 0.1 },
    { kind: 'number', id: 'hdl', label: 'HDL cholesterol', min: 0.1, max: 300, step: 0.1 },
    { kind: 'number', id: 'tg', label: 'Triglycerides', min: 0.1, max: 5000, step: 0.1, help: 'Fasting sample.' },
];

const tsatInputs: InputDef[] = [
    { kind: 'number', id: 'iron', label: 'Serum iron', min: 1, max: 1000, step: 0.1, help: 'µg/dL or µmol/L: use the same unit for both.' },
    { kind: 'number', id: 'tibc', label: 'Total iron-binding capacity (TIBC)', min: 1, max: 1500, step: 0.1 },
];

const abiInputs: InputDef[] = [
    { kind: 'number', id: 'ankle', label: 'Ankle systolic pressure (higher of dorsalis pedis and posterior tibial, this leg)', unit: 'mmHg', min: 0, max: 350, step: 1 },
    { kind: 'number', id: 'brachial', label: 'Brachial systolic pressure (higher of the two arms)', unit: 'mmHg', min: 50, max: 300, step: 1 },
];

const shockInputs: InputDef[] = [
    { kind: 'number', id: 'hr', label: 'Heart rate', unit: 'beats/min', min: 20, max: 250, step: 1 },
    { kind: 'number', id: 'sbp', label: 'Systolic blood pressure', unit: 'mmHg', min: 30, max: 300, step: 1 },
];

const packInputs: InputDef[] = [
    { kind: 'number', id: 'perDay', label: 'Cigarettes a day (average)', min: 0.5, max: 200, step: 0.5 },
    { kind: 'number', id: 'years', label: 'Years smoked', min: 0.5, max: 90, step: 0.5 },
];

const news2Inputs: InputDef[] = [
    { kind: 'number', id: 'rr', label: 'Respiration rate', unit: '/min', min: 1, max: 80, step: 1 },
    { kind: 'number', id: 'spo2', label: 'SpO₂', unit: '%', min: 50, max: 100, step: 1 },
    yes('oxygen', 'On supplemental oxygen', 0),
    yes('scale2', 'Use SpO₂ scale 2 (a prescribed 88–92% target, e.g. hypercapnic respiratory failure)', 0,
        'Only when a clinician has set that target.'),
    { kind: 'number', id: 'sbp', label: 'Systolic blood pressure', unit: 'mmHg', min: 30, max: 300, step: 1 },
    { kind: 'number', id: 'pulse', label: 'Pulse', unit: 'beats/min', min: 20, max: 250, step: 1 },
    { kind: 'select', id: 'consciousness', label: 'Consciousness (ACVPU)', options: [
        { value: 'alert', label: 'Alert' }, { value: 'cvpu', label: 'New confusion, or responds to voice or pain, or unresponsive' }] },
    { kind: 'number', id: 'temp', label: 'Temperature', unit: '°C', min: 25, max: 45, step: 0.1 },
];

const ransonInputs: InputDef[] = [
    yes('age', 'On admission: age above 55 years'),
    yes('wbc', 'On admission: white cell count above 16,000/µL'),
    yes('glucose', 'On admission: blood glucose above 200 mg/dL (11.1 mmol/L)'),
    yes('ldh', 'On admission: serum LDH above 350 IU/L'),
    yes('ast', 'On admission: AST above 250 IU/L'),
    yes('hct', 'Within 48 hours: haematocrit fall of more than 10 percentage points'),
    yes('bun', 'Within 48 hours: BUN rise of more than 5 mg/dL (urea 1.8 mmol/L)'),
    yes('calcium', 'Within 48 hours: serum calcium below 8 mg/dL (2 mmol/L)'),
    yes('pao2', 'Within 48 hours: PaO₂ below 60 mmHg'),
    yes('base', 'Within 48 hours: base deficit above 4 mEq/L'),
    yes('fluid', 'Within 48 hours: estimated fluid sequestration above 6 L'),
];

const bisapInputs: InputDef[] = [
    yes('bun', 'BUN above 25 mg/dL (urea above 53.5 mg/dL)'),
    yes('mental', 'Impaired mental status (GCS below 15)'),
    yes('sirs', 'SIRS: two or more of temperature < 36 or > 38 °C, respiratory rate > 20/min or PaCO₂ < 32 mmHg, pulse > 90/min, WBC < 4,000 or > 12,000/µL or > 10% bands'),
    yes('age', 'Age above 60 years'),
    yes('effusion', 'Pleural effusion on imaging'),
];

const gbsInputs: InputDef[] = [
    { kind: 'select', id: 'urea', label: 'Blood urea', options: [
        { value: '0', label: 'Below 6.5 mmol/L (below 39 mg/dL)' }, { value: '2', label: '6.5–7.9 mmol/L (39–47 mg/dL)' },
        { value: '3', label: '8.0–9.9 mmol/L (48–59 mg/dL)' }, { value: '4', label: '10.0–24.9 mmol/L (60–149 mg/dL)' },
        { value: '6', label: '25 mmol/L or more (150 mg/dL or more)' }],
      help: 'Urea, not BUN: urea (mmol/L) = urea (mg/dL) × 0.1665.' },
    { kind: 'select', id: 'hb', label: 'Haemoglobin', options: [
        { value: '0', label: 'Men 13.0 g/dL or more; women 12.0 or more' }, { value: '1', label: 'Men 12.0–12.9 g/dL; women 10.0–11.9' },
        { value: '3', label: 'Men 10.0–11.9 g/dL' }, { value: '6', label: 'Below 10.0 g/dL (men or women)' }] },
    { kind: 'select', id: 'sbp', label: 'Systolic blood pressure', options: [
        { value: '0', label: '110 mmHg or more' }, { value: '1', label: '100–109 mmHg' }, { value: '2', label: '90–99 mmHg' }, { value: '3', label: 'Below 90 mmHg' }] },
    yes('pulse', 'Pulse 100/min or more'),
    yes('melaena', 'Presentation with melaena'),
    yes('syncope', 'Presentation with syncope', 2),
    yes('liver', 'Hepatic disease (history or clinical and laboratory evidence)', 2),
    yes('heart', 'Cardiac failure', 2),
];

const heartInputs: InputDef[] = [
    { kind: 'select', id: 'history', label: 'History', options: [
        { value: '0', label: 'Slightly suspicious (0)' }, { value: '1', label: 'Moderately suspicious (1)' }, { value: '2', label: 'Highly suspicious (2)' }] },
    { kind: 'select', id: 'ecg', label: 'ECG', options: [
        { value: '0', label: 'Normal (0)' }, { value: '1', label: 'Non-specific repolarisation disturbance (1)' }, { value: '2', label: 'Significant ST deviation (2)' }] },
    { kind: 'select', id: 'age', label: 'Age', options: [
        { value: '0', label: 'Under 45 years (0)' }, { value: '1', label: '45–64 years (1)' }, { value: '2', label: '65 years or more (2)' }] },
    { kind: 'select', id: 'risk', label: 'Risk factors', options: [
        { value: '0', label: 'None known (0)' }, { value: '1', label: '1–2 risk factors (1)' },
        { value: '2', label: '3 or more, or known atherosclerotic disease (2)' }],
      help: 'Hypercholesterolaemia, hypertension, diabetes, smoking, family history, obesity.' },
    { kind: 'select', id: 'troponin', label: 'Initial troponin', options: [
        { value: '0', label: 'At or below the normal limit (0)' }, { value: '1', label: '1–3 times the normal limit (1)' }, { value: '2', label: 'More than 3 times the normal limit (2)' }] },
];

const abcd2Inputs: InputDef[] = [
    yes('age', 'Age 60 years or more'),
    yes('bp', 'Blood pressure 140/90 mmHg or more at first assessment'),
    { kind: 'select', id: 'clinical', label: 'Clinical features', options: [
        { value: '0', label: 'Other symptoms (0)' }, { value: '1', label: 'Speech disturbance without weakness (1)' }, { value: '2', label: 'Unilateral weakness (2)' }] },
    { kind: 'select', id: 'duration', label: 'Duration of symptoms', options: [
        { value: '0', label: 'Under 10 minutes (0)' }, { value: '1', label: '10–59 minutes (1)' }, { value: '2', label: '60 minutes or more (2)' }] },
    yes('diabetes', 'Diabetes'),
];

const rcriInputs: InputDef[] = [
    yes('surgery', 'High-risk surgery (intraperitoneal, intrathoracic or suprainguinal vascular)'),
    yes('ihd', 'Ischaemic heart disease'),
    yes('hf', 'History of congestive heart failure'),
    yes('cvd', 'History of cerebrovascular disease'),
    yes('insulin', 'Diabetes treated with insulin'),
    yes('creatinine', 'Preoperative creatinine above 2.0 mg/dL (177 µmol/L)'),
];

const herdInputs: InputDef[] = [
    { kind: 'number', id: 'r0', label: 'Basic reproduction number (R₀)', min: 1.01, max: 50, step: 0.01, help: 'Measles is often quoted at 12–18.' },
    { kind: 'number', id: 've', label: 'Vaccine effectiveness', unit: '%', min: 1, max: 100, step: 0.1, optional: true,
      help: 'Optional: gives the vaccination coverage needed.' },
];

const chiInputs: InputDef[] = [
    { kind: 'number', id: 'a', label: 'Group 1, outcome present (a)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'b', label: 'Group 1, outcome absent (b)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'c', label: 'Group 2, outcome present (c)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'd', label: 'Group 2, outcome absent (d)', min: 0, max: 1e9, step: 1 },
];

const ciInputs: InputDef[] = [
    { kind: 'number', id: 'x', label: 'Number with the characteristic (x)', min: 0, max: 1e9, step: 1 },
    { kind: 'number', id: 'n', label: 'Sample size (n)', min: 1, max: 1e9, step: 1 },
    { kind: 'select', id: 'confidence', label: 'Confidence level', options: [{ value: '95', label: '95%' }, { value: '90', label: '90%' }, { value: '99', label: '99%' }] },
];

const zInputs: InputDef[] = [
    { kind: 'number', id: 'x', label: 'Value', min: -1e9, max: 1e9, step: 0.01 },
    { kind: 'number', id: 'mean', label: 'Mean', min: -1e9, max: 1e9, step: 0.01 },
    { kind: 'number', id: 'sd', label: 'Standard deviation', min: 0.000001, max: 1e9, step: 0.01 },
];

const guessInputs: InputDef[] = [
    { kind: 'select', id: 'sure', label: 'How sure are you?', options: [
        { value: 'blind', label: 'Pure guess: none of the four options ruled out' },
        { value: 'one', label: 'One option ruled out (one of three left)' },
        { value: 'two', label: 'Two options ruled out (one of two left)' },
        { value: 'own', label: 'My own estimate (enter it below)' }] },
    { kind: 'number', id: 'p', label: 'Your chance of being right', unit: '%', min: 0, max: 100, step: 1, optional: true,
      help: 'Used with "My own estimate".' },
    { kind: 'number', id: 'count', label: 'Questions like this', min: 1, max: 120, step: 1, optional: true,
      help: 'Optional: the expected effect over several such questions.' },
];

const weeksDays = (totalDays: number) => `${Math.floor(totalDays / 7)} weeks ${totalDays % 7} day${totalDays % 7 === 1 ? '' : 's'}`;

const DELTA_BANDS: Record<ReturnType<typeof F.deltaRatioBand>, { level: 'info' | 'caution'; text: string }> = {
    'normal-gap': { level: 'caution', text: 'Below 0.4: the acidosis is mostly a normal anion gap (hyperchloraemic) one.' },
    mixed: { level: 'caution', text: 'Below 1: a high anion gap acidosis with a coexisting normal-gap acidosis.' },
    'high-gap': { level: 'info', text: '1 to 2: an uncomplicated high anion gap acidosis.' },
    'with-alkalosis': { level: 'caution', text: 'Above 2: a high anion gap acidosis with a coexisting metabolic alkalosis (or a high bicarbonate before it began).' },
};

/** A converted value to sensible precision: 2 decimals below 10, 1 below 100, whole numbers above. */
const sig = (x: number) => fmt(x, Math.abs(x) < 10 ? 2 : Math.abs(x) < 100 ? 1 : 0);

function meldBand(score: number): string {
    if (score < 10) return 'Below 10';
    if (score < 20) return '10–19';
    if (score < 30) return '20–29';
    if (score < 40) return '30–39';
    return '40';
}

const BURN_REGIONS: [string, string, number][] = [
    ['head', 'Head and neck', 9], ['rightArm', 'Right arm', 9], ['leftArm', 'Left arm', 9],
    ['frontTrunk', 'Front of the trunk', 18], ['backTrunk', 'Back of the trunk', 18],
    ['rightLeg', 'Right leg', 18], ['leftLeg', 'Left leg', 18], ['perineum', 'Perineum', 1],
];

const burnsInputs: InputDef[] = BURN_REGIONS.map(([id, label, share]) => ({
    kind: 'select' as const, id, label: `${label} (${share}%)`,
    options: [{ value: '0', label: 'Not burnt' }, { value: '0.5', label: 'About half burnt' }, { value: '1', label: 'Entirely burnt' }],
}));

// ── 8.0: scores for interns, residents and MBBS students ─────────────────────

const percInputs: InputDef[] = [
    yes('age', 'Age 50 years or older'),
    yes('hr', 'Heart rate 100/min or more'),
    yes('sat', 'Oxygen saturation below 95%'),
    yes('leg', 'Unilateral leg swelling'),
    yes('haemoptysis', 'Haemoptysis'),
    yes('surgery', 'Surgery or trauma within the last 4 weeks', 1,
        'In the 2008 validation study: surgery or trauma that required hospitalisation.'),
    yes('previous', 'Previous DVT or pulmonary embolism'),
    yes('hormones', 'Oestrogen use (oral contraceptive, hormone replacement or other oestrogen therapy)'),
];

const genevaInputs: InputDef[] = [
    yes('age', 'Age over 65 years', 1),
    yes('previous', 'Previous DVT or pulmonary embolism', 3),
    yes('surgery', 'Surgery under general anaesthesia or a lower-limb fracture within the last month', 2),
    yes('cancer', 'Active cancer (solid or haematological; active, or considered cured less than 1 year ago)', 2),
    yes('legPain', 'Unilateral lower-limb pain', 3),
    yes('haemoptysis', 'Haemoptysis', 2),
    { kind: 'select', id: 'hr', label: 'Heart rate', options: [
        { value: '0', label: 'Below 75/min' }, { value: '3', label: '75–94/min' }, { value: '5', label: '95/min or more' }] },
    yes('palpation', 'Pain on deep venous palpation of the lower limb and unilateral oedema', 4),
];

const spesiInputs: InputDef[] = [
    yes('age', 'Age over 80 years'),
    yes('cancer', 'Cancer'),
    yes('cardiopulmonary', 'Chronic cardiopulmonary disease (heart failure or chronic lung disease)'),
    yes('hr', 'Heart rate 110/min or more'),
    yes('sbp', 'Systolic blood pressure below 100 mmHg'),
    yes('sat', 'Arterial oxyhaemoglobin saturation below 90%'),
];

const sirsInputs: InputDef[] = [
    yes('temp', 'Temperature above 38 °C or below 36 °C'),
    yes('hr', 'Heart rate above 90/min'),
    yes('rr', 'Respiratory rate above 20/min, or PaCO₂ below 32 mmHg'),
    yes('wbc', 'White cell count above 12,000/mm³ or below 4,000/mm³, or more than 10% immature (band) forms'),
];

const paduaInputs: InputDef[] = [
    yes('cancer', 'Active cancer (local or distant metastases, or chemotherapy or radiotherapy in the previous 6 months)', 3),
    yes('previous', 'Previous venous thromboembolism (excluding superficial vein thrombosis)', 3),
    yes('mobility', 'Reduced mobility (bed rest with bathroom privileges for at least 3 days)', 3),
    yes('thrombophilia', 'Known thrombophilic condition (e.g. antithrombin, protein C or S deficiency, factor V Leiden, prothrombin G20210A, antiphospholipid syndrome)', 3),
    yes('trauma', 'Recent (within 1 month) trauma or surgery', 2),
    yes('age', 'Age 70 years or older', 1),
    yes('failure', 'Heart or respiratory failure', 1),
    yes('miStroke', 'Acute myocardial infarction or ischaemic stroke', 1),
    yes('infection', 'Acute infection or rheumatological disorder', 1),
    yes('obesity', 'Obesity (BMI 30 or more)', 1),
    yes('hormones', 'Ongoing hormonal treatment', 1),
];

const ottawaInputs: InputDef[] = [
    yes('anklePain', 'Pain in the malleolar zone'),
    yes('lateral', 'Bone tenderness at the posterior edge or tip of the lateral malleolus (lower 6 cm)'),
    yes('medial', 'Bone tenderness at the posterior edge or tip of the medial malleolus (lower 6 cm)'),
    yes('footPain', 'Pain in the midfoot zone'),
    yes('fifth', 'Bone tenderness at the base of the fifth metatarsal'),
    yes('navicular', 'Bone tenderness at the navicular'),
    yes('weight', 'Unable to bear weight both immediately after the injury and when examined', 1,
        'Unable to take four steps (two on each foot), whether or not limping.'),
];

const CT_HEAD_HIGH = ['gcs', 'fracture', 'basal', 'vomiting', 'age'];
const CT_HEAD_MEDIUM = ['amnesia', 'mechanism'];
const ctHeadInputs: InputDef[] = [
    yes('gcs', 'GCS below 15 at 2 hours after the injury'),
    yes('fracture', 'Suspected open or depressed skull fracture'),
    yes('basal', "Any sign of basal skull fracture (haemotympanum, 'raccoon' eyes, CSF otorrhoea or rhinorrhoea, Battle's sign)"),
    yes('vomiting', 'Vomiting two or more times'),
    yes('age', 'Age 65 years or older'),
    yes('amnesia', 'Amnesia for events before the impact of more than 30 minutes'),
    yes('mechanism', 'Dangerous mechanism: pedestrian struck by a motor vehicle, occupant ejected from a motor vehicle, or fall from more than 3 feet or five stairs'),
];

const westleyInputs: InputDef[] = [
    { kind: 'select', id: 'stridor', label: 'Stridor', options: [
        { value: '0', label: '0 · None' }, { value: '1', label: '1 · With agitation' }, { value: '2', label: '2 · At rest' }] },
    { kind: 'select', id: 'retractions', label: 'Chest wall retractions', options: [
        { value: '0', label: '0 · None' }, { value: '1', label: '1 · Mild' }, { value: '2', label: '2 · Moderate' }, { value: '3', label: '3 · Severe' }] },
    { kind: 'select', id: 'air', label: 'Air entry', options: [
        { value: '0', label: '0 · Normal' }, { value: '1', label: '1 · Decreased' }, { value: '2', label: '2 · Markedly decreased' }] },
    { kind: 'select', id: 'cyanosis', label: 'Cyanosis', options: [
        { value: '0', label: '0 · None' }, { value: '4', label: '4 · With agitation' }, { value: '5', label: '5 · At rest' }] },
    { kind: 'select', id: 'consciousness', label: 'Level of consciousness', options: [
        { value: '0', label: '0 · Normal (including asleep)' }, { value: '5', label: '5 · Disoriented' }] },
];

const auditCInputs: InputDef[] = [
    { kind: 'select', id: 'q1', label: 'How often do you have a drink containing alcohol?', options: [
        { value: '0', label: 'Never' }, { value: '1', label: 'Monthly or less' }, { value: '2', label: '2 to 4 times a month' },
        { value: '3', label: '2 to 3 times a week' }, { value: '4', label: '4 or more times a week' }] },
    { kind: 'select', id: 'q2', label: 'How many drinks containing alcohol do you have on a typical day when you are drinking?', options: [
        { value: '0', label: '1 or 2' }, { value: '1', label: '3 or 4' }, { value: '2', label: '5 or 6' },
        { value: '3', label: '7, 8 or 9' }, { value: '4', label: '10 or more' }],
      help: 'A "drink" is a standard drink; the WHO AUDIT manual uses 10 g of pure alcohol.' },
    { kind: 'select', id: 'q3', label: 'How often do you have six or more drinks on one occasion?', options: [
        { value: '0', label: 'Never' }, { value: '1', label: 'Less than monthly' }, { value: '2', label: 'Monthly' },
        { value: '3', label: 'Weekly' }, { value: '4', label: 'Daily or almost daily' }] },
    sexInput,
];

const correctedAgeInputs: InputDef[] = [
    { kind: 'date', id: 'birth', label: 'Date of birth' },
    { kind: 'number', id: 'gaWeeks', label: 'Gestational age at birth (completed weeks)', unit: 'weeks', min: 22, max: 42, step: 1 },
    { kind: 'number', id: 'gaDays', label: 'Plus days', unit: 'days', min: 0, max: 6, step: 1, optional: true },
    { kind: 'date', id: 'on', label: 'Age on (date)', optional: true, help: 'Leave empty for today.' },
];

const mifflinInputs: InputDef[] = [
    { kind: 'number', id: 'weight', label: 'Weight', unit: 'kg', min: 20, max: 300, step: 0.1 },
    { kind: 'number', id: 'height', label: 'Height', unit: 'cm', min: 100, max: 250, step: 0.1 },
    { kind: 'number', id: 'age', label: 'Age', unit: 'years', min: 18, max: 100, step: 1 },
    sexInput,
];

const uagInputs: InputDef[] = [
    { kind: 'number', id: 'na', label: 'Urine sodium', unit: 'mEq/L', min: 0, max: 300, step: 1 },
    { kind: 'number', id: 'k', label: 'Urine potassium', unit: 'mEq/L', min: 0, max: 300, step: 1 },
    { kind: 'number', id: 'cl', label: 'Urine chloride', unit: 'mEq/L', min: 0, max: 400, step: 1 },
];

const roxInputs: InputDef[] = [
    { kind: 'number', id: 'spo2', label: 'SpO₂', unit: '%', min: 50, max: 100, step: 1 },
    { kind: 'number', id: 'fio2', label: 'FiO₂', unit: '%', min: 21, max: 100, step: 1, help: 'As a percentage: 60% is entered as 60.' },
    { kind: 'number', id: 'rr', label: 'Respiratory rate', unit: 'breaths/min', min: 4, max: 80, step: 1 },
    { kind: 'select', id: 'hours', label: 'Time since high-flow nasal oxygen was started', options: [
        { value: '2', label: '2 hours' }, { value: '6', label: '6 hours' }, { value: '12', label: '12 hours' }, { value: 'other', label: 'Another time' }] },
];
/** ROX values below these at 2, 6 and 12 hours predicted failure of high-flow oxygen (Roca 2019); 4.88 or more, success. */
const ROX_FAILURE: Record<string, number> = { '2': 2.85, '6': 3.47, '12': 3.85 };

const PRACTICE_MEDICINE = { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' };
const PRACTICE_SURGERY = { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' };
const PRACTICE_PAEDIATRICS = { label: 'Practise paediatrics PYQs', href: '/questions?exam=cms&subject=paediatrics' };
const PRACTICE_PSM = { label: 'Practise PSM PYQs', href: '/questions?exam=cms&subject=psm' };

const monthsDays = (a: { months: number; days: number }) =>
    `${a.months} month${a.months === 1 ? '' : 's'} ${a.days} day${a.days === 1 ? '' : 's'}`;

export const CALCULATORS: CalculatorDef[] = [
    {
        slug: 'bmi-calculator',
        title: 'BMI calculator with Asian Indian cut-offs',
        category: 'body',
        summary: 'Body mass index from weight and height, classified by the WHO adult categories and the lower Asian Indian cut-offs.',
        keywords: ['BMI calculator', 'body mass index', 'BMI for Indians', 'obesity cut-off Asian Indian'],
        inputs: bmiInputs,
        defaults: { weight: '70', height: '170' },
        compute: (v) => withNumbers(bmiInputs, v, ['weight', 'height'], ({ weight, height }) => {
            const value = F.bmi(weight, height);
            const indian = F.bmiIndianCategory(value);
            return {
                primary: { label: 'Body mass index', value: fmt(value), unit: 'kg/m²' },
                items: [{ label: 'WHO category', value: F.bmiWhoCategory(value) }, { label: 'Asian Indian category', value: indian }],
                interpretation: { level: indian === 'Normal' ? 'normal' : 'caution', text: `By the Asian Indian cut-offs this is ${indian.toLowerCase()}.` },
                steps: [`BMI = ${fmt(weight)} kg ÷ (${fmt(height / 100, 2)} m)² = ${fmt(value)} kg/m²`],
            };
        }),
        formula: ['BMI = weight (kg) ÷ height (m)²'],
        interpretation: [
            'WHO (adults): underweight below 18.5; normal 18.5–24.9; overweight 25–29.9; obesity 30 or more (class I 30–34.9, II 35–39.9, III 40 or more).',
            'Asian Indian consensus (2009): normal 18.0–22.9; overweight 23.0–24.9; obesity 25 or more. Asian Indians carry more body fat and metabolic risk at a given BMI.',
        ],
        limitations: ['BMI does not separate muscle from fat or show where fat is stored; waist circumference adds information.',
            'Not for children and adolescents (use BMI-for-age charts), pregnancy or very muscular people.', EDU],
        references: [
            { text: 'WHO Expert Consultation. Appropriate body-mass index for Asian populations and its implications for policy and intervention strategies. Lancet. 2004.', pubmed: 'Appropriate body-mass index for Asian populations and its implications for policy and intervention strategies' },
            { text: 'Misra A, Chowbey P, Makkar BM, et al. Consensus statement for diagnosis of obesity, abdominal obesity and the metabolic syndrome for Asian Indians and recommendations for physical activity, medical and surgical management. J Assoc Physicians India. 2009.', pubmed: 'Consensus statement for diagnosis of obesity, abdominal obesity and the metabolic syndrome for Asian Indians' },
        ],
        faqs: [
            { q: 'What BMI counts as overweight for Indians?', a: 'The 2009 Indian consensus statement uses 23.0–24.9 kg/m² for overweight and 25 kg/m² or more for obesity, lower than the WHO international cut-offs of 25 and 30.' },
            { q: 'Why are the Indian cut-offs lower?', a: 'At the same BMI, Asian Indians have more body fat and a higher risk of diabetes and cardiovascular disease than white Europeans, so the risk begins at a lower BMI.' },
            { q: 'Can I use BMI for a child?', a: 'No. Children are assessed with BMI-for-age percentiles or z-scores on growth charts, not with adult cut-offs.' },
        ],
        related: ['body-surface-area-calculator', 'ideal-body-weight-calculator'],
    },
    {
        slug: 'body-surface-area-calculator',
        title: 'Body surface area (BSA) calculator',
        category: 'body',
        summary: 'Body surface area in m² by the Mosteller and Du Bois formulas, from height and weight.',
        keywords: ['BSA calculator', 'body surface area', 'Mosteller formula', 'Du Bois formula'],
        inputs: bsaInputs,
        defaults: { weight: '70', height: '170' },
        compute: (v) => withNumbers(bsaInputs, v, ['weight', 'height'], ({ weight, height }) => {
            const m = F.bsaMosteller(weight, height);
            const d = F.bsaDuBois(weight, height);
            return {
                primary: { label: 'BSA (Mosteller)', value: fmt(m, 2), unit: 'm²' },
                items: [{ label: 'BSA (Du Bois)', value: `${fmt(d, 2)} m²` }],
                steps: [`Mosteller: √(${fmt(height)} × ${fmt(weight)} ÷ 3600) = ${fmt(m, 2)} m²`,
                        `Du Bois: 0.007184 × ${fmt(weight)}^0.425 × ${fmt(height)}^0.725 = ${fmt(d, 2)} m²`],
            };
        }),
        formula: ['Mosteller: BSA (m²) = √(height (cm) × weight (kg) ÷ 3600)', 'Du Bois: BSA (m²) = 0.007184 × weight^0.425 × height^0.725'],
        interpretation: ['An average adult is about 1.7–1.9 m². The two formulas agree closely for most adults.'],
        limitations: ['Estimates, not measurements; they diverge at extremes of body size.', 'Drug dosing by BSA follows the product and protocol, not this page.', EDU],
        references: [
            { text: 'Mosteller RD. Simplified calculation of body-surface area. N Engl J Med. 1987.', pubmed: 'Simplified calculation of body-surface area Mosteller' },
            { text: 'Du Bois D, Du Bois EF. A formula to estimate the approximate surface area if height and weight be known. Arch Intern Med. 1916.', pubmed: 'A formula to estimate the approximate surface area if height and weight be known' },
        ],
        faqs: [
            { q: 'Which BSA formula should I use?', a: 'Mosteller is the simplest and is widely used; Du Bois is the oldest. For most adults they differ by a few hundredths of a square metre.' },
            { q: 'Where is BSA used?', a: 'To index cardiac output (cardiac index), to scale some drug doses such as chemotherapy, and in renal and burn calculations.' },
        ],
        related: ['bmi-calculator', 'ideal-body-weight-calculator'],
    },
    {
        slug: 'ideal-body-weight-calculator',
        title: 'Ideal and adjusted body weight calculator',
        category: 'body',
        summary: 'Ideal body weight by the Devine formula and adjusted body weight for people above their ideal weight.',
        keywords: ['ideal body weight', 'Devine formula', 'adjusted body weight', 'IBW calculator'],
        inputs: ibwInputs,
        defaults: { height: '170', weight: '', sex: 'male' },
        compute: (v) => withNumbers(ibwInputs, v, ['height', 'weight'], ({ height, weight }) => {
            const sex = sexOf(v);
            const ibw = F.idealBodyWeightDevine(height, sex);
            const items = [];
            const notes = [];
            if (height < 152.4) notes.push('The Devine formula was built for heights of 5 feet (152.4 cm) and above; below that it underestimates.');
            if (weight !== undefined) {
                items.push({ label: 'Actual weight vs ideal', value: `${fmt((weight / ibw) * 100, 0)}%` });
                if (weight > ibw) items.push({ label: 'Adjusted body weight', value: `${fmt(F.adjustedBodyWeight(weight, ibw))} kg` });
            }
            return {
                primary: { label: 'Ideal body weight (Devine)', value: fmt(ibw), unit: 'kg' },
                items, notes,
                steps: [`${sex === 'male' ? '50' : '45.5'} + 2.3 × (${fmt(height / 2.54, 1)} in − 60) = ${fmt(ibw)} kg`],
            };
        }),
        formula: ['Ideal body weight (kg) = 50 (men) or 45.5 (women) + 2.3 × (height in inches − 60)', 'Adjusted body weight (kg) = IBW + 0.4 × (actual weight − IBW)'],
        interpretation: ['Ideal body weight is a reference weight for some drug doses and ventilator settings, not a weight target.'],
        limitations: ['Validated for heights of 152.4 cm (5 ft) and above.', 'Which weight a drug is dosed by depends on the drug: follow its label and local protocol.', EDU],
        references: [
            { text: 'Devine BJ. Gentamicin therapy. Drug Intell Clin Pharm. 1974.', pubmed: 'Devine Gentamicin therapy 1974' },
            { text: 'Pai MP, Paloucek FP. The origin of the "ideal" body weight equations. Ann Pharmacother. 2000.', pubmed: 'The origin of the ideal body weight equations' },
        ],
        faqs: [
            { q: 'Is ideal body weight the weight I should aim for?', a: 'No. The Devine equation was introduced for drug dosing; it is not a health target. BMI ranges are a better guide to a healthy weight.' },
            { q: 'When is adjusted body weight used?', a: 'For some drugs in people well above their ideal weight, a weight between ideal and actual is used; the 0.4 factor is the common convention.' },
        ],
        related: ['bmi-calculator', 'creatinine-clearance-calculator'],
    },
    {
        slug: 'mid-parental-height-calculator',
        title: 'Mid-parental (target) height calculator',
        category: 'body',
        summary: "A child's genetic target height and target range from the parents' heights by Tanner's method, with how to read it on growth charts.",
        keywords: ['mid parental height calculator', 'target height', 'child height prediction', 'Tanner method', 'paediatric growth'],
        inputs: mphInputs,
        defaults: { father: '172', mother: '158', sex: 'male' },
        compute: (v) => withNumbers(mphInputs, v, ['father', 'mother'], ({ father, mother }) => {
            const sex = str(v, 'sex') === 'female' ? 'female' : 'male';
            const r = F.midParentalHeight(father, mother, sex);
            return {
                primary: { label: 'Mid-parental (target) height', value: fmt(r.target, 1), unit: 'cm' },
                items: [{ label: 'Target range (about ± 8.5 cm)', value: `${fmt(r.low, 1)} – ${fmt(r.high, 1)} cm` }],
                steps: [`(${fmt(father, 1)} + ${fmt(mother, 1)} ${sex === 'male' ? '+' : '−'} 13) ÷ 2 = ${fmt(r.target, 1)} cm`],
                notes: ["Plot the child's measured height on the WHO charts (under 5 years) or the IAP 2015 charts (5–18 years) and compare the centile with the target centile."],
            };
        }),
        formula: ['Boy: (father + mother + 13) ÷ 2 cm · Girl: (father + mother − 13) ÷ 2 cm', 'Target range: about ± 8.5 cm around the mid-parental height'],
        interpretation: [
            "Most children reach an adult height inside their family's target range.",
            "A child growing on a centile well below the parents' target centile, or crossing centiles downwards, is a reason for growth assessment.",
        ],
        limitations: [
            'A genetic estimate: nutrition, illness and puberty timing change adult height.',
            'Use measured, not reported, parental heights where possible.',
            EDU,
        ],
        references: [
            { text: "Tanner JM, Goldstein H, Whitehouse RH. Standards for children's height at ages 2-9 years allowing for heights of parents. Arch Dis Child. 1970.", pubmed: "Standards for children's height at ages 2-9 years allowing for heights of parents" },
            { text: 'Khadilkar V, Yadav S, Agrawal KK, et al. Revised IAP growth charts for height, weight and body mass index for 5- to 18-year-old Indian children. Indian Pediatr. 2015.', pubmed: 'Revised IAP growth charts for height, weight and body mass index for 5- to 18-year-old Indian children' },
        ],
        faqs: [
            { q: 'Why add or subtract 13 cm?', a: 'Men are on average about 13 cm taller than women, so the mother\'s height is adjusted up for a boy and the father\'s down for a girl before averaging.' },
            { q: 'Is the target height a prediction?', a: 'It is a genetic target, not a prediction for one child: most children end within the target range, and bone-age methods predict an individual\'s height better.' },
        ],
        related: ['bmi-calculator', 'apgar-score-calculator'],
    },
    {
        slug: 'due-date-calculator',
        title: 'Pregnancy due date and gestational age calculator',
        category: 'pregnancy',
        summary: "Estimated due date by Naegele's rule (LMP + 280 days, adjusted for cycle length), gestational age and trimester.",
        keywords: ['due date calculator', 'EDD calculator', "Naegele's rule", 'gestational age calculator', 'pregnancy wheel'],
        inputs: dueInputs,
        defaults: { lmp: '', cycle: '28', on: '' },
        compute: (v) => {
            const lmp = parseDate(str(v, 'lmp'));
            if (!lmp) return { error: 'Enter the first day of the last menstrual period.' };
            const x = numbers(dueInputs, v, ['cycle']);
            if (typeof x === 'string') return { error: x };
            const onRaw = str(v, 'on');
            const on = onRaw ? parseDate(onRaw) : todayUtc();
            if (!on) return { error: 'Enter a valid date for the gestational age.' };
            const edd = F.dueDateFromLmp(lmp, x.cycle);
            const ga = F.gestationalAge(lmp, on, x.cycle);
            if (ga.totalDays < 0) return { error: 'The date is before the last menstrual period.' };
            if (ga.totalDays > 44 * 7) return { error: 'More than 44 weeks after the last period: check the dates.' };
            return {
                primary: { label: 'Estimated due date', value: day(edd) },
                items: [
                    { label: 'Gestational age', value: `${ga.weeks} weeks ${ga.days} days` },
                    { label: 'Trimester', value: ['First', 'Second', 'Third'][F.trimester(ga.totalDays) - 1] },
                    { label: 'Days to the due date', value: fmt(F.daysBetween(on, edd), 0) },
                ],
                steps: [`${day(lmp)} + 280 days${x.cycle !== 28 ? ` + (${x.cycle} − 28) days` : ''} = ${day(edd)}`],
            };
        },
        formula: ['Due date = first day of LMP + 280 days (+ cycle length − 28 days)', 'Gestational age = days since the LMP (cycle-adjusted), in completed weeks and days'],
        interpretation: ['Term is 37 weeks 0 days to 41 weeks 6 days; only a minority of births happen on the due date itself.',
            'First trimester: to 13 weeks 6 days; second: 14 weeks 0 days to 27 weeks 6 days; third: 28 weeks onwards.'],
        limitations: ['Assumes ovulation 14 days before the next period; irregular cycles make LMP dating unreliable.',
            'An early (first-trimester) ultrasound is the most accurate way to date a pregnancy; ACOG advises redating by ultrasound when the two differ beyond set limits.', EDU],
        references: [
            { text: 'American College of Obstetricians and Gynecologists. Committee Opinion No. 700: Methods for Estimating the Due Date. Obstet Gynecol. 2017.', pubmed: 'Committee Opinion No 700 Methods for Estimating the Due Date' },
        ],
        faqs: [
            { q: "What is Naegele's rule?", a: 'Add 7 days to the first day of the last period, subtract 3 months and add a year: the same as adding 280 days for a 28-day cycle.' },
            { q: 'How does cycle length change the due date?', a: 'Ovulation happens about 14 days before the next period, so a longer cycle moves the due date later by the number of days over 28.' },
            { q: 'Is the due date exact?', a: 'No. It is an estimate; first-trimester ultrasound dating is more accurate than the last menstrual period.' },
        ],
        related: ['crl-gestational-age-calculator', 'apgar-score-calculator', 'exam-countdown'],
    },
    {
        slug: 'crl-gestational-age-calculator',
        title: 'Gestational age from crown–rump length (CRL) calculator',
        category: 'pregnancy',
        summary: 'Gestational age and due date from a first-trimester crown–rump length (Robinson and Fleming), with the ACOG rule for re-dating against the LMP.',
        keywords: ['CRL gestational age calculator', 'crown rump length', 'dating scan', 'Robinson formula', 'first trimester dating'],
        inputs: crlInputs,
        defaults: { crl: '45', scan: '', lmp: '' },
        compute: (v) => withNumbers(crlInputs, v, ['crl'], ({ crl }) => {
            const ga = F.gestationalAgeFromCrl(crl);
            const items = [{ label: 'Gestational age in days', value: fmt(ga, 0) }];
            const steps = [`8.052 × √${fmt(crl, 1)} + 23.73 = ${fmt(8.052 * Math.sqrt(crl) + 23.73, 2)} days → ${ga} completed days`];
            const notes: string[] = [];
            let interpretation: CalcResult['interpretation'];
            const scanRaw = str(v, 'scan');
            const lmpRaw = str(v, 'lmp');
            if (scanRaw) {
                const scan = parseDate(scanRaw);
                if (!scan) return { error: 'Enter a valid scan date.' };
                const edd = F.addDays(scan, 280 - ga);
                items.push({ label: 'Due date by this scan', value: day(edd) });
                steps.push(`${day(scan)} + (280 − ${ga}) days = ${day(edd)}`);
                if (lmpRaw) {
                    const lmp = parseDate(lmpRaw);
                    if (!lmp) return { error: 'Enter a valid date for the last menstrual period.' };
                    const lmpDays = F.daysBetween(lmp, scan);
                    if (lmpDays < 0) return { error: 'The scan date is before the last menstrual period.' };
                    items.push({ label: 'Gestational age by LMP on the scan date', value: weeksDays(lmpDays) });
                    const rule = F.acogRedate(lmpDays, ga);
                    if (rule) {
                        const by = `${Math.abs(rule.difference)} day${Math.abs(rule.difference) === 1 ? '' : 's'}`;
                        interpretation = rule.redate
                            ? { level: 'caution', text: `The scan differs from the LMP by ${by}, more than ACOG's ${rule.limit}-day limit at this age: the due date follows the scan.` }
                            : { level: 'info', text: `The scan differs from the LMP by ${by}, within ACOG's ${rule.limit}-day limit at this age: keep the LMP due date.` };
                    } else {
                        notes.push("ACOG's first-trimester re-dating limits apply only up to 13 weeks 6 days by LMP.");
                    }
                }
            } else if (lmpRaw) {
                notes.push('Add the scan date to compare the scan with the LMP.');
            }
            return { primary: { label: 'Gestational age', value: weeksDays(ga) }, items, steps, notes, interpretation };
        }),
        formula: ['Gestational age (days) = 8.052 × √(CRL in mm) + 23.73  (Robinson and Fleming, 1975), in completed days',
                  'Due date = scan date + (280 days − gestational age at the scan)',
                  'ACOG: re-date by ultrasound when it differs from the LMP by more than 5 days before 9+0 weeks, or by more than 7 days from 9+0 to 13+6 weeks'],
        interpretation: ['A first-trimester crown–rump length is the most accurate way to date a pregnancy, to within about 5 to 7 days.',
            'Once a pregnancy is dated by an early scan, the due date is not changed by later scans.'],
        limitations: ['Needs a CRL measured in a true midsagittal view; above 84 mm, date by the head circumference instead.',
            'Other CRL charts (for example INTERGROWTH-21st) give slightly different ages for the same length.', EDU],
        references: [
            { text: 'Robinson HP, Fleming JE. A critical evaluation of sonar "crown-rump length" measurements. Br J Obstet Gynaecol. 1975.', pubmed: 'A critical evaluation of sonar crown-rump length measurements' },
            { text: 'American College of Obstetricians and Gynecologists. Committee Opinion No. 700: Methods for Estimating the Due Date. Obstet Gynecol. 2017.', pubmed: 'Committee Opinion No 700 Methods for Estimating the Due Date' },
            { text: 'Salomon LJ, Alfirevic Z, Bilardo CM, et al. ISUOG practice guidelines: performance of first-trimester fetal ultrasound scan. Ultrasound Obstet Gynecol. 2013.', pubmed: 'ISUOG practice guidelines: performance of first-trimester fetal ultrasound scan' },
        ],
        faqs: [
            { q: 'Why is a dating scan more accurate than the LMP?', a: 'Cycle length and the day of ovulation vary and the date of the last period is often uncertain, while early embryonic growth varies little between pregnancies.' },
            { q: 'When does the due date follow the scan?', a: "By ACOG's rule, when the CRL age differs from the LMP age by more than 5 days before 9+0 weeks, or by more than 7 days from 9+0 to 13+6 weeks." },
        ],
        related: ['due-date-calculator', 'apgar-score-calculator'],
    },
    {
        slug: 'corrected-calcium-calculator',
        title: 'Corrected calcium calculator (albumin)',
        category: 'labs',
        summary: 'Albumin-corrected total calcium by the Payne formula, in conventional (mg/dL) or SI (mmol/L) units.',
        keywords: ['corrected calcium', 'albumin corrected calcium', 'Payne formula', 'calcium correction'],
        inputs: calciumInputs,
        defaults: { units: 'conv', ca: '8.0', alb: '3.0' },
        compute: (v) => withNumbers(calciumInputs, v, ['ca', 'alb'], ({ ca, alb }) => {
            const si = str(v, 'units') === 'si';
            if (si && ca > 6) return { error: 'In mmol/L, total calcium is usually 1.5–3.5: check the units.' };
            if (!si && alb > 6) return { error: 'In g/dL, albumin is usually 1–6: check the units.' };
            const value = si ? F.correctedCalciumMmol(ca, alb) : F.correctedCalciumMgDl(ca, alb);
            const unit = si ? 'mmol/L' : 'mg/dL';
            return {
                primary: { label: 'Corrected calcium', value: fmt(value, 2), unit },
                steps: [si ? `${fmt(ca, 2)} + 0.02 × (40 − ${fmt(alb)}) = ${fmt(value, 2)} mmol/L`
                           : `${fmt(ca, 2)} + 0.8 × (4.0 − ${fmt(alb)}) = ${fmt(value, 2)} mg/dL`],
            };
        }),
        formula: ['Corrected Ca (mg/dL) = measured Ca + 0.8 × (4.0 − albumin g/dL)', 'Corrected Ca (mmol/L) = measured Ca + 0.02 × (40 − albumin g/L)'],
        interpretation: ['A typical adult reference range for total calcium is about 8.5–10.5 mg/dL (2.1–2.6 mmol/L); use your laboratory\'s range.'],
        limitations: ['The correction is imprecise, especially in kidney disease and critical illness; ionised calcium is the better test when it matters.', EDU],
        references: [
            { text: 'Payne RB, Little AJ, Williams RB, Milner JR. Interpretation of serum calcium in patients with abnormal serum proteins. Br Med J. 1973.', pubmed: 'Interpretation of serum calcium in patients with abnormal serum proteins' },
        ],
        faqs: [
            { q: 'Why correct calcium for albumin?', a: 'About 40% of serum calcium is bound to albumin, so low albumin lowers total calcium while the physiologically active ionised calcium may be normal.' },
            { q: 'Should I trust corrected calcium?', a: 'It is a rough estimate. Studies show it often misclassifies calcium status; measure ionised calcium when the result changes management.' },
        ],
        related: ['anion-gap-calculator', 'serum-osmolality-calculator'],
    },
    {
        slug: 'anion-gap-calculator',
        title: 'Anion gap calculator (with albumin correction)',
        category: 'labs',
        summary: 'Serum anion gap from sodium, chloride and bicarbonate, optionally with potassium and corrected for albumin.',
        keywords: ['anion gap calculator', 'high anion gap metabolic acidosis', 'albumin corrected anion gap'],
        inputs: agInputs,
        defaults: { na: '140', cl: '104', hco3: '24', k: '', alb: '' },
        compute: (v) => withNumbers(agInputs, v, ['na', 'cl', 'hco3', 'k', 'alb'], ({ na, cl, hco3, k, alb }) => {
            const ag = F.anionGap(na, cl, hco3, k);
            const items = [];
            if (alb !== undefined) items.push({ label: 'Albumin-corrected anion gap', value: `${fmt(F.albuminCorrectedAnionGap(ag, alb))} mEq/L` });
            return {
                primary: { label: 'Anion gap', value: fmt(ag), unit: 'mEq/L' },
                items,
                steps: [`${fmt(na)}${k !== undefined ? ` + ${fmt(k)}` : ''} − (${fmt(cl)} + ${fmt(hco3)}) = ${fmt(ag)} mEq/L`],
                notes: ['Reference ranges depend on the analyser: many laboratories quote about 8–12 mEq/L without potassium.'],
            };
        }),
        formula: ['Anion gap = Na⁺ − (Cl⁻ + HCO₃⁻)  (or Na⁺ + K⁺ − (Cl⁻ + HCO₃⁻))', 'Albumin-corrected gap = anion gap + 2.5 × (4.0 − albumin g/dL)'],
        interpretation: ['A raised gap in metabolic acidosis points to unmeasured anions (for example lactate, ketones, toxic alcohols or uraemia); a normal-gap acidosis points to bicarbonate loss or chloride gain.',
            'Low albumin lowers the gap and can hide a high-gap acidosis: use the corrected value.'],
        limitations: ['Interpret with the arterial blood gas and the clinical picture.', EDU],
        references: [
            { text: 'Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. Crit Care Med. 1998.', pubmed: 'Anion gap and hypoalbuminemia Figge' },
            { text: 'Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol. 2007.', pubmed: 'Serum anion gap: its uses and limitations in clinical medicine' },
        ],
        faqs: [
            { q: 'What is a normal anion gap?', a: 'It depends on the laboratory method; many modern analysers give about 8–12 mEq/L without potassium. Use your laboratory\'s reference range.' },
            { q: 'Why correct the anion gap for albumin?', a: 'Albumin is the main unmeasured anion: each 1 g/dL fall in albumin lowers the gap by about 2.5 mEq/L.' },
        ],
        related: ['delta-ratio-calculator', 'winters-formula-calculator', 'serum-osmolality-calculator'],
    },
    {
        slug: 'serum-osmolality-calculator',
        title: 'Serum osmolality and osmolal gap calculator',
        category: 'labs',
        summary: 'Calculated serum osmolality from sodium, glucose and BUN, and the osmolal gap when measured osmolality is known.',
        keywords: ['serum osmolality calculator', 'osmolal gap', 'calculated osmolarity'],
        inputs: osmInputs,
        defaults: { na: '140', glucose: '90', bun: '14', measured: '' },
        compute: (v) => withNumbers(osmInputs, v, ['na', 'glucose', 'bun', 'measured'], ({ na, glucose, bun, measured }) => {
            const calc = F.serumOsmolality(na, glucose, bun);
            const items = [];
            if (measured !== undefined) items.push({ label: 'Osmolal gap (measured − calculated)', value: `${fmt(measured - calc)} mOsm/kg` });
            return {
                primary: { label: 'Calculated osmolality', value: fmt(calc), unit: 'mOsm/kg' },
                items,
                steps: [`2 × ${fmt(na)} + ${fmt(glucose)} ÷ 18 + ${fmt(bun)} ÷ 2.8 = ${fmt(calc)} mOsm/kg`],
            };
        }),
        formula: ['Calculated osmolality = 2 × Na⁺ + glucose (mg/dL) ÷ 18 + BUN (mg/dL) ÷ 2.8', 'Osmolal gap = measured − calculated osmolality'],
        interpretation: ['Typical serum osmolality is about 275–295 mOsm/kg.', 'A raised osmolal gap suggests unmeasured osmoles such as ethanol, methanol, ethylene glycol or mannitol.'],
        limitations: ['The formula and the normal gap vary between sources and laboratories; small gaps are not specific.', EDU],
        references: [
            { text: 'Kraut JA, Kurtz I. Toxic alcohol ingestions: clinical features, diagnosis, and management. Clin J Am Soc Nephrol. 2008.', pubmed: 'Toxic alcohol ingestions: clinical features, diagnosis, and management' },
        ],
        faqs: [
            { q: 'Osmolality or osmolarity?', a: 'Osmolality is per kilogram of water and is what laboratories measure by freezing-point depression; for serum the two are almost the same number.' },
            { q: 'Why divide glucose by 18 and BUN by 2.8?', a: 'They convert mg/dL to mmol/L: glucose has a molar mass of 180 and BUN carries 28 g of nitrogen per mole of urea.' },
        ],
        related: ['corrected-sodium-calculator', 'anion-gap-calculator'],
    },
    {
        slug: 'corrected-sodium-calculator',
        title: 'Corrected sodium in hyperglycaemia calculator',
        category: 'labs',
        summary: 'Sodium corrected for high glucose with the Katz (1.6) and Hillier (2.4) correction factors.',
        keywords: ['corrected sodium', 'sodium correction hyperglycemia', 'pseudohyponatremia', 'Katz formula', 'Hillier'],
        inputs: naInputs,
        defaults: { na: '130', glucose: '500' },
        compute: (v) => withNumbers(naInputs, v, ['na', 'glucose'], ({ na, glucose }) => {
            const katz = F.correctedSodium(na, glucose, 1.6);
            const hillier = F.correctedSodium(na, glucose, 2.4);
            return {
                primary: { label: 'Corrected sodium (Katz, 1.6)', value: fmt(katz), unit: 'mEq/L' },
                items: [{ label: 'Corrected sodium (Hillier, 2.4)', value: `${fmt(hillier)} mEq/L` }],
                steps: [`${fmt(na)} + 1.6 × (${fmt(glucose)} − 100) ÷ 100 = ${fmt(katz)}`, `${fmt(na)} + 2.4 × (${fmt(glucose)} − 100) ÷ 100 = ${fmt(hillier)}`],
                notes: glucose <= 100 ? ['At a glucose of 100 mg/dL or less no correction applies.'] : [],
            };
        }),
        formula: ['Corrected Na⁺ = measured Na⁺ + 1.6 × (glucose − 100) ÷ 100  (Katz)', 'Corrected Na⁺ = measured Na⁺ + 2.4 × (glucose − 100) ÷ 100  (Hillier)'],
        interpretation: ['High glucose draws water out of cells and dilutes sodium; the corrected value estimates the sodium once glucose is normal.'],
        limitations: ['The best factor is debated; Hillier found the fall larger above 400 mg/dL.', EDU],
        references: [
            { text: 'Katz MA. Hyperglycemia-induced hyponatremia: calculation of expected serum sodium depression. N Engl J Med. 1973.', pubmed: 'Hyperglycemia-induced hyponatremia calculation of expected serum sodium depression' },
            { text: 'Hillier TA, Abbott RD, Barrett EJ. Hyponatremia: evaluating the correction factor for hyperglycemia. Am J Med. 1999.', pubmed: 'Hyponatremia: evaluating the correction factor for hyperglycemia' },
        ],
        faqs: [
            { q: 'Which factor, 1.6 or 2.4?', a: 'Katz derived 1.6 mEq/L per 100 mg/dL; Hillier measured about 2.4 overall. Both are shown so you can see the range.' },
            { q: 'Is this pseudohyponatraemia?', a: 'No. Hyperglycaemia causes a true dilutional (translocational) fall in sodium; pseudohyponatraemia is a laboratory artefact from high lipids or proteins.' },
        ],
        related: ['serum-osmolality-calculator', 'anion-gap-calculator'],
    },
    {
        slug: 'medical-unit-converter',
        title: 'Medical lab unit converter (mg/dL ↔ mmol/L, µmol/L)',
        category: 'labs',
        summary: 'Converts glucose, creatinine, urea, BUN, lipids, calcium, bilirubin, uric acid, HbA1c and more between conventional and SI units.',
        keywords: ['mg/dL to mmol/L', 'creatinine µmol/L to mg/dL', 'glucose conversion', 'SI unit converter', 'HbA1c mmol/mol'],
        inputs: unitInputs,
        defaults: { analyte: 'glucose', direction: 'toSi', value: '100' },
        compute: (v) => withNumbers(unitInputs, v, ['value'], ({ value }) => {
            const analyte = str(v, 'analyte') || 'glucose';
            const toSi = str(v, 'direction') !== 'toConventional';
            if (analyte === 'hba1c') {
                const out = toSi ? F.hba1cToIfcc(value) : F.hba1cToNgsp(value);
                if (out < 0) return { error: toSi ? 'An HbA1c below 2.15% has no IFCC value.' : 'Enter a value in mmol/mol.' };
                return {
                    primary: { label: toSi ? 'HbA1c (IFCC)' : 'HbA1c (NGSP)', value: toSi ? fmt(out, 0) : fmt(out, 1), unit: toSi ? 'mmol/mol' : '%' },
                    steps: [toSi ? `(${fmt(value, 1)} − 2.15) × 10.929 = ${fmt(out, 1)}` : `${fmt(value, 1)} ÷ 10.929 + 2.15 = ${fmt(out, 2)}`],
                    notes: ['6.5% (48 mmol/mol) is the usual HbA1c threshold for diagnosing diabetes.'],
                };
            }
            if (analyte === 'temperature') {
                const out = toSi ? F.fahrenheitToCelsius(value) : F.celsiusToFahrenheit(value);
                return {
                    primary: { label: 'Temperature', value: fmt(out, 1), unit: toSi ? '°C' : '°F' },
                    steps: [toSi ? `(${fmt(value, 1)} − 32) × 5 ÷ 9 = ${fmt(out, 1)} °C` : `${fmt(value, 1)} × 9 ÷ 5 + 32 = ${fmt(out, 1)} °F`],
                };
            }
            const unit = F.LAB_UNITS.find((u) => u.id === analyte) ?? F.LAB_UNITS[0];
            const out = F.convertLab(unit.id, value, toSi ? 'toSi' : 'toConventional');
            const [from, to] = toSi ? [unit.conventional, unit.si] : [unit.si, unit.conventional];
            const items = [];
            if (unit.id === 'urea') {
                const ureaMg = toSi ? value : out;
                items.push({ label: 'Same value as BUN (urea nitrogen)', value: `${sig(F.ureaToBun(ureaMg))} mg/dL` });
            }
            if (unit.id === 'bun') {
                const bunMg = toSi ? value : out;
                items.push({ label: 'Same value as urea', value: `${sig((bunMg * 60.06) / 28.01)} mg/dL` });
            }
            return {
                primary: { label: unit.label, value: sig(out), unit: to },
                items,
                steps: [toSi ? `${fmt(value, 2)} ${from} × ${unit.factor} = ${sig(out)} ${to}` : `${fmt(value, 2)} ${from} ÷ ${unit.factor} = ${sig(out)} ${to}`],
            };
        }),
        formula: [
            'SI = conventional × factor; conventional = SI ÷ factor (factor = 10 ÷ molar mass for mg/dL → mmol/L)',
            'Glucose 0.0555 · creatinine 88.4 · urea 0.1665 · BUN 0.357 · cholesterol 0.02586 · triglycerides 0.01129 · calcium 0.2495 · magnesium 0.4114 · phosphorus 0.3229 · bilirubin 17.1 · uric acid 59.48 · albumin and haemoglobin 10',
            'HbA1c: IFCC (mmol/mol) = (NGSP % − 2.15) × 10.929',
            'Urea (mg/dL) × 28.01 ÷ 60.06 = BUN (mg/dL)',
        ],
        interpretation: [
            'Indian laboratories mostly report conventional units (mg/dL); many textbooks, guidelines and foreign papers use SI units.',
            'Indian reports often give blood urea, while formulas such as osmolality use BUN: urea ÷ 2.14 = BUN.',
        ],
        limitations: ['Factors are rounded, so a round trip can differ in the last digit.', 'Reference ranges differ between laboratories; compare a result with its own report.', EDU],
        references: [
            { text: 'Young DS. Implementation of SI units for clinical laboratory data. Style specifications and conversion tables. Ann Intern Med. 1987.', pubmed: 'Implementation of SI units for clinical laboratory data style specifications and conversion tables' },
            { text: 'Hoelzel W, Weykamp C, Jeppsson JO, et al. IFCC reference system for measurement of hemoglobin A1c in human blood and the national standardization schemes in the United States, Japan, and Sweden: a method-comparison study. Clin Chem. 2004.', pubmed: 'IFCC reference system for measurement of hemoglobin A1c in human blood national standardization schemes' },
        ],
        faqs: [
            { q: 'How do I convert creatinine from µmol/L to mg/dL?', a: 'Divide by 88.4: 88 µmol/L is about 1.0 mg/dL.' },
            { q: 'How do I convert glucose from mmol/L to mg/dL?', a: 'Multiply by about 18 (divide by 0.0555): 7.0 mmol/L is 126 mg/dL.' },
            { q: 'Is urea the same as BUN?', a: 'No. BUN counts only the nitrogen in urea: urea (mg/dL) is about 2.14 times BUN.' },
        ],
        related: ['egfr-calculator', 'serum-osmolality-calculator', 'corrected-calcium-calculator'],
    },
    {
        slug: 'reticulocyte-production-index-calculator',
        title: 'Reticulocyte production index (corrected reticulocyte count) calculator',
        category: 'labs',
        summary: 'Corrected reticulocyte count and the reticulocyte production index (RPI) from the reticulocyte % and haematocrit, to judge the marrow response.',
        keywords: ['reticulocyte production index', 'corrected reticulocyte count', 'RPI calculator', 'anaemia work-up', 'haemolysis'],
        inputs: reticInputs,
        defaults: { retic: '6', hct: '25', normalHct: '45' },
        compute: (v) => withNumbers(reticInputs, v, ['retic', 'hct', 'normalHct'], ({ retic, hct, normalHct }) => {
            const r = F.reticulocyteIndex(retic, hct, normalHct);
            const anaemic = hct < normalHct;
            const interpretation: CalcResult['interpretation'] = !anaemic ? undefined
                : r.rpi >= 3 ? { level: 'info', text: 'RPI 3 or more: an appropriate marrow response, as after blood loss or in haemolysis.' }
                : r.rpi < 2 ? { level: 'caution', text: 'RPI below 2: an inadequate marrow response for the degree of anaemia (a hypoproliferative anaemia or a maturation defect).' }
                : { level: 'info', text: 'RPI 2 to 3: borderline; read it with the blood film, the absolute reticulocyte count and the clinical picture.' };
            return {
                primary: { label: 'Reticulocyte production index', value: fmt(r.rpi, 2) },
                items: [
                    { label: 'Corrected reticulocyte count', value: `${fmt(r.corrected, 2)}%` },
                    { label: 'Maturation time used', value: `${fmt(r.maturation, 1)} day${r.maturation === 1 ? '' : 's'}` },
                ],
                steps: [`${fmt(retic, 1)}% × ${fmt(hct, 1)} ÷ ${fmt(normalHct, 1)} = ${fmt(r.corrected, 2)}%`,
                        `${fmt(r.corrected, 2)} ÷ ${fmt(r.maturation, 1)} = ${fmt(r.rpi, 2)}`],
                notes: anaemic ? [] : ['The haematocrit is not below normal: the correction and the index are meant for anaemia.'],
                interpretation,
            };
        }),
        formula: ['Corrected reticulocyte count = reticulocyte % × (haematocrit ÷ 45)',
                  'RPI = corrected count ÷ maturation time: 1.0 day at a haematocrit of 40% or more, 1.5 at 30–39%, 2.0 at 20–29%, 2.5 below 20%'],
        interpretation: ['An RPI of 3 or more suggests an appropriate marrow response, as after blood loss or in haemolysis.',
            'Below 2 suggests an inadequate response: a hypoproliferative anaemia (iron deficiency, kidney disease, marrow failure) or a maturation defect (B12 or folate deficiency).',
            'Textbooks put the cut-off between 2 and 3; read values in between with the blood film.'],
        limitations: ['The maturation times are approximations (Hillman and Finch); an automated absolute reticulocyte count is an alternative.', EDU],
        references: [
            { text: 'Hillman RS, Finch CA. Erythropoiesis: normal and abnormal. Semin Hematol. 1967.', pubmed: 'Hillman Finch Erythropoiesis: normal and abnormal' },
            { text: "Harrison's Principles of Internal Medicine (chapter on anaemia and polycythaemia). New York: McGraw Hill." },
        ],
        faqs: [
            { q: 'Why correct the reticulocyte percentage?', a: 'It is a share of a reduced red cell mass, so anaemia alone makes it look higher; scaling to a normal haematocrit removes that effect.' },
            { q: 'Why divide by a maturation time?', a: 'In anaemia, erythropoietin releases reticulocytes from the marrow early, so each one stays in the blood as a reticulocyte for longer and is counted on more days.' },
        ],
        related: ['medical-unit-converter', 'corrected-calcium-calculator'],
    },
    {
        slug: 'winters-formula-calculator',
        title: "Winter's formula calculator (expected PaCO₂ in metabolic acidosis)",
        category: 'respiratory',
        summary: "Expected PaCO₂ in a metabolic acidosis by Winter's formula (1.5 × HCO₃⁻ + 8 ± 2) and whether the measured PaCO₂ fits it.",
        keywords: ["Winter's formula", 'expected PCO2 calculator', 'metabolic acidosis compensation', 'ABG interpretation'],
        inputs: wintersInputs,
        defaults: { hco3: '12', paco2: '26' },
        compute: (v) => withNumbers(wintersInputs, v, ['hco3', 'paco2'], ({ hco3, paco2 }) => {
            const w = F.wintersExpectedPaco2(hco3);
            let interpretation: CalcResult['interpretation'];
            if (paco2 !== undefined) {
                const verdict = F.wintersVerdict(paco2, hco3);
                interpretation = verdict === 'appropriate'
                    ? { level: 'info', text: `A PaCO₂ of ${fmt(paco2)} mmHg is within the expected range: appropriate respiratory compensation.` }
                    : verdict === 'respiratory-acidosis'
                        ? { level: 'caution', text: `A PaCO₂ of ${fmt(paco2)} mmHg is above the expected range: a coexisting respiratory acidosis.` }
                        : { level: 'caution', text: `A PaCO₂ of ${fmt(paco2)} mmHg is below the expected range: a coexisting respiratory alkalosis.` };
            }
            return {
                primary: { label: 'Expected PaCO₂', value: `${fmt(w.low)}–${fmt(w.high)}`, unit: 'mmHg' },
                items: [{ label: 'Centre of the range', value: `${fmt(w.expected)} mmHg` }],
                steps: [`1.5 × ${fmt(hco3)} + 8 = ${fmt(w.expected)} mmHg, ± 2`],
                notes: hco3 >= 22 ? ["A bicarbonate of 22 mEq/L or more is not low: Winter's formula applies only to a metabolic acidosis."] : [],
                interpretation,
            };
        }),
        formula: ['Expected PaCO₂ = 1.5 × HCO₃⁻ + 8 ± 2 mmHg'],
        interpretation: ['Measured PaCO₂ within the range: appropriate respiratory compensation (a simple metabolic acidosis).',
            'Above the range: a coexisting respiratory acidosis. Below the range: a coexisting respiratory alkalosis.',
            'A rough check: in a compensated metabolic acidosis the PaCO₂ is close to the last two digits of the pH (pH 7.25, PaCO₂ about 25 mmHg).'],
        limitations: ['Only for a primary metabolic acidosis; other primary disorders have their own expected compensation.',
            'Respiratory compensation takes about 12 to 24 hours to develop fully.', EDU],
        references: [
            { text: 'Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med. 1967.', pubmed: 'Quantitative displacement of acid-base equilibrium in metabolic acidosis' },
            { text: 'Berend K, de Vries AP, Gans RO. Physiological approach to assessment of acid-base disturbances. N Engl J Med. 2014.', pubmed: 'Physiological approach to assessment of acid-base disturbances' },
        ],
        faqs: [
            { q: "When is Winter's formula used?", a: 'Once the blood gas shows a primary metabolic acidosis (low pH and low bicarbonate): it gives the PaCO₂ that respiratory compensation should reach.' },
            { q: 'What does a PaCO₂ above the expected range mean?', a: 'The lungs are not removing enough CO₂: a respiratory acidosis coexists, for example from exhaustion, sedation or lung disease.' },
        ],
        related: ['delta-ratio-calculator', 'anion-gap-calculator', 'a-a-gradient-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'delta-ratio-calculator',
        title: 'Delta ratio (delta gap) calculator for mixed acid-base disorders',
        category: 'respiratory',
        summary: 'Delta ratio of a high anion gap acidosis, (anion gap − 12) ÷ (24 − HCO₃⁻), to spot a coexisting normal-gap acidosis or metabolic alkalosis.',
        keywords: ['delta ratio calculator', 'delta delta gap', 'delta gap', 'mixed acid base disorder', 'high anion gap metabolic acidosis'],
        inputs: deltaInputs,
        defaults: { na: '140', cl: '100', hco3: '10', alb: '', normal: '12' },
        compute: (v) => withNumbers(deltaInputs, v, ['na', 'cl', 'hco3', 'alb', 'normal'], ({ na, cl, hco3, alb, normal }) => {
            if (hco3 >= 24) return { error: 'The delta ratio needs a bicarbonate below 24 mEq/L (a metabolic acidosis).' };
            const raw = F.anionGap(na, cl, hco3);
            const gap = alb !== undefined ? F.albuminCorrectedAnionGap(raw, alb) : raw;
            if (gap <= normal) {
                return { error: `The anion gap (${fmt(gap)} mEq/L) is not above the normal ${fmt(normal)} mEq/L: the delta ratio is used only in a high anion gap acidosis.` };
            }
            const ratio = F.deltaRatio(gap, hco3, normal);
            return {
                primary: { label: 'Delta ratio', value: fmt(ratio, 2) },
                items: [
                    { label: alb !== undefined ? 'Albumin-corrected anion gap' : 'Anion gap', value: `${fmt(gap)} mEq/L` },
                    { label: 'Rise in the anion gap', value: `${fmt(gap - normal)} mEq/L` },
                    { label: 'Fall in bicarbonate', value: `${fmt(24 - hco3)} mEq/L` },
                ],
                steps: [`(${fmt(gap)} − ${fmt(normal)}) ÷ (24 − ${fmt(hco3)}) = ${fmt(gap - normal)} ÷ ${fmt(24 - hco3)} = ${fmt(ratio, 2)}`],
                interpretation: DELTA_BANDS[F.deltaRatioBand(ratio)],
            };
        }),
        formula: ['Anion gap = Na⁺ − (Cl⁻ + HCO₃⁻); with low albumin, + 2.5 × (4.0 − albumin g/dL)',
                  'Delta ratio = (anion gap − 12) ÷ (24 − HCO₃⁻)'],
        interpretation: ['Below 1: a coexisting normal anion gap acidosis (below 0.4, mostly normal-gap).',
            '1 to 2: an uncomplicated high anion gap acidosis; lactic acidosis tends towards 1.6, diabetic ketoacidosis towards 1 because ketones are lost in the urine.',
            'Above 2: a coexisting metabolic alkalosis (for example from vomiting), or a high bicarbonate before the acidosis began.'],
        limitations: ['The normal anion gap and bicarbonate vary between people and laboratories, so values near the cut-offs need the clinical picture.', EDU],
        references: [
            { text: 'Rastegar A. Use of the ΔAG/ΔHCO3− ratio in the diagnosis of mixed acid-base disorders. J Am Soc Nephrol. 2007.', pubmed: 'Use of the DeltaAG/DeltaHCO3- ratio in the diagnosis of mixed acid-base disorders' },
            { text: 'Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol. 2007.', pubmed: 'Serum anion gap: its uses and limitations in clinical medicine' },
        ],
        faqs: [
            { q: 'Why is the ratio often near 1 in diabetic ketoacidosis?', a: 'Ketoacid anions are excreted in the urine, so part of the high-gap acidosis is replaced by a normal-gap (hyperchloraemic) one, especially during treatment.' },
            { q: 'Do I need the delta ratio in every acidosis?', a: 'No, only in a high anion gap metabolic acidosis, to look for a second metabolic disorder hidden behind the first.' },
        ],
        related: ['anion-gap-calculator', 'winters-formula-calculator', 'serum-osmolality-calculator'],
    },
    {
        slug: 'a-a-gradient-calculator',
        title: 'A–a gradient calculator (alveolar–arterial oxygen gradient)',
        category: 'respiratory',
        summary: 'Alveolar PO₂ by the alveolar gas equation and the A–a oxygen gradient, with the expected value for age and the P/F ratio.',
        keywords: ['A-a gradient calculator', 'alveolar arterial gradient', 'alveolar gas equation', 'PAO2 calculator', 'causes of hypoxaemia'],
        inputs: aaInputs,
        defaults: { fio2: '21', pao2: '90', paco2: '40', age: '40', patm: '' },
        compute: (v) => withNumbers(aaInputs, v, ['fio2', 'pao2', 'paco2', 'age', 'patm'], ({ fio2, pao2, paco2, age, patm }) => {
            const pressure = patm ?? 760;
            const alveolar = F.alveolarPo2(fio2 / 100, paco2, pressure);
            const gradient = alveolar - pao2;
            const items = [
                { label: 'Alveolar PO₂ (PAO₂)', value: `${fmt(alveolar)} mmHg` },
                { label: 'P/F ratio', value: fmt(F.pfRatio(pao2, fio2 / 100), 0) },
            ];
            const notes: string[] = [];
            let interpretation: CalcResult['interpretation'];
            if (gradient < 0) notes.push('A negative gradient is not physiological: check the FiO₂, the units and that the sample is arterial.');
            if (age !== undefined) {
                const expected = F.expectedAaGradient(age);
                items.push({ label: 'Mean for age on room air', value: `${fmt(expected.mean)} mmHg` },
                           { label: 'Bedside upper limit for age', value: `${fmt(expected.upper)} mmHg` });
                if (fio2 > 21) {
                    notes.push('The values for age are for room air; on supplemental oxygen the gradient is normally larger.');
                } else if (gradient >= 0) {
                    interpretation = gradient > expected.upper
                        ? { level: 'caution', text: 'Raised for age: points to ventilation–perfusion mismatch, shunt or a diffusion defect.' }
                        : { level: 'normal', text: 'Within the expected range for age: if the patient is hypoxaemic, think of hypoventilation or low inspired oxygen.' };
                }
            }
            return {
                primary: { label: 'A–a gradient', value: fmt(gradient), unit: 'mmHg' },
                items,
                steps: [`PAO₂ = ${fmt(fio2 / 100, 2)} × (${fmt(pressure, 0)} − 47) − ${fmt(paco2)} ÷ 0.8 = ${fmt(alveolar)} mmHg`,
                        `A–a gradient = ${fmt(alveolar)} − ${fmt(pao2)} = ${fmt(gradient)} mmHg`],
                notes,
                interpretation,
            };
        }),
        formula: ['PAO₂ = FiO₂ × (Patm − PH₂O) − PaCO₂ ÷ R  (PH₂O 47 mmHg at 37 °C, R 0.8; Patm 760 mmHg at sea level)',
                  'A–a gradient = PAO₂ − PaO₂',
                  'Room air, by age: mean ≈ 2.5 + 0.21 × age (Mellemgaard); bedside upper limit ≈ age ÷ 4 + 4 mmHg'],
        interpretation: ['Hypoxaemia with a normal gradient: hypoventilation (high PaCO₂) or low inspired oxygen, as at altitude.',
            'Hypoxaemia with a raised gradient: ventilation–perfusion mismatch, right-to-left shunt or a diffusion defect.',
            'Breathing 100% oxygen corrects the hypoxaemia of V/Q mismatch and diffusion defects, but not that of a true shunt.'],
        limitations: ['The values for age apply to room air; the gradient rises with the inspired oxygen fraction.',
            'R = 0.8 is an assumption, and the FiO₂ of masks and nasal cannulae is only an estimate.', EDU],
        references: [
            { text: 'Curran-Everett D. A classic learning opportunity from Fenn, Rahn, and Otis (1946): the alveolar gas equation. Adv Physiol Educ. 2006.', pubmed: 'A classic learning opportunity from Fenn, Rahn, and Otis (1946): the alveolar gas equation' },
            { text: 'Mellemgaard K. The alveolar-arterial oxygen difference: its size and components in normal man. Acta Physiol Scand. 1966.', pubmed: 'The alveolar-arterial oxygen difference: its size and components in normal man' },
        ],
        faqs: [
            { q: 'What is a normal A–a gradient?', a: 'On room air it is small in the young and rises with age: on average about 2.5 + 0.21 × age mmHg, with a bedside upper limit of about age ÷ 4 + 4 mmHg.' },
            { q: 'Why does hypoventilation leave the gradient normal?', a: 'The alveolar PCO₂ rises, so alveolar and arterial PO₂ fall together; the lung still transfers oxygen normally.' },
        ],
        related: ['pf-ratio-calculator', 'winters-formula-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'pf-ratio-calculator',
        title: 'P/F ratio calculator (PaO₂/FiO₂) with the Berlin ARDS categories',
        category: 'respiratory',
        summary: 'PaO₂/FiO₂ ratio from the arterial PO₂ and the inspired oxygen, with the oxygenation categories of the Berlin definition of ARDS.',
        keywords: ['P/F ratio calculator', 'PaO2 FiO2 ratio', 'Berlin definition ARDS', 'ARDS severity', 'oxygenation index'],
        inputs: pfInputs,
        defaults: { pao2: '80', fio2: '50', peep: true },
        compute: (v) => withNumbers(pfInputs, v, ['pao2', 'fio2'], ({ pao2, fio2 }) => {
            const pf = F.pfRatio(pao2, fio2 / 100);
            const category = F.berlinCategory(pf);
            const interpretation: CalcResult['interpretation'] = !flag(v, 'peep')
                ? { level: 'info', text: 'The Berlin ARDS categories apply only on PEEP or CPAP of 5 cmH₂O or more.' }
                : category === 'severe' ? { level: 'high', text: 'P/F 100 or less: the severe ARDS range, if the other Berlin criteria are met.' }
                : category === 'moderate' ? { level: 'caution', text: 'P/F above 100 and up to 200: the moderate ARDS range, if the other Berlin criteria are met.' }
                : category === 'mild' ? { level: 'caution', text: 'P/F above 200 and up to 300: the mild ARDS range, if the other Berlin criteria are met.' }
                : { level: 'normal', text: 'Above 300: outside the ARDS range of the Berlin definition.' };
            return {
                primary: { label: 'P/F ratio', value: fmt(pf, 0), unit: 'mmHg' },
                steps: [`${fmt(pao2)} ÷ ${fmt(fio2 / 100, 2)} = ${fmt(pf, 0)}`],
                interpretation,
            };
        }),
        formula: ['P/F ratio = PaO₂ (mmHg) ÷ FiO₂ (as a fraction, e.g. 0.5)',
                  'Berlin, on PEEP or CPAP ≥ 5 cmH₂O: mild 200 < P/F ≤ 300 · moderate 100 < P/F ≤ 200 · severe P/F ≤ 100'],
        interpretation: ['A healthy adult breathing room air has a P/F ratio of roughly 400 to 500.',
            'The ratio grades oxygenation only. ARDS also needs onset within a week of a known insult, bilateral opacities on chest imaging not fully explained by effusions, collapse or nodules, and respiratory failure not fully explained by cardiac failure or fluid overload.'],
        limitations: ['The ratio changes with FiO₂ and PEEP in the same lung: compare values taken at similar settings.',
            'A 2023 global definition of ARDS also accepts high-flow nasal oxygen and the SpO₂/FiO₂ ratio (Matthay et al., 2024).', EDU],
        references: [
            { text: 'ARDS Definition Task Force; Ranieri VM, Rubenfeld GD, Thompson BT, et al. Acute respiratory distress syndrome: the Berlin Definition. JAMA. 2012.', pubmed: 'Acute respiratory distress syndrome: the Berlin Definition' },
            { text: 'Matthay MA, Arabi Y, Arroliga AC, et al. A new global definition of acute respiratory distress syndrome. Am J Respir Crit Care Med. 2024.', pubmed: 'A New Global Definition of Acute Respiratory Distress Syndrome' },
        ],
        faqs: [
            { q: 'Does a low P/F ratio mean ARDS?', a: 'No. Any cause of hypoxaemia lowers it; ARDS also needs the timing, imaging and origin criteria of the Berlin definition.' },
            { q: 'Why is FiO₂ written as a fraction?', a: 'The ratio uses FiO₂ from 0.21 to 1.0: a PaO₂ of 80 mmHg on 50% oxygen gives 80 ÷ 0.5 = 160.' },
        ],
        related: ['a-a-gradient-calculator', 'qsofa-calculator'],
    },
    {
        slug: 'egfr-calculator',
        title: 'eGFR calculator (CKD-EPI 2021, race-free)',
        category: 'kidney',
        summary: 'Estimated glomerular filtration rate by the 2021 CKD-EPI creatinine equation without race, with the KDIGO GFR category.',
        keywords: ['eGFR calculator', 'CKD-EPI 2021', 'GFR calculator', 'CKD stage calculator', 'kidney function'],
        inputs: egfrInputs,
        defaults: { scr: '1.0', age: '50', sex: 'male' },
        compute: (v) => withNumbers(egfrInputs, v, ['scr', 'age'], ({ scr, age }) => {
            const sex = sexOf(v);
            const value = F.egfrCkdEpi2021(scr, age, sex);
            const cat = F.gfrCategory(value);
            return {
                primary: { label: 'eGFR', value: fmt(value, 0), unit: 'mL/min/1.73 m²' },
                items: [{ label: 'KDIGO GFR category', value: `${cat.stage}: ${cat.label}` }],
                interpretation: { level: value >= 60 ? 'normal' : value >= 30 ? 'caution' : 'high', text: `GFR category ${cat.stage} (${cat.label.toLowerCase()}).` },
                notes: value >= 60 ? ['An eGFR of 60 or more alone does not exclude kidney disease: CKD also needs markers of damage such as albuminuria.'] : [],
            };
        }),
        formula: ['eGFR = 142 × min(SCr/κ, 1)^α × max(SCr/κ, 1)^−1.200 × 0.9938^age × 1.012 (if female)',
                  'κ = 0.7 (female) or 0.9 (male); α = −0.241 (female) or −0.302 (male); SCr in mg/dL'],
        interpretation: ['KDIGO categories: G1 90 or more; G2 60–89; G3a 45–59; G3b 30–44; G4 15–29; G5 below 15 mL/min/1.73 m².',
            'Chronic kidney disease needs abnormalities for more than 3 months; one result does not make a diagnosis.'],
        limitations: ['Needs a stable creatinine: not valid in acute kidney injury.', 'Less accurate at extremes of muscle mass, in amputees, pregnancy and in children (use paediatric equations).', EDU],
        references: [
            { text: 'Inker LA, Eneanya ND, Coresh J, et al. New creatinine- and cystatin C-based equations to estimate GFR without race. N Engl J Med. 2021.', pubmed: 'New creatinine- and cystatin C-based equations to estimate GFR without race' },
            { text: 'Kidney Disease: Improving Global Outcomes (KDIGO) CKD Work Group. KDIGO 2012 clinical practice guideline for the evaluation and management of chronic kidney disease. Kidney Int Suppl. 2013.', url: 'https://kdigo.org/guidelines/' },
        ],
        faqs: [
            { q: 'Why is there no race factor?', a: 'The 2021 CKD-EPI equations were refitted without race; the US National Kidney Foundation and American Society of Nephrology task force recommended adopting them.' },
            { q: 'eGFR or creatinine clearance?', a: 'eGFR (CKD-EPI) is used to stage kidney disease; Cockcroft-Gault creatinine clearance is still used for some drug dosing because many drug labels were based on it.' },
        ],
        related: ['creatinine-clearance-calculator', 'serum-osmolality-calculator'],
    },
    {
        slug: 'creatinine-clearance-calculator',
        title: 'Creatinine clearance calculator (Cockcroft-Gault)',
        category: 'kidney',
        summary: 'Estimated creatinine clearance in mL/min by the Cockcroft-Gault equation from age, weight, creatinine and sex.',
        keywords: ['creatinine clearance calculator', 'Cockcroft-Gault', 'CrCl calculator', 'renal dose adjustment'],
        inputs: crclInputs,
        defaults: { age: '60', weight: '70', scr: '1.0', sex: 'male' },
        compute: (v) => withNumbers(crclInputs, v, ['age', 'weight', 'scr'], ({ age, weight, scr }) => {
            const sex = sexOf(v);
            const value = F.creatinineClearance(age, weight, scr, sex);
            return {
                primary: { label: 'Creatinine clearance', value: fmt(value, 0), unit: 'mL/min' },
                steps: [`(140 − ${fmt(age, 0)}) × ${fmt(weight)} ÷ (72 × ${fmt(scr, 2)})${sex === 'female' ? ' × 0.85' : ''} = ${fmt(value, 0)} mL/min`],
            };
        }),
        formula: ['CrCl (mL/min) = (140 − age) × weight (kg) ÷ (72 × serum creatinine mg/dL) × 0.85 if female'],
        interpretation: ['The result is not indexed to body surface area; it is the measure many drug labels use for renal dose adjustment.'],
        limitations: ['Which weight to use (actual, ideal or adjusted) changes the result, especially in obesity.', 'Not valid when creatinine is changing (acute kidney injury).', EDU],
        references: [
            { text: 'Cockcroft DW, Gault MH. Prediction of creatinine clearance from serum creatinine. Nephron. 1976.', pubmed: 'Prediction of creatinine clearance from serum creatinine' },
        ],
        faqs: [
            { q: 'Why multiply by 0.85 for women?', a: 'Cockcroft and Gault estimated that women have about 15% less muscle mass, and so lower creatinine production, at the same weight.' },
            { q: 'Which weight should I enter?', a: 'The original study used actual body weight; many references use ideal or adjusted weight in obesity. Follow the drug\'s guidance.' },
        ],
        related: ['egfr-calculator', 'ideal-body-weight-calculator', 'fena-calculator'],
    },
    {
        slug: 'fena-calculator',
        title: 'FENa calculator (fractional excretion of sodium, and of urea)',
        category: 'kidney',
        summary: 'Fractional excretion of sodium (FENa) and, optionally, of urea (FEUrea) from paired urine and plasma values, as used in acute kidney injury.',
        keywords: ['FENa calculator', 'fractional excretion of sodium', 'FEUrea', 'prerenal vs ATN', 'acute kidney injury'],
        inputs: fenaInputs,
        defaults: { pna: '140', una: '20', pcr: '2', ucr: '100', purea: '', uurea: '', diuretic: false },
        compute: (v) => withNumbers(fenaInputs, v, ['pna', 'una', 'pcr', 'ucr', 'purea', 'uurea'], ({ pna, una, pcr, ucr, purea, uurea }) => {
            if ((purea === undefined) !== (uurea === undefined)) return { error: 'For FEUrea enter both the plasma and the urine urea (or leave both empty).' };
            const fena = F.fractionalExcretion(una, pna, ucr, pcr);
            const diuretic = flag(v, 'diuretic');
            const items = [];
            const notes: string[] = [];
            let feurea: number | undefined;
            if (purea !== undefined && uurea !== undefined) {
                feurea = F.fractionalExcretion(uurea, purea, ucr, pcr);
                items.push({ label: 'FEUrea', value: `${fmt(feurea, 1)}%` });
            }
            if (ucr <= pcr) notes.push('Urine creatinine is normally many times the plasma value: check that both are in mg/dL.');
            if (diuretic) notes.push('Diuretics raise sodium excretion and can push FENa above 1% in a prerenal state; FEUrea is less affected.');
            const useUrea = diuretic && feurea !== undefined;
            const interpretation: CalcResult['interpretation'] = useUrea
                ? (feurea! <= 35 ? { level: 'info', text: 'FEUrea 35% or less: consistent with a prerenal cause.' }
                    : feurea! > 50 ? { level: 'caution', text: 'FEUrea above 50%: consistent with intrinsic renal injury such as acute tubular necrosis.' }
                    : { level: 'info', text: 'FEUrea between 35% and 50%: indeterminate.' })
                : fena < 1 ? { level: 'info', text: 'FENa below 1%: consistent with a prerenal cause (the tubules are conserving sodium).' }
                : fena > 2 ? { level: 'caution', text: 'FENa above 2%: consistent with intrinsic renal injury such as acute tubular necrosis.' }
                : { level: 'info', text: 'FENa between 1% and 2%: indeterminate.' };
            return {
                primary: { label: 'FENa', value: `${fmt(fena, 2)}%` },
                items,
                steps: [`(${fmt(una)} × ${fmt(pcr, 2)}) ÷ (${fmt(pna)} × ${fmt(ucr)}) × 100 = ${fmt(fena, 2)}%`],
                notes,
                interpretation,
            };
        }),
        formula: ['FENa (%) = (urine Na × plasma creatinine) ÷ (plasma Na × urine creatinine) × 100',
                  'FEUrea (%) = (urine urea × plasma creatinine) ÷ (plasma urea × urine creatinine) × 100'],
        interpretation: ['In oliguric acute kidney injury, FENa below 1% suggests a prerenal cause and above 2% acute tubular necrosis or another intrinsic injury.',
            'FEUrea of 35% or less suggests a prerenal cause; it is the more useful index after diuretics.'],
        limitations: ['FENa can be below 1% in some intrinsic injuries (contrast nephropathy, rhabdomyolysis, acute glomerulonephritis, early obstruction) and above 1% in prerenal states with chronic kidney disease or diuretics.',
            'Take the urine and blood samples at about the same time, and read the result with the urine output and the clinical picture.', EDU],
        references: [
            { text: 'Espinel CH. The FENa test: use in the differential diagnosis of acute renal failure. JAMA. 1976.', pubmed: 'The FENa test. Use in the differential diagnosis of acute renal failure' },
            { text: 'Miller TR, Anderson RJ, Linas SL, et al. Urinary diagnostic indices in acute renal failure: a prospective study. Ann Intern Med. 1978.', pubmed: 'Urinary diagnostic indices in acute renal failure: a prospective study' },
            { text: 'Carvounis CP, Nisar S, Guro-Razuman S. Significance of the fractional excretion of urea in the differential diagnosis of acute renal failure. Kidney Int. 2002.', pubmed: 'Significance of the fractional excretion of urea in the differential diagnosis of acute renal failure' },
        ],
        faqs: [
            { q: 'Why is FENa low in prerenal kidney injury?', a: 'Poor renal perfusion activates the renin–angiotensin–aldosterone system, and tubules that still work reabsorb almost all the filtered sodium.' },
            { q: 'When is FEUrea better than FENa?', a: 'After diuretics, which increase sodium excretion; urea reabsorption is affected much less.' },
        ],
        related: ['egfr-calculator', 'creatinine-clearance-calculator', 'serum-osmolality-calculator'],
    },
    {
        slug: 'mean-arterial-pressure-calculator',
        title: 'Mean arterial pressure (MAP) and pulse pressure calculator',
        category: 'cardio',
        summary: 'Mean arterial pressure and pulse pressure from systolic and diastolic blood pressure.',
        keywords: ['MAP calculator', 'mean arterial pressure', 'pulse pressure calculator'],
        inputs: bpInputs,
        defaults: { sbp: '120', dbp: '80' },
        compute: (v) => withNumbers(bpInputs, v, ['sbp', 'dbp'], ({ sbp, dbp }) => {
            if (dbp >= sbp) return { error: 'The diastolic pressure must be below the systolic pressure.' };
            const map = F.meanArterialPressure(sbp, dbp);
            return {
                primary: { label: 'Mean arterial pressure', value: fmt(map, 0), unit: 'mmHg' },
                items: [{ label: 'Pulse pressure', value: `${fmt(F.pulsePressure(sbp, dbp), 0)} mmHg` }],
                steps: [`${fmt(dbp, 0)} + (${fmt(sbp, 0)} − ${fmt(dbp, 0)}) ÷ 3 = ${fmt(map, 1)} mmHg`],
            };
        }),
        formula: ['MAP = DBP + (SBP − DBP) ÷ 3', 'Pulse pressure = SBP − DBP'],
        interpretation: ['A MAP of about 65 mmHg is the usual minimum target for organ perfusion in septic shock; normal resting MAP is roughly 70–100 mmHg.',
            'A wide pulse pressure is seen with stiff arteries and high-output states; a narrow one with low stroke volume (for example tamponade or severe aortic stenosis).'],
        limitations: ['The one-third rule assumes a normal heart rate; at fast rates diastole shortens and MAP shifts towards the arithmetic mean.', EDU],
        references: [
            { text: 'Evans L, Rhodes A, Alhazzani W, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021. Intensive Care Med. 2021.', pubmed: 'Surviving Sepsis Campaign international guidelines for management of sepsis and septic shock 2021' },
        ],
        faqs: [
            { q: 'Why is MAP not the average of systolic and diastolic?', a: 'At normal heart rates the heart spends about two-thirds of each cycle in diastole, so the mean pressure sits closer to the diastolic value.' },
        ],
        related: ['qsofa-calculator', 'qtc-calculator'],
    },
    {
        slug: 'qtc-calculator',
        title: 'QTc calculator (Bazett, Fridericia, Framingham, Hodges)',
        category: 'cardio',
        summary: 'Heart-rate corrected QT interval by four formulas, from the measured QT and the heart rate.',
        keywords: ['QTc calculator', 'corrected QT', 'Bazett formula', 'Fridericia', 'QT prolongation'],
        inputs: qtcInputs,
        defaults: { qt: '400', hr: '75' },
        compute: (v) => withNumbers(qtcInputs, v, ['qt', 'hr'], ({ qt, hr }) => {
            const q = F.qtc(qt, hr);
            const level = q.bazett > 500 ? 'high' : q.bazett > 460 ? 'caution' : 'normal';
            return {
                primary: { label: 'QTc (Bazett)', value: fmt(q.bazett, 0), unit: 'ms' },
                items: [
                    { label: 'QTc (Fridericia)', value: `${fmt(q.fridericia, 0)} ms` },
                    { label: 'QTc (Framingham)', value: `${fmt(q.framingham, 0)} ms` },
                    { label: 'QTc (Hodges)', value: `${fmt(q.hodges, 0)} ms` },
                    { label: 'RR interval', value: `${fmt(q.rrSeconds, 3)} s` },
                ],
                interpretation: { level, text: level === 'high' ? 'Above 500 ms: markedly prolonged.' : level === 'caution' ? 'Above common upper limits (about 450 ms in men, 460 ms in women).' : 'Within common limits.' },
                notes: hr < 60 || hr > 100 ? ['At heart rates outside 60–100/min Bazett is least accurate; compare with Fridericia or Framingham.'] : [],
            };
        }),
        formula: ['RR (s) = 60 ÷ heart rate', 'Bazett: QT ÷ √RR · Fridericia: QT ÷ ∛RR', 'Framingham: QT + 154 × (1 − RR) · Hodges: QT + 1.75 × (HR − 60)'],
        interpretation: ['Common upper limits of normal: about 450 ms (men) and 460 ms (women); above 500 ms carries a higher risk of torsades de pointes.'],
        limitations: ['Measure QT in a lead with a clear T-wave end; bundle branch block lengthens QT for other reasons.', EDU],
        references: [
            { text: 'Bazett HC. An analysis of the time-relations of electrocardiograms. Heart. 1920.' },
            { text: 'Sagie A, Larson MG, Goldberg RJ, Bengtson JR, Levy D. An improved method for adjusting the QT interval for heart rate (the Framingham Heart Study). Am J Cardiol. 1992.', pubmed: 'An improved method for adjusting the QT interval for heart rate Framingham' },
            { text: 'Rautaharju PM, Surawicz B, Gettes LS. AHA/ACCF/HRS recommendations for the standardization and interpretation of the electrocardiogram: part IV: the ST segment, T and U waves, and the QT interval. Circulation. 2009.', pubmed: 'AHA/ACCF/HRS recommendations for the standardization and interpretation of the electrocardiogram part IV QT interval' },
        ],
        faqs: [
            { q: 'Which QTc formula is best?', a: 'Bazett is the most used but over-corrects at high heart rates and under-corrects at low ones; Fridericia and Framingham perform better at rates outside 60–100/min.' },
        ],
        related: ['ecg-heart-rate-calculator', 'mean-arterial-pressure-calculator', 'cha2ds2-vasc-calculator'],
    },
    {
        slug: 'ecg-heart-rate-calculator',
        title: 'ECG heart rate calculator (300, 1,500 and 6-second methods)',
        category: 'cardio',
        summary: 'Heart rate from an ECG: 300 ÷ large squares or 1,500 ÷ small squares between R waves, or the QRS complexes in a 6- or 10-second strip.',
        keywords: ['ECG heart rate calculation', '300 rule ECG', '1500 method', 'heart rate from ECG', 'ECG interpretation'],
        inputs: ecgRateInputs,
        defaults: { method: 'large', value: '4', speed: '25' },
        compute: (v) => withNumbers(ecgRateInputs, v, ['value'], ({ value }) => {
            const method = str(v, 'method') || 'large';
            const speed = str(v, 'speed') === '50' ? 50 : 25;
            const counting = method === 'count10' || method === 'count6';
            const seconds = method === 'count6' ? 6 : 10;
            const rate = counting ? F.ecgHeartRate('count', value, speed, seconds) : F.ecgHeartRate(method === 'small' ? 'small' : 'large', value, speed);
            const perMinute = method === 'small' ? 60 * speed : (60 * speed) / 5;
            const steps = counting
                ? [`${fmt(value, 1)} QRS complexes × 60 ÷ ${seconds} s = ${fmt(rate, 0)}/min`]
                : [`${perMinute.toLocaleString('en-IN')} ÷ ${fmt(value, 1)} ${method === 'small' ? 'small' : 'large'} squares = ${fmt(rate, 0)}/min`];
            const notes = counting ? [] : ['The square methods assume a regular rhythm; for an irregular one, count the QRS complexes over 10 seconds.'];
            if (rate < 20 || rate > 300) notes.push('This rate is outside the usual range: check the count and the paper speed.');
            const interpretation: CalcResult['interpretation'] = rate < 60
                ? { level: 'caution', text: 'Below 60/min: bradycardia in an adult at rest.' }
                : rate > 100 ? { level: 'caution', text: 'Above 100/min: tachycardia in an adult at rest.' }
                : { level: 'normal', text: '60–100/min: within the conventional adult resting range.' };
            return { primary: { label: 'Heart rate', value: fmt(rate, 0), unit: 'beats/min' }, steps, notes, interpretation };
        }),
        formula: ['Regular rhythm at 25 mm/s: rate = 300 ÷ large squares between two R waves = 1,500 ÷ small squares',
                  'Any rhythm: rate = QRS complexes in a 10-second strip × 6 (or in 6 seconds × 10)',
                  'At 50 mm/s: 600 ÷ large squares, 3,000 ÷ small squares'],
        interpretation: ['Adult resting heart rate: below 60/min is bradycardia and above 100/min tachycardia (the conventional limits).',
            'For an R wave on a heavy line, the next heavy lines read 300, 150, 100, 75, 60 and 50/min.'],
        limitations: ['The square methods need a regular rhythm; use the count method in atrial fibrillation or with frequent ectopics.', EDU],
        references: [
            { text: 'Kligfield P, Gettes LS, Bailey JJ, et al. Recommendations for the standardization and interpretation of the electrocardiogram: part I. Circulation. 2007.', pubmed: 'Recommendations for the standardization and interpretation of the electrocardiogram: part I' },
            { text: 'Hampton JR. The ECG Made Easy. Elsevier (Churchill Livingstone).' },
        ],
        faqs: [
            { q: 'Why 300 and 1,500?', a: 'At 25 mm/s one minute is 1,500 mm of paper: 1,500 small (1 mm) squares or 300 large (5 mm) squares.' },
            { q: 'Which method suits atrial fibrillation?', a: 'Count the QRS complexes on the full 10-second strip and multiply by 6; the square methods need a regular rhythm.' },
        ],
        related: ['qtc-calculator', 'mean-arterial-pressure-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'cha2ds2-vasc-calculator',
        title: 'CHA₂DS₂-VASc score calculator',
        category: 'cardio',
        summary: 'Stroke risk score in atrial fibrillation: CHA₂DS₂-VASc from heart failure, hypertension, age, diabetes, stroke, vascular disease and sex.',
        keywords: ['CHA2DS2-VASc', 'CHADSVASc calculator', 'atrial fibrillation stroke risk'],
        inputs: chadsInputs,
        defaults: { age: '0', sex: '0' },
        compute: (v) => {
            const score = scorePoints(chadsInputs, v);
            const female = str(v, 'sex') === '1';
            const low = score === 0 || (female && score === 1);
            return {
                primary: { label: 'CHA₂DS₂-VASc score', value: fmt(score, 0), unit: 'of 9' },
                interpretation: { level: low ? 'normal' : score >= 2 ? 'high' : 'caution',
                    text: low ? 'Low stroke risk category.' : 'Stroke risk rises with each point; guidelines weigh this score with bleeding risk and patient factors.' },
                notes: ['Anticoagulation decisions follow current guidelines and a clinician\'s assessment, not the score alone.'],
            };
        },
        formula: ['C: heart failure 1 · H: hypertension 1 · A₂: age 75 or more 2 · D: diabetes 1 · S₂: stroke/TIA/thromboembolism 2 · V: vascular disease 1 · A: age 65–74 1 · Sc: female 1'],
        interpretation: ['Scores range from 0 to 9. A score of 0 in men or 1 in women (from sex alone) is the low-risk group.'],
        limitations: ['Validated for non-valvular atrial fibrillation.', EDU],
        references: [
            { text: 'Lip GYH, Nieuwlaat R, Pisters R, Lane DA, Crijns HJGM. Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation using a novel risk factor-based approach: the Euro Heart Survey on atrial fibrillation. Chest. 2010.', pubmed: 'Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation' },
        ],
        faqs: [
            { q: 'Why does female sex count?', a: 'Women with atrial fibrillation have a higher stroke risk, but female sex alone (a score of 1) is a risk modifier rather than an independent indication.' },
        ],
        related: ['has-bled-calculator', 'qtc-calculator'],
    },
    {
        slug: 'has-bled-calculator',
        title: 'HAS-BLED bleeding risk calculator',
        category: 'cardio',
        summary: 'HAS-BLED score for one-year major bleeding risk in atrial fibrillation, with each component explained.',
        keywords: ['HAS-BLED', 'bleeding risk score', 'atrial fibrillation bleeding'],
        inputs: hasBledInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(hasBledInputs, v);
            return {
                primary: { label: 'HAS-BLED score', value: fmt(score, 0), unit: 'of 9' },
                interpretation: { level: score >= 3 ? 'high' : 'normal', text: score >= 3 ? 'High bleeding risk (3 or more): look for modifiable risk factors and review regularly.' : 'Lower bleeding risk (0–2).' },
                notes: ['The score is used to identify and correct bleeding risk factors; it is not on its own a reason to withhold anticoagulation.'],
            };
        },
        formula: ['One point each: Hypertension, Abnormal renal function, Abnormal liver function, Stroke, Bleeding, Labile INR, Elderly (over 65), Drugs, Alcohol'],
        interpretation: ['A score of 3 or more marks high bleeding risk.'],
        limitations: ['Derived in atrial fibrillation; several items (labile INR) apply only to warfarin.', EDU],
        references: [
            { text: 'Pisters R, Lane DA, Nieuwlaat R, de Vos CB, Crijns HJGM, Lip GYH. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding in patients with atrial fibrillation: the Euro Heart Survey. Chest. 2010.', pubmed: 'A novel user-friendly score HAS-BLED to assess 1-year risk of major bleeding' },
        ],
        faqs: [
            { q: 'Does a high HAS-BLED score mean no anticoagulation?', a: 'No. It flags patients who need closer follow-up and correction of modifiable risks (blood pressure, drugs, alcohol, labile INR).' },
        ],
        related: ['cha2ds2-vasc-calculator'],
    },
    {
        slug: 'glasgow-coma-scale-calculator',
        title: 'Glasgow Coma Scale (GCS) calculator',
        category: 'scores',
        summary: 'Glasgow Coma Scale from eye, verbal and motor responses, with the conventional head-injury severity bands.',
        keywords: ['GCS calculator', 'Glasgow Coma Scale', 'GCS score', 'head injury severity'],
        inputs: gcsInputs,
        defaults: { eye: '4', verbal: '5', motor: '6' },
        compute: (v) => {
            const e = Number(str(v, 'eye')), m = Number(str(v, 'motor')), vb = str(v, 'verbal');
            if (vb === 'T') {
                return { primary: { label: 'GCS', value: `E${e} VT M${m}` },
                         notes: ['With the verbal response not testable, report the components (e.g. E3 VT M5) instead of a total.'] };
            }
            const total = F.gcsTotal(e, Number(vb), m);
            const severity = F.gcsSeverity(total);
            return {
                primary: { label: 'GCS total', value: fmt(total, 0), unit: 'of 15' },
                items: [{ label: 'Components', value: `E${e} V${vb} M${m}` }, { label: 'Head-injury severity band', value: severity }],
                interpretation: { level: total >= 13 ? 'normal' : total >= 9 ? 'caution' : 'high', text: `${severity}.` },
            };
        },
        formula: ['GCS = eye (1–4) + verbal (1–5) + motor (1–6); range 3–15'],
        interpretation: ['Head injury: mild 13–15, moderate 9–12, severe 3–8. A GCS of 8 or less is the common threshold for considering airway protection.'],
        limitations: ['Report the three components, not only the total: the same total can describe very different patients.', 'Sedation, intubation, eye swelling and aphasia make components untestable.', EDU],
        references: [
            { text: 'Teasdale G, Jennett B. Assessment of coma and impaired consciousness. A practical scale. Lancet. 1974.', pubmed: 'Assessment of coma and impaired consciousness. A practical scale' },
            { text: 'Teasdale G, Maas A, Lecky F, Manley G, Stocchetti N, Murray G. The Glasgow Coma Scale at 40 years: standing the test of time. Lancet Neurol. 2014.', pubmed: 'The Glasgow Coma Scale at 40 years: standing the test of time' },
        ],
        faqs: [
            { q: 'How do I score an intubated patient?', a: 'The verbal response cannot be tested: record it as "T" (for example E3 VT M5) rather than guessing a number.' },
            { q: 'What is the lowest possible GCS?', a: '3 (E1 V1 M1). There is no score of 0.' },
        ],
        related: ['qsofa-calculator', 'apgar-score-calculator'],
        practice: { label: 'Practise UPSC CMS questions', href: '/questions?exam=cms' },
    },
    {
        slug: 'apgar-score-calculator',
        title: 'APGAR score calculator',
        category: 'scores',
        summary: 'APGAR score of a newborn from appearance, pulse, grimace, activity and respiration, as recorded at 1 and 5 minutes.',
        keywords: ['APGAR score calculator', 'Apgar score', 'newborn assessment'],
        inputs: apgarInputs,
        defaults: { appearance: '2', pulse: '2', grimace: '2', activity: '2', respiration: '2' },
        compute: (v) => {
            const total = scorePoints(apgarInputs, v);
            const level = total >= 7 ? 'normal' : total >= 4 ? 'caution' : 'high';
            return {
                primary: { label: 'APGAR score', value: fmt(total, 0), unit: 'of 10' },
                interpretation: { level, text: total >= 7 ? '7–10: reassuring.' : total >= 4 ? '4–6: moderately abnormal.' : '0–3: low.' },
                notes: ['Resuscitation is never delayed to record the score.'],
            };
        },
        formula: ['APGAR = appearance + pulse + grimace + activity + respiration (each 0–2); range 0–10'],
        interpretation: ['Recorded at 1 and 5 minutes; if the 5-minute score is below 7, repeated every 5 minutes up to 20 minutes.', '7–10 reassuring; 4–6 moderately abnormal; 0–3 low.'],
        limitations: ['The score alone does not diagnose asphyxia or predict an individual baby\'s neurological outcome.', EDU],
        references: [
            { text: 'Apgar V. A proposal for a new method of evaluation of the newborn infant. Curr Res Anesth Analg. 1953.', pubmed: 'A proposal for a new method of evaluation of the newborn infant' },
            { text: 'American Academy of Pediatrics Committee on Fetus and Newborn; American College of Obstetricians and Gynecologists Committee on Obstetric Practice. The Apgar Score. Pediatrics. 2015.', pubmed: 'The Apgar Score American Academy of Pediatrics 2015' },
        ],
        faqs: [
            { q: 'Does a low Apgar score mean birth asphyxia?', a: 'No. The AAP and ACOG state that the Apgar score alone should not be used to diagnose asphyxia or to predict neurological outcome.' },
            { q: 'When is the Apgar score taken?', a: 'At 1 and 5 minutes after birth, and every 5 minutes up to 20 minutes while the score is below 7.' },
        ],
        related: ['due-date-calculator', 'glasgow-coma-scale-calculator'],
    },
    {
        slug: 'curb-65-calculator',
        title: 'CURB-65 pneumonia severity calculator',
        category: 'scores',
        summary: 'CURB-65 severity score for community-acquired pneumonia: confusion, urea, respiratory rate, blood pressure and age 65 or more.',
        keywords: ['CURB-65 calculator', 'pneumonia severity score', 'CRB-65'],
        inputs: curbInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(curbInputs, v);
            const band = score <= 1 ? ['Low severity (0–1)', 'normal'] : score === 2 ? ['Moderate severity (2)', 'caution'] : ['High severity (3–5)', 'high'];
            return {
                primary: { label: 'CURB-65 score', value: fmt(score, 0), unit: 'of 5' },
                interpretation: { level: band[1] as 'normal' | 'caution' | 'high', text: `${band[0]}; 30-day mortality rises with each point.` },
                notes: ['Severity scores support, never replace, clinical judgement and social circumstances.'],
            };
        },
        formula: ['One point each: Confusion, Urea > 7 mmol/L, Respiratory rate ≥ 30/min, Blood pressure (SBP < 90 or DBP ≤ 60), age ≥ 65'],
        interpretation: ['0–1 low severity; 2 moderate; 3–5 high severity (British Thoracic Society bands).', 'Without a urea result, CRB-65 uses the other four items.'],
        limitations: ['Derived in adults with community-acquired pneumonia; not for hospital-acquired pneumonia or children.', EDU],
        references: [
            { text: 'Lim WS, van der Eerden MM, Laing R, et al. Defining community acquired pneumonia severity on presentation to hospital: an international derivation and validation study. Thorax. 2003.', pubmed: 'Defining community acquired pneumonia severity on presentation to hospital' },
        ],
        faqs: [
            { q: 'What is the difference between CURB-65 and CRB-65?', a: 'CRB-65 leaves out urea so it can be used in the community without a blood test.' },
        ],
        related: ['qsofa-calculator', 'centor-score-calculator'],
    },
    {
        slug: 'wells-score-dvt-calculator',
        title: 'Wells score for DVT calculator',
        category: 'scores',
        summary: 'Two-level Wells score for deep vein thrombosis (2003 version, including previous DVT).',
        keywords: ['Wells score DVT', 'DVT probability', 'Wells criteria DVT'],
        inputs: wellsDvtInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(wellsDvtInputs, v);
            return {
                primary: { label: 'Wells DVT score', value: fmt(score, 0) },
                interpretation: { level: score >= 2 ? 'high' : 'normal', text: score >= 2 ? 'DVT likely (2 or more).' : 'DVT unlikely (below 2).' },
                notes: ['The score sets pre-test probability; diagnostic pathways combine it with D-dimer and ultrasound.'],
            };
        },
        formula: ['One point each for nine findings; minus 2 if an alternative diagnosis is at least as likely'],
        interpretation: ['Two-level model: 2 or more DVT likely; below 2 DVT unlikely.'],
        limitations: ['Validated in outpatients; less reliable in hospitalised patients and pregnancy.', EDU],
        references: [
            { text: 'Wells PS, Anderson DR, Rodger M, et al. Evaluation of D-dimer in the diagnosis of suspected deep-vein thrombosis. N Engl J Med. 2003.', pubmed: 'Evaluation of D-dimer in the diagnosis of suspected deep-vein thrombosis' },
        ],
        faqs: [
            { q: 'Why can the score be negative?', a: 'An alternative diagnosis at least as likely as DVT subtracts 2 points, so a patient with no other findings can score −2.' },
        ],
        related: ['wells-score-pe-calculator'],
    },
    {
        slug: 'wells-score-pe-calculator',
        title: 'Wells score for pulmonary embolism calculator',
        category: 'scores',
        summary: 'Wells criteria for pulmonary embolism with the two-level (likely / unlikely) and three-level interpretations.',
        keywords: ['Wells score PE', 'pulmonary embolism probability', 'Wells criteria'],
        inputs: wellsPeInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(wellsPeInputs, v);
            const three = score < 2 ? 'low' : score <= 6 ? 'moderate' : 'high';
            return {
                primary: { label: 'Wells PE score', value: fmt(score, 1) },
                items: [{ label: 'Two-level', value: score > 4 ? 'PE likely (above 4)' : 'PE unlikely (4 or less)' },
                        { label: 'Three-level', value: `${three[0].toUpperCase()}${three.slice(1)} probability` }],
                interpretation: { level: score > 4 ? 'high' : 'normal', text: score > 4 ? 'PE likely.' : 'PE unlikely.' },
            };
        },
        formula: ['DVT signs 3 · PE most likely 3 · HR > 100 1.5 · immobilisation/surgery 1.5 · previous DVT/PE 1.5 · haemoptysis 1 · malignancy 1'],
        interpretation: ['Two-level: above 4 PE likely; 4 or less PE unlikely. Three-level: below 2 low, 2–6 moderate, above 6 high.'],
        limitations: ['"PE most likely" is a clinical judgement, which makes the score partly subjective.', EDU],
        references: [
            { text: 'Wells PS, Anderson DR, Rodger M, et al. Derivation of a simple clinical model to categorize patients probability of pulmonary embolism: increasing the models utility with the SimpliRED D-dimer. Thromb Haemost. 2000.', pubmed: 'Derivation of a simple clinical model to categorize patients probability of pulmonary embolism' },
        ],
        faqs: [
            { q: 'Two-level or three-level?', a: 'Both come from the same score; the two-level version (likely / unlikely) is the one most diagnostic pathways use with D-dimer.' },
        ],
        related: ['wells-score-dvt-calculator'],
    },
    {
        slug: 'centor-score-calculator',
        title: 'Centor score (McIsaac) calculator for sore throat',
        category: 'scores',
        summary: 'Modified Centor (McIsaac) score for streptococcal pharyngitis from exudate, nodes, fever, cough and age.',
        keywords: ['Centor score', 'McIsaac score', 'strep throat score', 'pharyngitis'],
        inputs: centorInputs,
        defaults: { age: '0' },
        compute: (v) => {
            const score = scorePoints(centorInputs, v);
            return {
                primary: { label: 'McIsaac (modified Centor) score', value: fmt(score, 0) },
                interpretation: { level: score >= 4 ? 'high' : score >= 2 ? 'caution' : 'normal',
                    text: 'Higher scores mean a higher likelihood of group A streptococcal pharyngitis; guidelines differ on when to test or treat.' },
            };
        },
        formula: ['One point each: exudate/swelling, tender anterior nodes, fever > 38 °C, no cough; age 3–14 +1, 15–44 0, 45 or more −1'],
        interpretation: ['Range −1 to 5.'],
        limitations: ['Derived in North American populations; local prevalence of group A streptococcus changes its meaning.', EDU],
        references: [
            { text: 'Centor RM, Witherspoon JM, Dalton HP, Brody CE, Link K. The diagnosis of strep throat in adults in the emergency room. Med Decis Making. 1981.', pubmed: 'The diagnosis of strep throat in adults in the emergency room' },
            { text: 'McIsaac WJ, White D, Tannenbaum D, Low DE. A clinical score to reduce unnecessary antibiotic use in patients with sore throat. CMAJ. 1998.', pubmed: 'A clinical score to reduce unnecessary antibiotic use in patients with sore throat' },
        ],
        faqs: [
            { q: 'What does McIsaac add to Centor?', a: 'An age adjustment: one point for ages 3–14 and minus one for 45 and over, because streptococcal pharyngitis is commoner in children.' },
        ],
        related: ['curb-65-calculator'],
    },
    {
        slug: 'qsofa-calculator',
        title: 'qSOFA score calculator',
        category: 'scores',
        summary: 'Quick SOFA (qSOFA) bedside score from respiratory rate, mental status and systolic blood pressure (Sepsis-3).',
        keywords: ['qSOFA calculator', 'quick SOFA', 'sepsis score', 'Sepsis-3'],
        inputs: qsofaInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(qsofaInputs, v);
            return {
                primary: { label: 'qSOFA score', value: fmt(score, 0), unit: 'of 3' },
                interpretation: { level: score >= 2 ? 'high' : 'normal', text: score >= 2 ? '2 or more: higher risk of a poor outcome in suspected infection.' : 'Below 2.' },
                notes: ['The Surviving Sepsis Campaign 2021 recommends against using qSOFA alone as a screening tool for sepsis.'],
            };
        },
        formula: ['One point each: respiratory rate ≥ 22/min, altered mentation, systolic BP ≤ 100 mmHg'],
        interpretation: ['A score of 2 or more identifies adults with suspected infection who are more likely to have poor outcomes.'],
        limitations: ['A negative qSOFA does not exclude sepsis; it is a prognostic prompt, not a diagnostic test.', EDU],
        references: [
            { text: 'Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016.', pubmed: 'The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3)' },
            { text: 'Seymour CW, Liu VX, Iwashyna TJ, et al. Assessment of clinical criteria for sepsis: for the Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016.', pubmed: 'Assessment of clinical criteria for sepsis for the Third International Consensus Definitions' },
        ],
        faqs: [
            { q: 'Is qSOFA a screening test for sepsis?', a: 'No. It was derived to predict poor outcomes; the 2021 Surviving Sepsis Campaign advises against using it alone for screening.' },
        ],
        related: ['mean-arterial-pressure-calculator', 'curb-65-calculator'],
    },
    {
        slug: 'bishop-score-calculator',
        title: 'Bishop score calculator (cervical favourability)',
        category: 'scores',
        summary: 'Bishop score of the cervix from dilation, effacement, station, consistency and position, with the favourable and unfavourable bands.',
        keywords: ['Bishop score', 'Bishop score calculator', 'cervical favourability', 'induction of labour score'],
        inputs: bishopInputs,
        defaults: { dilation: '0', effacement: '0', station: '0', consistency: '0', position: '0' },
        compute: (v) => {
            const score = scorePoints(bishopInputs, v);
            const band = score >= 8 ? 'Favourable (8 or more)' : score <= 6 ? 'Unfavourable (6 or less)' : 'Intermediate (7)';
            return {
                primary: { label: 'Bishop score', value: fmt(score, 0), unit: 'of 13' },
                interpretation: { level: score >= 8 ? 'normal' : score <= 6 ? 'caution' : 'info', text: `${band}.` },
            };
        },
        formula: ['Dilation 0–3 + effacement 0–3 + station 0–3 + consistency 0–2 + position 0–2; range 0–13'],
        interpretation: ['A score above 8 means the chance of vaginal delivery after induction is about the same as after spontaneous labour; 6 or less is the unfavourable cervix (ACOG).'],
        limitations: ['Cervical assessment varies between examiners; local induction protocols decide what follows.', EDU],
        references: [
            { text: 'Bishop EH. Pelvic scoring for elective induction. Obstet Gynecol. 1964.', pubmed: 'Bishop Pelvic scoring for elective induction 1964' },
            { text: 'American College of Obstetricians and Gynecologists. Practice Bulletin No. 107: Induction of labor. Obstet Gynecol. 2009.', pubmed: 'ACOG Practice Bulletin No. 107 Induction of labor' },
        ],
        faqs: [{ q: 'What Bishop score is favourable?', a: 'More than 8 is favourable; 6 or less is unfavourable. Scores of 7 sit in between.' }],
        related: ['due-date-calculator', 'apgar-score-calculator'],
        practice: { label: 'Practise obstetrics PYQs', href: '/questions?exam=cms&subject=obg' },
    },
    {
        slug: 'alvarado-score-calculator',
        title: 'Alvarado score calculator for appendicitis (MANTRELS)',
        category: 'scores',
        summary: 'Alvarado (MANTRELS) score for suspected acute appendicitis from symptoms, signs and the white cell count.',
        keywords: ['Alvarado score', 'MANTRELS', 'appendicitis score', 'acute appendicitis calculator'],
        inputs: alvaradoInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(alvaradoInputs, v);
            const band = score >= 9 ? 'very probable (9–10)' : score >= 7 ? 'probable (7–8)' : score >= 5 ? 'possible (5–6)' : 'unlikely (0–4)';
            return {
                primary: { label: 'Alvarado score', value: fmt(score, 0), unit: 'of 10' },
                interpretation: { level: score >= 7 ? 'high' : score >= 5 ? 'caution' : 'normal', text: `Appendicitis ${band}.` },
                notes: ['The score is best at ruling out (low scores); it over-predicts appendicitis in women.'],
            };
        },
        formula: ['Migration 1 · Anorexia 1 · Nausea/vomiting 1 · Tenderness RIF 2 · Rebound 1 · Elevated temperature 1 · Leucocytosis 2 · Shift to the left 1'],
        interpretation: ['Alvarado: 5–6 compatible with appendicitis, 7–8 probable, 9–10 very probable; 4 or less makes it unlikely.'],
        limitations: ['Derived in adults; the Paediatric Appendicitis Score is used in children.', 'Imaging and surgical review decide management, not the score.', EDU],
        references: [
            { text: 'Alvarado A. A practical score for the early diagnosis of acute appendicitis. Ann Emerg Med. 1986.', pubmed: 'A practical score for the early diagnosis of acute appendicitis' },
            { text: 'Ohle R, O\'Reilly F, O\'Brien KK, Fahey T, Dimitrov BD. The Alvarado score for predicting acute appendicitis: a systematic review. BMC Med. 2011.', pubmed: 'The Alvarado score for predicting acute appendicitis: a systematic review' },
        ],
        faqs: [{ q: 'What does MANTRELS stand for?', a: 'Migration of pain, Anorexia, Nausea/vomiting, Tenderness in the right iliac fossa, Rebound, Elevated temperature, Leucocytosis and Shift to the left.' }],
        related: ['curb-65-calculator', 'burns-tbsa-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'child-pugh-calculator',
        title: 'Child-Pugh score calculator for cirrhosis',
        category: 'scores',
        summary: 'Child-Pugh score and class (A, B, C) of cirrhosis from bilirubin, albumin, INR, ascites and encephalopathy.',
        keywords: ['Child-Pugh score', 'Child Pugh calculator', 'cirrhosis severity', 'Child Turcotte Pugh'],
        inputs: childPughInputs,
        defaults: { bilirubin: '1', albumin: '1', inr: '1', ascites: '1', encephalopathy: '1' },
        compute: (v) => {
            const score = scorePoints(childPughInputs, v);
            const cls = score <= 6 ? 'A' : score <= 9 ? 'B' : 'C';
            return {
                primary: { label: 'Child-Pugh score', value: fmt(score, 0), unit: 'of 15' },
                items: [{ label: 'Class', value: `Child-Pugh ${cls}` }],
                interpretation: { level: cls === 'A' ? 'normal' : cls === 'B' ? 'caution' : 'high', text: `Class ${cls}: ${cls === 'A' ? 'well-compensated' : cls === 'B' ? 'significant functional compromise' : 'decompensated'} disease.` },
            };
        },
        formula: ['Bilirubin 1–3 + albumin 1–3 + INR 1–3 + ascites 1–3 + encephalopathy 1–3; range 5–15', 'Class A 5–6 · B 7–9 · C 10–15'],
        interpretation: ['The class grades the severity of chronic liver disease and the risk of surgery; prognosis worsens from A to C.'],
        limitations: ['Ascites and encephalopathy are graded clinically; the MELD score is used for transplant listing.', EDU],
        references: [
            { text: 'Pugh RN, Murray-Lyon IM, Dawson JL, Pietroni MC, Williams R. Transection of the oesophagus for bleeding oesophageal varices. Br J Surg. 1973.', pubmed: 'Transection of the oesophagus for bleeding oesophageal varices' },
            { text: 'Child CG, Turcotte JG. Surgery and portal hypertension. Major Probl Clin Surg. 1964.', pubmed: 'Child Turcotte Surgery and portal hypertension' },
        ],
        faqs: [{ q: 'What is the difference between Child-Pugh and MELD?', a: 'Child-Pugh adds five clinical and laboratory items into classes A–C; MELD is a continuous formula from bilirubin, INR and creatinine (and sodium in MELD-Na) used to rank transplant candidates.' }],
        related: ['meld-score-calculator', 'egfr-calculator', 'corrected-sodium-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'meld-score-calculator',
        title: 'MELD score calculator (MELD-Na and MELD 3.0)',
        category: 'scores',
        summary: 'MELD, MELD-Na and MELD 3.0 scores of chronic liver disease from creatinine, bilirubin, INR, sodium and albumin, with the published bounds.',
        keywords: ['MELD score calculator', 'MELD-Na', 'MELD 3.0', 'model for end-stage liver disease', 'liver transplant score'],
        inputs: meldInputs,
        defaults: { creatinine: '1.0', bilirubin: '1.0', inr: '1.0', sodium: '137', albumin: '3.5', sex: 'male', dialysis: false },
        compute: (v) => withNumbers(meldInputs, v, ['creatinine', 'bilirubin', 'inr', 'sodium', 'albumin'], (x) => {
            const { creatinine, bilirubin, inr, sodium } = x;
            const albumin = (x as Record<string, number | undefined>).albumin;
            const dialysis = flag(v, 'dialysis');
            const r = F.meldNa(creatinine, bilirubin, inr, sodium, dialysis);
            const items = [{ label: 'MELD (creatinine, bilirubin, INR)', value: fmt(r.meld, 0) }];
            if (albumin !== undefined) {
                items.push({ label: 'MELD 3.0 (adds sex and albumin)', value: fmt(F.meld3(creatinine, bilirubin, inr, sodium, albumin, sexOf(v) === 'female', dialysis), 0) });
            }
            return {
                primary: { label: 'MELD-Na', value: fmt(r.meldNa, 0), unit: 'of 40' },
                items,
                interpretation: {
                    level: r.meldNa < 10 ? 'normal' : r.meldNa < 20 ? 'caution' : 'high',
                    text: `Band ${meldBand(r.meldNa)}: each higher band carries a higher 3-month mortality in cirrhosis.`,
                },
                steps: [
                    `Values used: creatinine ${fmt(r.creatinineUsed, 2)} mg/dL${dialysis ? ' (set to 4.0 for dialysis)' : ''}, bilirubin ${fmt(Math.max(1, bilirubin), 2)}, INR ${fmt(Math.max(1, inr), 2)}, sodium ${fmt(r.sodiumUsed, 0)}`,
                    `MELD = 10 × (0.957 ln Cr + 0.378 ln bilirubin + 1.120 ln INR + 0.643) = ${fmt(r.meld, 0)}`,
                    r.meld > 11 ? `MELD-Na = MELD + 1.32 (137 − Na) − 0.033 × MELD × (137 − Na) = ${fmt(r.meldNa, 0)}` : 'MELD of 11 or less: no sodium adjustment',
                ],
                notes: albumin === undefined ? ['Add albumin for MELD 3.0, the score US liver allocation adopted in 2023.'] : [],
            };
        }),
        formula: [
            'MELD = 10 × (0.957 ln creatinine + 0.378 ln bilirubin + 1.120 ln INR + 0.643), rounded',
            'MELD-Na = MELD + 1.32 × (137 − Na) − 0.033 × MELD × (137 − Na), when MELD > 11',
            'MELD 3.0 = 1.33 (female) + 4.56 ln bili + 0.82 (137 − Na) − 0.24 (137 − Na) ln bili + 9.09 ln INR + 11.14 ln Cr + 1.85 (3.5 − alb) − 1.83 (3.5 − alb) ln Cr + 6',
            'Bounds: creatinine, bilirubin and INR below 1.0 count as 1.0; creatinine at most 4.0 (MELD-Na) or 3.0 (MELD 3.0), and that value on dialysis; sodium 125–137; albumin 1.5–3.5 g/dL; scores capped at 40',
        ],
        interpretation: [
            'Scores run from 6 to 40; a higher score means a higher risk of death within about 3 months in chronic liver disease.',
            'The score ranks adults waiting for a liver transplant; it was first built to predict survival after TIPS.',
        ],
        limitations: [
            'For adults and children aged 12 and over; younger children use the PELD score.',
            'INR and creatinine vary between laboratories, and creatinine overestimates kidney function in sarcopenia.',
            EDU,
        ],
        references: [
            { text: 'Kamath PS, Wiesner RH, Malinchoc M, et al. A model to predict survival in patients with end-stage liver disease. Hepatology. 2001.', pubmed: 'A model to predict survival in patients with end-stage liver disease' },
            { text: 'Kim WR, Biggins SW, Kremers WK, et al. Hyponatremia and mortality among patients on the liver-transplant waiting list. N Engl J Med. 2008.', pubmed: 'Hyponatremia and mortality among patients on the liver-transplant waiting list' },
            { text: 'Kim WR, Mannalithara A, Heimbach JK, et al. MELD 3.0: the Model for End-Stage Liver Disease updated for the modern era. Gastroenterology. 2021.', pubmed: 'MELD 3.0 Model for End-stage Liver Disease updated for the modern era' },
            { text: 'Wiesner R, Edwards E, Freeman R, et al. Model for end-stage liver disease (MELD) and allocation of donor livers. Gastroenterology. 2003.', pubmed: 'Model for end-stage liver disease (MELD) and allocation of donor livers' },
        ],
        faqs: [
            { q: 'Why does sodium matter?', a: 'Low sodium in cirrhosis predicts death independently of the original MELD; MELD-Na adds it, bounded between 125 and 137 mEq/L.' },
            { q: 'What changed in MELD 3.0?', a: 'MELD 3.0 adds female sex and albumin, refits the coefficients and caps creatinine at 3.0 mg/dL; it is meant to reduce the disadvantage women had with MELD-Na.' },
            { q: 'MELD or Child-Pugh?', a: 'Child-Pugh grades severity with clinical items; MELD is an objective laboratory score used to prioritise transplant candidates.' },
        ],
        related: ['child-pugh-calculator', 'egfr-calculator', 'medical-unit-converter'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'burns-tbsa-calculator',
        title: 'Burns surface area calculator (rule of nines)',
        category: 'scores',
        summary: 'Total body surface area of a burn in an adult by the Wallace rule of nines, counting partial- and full-thickness burns.',
        keywords: ['rule of nines', 'burns TBSA calculator', 'total body surface area burn', 'Wallace rule of nines'],
        inputs: burnsInputs,
        defaults: Object.fromEntries(BURN_REGIONS.map(([id]) => [id, '0'])),
        compute: (v) => {
            const tbsa = BURN_REGIONS.reduce((sum, [id, , share]) => sum + share * (Number(str(v, id)) || 0), 0);
            return {
                primary: { label: 'Burnt body surface area', value: fmt(tbsa, 1), unit: '% TBSA' },
                steps: BURN_REGIONS.filter(([id]) => Number(str(v, id)) > 0).map(([id, label, share]) => `${label}: ${Number(str(v, id)) === 1 ? 'all' : 'half'} of ${share}%`),
                notes: ['Count partial- and full-thickness burns only; superficial (epidermal) burns are left out.', 'In children use the Lund and Browder chart: the head is a larger share of the body.'],
            };
        },
        formula: ['Adult rule of nines: head and neck 9 · each arm 9 · front of the trunk 18 · back of the trunk 18 · each leg 18 · perineum 1'],
        interpretation: ["The patient's palm with fingers is about 1% of the body surface, useful for scattered burns.", 'The burnt area guides referral and resuscitation under local burns protocols.'],
        limitations: ['The rule of nines overestimates small burns and is inaccurate in children and in obesity.', EDU],
        references: [
            { text: 'Wallace AB. The exposure treatment of burns. Lancet. 1951.', pubmed: 'Wallace The exposure treatment of burns 1951' },
            { text: 'Lund CC, Browder NC. The estimation of areas of burns. Surg Gynecol Obstet. 1944.' },
        ],
        faqs: [{ q: 'Why not use the rule of nines in children?', a: "A child's head is a larger and the legs a smaller share of the body than an adult's; the Lund and Browder chart adjusts the shares for age." }],
        related: ['body-surface-area-calculator', 'alvarado-score-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'sensitivity-specificity-calculator',
        title: 'Sensitivity, specificity, PPV and NPV calculator (2×2 table)',
        category: 'biostat',
        summary: 'Sensitivity, specificity, predictive values, likelihood ratios and accuracy of a diagnostic test from a 2×2 table.',
        keywords: ['sensitivity specificity calculator', 'PPV NPV calculator', 'likelihood ratio', '2x2 table', 'biostatistics PSM'],
        inputs: dxInputs,
        defaults: { a: '90', b: '10', c: '10', d: '90' },
        compute: (v) => withNumbers(dxInputs, v, ['a', 'b', 'c', 'd'], ({ a, b, c, d }) => {
            if (a + c === 0 || b + d === 0) return { error: 'Each column needs at least one person (with and without the disease).' };
            const t = F.diagnosticTest(a, b, c, d);
            return {
                primary: { label: 'Sensitivity', value: pct(t.sensitivity) },
                items: [
                    { label: 'Specificity', value: pct(t.specificity) },
                    { label: 'Positive predictive value', value: a + b ? pct(t.ppv) : '–' },
                    { label: 'Negative predictive value', value: c + d ? pct(t.npv) : '–' },
                    { label: 'Positive likelihood ratio', value: fmt(t.lrPositive, 2) },
                    { label: 'Negative likelihood ratio', value: fmt(t.lrNegative, 3) },
                    { label: 'Accuracy', value: pct(t.accuracy) },
                    { label: 'Prevalence in this sample', value: pct(t.prevalence) },
                    { label: "Youden's index", value: fmt(t.youden, 3) },
                ],
                steps: [`Sensitivity = a ÷ (a + c) = ${a} ÷ ${a + c}`, `Specificity = d ÷ (b + d) = ${d} ÷ ${b + d}`,
                        `PPV = a ÷ (a + b) = ${a} ÷ ${a + b}`, `NPV = d ÷ (c + d) = ${d} ÷ ${c + d}`],
            };
        }),
        formula: ['Sensitivity = a/(a+c) · Specificity = d/(b+d) · PPV = a/(a+b) · NPV = d/(c+d)', 'LR+ = sensitivity ÷ (1 − specificity) · LR− = (1 − sensitivity) ÷ specificity'],
        interpretation: ['Sensitivity and specificity belong to the test; predictive values also depend on prevalence: the same test has a lower PPV where the disease is rare.',
            'SnNout: a highly sensitive test, when negative, rules out. SpPin: a highly specific test, when positive, rules in.'],
        limitations: ['Predictive values from one sample apply only at that sample\'s prevalence.', EDU],
        references: [
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapter on screening for disease). Jabalpur: Banarsidas Bhanot.' },
            { text: 'Altman DG, Bland JM. Diagnostic tests 1: sensitivity and specificity. BMJ. 1994.', pubmed: 'Diagnostic tests 1: sensitivity and specificity Altman Bland' },
        ],
        faqs: [
            { q: 'Why is PPV low when a disease is rare?', a: 'Most positives then come from the large disease-free group (false positives), even when specificity is high.' },
            { q: 'Which cell is which?', a: 'a = true positives, b = false positives, c = false negatives, d = true negatives (rows: test result; columns: disease).' },
        ],
        related: ['post-test-probability-calculator', 'relative-risk-odds-ratio-calculator', 'sample-size-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'post-test-probability-calculator',
        title: 'Post-test probability calculator (likelihood ratios, Bayes)',
        category: 'biostat',
        summary: "Post-test probability of disease from the pre-test probability and a likelihood ratio, or from a test's sensitivity and specificity.",
        keywords: ['post-test probability calculator', 'likelihood ratio', 'Fagan nomogram', "Bayes' theorem", 'pre-test probability'],
        inputs: postTestInputs,
        defaults: { pretest: '20', mode: 'lr', lr: '5', sens: '', spec: '', result: 'positive' },
        compute: (v) => withNumbers(postTestInputs, v, ['pretest', 'lr', 'sens', 'spec'], ({ pretest, lr, sens, spec }) => {
            let ratio: number;
            const steps: string[] = [];
            if (str(v, 'mode') === 'sesp') {
                if (sens === undefined || spec === undefined) return { error: 'Enter both the sensitivity and the specificity.' };
                const positive = str(v, 'result') !== 'negative';
                ratio = positive ? (sens / 100) / (1 - spec / 100) : (1 - sens / 100) / (spec / 100);
                steps.push(positive
                    ? `LR+ = ${fmt(sens / 100, 3)} ÷ (1 − ${fmt(spec / 100, 3)}) = ${fmt(ratio, 2)}`
                    : `LR− = (1 − ${fmt(sens / 100, 3)}) ÷ ${fmt(spec / 100, 3)} = ${fmt(ratio, 3)}`);
            } else {
                if (lr === undefined) return { error: 'Enter the likelihood ratio.' };
                ratio = lr;
            }
            const r = F.postTestProbability(pretest / 100, ratio);
            steps.push(`Pre-test odds = ${fmt(pretest / 100, 3)} ÷ ${fmt(1 - pretest / 100, 3)} = ${fmt(r.preOdds, 3)}`,
                       `Post-test odds = ${fmt(r.preOdds, 3)} × ${fmt(ratio, 3)} = ${fmt(r.postOdds, 3)}`,
                       `Post-test probability = ${fmt(r.postOdds, 3)} ÷ (1 + ${fmt(r.postOdds, 3)}) = ${pct(r.post)}`);
            return {
                primary: { label: 'Post-test probability', value: pct(r.post) },
                items: [
                    { label: 'Likelihood ratio used', value: fmt(ratio, 3) },
                    { label: 'Pre-test odds', value: fmt(r.preOdds, 3) },
                    { label: 'Post-test odds', value: fmt(r.postOdds, 3) },
                    { label: 'Change in probability', value: `${fmt((r.post - pretest / 100) * 100, 1)} percentage points` },
                ],
                steps,
            };
        }),
        formula: ['Pre-test odds = p ÷ (1 − p) · Post-test odds = pre-test odds × likelihood ratio',
                  'Post-test probability = post-test odds ÷ (1 + post-test odds)',
                  'LR+ = sensitivity ÷ (1 − specificity) · LR− = (1 − sensitivity) ÷ specificity'],
        interpretation: ['Likelihood ratios above 10 or below 0.1 usually change the probability a lot; between 0.5 and 2 they hardly change it.',
            'With the prevalence as the pre-test probability, a positive result gives the PPV and a negative result gives 1 − NPV.'],
        limitations: ['The pre-test probability is an estimate, and likelihood ratios from one study may not apply to a different population.', EDU],
        references: [
            { text: 'Fagan TJ. Nomogram for Bayes theorem (letter). N Engl J Med. 1975.', pubmed: 'Fagan Nomogram for Bayes theorem' },
            { text: 'Deeks JJ, Altman DG. Diagnostic tests 4: likelihood ratios. BMJ. 2004.', pubmed: 'Diagnostic tests 4: likelihood ratios' },
            { text: "Jaeschke R, Guyatt GH, Sackett DL. Users' guides to the medical literature. III. How to use an article about a diagnostic test. B. What are the results and will they help me in caring for my patients? JAMA. 1994.", pubmed: "Users' guides to the medical literature III How to use an article about a diagnostic test B What are the results" },
        ],
        faqs: [
            { q: 'What is the pre-test probability?', a: 'Your estimate that the patient has the disease before the test: the prevalence among similar patients, adjusted for the history and examination.' },
            { q: 'Is the post-test probability the same as the PPV?', a: 'For a positive result, yes, when the pre-test probability equals the prevalence of the population in which the PPV was measured.' },
        ],
        related: ['sensitivity-specificity-calculator', 'cohens-kappa-calculator', 'relative-risk-odds-ratio-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'relative-risk-odds-ratio-calculator',
        title: 'Relative risk, odds ratio and NNT calculator',
        category: 'biostat',
        summary: 'Relative risk and odds ratio with 95% confidence intervals, risk difference, relative risk reduction, NNT and NNH.',
        keywords: ['relative risk calculator', 'odds ratio calculator', 'NNT calculator', 'number needed to treat', 'attributable risk'],
        inputs: riskInputs,
        defaults: { e1: '10', n1: '100', e2: '20', n2: '100' },
        compute: (v) => withNumbers(riskInputs, v, ['e1', 'n1', 'e2', 'n2'], ({ e1, n1, e2, n2 }) => {
            if (e1 > n1 || e2 > n2) return { error: 'Events cannot exceed the group total.' };
            const r = F.riskMeasures(e1, n1, e2, n2);
            const ci = (x: number[] | null) => (x ? `${fmt(x[0], 2)} to ${fmt(x[1], 2)}` : 'not estimable (a zero cell)');
            const items = [
                { label: 'Risk in group 1', value: pct(r.risk1) },
                { label: 'Risk in group 2', value: pct(r.risk2) },
                { label: 'Relative risk 95% CI', value: ci(r.rrCi) },
                { label: 'Odds ratio', value: fmt(r.or, 2) },
                { label: 'Odds ratio 95% CI', value: ci(r.orCi) },
                { label: 'Risk difference (group 1 − group 2)', value: `${fmt(r.riskDifference * 100, 1)} percentage points` },
                { label: r.riskDifference < 0 ? 'Relative risk reduction' : 'Relative risk increase', value: pct(Math.abs(r.relativeChange)) },
            ];
            if (r.nnt) items.push({ label: 'Number needed to treat (NNT)', value: fmt(Math.ceil(r.nnt), 0) });
            if (r.nnh) items.push({ label: 'Number needed to harm (NNH)', value: fmt(Math.ceil(r.nnh), 0) });
            return { primary: { label: 'Relative risk', value: fmt(r.rr, 2) }, items,
                     notes: ['NNT and NNH are rounded up to the next whole person.'] };
        }),
        formula: ['RR = [a/(a+b)] ÷ [c/(c+d)] · OR = (a×d) ÷ (b×c)', 'ARR = risk(control) − risk(treated) · RRR = ARR ÷ risk(control) · NNT = 1 ÷ ARR',
                  '95% CI: exp(ln RR ± 1.96 × SE), SE(ln RR) = √(1/a − 1/(a+b) + 1/c − 1/(c+d))'],
        interpretation: ['RR or OR of 1 means no association; a 95% CI that includes 1 is compatible with no effect.',
            'Relative risk is used in cohort studies and trials; odds ratio in case-control studies (it approximates RR when the outcome is rare).'],
        limitations: ['Crude (unadjusted) measures: they do not account for confounding.', EDU],
        references: [
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapter on epidemiology). Jabalpur: Banarsidas Bhanot.' },
            { text: 'Altman DG. Confidence intervals for the number needed to treat. BMJ. 1998.', pubmed: 'Confidence intervals for the number needed to treat' },
        ],
        faqs: [
            { q: 'When does the odds ratio approximate the relative risk?', a: 'When the outcome is rare (roughly under 10%) in both groups.' },
            { q: 'What does an NNT of 10 mean?', a: 'Ten people need the treatment for one extra person to benefit, compared with control, over the study period.' },
        ],
        related: ['sensitivity-specificity-calculator', 'vital-statistics-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'cohens-kappa-calculator',
        title: "Cohen's kappa calculator (inter-observer agreement)",
        category: 'biostat',
        summary: "Cohen's kappa for two observers rating a yes/no finding: observed and chance agreement with the Landis and Koch strength of agreement.",
        keywords: ["Cohen's kappa calculator", 'kappa statistic', 'inter-observer agreement', 'inter-rater reliability', 'observer variation'],
        inputs: kappaInputs,
        defaults: { a: '20', b: '5', c: '10', d: '15' },
        compute: (v) => withNumbers(kappaInputs, v, ['a', 'b', 'c', 'd'], ({ a, b, c, d }) => {
            if (a + b + c + d === 0) return { error: 'Enter the counts of the 2×2 table.' };
            const k = F.cohensKappa(a, b, c, d);
            if (k.chance >= 1) return { error: 'Kappa is undefined when both observers put every case in the same category.' };
            const strength = F.kappaStrength(k.kappa);
            return {
                primary: { label: "Cohen's kappa", value: fmt(k.kappa, 3) },
                items: [
                    { label: 'Strength of agreement (Landis and Koch)', value: strength },
                    { label: 'Observed agreement (pₒ)', value: pct(k.observed) },
                    { label: 'Agreement expected by chance (pₑ)', value: pct(k.chance) },
                    { label: 'Cases rated (n)', value: fmt(k.n, 0) },
                ],
                steps: [`pₒ = (${a} + ${d}) ÷ ${k.n} = ${fmt(k.observed, 3)}`,
                        `pₑ = [(${a + b} × ${a + c}) + (${c + d} × ${b + d})] ÷ ${k.n}² = ${fmt(k.chance, 3)}`,
                        `κ = (${fmt(k.observed, 3)} − ${fmt(k.chance, 3)}) ÷ (1 − ${fmt(k.chance, 3)}) = ${fmt(k.kappa, 3)}`],
            };
        }),
        formula: ['Observed agreement pₒ = (a + d) ÷ n',
                  'Chance agreement pₑ = [(a + b)(a + c) + (c + d)(b + d)] ÷ n²',
                  'κ = (pₒ − pₑ) ÷ (1 − pₑ)'],
        interpretation: ['Landis and Koch: below 0 poor, 0–0.20 slight, 0.21–0.40 fair, 0.41–0.60 moderate, 0.61–0.80 substantial, 0.81–1.00 almost perfect agreement.',
            'Kappa is the agreement beyond what chance alone would give: 0 means chance-level agreement, 1 perfect agreement.'],
        limitations: ['Kappa depends on how common the finding is: with very common or very rare findings it can be low despite high raw agreement.',
            'For more than two categories or ordered grades, a weighted kappa is used.', EDU],
        references: [
            { text: 'Cohen J. A coefficient of agreement for nominal scales. Educ Psychol Meas. 1960.' },
            { text: 'Landis JR, Koch GG. The measurement of observer agreement for categorical data. Biometrics. 1977.', pubmed: 'The measurement of observer agreement for categorical data' },
        ],
        faqs: [
            { q: 'Why not just report the percentage agreement?', a: 'Two observers who guessed at random would still agree some of the time; kappa reports only the agreement beyond chance.' },
            { q: 'What does a negative kappa mean?', a: 'The observers agree less often than chance would predict, which usually points to a systematic difference between them.' },
        ],
        related: ['sensitivity-specificity-calculator', 'post-test-probability-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'mean-median-mode-sd-calculator',
        title: 'Mean, median, mode, SD and confidence interval calculator',
        category: 'biostat',
        summary: 'Descriptive statistics of a list of numbers: mean, median, mode, range, standard deviation, standard error and 95% CI.',
        keywords: ['mean median mode calculator', 'standard deviation calculator', 'standard error', 'confidence interval calculator'],
        inputs: [{ kind: 'numbers', id: 'values', label: 'Values', help: 'Separate numbers with commas, spaces or new lines.' }],
        defaults: { values: '2, 4, 4, 4, 5, 5, 7, 9' },
        compute: (v) => {
            const values = str(v, 'values').split(/[\s,;]+/).filter(Boolean).map(Number);
            if (values.some((x) => !Number.isFinite(x))) return { error: 'Only numbers, separated by commas or spaces.' };
            if (values.length < 2) return { error: 'Enter at least two values.' };
            if (values.length > 5000) return { error: 'Up to 5,000 values.' };
            const d = F.describe(values);
            return {
                primary: { label: 'Mean', value: fmt(d.mean, 3) },
                items: [
                    { label: 'Number of values (n)', value: fmt(d.n, 0) },
                    { label: 'Median', value: fmt(d.median, 3) },
                    { label: 'Mode', value: d.mode.length ? d.mode.map((x) => fmt(x, 3)).join(', ') : 'none (no value repeats)' },
                    { label: 'Range', value: `${fmt(d.min, 3)} to ${fmt(d.max, 3)} (${fmt(d.range, 3)})` },
                    { label: 'Standard deviation (sample, n − 1)', value: fmt(d.sd, 3) },
                    { label: 'Variance', value: fmt(d.variance, 3) },
                    { label: 'Standard error of the mean', value: fmt(d.se, 3) },
                    { label: '95% confidence interval of the mean', value: `${fmt(d.ci[0], 3)} to ${fmt(d.ci[1], 3)} (t = ${d.t})` },
                ],
            };
        },
        formula: ['Mean = Σx ÷ n · SD = √(Σ(x − mean)² ÷ (n − 1)) · SE = SD ÷ √n', '95% CI = mean ± t(0.05, n − 1) × SE'],
        interpretation: ['SD describes the spread of the data; SE describes the precision of the mean.', 'In a normal distribution about 68% of values lie within 1 SD, 95% within 1.96 SD and 99.7% within 3 SD.'],
        limitations: ['The t-based interval assumes a roughly normal sampling distribution of the mean.', EDU],
        references: [
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapter on health information and basic medical statistics). Jabalpur: Banarsidas Bhanot.' },
            { text: 'Altman DG, Bland JM. Standard deviations and standard errors. BMJ. 2005.', pubmed: 'Standard deviations and standard errors Altman Bland' },
        ],
        faqs: [
            { q: 'Why divide by n − 1?', a: 'A sample\'s values sit closer to their own mean than to the population mean; dividing by n − 1 (Bessel\'s correction) removes that bias in the variance.' },
            { q: 'SD or SE?', a: 'Use SD to describe how spread out the observations are and SE to describe how precisely the mean is estimated.' },
        ],
        related: ['sample-size-calculator', 'sensitivity-specificity-calculator'],
    },
    {
        slug: 'sample-size-calculator',
        title: 'Sample size calculator for a prevalence or a mean',
        category: 'biostat',
        summary: 'Sample size to estimate a proportion (prevalence) or a mean with a chosen precision and confidence level.',
        keywords: ['sample size calculator', 'sample size formula', '4pq/L2', 'prevalence study sample size'],
        inputs: ssInputs,
        defaults: { mode: 'proportion', confidence: '95', p: '50', sd: '', d: '5', population: '' },
        compute: (v) => {
            const conf = Number(str(v, 'confidence')) || 95;
            if (str(v, 'mode') === 'mean') {
                return withNumbers(ssInputs, v, ['sd', 'd'], ({ sd, d }) => {
                    if (sd === undefined) return { error: 'Enter the expected standard deviation.' };
                    const n = F.sampleSizeMean(sd, d, conf);
                    return { primary: { label: 'Sample size', value: fmt(n, 0) },
                             steps: [`n = ${F.zFor(conf)}² × ${fmt(sd, 2)}² ÷ ${fmt(d, 2)}² → ${n}`] };
                });
            }
            return withNumbers(ssInputs, v, ['p', 'd', 'population'], ({ p, d, population }) => {
                if (p === undefined) return { error: 'Enter the expected proportion (50% if unknown).' };
                const r = F.sampleSizeProportion(p / 100, d / 100, conf, population);
                const items = population ? [{ label: 'Before the finite population correction', value: fmt(r.n0, 0) }] : [];
                return { primary: { label: 'Sample size', value: fmt(r.n, 0) }, items,
                         steps: [`n₀ = ${F.zFor(conf)}² × ${fmt(p / 100, 3)} × ${fmt(1 - p / 100, 3)} ÷ ${fmt(d / 100, 3)}² → ${r.n0}`],
                         notes: ['Add an allowance for non-response (for example 10%).'] };
            });
        },
        formula: ['Proportion: n = z² × p × (1 − p) ÷ d²  (with 95% confidence and z ≈ 2 this is the textbook 4pq/L²)', 'Mean: n = z² × σ² ÷ d²', 'Finite population: n = n₀ ÷ (1 + (n₀ − 1) ÷ N)'],
        interpretation: ['p = 50% gives the largest (safest) sample when the prevalence is unknown.'],
        limitations: ['For simple random samples; cluster designs need a design effect, and comparisons between groups need a power calculation.', EDU],
        references: [
            { text: 'Lwanga SK, Lemeshow S. Sample size determination in health studies: a practical manual. Geneva: World Health Organization; 1991.' },
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapter on health information and basic medical statistics). Jabalpur: Banarsidas Bhanot.' },
        ],
        faqs: [
            { q: 'What is the 4pq/L² formula?', a: 'The same formula with z rounded to 2 for 95% confidence: n = 4 × p × q ÷ L², where q = 1 − p and L is the allowable error.' },
            { q: 'Why use 50% when the prevalence is unknown?', a: 'p × (1 − p) is largest at 0.5, so the sample is big enough whatever the true prevalence.' },
        ],
        related: ['mean-median-mode-sd-calculator', 'vital-statistics-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'vital-statistics-calculator',
        title: 'Vital statistics and epidemiological rates calculator (IMR, MMR, CFR)',
        category: 'biostat',
        summary: 'Crude birth and death rates, IMR, NMR, maternal mortality ratio, fertility rate, case fatality, incidence and prevalence.',
        keywords: ['IMR calculation', 'maternal mortality ratio', 'case fatality rate', 'crude birth rate', 'PSM formulas'],
        inputs: rateInputs,
        defaults: { type: 'imr', num: '30', den: '1000' },
        compute: (v) => withNumbers(rateInputs, v, ['num', 'den'], ({ num, den }) => {
            const r = RATES[str(v, 'type')] ?? RATES.imr;
            const value = F.rate(num, den, r.per);
            return {
                primary: { label: r.label, value: fmt(value, 2), unit: r.unit },
                steps: [`${r.label} = ${r.numerator} ÷ ${r.denominator} × ${r.per.toLocaleString('en-IN')}`, `= ${fmt(num, 0)} ÷ ${fmt(den, 0)} × ${r.per.toLocaleString('en-IN')} = ${fmt(value, 2)}`],
            };
        }),
        formula: Object.values(RATES).map((r) => `${r.label} = ${r.numerator} ÷ ${r.denominator} × ${r.per.toLocaleString('en-IN')}`),
        interpretation: ['India reports the maternal mortality ratio per 100,000 live births and the infant mortality rate per 1,000 live births (Sample Registration System).'],
        limitations: ['Numerator and denominator must come from the same population and period.', EDU],
        references: [
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapters on epidemiology and demography). Jabalpur: Banarsidas Bhanot.' },
            { text: 'Office of the Registrar General & Census Commissioner, India. Sample Registration System (SRS) bulletins.', url: 'https://censusindia.gov.in' },
        ],
        faqs: [
            { q: 'Is MMR a rate or a ratio?', a: 'The maternal mortality ratio uses live births as the denominator (per 100,000 live births); the maternal mortality rate uses women of reproductive age.' },
            { q: 'Which deaths count in the neonatal mortality rate?', a: 'Deaths in the first 28 completed days of life, per 1,000 live births.' },
        ],
        related: ['relative-risk-odds-ratio-calculator', 'sample-size-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'lights-criteria-calculator',
        title: "Light's criteria calculator (pleural effusion: exudate or transudate)",
        category: 'labs',
        summary: "Light's criteria for a pleural effusion: pleural-to-serum protein and LDH ratios and pleural LDH against the upper limit of normal.",
        keywords: ["Light's criteria calculator", 'exudate vs transudate', 'pleural effusion', 'pleural fluid LDH', 'pleural protein ratio'],
        inputs: lightsInputs,
        defaults: { pProtein: '4.0', sProtein: '6.5', pLdh: '300', sLdh: '400', uln: '250' },
        compute: (v) => withNumbers(lightsInputs, v, ['pProtein', 'sProtein', 'pLdh', 'sLdh', 'uln'], ({ pProtein, sProtein, pLdh, sLdh, uln }) => {
            const l = F.lightsCriteria(pProtein, sProtein, pLdh, sLdh, uln);
            return {
                primary: { label: 'Result', value: l.exudate ? 'Exudate' : 'Transudate' },
                items: [
                    { label: 'Pleural / serum protein', value: fmt(l.proteinRatio, 2) },
                    { label: 'Pleural / serum LDH', value: fmt(l.ldhRatio, 2) },
                    { label: 'Pleural LDH / upper limit of normal', value: fmt(l.ldhOfUpperLimit, 2) },
                ],
                interpretation: l.exudate
                    ? { level: 'info', text: `Exudate: ${l.met.join('; ')}.` }
                    : { level: 'info', text: 'No criterion met: a transudate (as in heart failure, cirrhosis or nephrotic syndrome).' },
            };
        }),
        formula: ['Exudate if any one: pleural/serum protein > 0.5; pleural/serum LDH > 0.6; pleural LDH > ⅔ of the upper limit of normal serum LDH'],
        interpretation: ['Exudates come from local disease of the pleura or lung (infection, malignancy, tuberculosis, pulmonary embolism); transudates from systemic imbalance (heart failure, cirrhosis, nephrotic syndrome).',
            "Light's criteria are very sensitive for exudates, so some transudates (especially after diuretics) are labelled exudates."],
        limitations: ['After diuretics a transudate can meet the criteria; a serum–pleural albumin gradient above 1.2 g/dL then favours a transudate.',
            'Use protein and LDH measured at about the same time.', EDU],
        references: [
            { text: 'Light RW, MacGregor MI, Luchsinger PC, Ball WC Jr. Pleural effusions: the diagnostic separation of transudates and exudates. Ann Intern Med. 1972.', pubmed: 'Pleural effusions: the diagnostic separation of transudates and exudates' },
        ],
        faqs: [
            { q: 'Why does one criterion make it an exudate?', a: 'The rule was built to miss as few exudates as possible: meeting any one of the three classifies the fluid as an exudate.' },
            { q: 'What if the patient is on diuretics?', a: 'Diuresis concentrates pleural protein and LDH, so a cardiac transudate may meet the criteria; the albumin gradient helps then.' },
        ],
        related: ['saag-calculator', 'serum-osmolality-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'saag-calculator',
        title: 'SAAG calculator (serum–ascites albumin gradient)',
        category: 'labs',
        summary: 'Serum–ascites albumin gradient from serum and ascitic fluid albumin, separating portal-hypertensive from other causes of ascites.',
        keywords: ['SAAG calculator', 'serum ascites albumin gradient', 'ascites causes', 'portal hypertension ascites', 'high SAAG low SAAG'],
        inputs: saagInputs,
        defaults: { serum: '3.0', ascites: '1.2' },
        compute: (v) => withNumbers(saagInputs, v, ['serum', 'ascites'], ({ serum, ascites }) => {
            const g = F.saag(serum, ascites);
            return {
                primary: { label: 'SAAG', value: fmt(g, 1), unit: 'g/dL' },
                steps: [`${fmt(serum, 1)} − ${fmt(ascites, 1)} = ${fmt(g, 1)} g/dL`],
                interpretation: g >= 1.1
                    ? { level: 'info', text: '1.1 g/dL or more: portal hypertension (cirrhosis, heart failure, Budd–Chiari, massive hepatic metastases).' }
                    : { level: 'info', text: 'Below 1.1 g/dL: ascites not due to portal hypertension (peritoneal carcinomatosis, tuberculosis, pancreatic ascites, nephrotic syndrome).' },
            };
        }),
        formula: ['SAAG = serum albumin − ascitic fluid albumin (g/dL, same day)'],
        interpretation: ['SAAG 1.1 g/dL or more indicates portal hypertension with about 97% accuracy (Runyon et al.).',
            'With a high SAAG, an ascitic total protein of 2.5 g/dL or more points to a cardiac cause rather than cirrhosis.'],
        limitations: ['Serum and ascitic albumin should be measured at about the same time; a gradient alone does not exclude a second cause.', EDU],
        references: [
            { text: 'Runyon BA, Montano AA, Akriviadis EA, et al. The serum-ascites albumin gradient is superior to the exudate-transudate concept in the differential diagnosis of ascites. Ann Intern Med. 1992.', pubmed: 'The serum-ascites albumin gradient is superior to the exudate-transudate concept' },
        ],
        faqs: [
            { q: 'Why did SAAG replace the exudate–transudate concept for ascites?', a: 'Ascitic protein misclassified many cases; the albumin gradient reflects portal pressure directly and sorts causes more accurately.' },
        ],
        related: ['lights-criteria-calculator', 'child-pugh-calculator', 'meld-score-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'mentzer-index-calculator',
        title: 'Mentzer index calculator (thalassaemia trait vs iron deficiency)',
        category: 'labs',
        summary: 'Mentzer index (MCV ÷ red cell count) to help tell beta-thalassaemia trait from iron deficiency in microcytic anaemia.',
        keywords: ['Mentzer index', 'thalassemia trait vs iron deficiency', 'microcytic anemia', 'MCV RBC ratio'],
        inputs: mentzerInputs,
        defaults: { mcv: '65', rbc: '5.6' },
        compute: (v) => withNumbers(mentzerInputs, v, ['mcv', 'rbc'], ({ mcv, rbc }) => {
            const m = F.mentzerIndex(mcv, rbc);
            return {
                primary: { label: 'Mentzer index', value: fmt(m, 1) },
                steps: [`${fmt(mcv, 1)} ÷ ${fmt(rbc, 2)} = ${fmt(m, 1)}`],
                interpretation: m < 13
                    ? { level: 'info', text: 'Below 13: favours thalassaemia trait.' }
                    : m > 13 ? { level: 'info', text: 'Above 13: favours iron deficiency anaemia.' }
                    : { level: 'info', text: 'Exactly 13: indeterminate.' },
                notes: mcv >= 80 ? ['The index is used for microcytosis (MCV below 80 fL).'] : [],
            };
        }),
        formula: ['Mentzer index = MCV (fL) ÷ RBC count (millions/µL)'],
        interpretation: ['Thalassaemia trait keeps the red cell count high while cells are small (index below 13); iron deficiency lowers both (index above 13).',
            'Confirm with iron studies and haemoglobin electrophoresis or HPLC (HbA₂ raised in beta-thalassaemia trait).'],
        limitations: ['A screening aid only: coexisting iron deficiency and thalassaemia trait are common in India and can mislead the index.', EDU],
        references: [
            { text: 'Mentzer WC Jr. Differentiation of iron deficiency from thalassaemia trait. Lancet. 1973.', pubmed: 'Mentzer Differentiation of iron deficiency from thalassaemia trait' },
        ],
        faqs: [
            { q: 'Can the Mentzer index diagnose thalassaemia?', a: 'No. It only suggests which test to do next; HbA₂ estimation by HPLC or electrophoresis confirms beta-thalassaemia trait.' },
        ],
        related: ['transferrin-saturation-calculator', 'reticulocyte-production-index-calculator'],
        practice: { label: 'Practise paediatrics PYQs', href: '/questions?exam=cms&subject=paediatrics' },
    },
    {
        slug: 'ldl-cholesterol-friedewald-calculator',
        title: 'LDL cholesterol calculator (Friedewald equation)',
        category: 'labs',
        summary: 'LDL cholesterol from total cholesterol, HDL and triglycerides by the Friedewald equation, in mg/dL or mmol/L.',
        keywords: ['Friedewald equation', 'LDL calculator', 'calculated LDL cholesterol', 'lipid profile calculation'],
        inputs: ldlInputs,
        defaults: { unit: 'mgdl', tc: '200', hdl: '50', tg: '150' },
        compute: (v) => withNumbers(ldlInputs, v, ['tc', 'hdl', 'tg'], ({ tc, hdl, tg }) => {
            const unit = str(v, 'unit') === 'mmol' ? 'mmol' : 'mgdl';
            const label = unit === 'mmol' ? 'mmol/L' : 'mg/dL';
            const ldl = F.friedewaldLdl(tc, hdl, tg, unit);
            const tooHigh = unit === 'mmol' ? tg >= 4.5 : tg >= 400;
            if (hdl >= tc) return { error: 'HDL cannot be higher than total cholesterol.' };
            return {
                primary: { label: 'LDL cholesterol (calculated)', value: tooHigh ? 'Not valid' : fmt(ldl, unit === 'mmol' ? 2 : 0), unit: tooHigh ? undefined : label },
                items: [{ label: 'Non-HDL cholesterol', value: `${fmt(tc - hdl, unit === 'mmol' ? 2 : 0)} ${label}` }],
                steps: [`${fmt(tc, 1)} − ${fmt(hdl, 1)} − ${fmt(tg, 1)} ÷ ${unit === 'mmol' ? '2.2' : '5'} = ${fmt(ldl, 2)} ${label}`],
                notes: tooHigh ? [`With triglycerides of ${unit === 'mmol' ? '4.5 mmol/L' : '400 mg/dL'} or more the Friedewald equation is not valid: measure LDL directly.`] : [],
            };
        }),
        formula: ['LDL = total cholesterol − HDL − triglycerides ÷ 5 (mg/dL)', 'LDL = total cholesterol − HDL − triglycerides ÷ 2.2 (mmol/L)'],
        interpretation: ['Triglycerides ÷ 5 estimates VLDL cholesterol in mg/dL; the equation assumes a fasting sample.',
            'Non-HDL cholesterol (total − HDL) needs no fasting and no equation.'],
        limitations: ['Not valid with triglycerides of 400 mg/dL (4.5 mmol/L) or more, and it underestimates LDL when LDL is low or triglycerides high; newer equations (Martin–Hopkins, Sampson/NIH) are more accurate there.', EDU],
        references: [
            { text: 'Friedewald WT, Levy RI, Fredrickson DS. Estimation of the concentration of low-density lipoprotein cholesterol in plasma, without use of the preparative ultracentrifuge. Clin Chem. 1972.', pubmed: 'Estimation of the concentration of low-density lipoprotein cholesterol in plasma, without use of the preparative ultracentrifuge' },
            { text: 'Sampson M, Ling C, Sun Q, et al. A new equation for calculation of low-density lipoprotein cholesterol in patients with normolipidemia and/or hypertriglyceridemia. JAMA Cardiol. 2020.', pubmed: 'A New Equation for Calculation of Low-Density Lipoprotein Cholesterol in Patients With Normolipidemia and/or Hypertriglyceridemia' },
        ],
        faqs: [
            { q: 'Why divide triglycerides by 5?', a: 'In fasting plasma most triglyceride is carried in VLDL, whose triglyceride-to-cholesterol ratio is about 5:1 in mg/dL (2.2:1 in mmol/L).' },
        ],
        related: ['medical-unit-converter', 'bmi-calculator'],
    },
    {
        slug: 'transferrin-saturation-calculator',
        title: 'Transferrin saturation calculator (iron ÷ TIBC)',
        category: 'labs',
        summary: 'Transferrin saturation from serum iron and total iron-binding capacity, used with ferritin for iron deficiency and iron overload.',
        keywords: ['transferrin saturation calculator', 'TSAT', 'iron TIBC ratio', 'iron studies', 'iron deficiency anemia'],
        inputs: tsatInputs,
        defaults: { iron: '60', tibc: '400' },
        compute: (v) => withNumbers(tsatInputs, v, ['iron', 'tibc'], ({ iron, tibc }) => {
            if (iron > tibc) return { error: 'Serum iron cannot exceed the TIBC: check the values and units.' };
            const t = F.transferrinSaturation(iron, tibc);
            return {
                primary: { label: 'Transferrin saturation', value: fmt(t, 1), unit: '%' },
                steps: [`${fmt(iron, 1)} ÷ ${fmt(tibc, 1)} × 100 = ${fmt(t, 1)}%`],
                interpretation: t < 16 ? { level: 'caution', text: 'Low: supports iron deficiency (read with ferritin).' }
                    : t > 45 ? { level: 'caution', text: 'Above 45%: iron overload, such as haemochromatosis, needs to be considered (ACG 2019).' }
                    : { level: 'normal', text: 'Within the usual range of about 16–45%.' },
            };
        }),
        formula: ['Transferrin saturation (%) = serum iron ÷ TIBC × 100'],
        interpretation: ['Low saturation (commonly below 16–20%) with low ferritin indicates iron deficiency; in inflammation ferritin may be normal or high.',
            'Saturation above 45% is the usual threshold for further evaluation of hereditary haemochromatosis.'],
        limitations: ['Serum iron varies through the day and after meals and iron tablets; repeat abnormal results fasting.', EDU],
        references: [
            { text: 'Camaschella C. Iron-deficiency anemia. N Engl J Med. 2015.', pubmed: 'Camaschella Iron-deficiency anemia N Engl J Med 2015' },
            { text: 'Kowdley KV, Brown KE, Ahn J, Sundaram V. ACG clinical guideline: hereditary hemochromatosis. Am J Gastroenterol. 2019.', pubmed: 'ACG Clinical Guideline: Hereditary Hemochromatosis' },
        ],
        faqs: [
            { q: 'Why is TIBC high in iron deficiency?', a: 'The liver makes more transferrin when iron stores are low, so binding capacity rises while saturation falls.' },
        ],
        related: ['mentzer-index-calculator', 'reticulocyte-production-index-calculator'],
    },
    {
        slug: 'ankle-brachial-index-calculator',
        title: 'Ankle–brachial index (ABI) calculator',
        category: 'cardio',
        summary: 'Ankle–brachial index from the ankle and arm systolic pressures, with the 2016 AHA/ACC categories for peripheral artery disease.',
        keywords: ['ankle brachial index calculator', 'ABI', 'peripheral artery disease', 'PAD screening'],
        inputs: abiInputs,
        defaults: { ankle: '100', brachial: '130' },
        compute: (v) => withNumbers(abiInputs, v, ['ankle', 'brachial'], ({ ankle, brachial }) => {
            const abi = F.ankleBrachialIndex(ankle, brachial);
            const c = F.abiCategory(abi);
            const text = {
                abnormal: '0.90 or less: abnormal, consistent with peripheral artery disease.',
                borderline: '0.91–0.99: borderline.',
                normal: '1.00–1.40: normal.',
                'non-compressible': 'Above 1.40: non-compressible (calcified) arteries; the index is not reliable (consider the toe–brachial index).',
            }[c];
            return {
                primary: { label: 'ABI', value: fmt(abi, 2) },
                steps: [`${fmt(ankle, 0)} ÷ ${fmt(brachial, 0)} = ${fmt(abi, 2)}`],
                interpretation: { level: c === 'normal' ? 'normal' : 'caution', text },
            };
        }),
        formula: ['ABI = higher ankle systolic pressure of the leg (dorsalis pedis or posterior tibial) ÷ higher brachial systolic pressure'],
        interpretation: ['Each leg has its own ABI; the lower of the two describes the patient.',
            'Categories (2016 AHA/ACC): 0.90 or less abnormal, 0.91–0.99 borderline, 1.00–1.40 normal, above 1.40 non-compressible.'],
        limitations: ['Calcified vessels (diabetes, chronic kidney disease) falsely raise the index.', EDU],
        references: [
            { text: 'Gerhard-Herman MD, Gornik HL, Barrett C, et al. 2016 AHA/ACC guideline on the management of patients with lower extremity peripheral artery disease. Circulation. 2017.', pubmed: '2016 AHA/ACC Guideline on the Management of Patients With Lower Extremity Peripheral Artery Disease' },
            { text: 'Aboyans V, Criqui MH, Abraham P, et al. Measurement and interpretation of the ankle-brachial index: a scientific statement from the American Heart Association. Circulation. 2012.', pubmed: 'Measurement and interpretation of the ankle-brachial index: a scientific statement from the American Heart Association' },
        ],
        faqs: [
            { q: 'Why use the higher arm pressure?', a: 'A subclavian stenosis can lower one arm; the higher brachial pressure is the better estimate of central systolic pressure.' },
        ],
        related: ['mean-arterial-pressure-calculator', 'shock-index-calculator'],
    },
    {
        slug: 'shock-index-calculator',
        title: 'Shock index calculator (heart rate ÷ systolic BP)',
        category: 'cardio',
        summary: 'Shock index from heart rate and systolic blood pressure, a quick bedside marker of haemodynamic compromise.',
        keywords: ['shock index calculator', 'shock index formula', 'HR SBP ratio', 'hemorrhagic shock'],
        inputs: shockInputs,
        defaults: { hr: '120', sbp: '100' },
        compute: (v) => withNumbers(shockInputs, v, ['hr', 'sbp'], ({ hr, sbp }) => {
            const si = F.shockIndex(hr, sbp);
            return {
                primary: { label: 'Shock index', value: fmt(si, 2) },
                steps: [`${fmt(hr, 0)} ÷ ${fmt(sbp, 0)} = ${fmt(si, 2)}`],
                interpretation: si >= 1 ? { level: 'caution', text: '1.0 or more: commonly read as a warning sign of significant blood loss or shock.' }
                    : si > 0.7 ? { level: 'info', text: 'Above the usual 0.5–0.7 range.' }
                    : { level: 'normal', text: 'Within the usual range of about 0.5–0.7.' },
            };
        }),
        formula: ['Shock index = heart rate ÷ systolic blood pressure'],
        interpretation: ['A healthy adult has a shock index of about 0.5–0.7; values of 1.0 or more are associated with higher transfusion needs and mortality in trauma and bleeding.'],
        limitations: ['Beta-blockers, pacemakers, pain and anxiety change the heart rate independently of blood volume.', EDU],
        references: [
            { text: 'Allgöwer M, Burri C. "Schockindex". Dtsch Med Wochenschr. 1967.', pubmed: 'Allgöwer Burri Schockindex 1967' },
            { text: 'Koch E, Lovett S, Nghiem T, et al. Shock index in the emergency department: utility and limitations. Open Access Emerg Med. 2019.', pubmed: 'Shock index in the emergency department: utility and limitations' },
        ],
        faqs: [{ q: 'Why does a rising shock index matter if the BP is normal?', a: 'Tachycardia appears before hypotension in blood loss, so the ratio can rise while systolic pressure is still preserved.' }],
        related: ['mean-arterial-pressure-calculator', 'qsofa-calculator', 'news2-calculator'],
    },
    {
        slug: 'heart-score-calculator',
        title: 'HEART score calculator for chest pain',
        category: 'cardio',
        summary: 'HEART score (History, ECG, Age, Risk factors, Troponin) for emergency chest pain, with the low, moderate and high risk bands.',
        keywords: ['HEART score calculator', 'chest pain risk score', 'MACE risk', 'acute coronary syndrome'],
        inputs: heartInputs,
        defaults: { history: '1', ecg: '0', age: '1', risk: '1', troponin: '0' },
        compute: (v) => {
            const total = scorePoints(heartInputs, v);
            const band: CalcResult['interpretation'] = total <= 3 ? { level: 'normal', text: '0–3: low risk of a major adverse cardiac event.' }
                : total <= 6 ? { level: 'caution', text: '4–6: moderate risk.' }
                : { level: 'high', text: '7–10: high risk.' };
            return { primary: { label: 'HEART score', value: fmt(total, 0), unit: 'of 10' }, interpretation: band };
        },
        formula: ['HEART = History + ECG + Age + Risk factors + Troponin, 0–2 points each (0–10)'],
        interpretation: ['Bands: 0–3 low, 4–6 moderate, 7–10 high risk of a major adverse cardiac event within 6 weeks (Backus et al.).'],
        limitations: ['For undifferentiated chest pain in the emergency department; not for patients with ST elevation or obvious acute coronary syndrome.', EDU],
        references: [
            { text: 'Six AJ, Backus BE, Kelder JC. Chest pain in the emergency room: value of the HEART score. Neth Heart J. 2008.', pubmed: 'Chest pain in the emergency room: value of the HEART score' },
            { text: 'Backus BE, Six AJ, Kelder JC, et al. A prospective validation of the HEART score for chest pain patients at the emergency department. Int J Cardiol. 2013.', pubmed: 'A prospective validation of the HEART score for chest pain patients at the emergency department' },
        ],
        faqs: [{ q: 'What counts as a risk factor?', a: 'Hypercholesterolaemia, hypertension, diabetes, smoking (current or recent), a family history of premature coronary disease, and obesity.' }],
        related: ['ecg-heart-rate-calculator', 'qtc-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'news2-calculator',
        title: 'NEWS2 calculator (National Early Warning Score 2)',
        category: 'scores',
        summary: 'NEWS2 from respiration rate, SpO₂ (scale 1 or 2), oxygen, blood pressure, pulse, consciousness and temperature, with the RCP risk bands.',
        keywords: ['NEWS2 calculator', 'national early warning score', 'NEWS score', 'deteriorating patient', 'early warning score'],
        inputs: news2Inputs,
        defaults: { rr: '22', spo2: '95', oxygen: false, scale2: false, sbp: '105', pulse: '95', consciousness: 'alert', temp: '38.5' },
        compute: (v) => withNumbers(news2Inputs, v, ['rr', 'spo2', 'sbp', 'pulse', 'temp'], ({ rr, spo2, sbp, pulse, temp }) => {
            const n = F.news2({ rr, spo2, onOxygen: flag(v, 'oxygen'), scale2: flag(v, 'scale2'), sbp, pulse,
                alert: str(v, 'consciousness') !== 'cvpu', temp });
            const text = { high: '7 or more: high clinical risk.', medium: '5–6: medium clinical risk.',
                'low-medium': 'A single parameter scoring 3: low–medium clinical risk.', low: '0–4: low clinical risk.' }[n.risk];
            return {
                primary: { label: 'NEWS2', value: fmt(n.total, 0) },
                table: { head: ['Parameter', 'Points'], rows: [
                    ['Respiration rate', String(n.points.rr)], ['SpO₂', String(n.points.spo2)], ['Air or oxygen', String(n.points.air)],
                    ['Systolic BP', String(n.points.sbp)], ['Pulse', String(n.points.pulse)],
                    ['Consciousness', String(n.points.consciousness)], ['Temperature', String(n.points.temp)]] },
                interpretation: { level: n.risk === 'high' ? 'high' : n.risk === 'low' ? 'normal' : 'caution', text },
            };
        }),
        formula: ['NEWS2 = sum of the points for respiration rate, SpO₂, air or oxygen, systolic BP, pulse, consciousness and temperature (RCP chart)'],
        interpretation: ['Risk bands (RCP 2017): 0–4 low; a 3 in any single parameter low–medium; 5–6 medium; 7 or more high.',
            'SpO₂ scale 2 is used only for patients with a prescribed target of 88–92%, such as hypercapnic respiratory failure.'],
        limitations: ['NEWS2 is for adults (16 years and over); it is not validated in pregnancy or children.', EDU],
        references: [
            { text: 'Royal College of Physicians. National Early Warning Score (NEWS) 2: standardising the assessment of acute-illness severity in the NHS. Updated report of a working party. London: RCP; 2017.' },
        ],
        faqs: [
            { q: 'What is new in NEWS2 compared with NEWS?', a: 'A second SpO₂ scale for patients with hypercapnic respiratory failure, and new confusion added to the consciousness assessment (ACVPU).' },
        ],
        related: ['qsofa-calculator', 'shock-index-calculator', 'glasgow-coma-scale-calculator'],
    },
    {
        slug: 'ranson-criteria-calculator',
        title: "Ranson's criteria calculator for acute pancreatitis",
        category: 'scores',
        summary: "Ranson's criteria for acute pancreatitis: five on admission and six within 48 hours, predicting severe disease at 3 or more.",
        keywords: ["Ranson's criteria calculator", 'Ranson score pancreatitis', 'acute pancreatitis severity', 'pancreatitis prognosis'],
        inputs: ransonInputs,
        defaults: {},
        compute: (v) => {
            const total = scorePoints(ransonInputs, v);
            return {
                primary: { label: "Ranson's criteria met", value: fmt(total, 0), unit: 'of 11' },
                interpretation: total >= 3 ? { level: 'high', text: '3 or more: severe acute pancreatitis predicted.' }
                    : { level: 'normal', text: '0–2: mild acute pancreatitis predicted.' },
                notes: ['The full score needs the 48-hour values; the original criteria are for non-gallstone pancreatitis.'],
            };
        },
        formula: ["Ranson's score = number of the 11 criteria met (5 on admission + 6 within 48 hours)"],
        interpretation: ['3 or more criteria predict severe pancreatitis; mortality rises steeply with the number met.'],
        limitations: ['Needs 48 hours; the revised Atlanta classification and BISAP are used in practice. Gallstone pancreatitis has modified cut-offs (Ranson 1982).', EDU],
        references: [
            { text: 'Ranson JH, Rifkind KM, Roses DF, et al. Prognostic signs and the role of operative management in acute pancreatitis. Surg Gynecol Obstet. 1974.', pubmed: 'Prognostic signs and the role of operative management in acute pancreatitis' },
            { text: 'Banks PA, Bollen TL, Dervenis C, et al. Classification of acute pancreatitis—2012: revision of the Atlanta classification and definitions by international consensus. Gut. 2013.', pubmed: 'Classification of acute pancreatitis 2012 revision of the Atlanta classification' },
        ],
        faqs: [{ q: 'Why is Ranson still asked in exams?', a: 'It is the classic prognostic score with a memorable admission / 48-hour split, even though BISAP and the revised Atlanta criteria are used more today.' }],
        related: ['bisap-score-calculator', 'glasgow-blatchford-score-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'bisap-score-calculator',
        title: 'BISAP score calculator for acute pancreatitis',
        category: 'scores',
        summary: 'Bedside Index for Severity in Acute Pancreatitis: BUN, mental status, SIRS, age and pleural effusion in the first 24 hours.',
        keywords: ['BISAP score calculator', 'bedside index for severity in acute pancreatitis', 'pancreatitis mortality score'],
        inputs: bisapInputs,
        defaults: {},
        compute: (v) => {
            const total = scorePoints(bisapInputs, v);
            return {
                primary: { label: 'BISAP', value: fmt(total, 0), unit: 'of 5' },
                interpretation: total >= 3 ? { level: 'high', text: '3 or more: higher risk of in-hospital mortality and organ failure.' }
                    : { level: 'normal', text: '0–2: lower risk.' },
            };
        },
        formula: ['BISAP = 1 point each for BUN > 25 mg/dL, impaired mental status, SIRS, age > 60 years and pleural effusion'],
        interpretation: ['Calculated within the first 24 hours; mortality rises with each point, and a score of 3 or more marks a higher-risk group (Wu et al.).'],
        limitations: ['A prognostic score, not a diagnosis of severity; organ failure defines severe pancreatitis (revised Atlanta).', EDU],
        references: [
            { text: 'Wu BU, Johannes RS, Sun X, et al. The early prediction of mortality in acute pancreatitis: a large population-based study. Gut. 2008.', pubmed: 'The early prediction of mortality in acute pancreatitis: a large population-based study' },
            { text: 'Singh VK, Wu BU, Bollen TL, et al. A prospective evaluation of the bedside index for severity in acute pancreatitis score in assessing mortality and intermediate markers of severity in acute pancreatitis. Am J Gastroenterol. 2009.', pubmed: 'A prospective evaluation of the bedside index for severity in acute pancreatitis score' },
        ],
        faqs: [{ q: 'How is BISAP different from Ranson?', a: 'BISAP uses five bedside items available in the first 24 hours; Ranson needs 48 hours and eleven measurements.' }],
        related: ['ranson-criteria-calculator', 'qsofa-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'glasgow-blatchford-score-calculator',
        title: 'Glasgow–Blatchford score calculator (upper GI bleeding)',
        category: 'scores',
        summary: 'Glasgow–Blatchford bleeding score from urea, haemoglobin, blood pressure, pulse and presentation, before endoscopy.',
        keywords: ['Glasgow Blatchford score calculator', 'GBS', 'upper GI bleeding score', 'Blatchford score'],
        inputs: gbsInputs,
        defaults: { urea: '0', hb: '0', sbp: '0' },
        compute: (v) => {
            const total = scorePoints(gbsInputs, v);
            return {
                primary: { label: 'Glasgow–Blatchford score', value: fmt(total, 0), unit: 'of 23' },
                interpretation: total === 0 ? { level: 'normal', text: '0: low risk of needing transfusion, endoscopic treatment or surgery.' }
                    : { level: total >= 7 ? 'high' : 'caution', text: 'Above 0: a higher score means a higher likelihood of needing intervention.' },
            };
        },
        formula: ['Points for blood urea, haemoglobin (by sex), systolic BP, pulse ≥ 100, melaena, syncope, hepatic disease and cardiac failure (0–23)'],
        interpretation: ['Designed before endoscopy to predict the need for intervention (transfusion, endoscopic therapy or surgery); a score of 0 identifies low risk.'],
        limitations: ['Uses urea in mmol/L as in the original; convert mg/dL by × 0.1665.', EDU],
        references: [
            { text: 'Blatchford O, Murray WR, Blatchford M. A risk score to predict need for treatment for upper-gastrointestinal haemorrhage. Lancet. 2000.', pubmed: 'A risk score to predict need for treatment for upper-gastrointestinal haemorrhage' },
            { text: 'Stanley AJ, Laine L, Dalton HR, et al. Comparison of risk scoring systems for patients presenting with upper gastrointestinal bleeding: international multicentre prospective study. BMJ. 2017.', pubmed: 'Comparison of risk scoring systems for patients presenting with upper gastrointestinal bleeding' },
        ],
        faqs: [{ q: 'Glasgow–Blatchford or Rockall?', a: 'Glasgow–Blatchford is used before endoscopy; the full Rockall score needs endoscopic findings.' }],
        related: ['shock-index-calculator', 'child-pugh-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'abcd2-score-calculator',
        title: 'ABCD² score calculator (stroke risk after TIA)',
        category: 'scores',
        summary: 'ABCD² score: age, blood pressure, clinical features, duration and diabetes after a transient ischaemic attack, with the risk bands.',
        keywords: ['ABCD2 score calculator', 'TIA stroke risk', 'transient ischemic attack score'],
        inputs: abcd2Inputs,
        defaults: { clinical: '0', duration: '0' },
        compute: (v) => {
            const total = scorePoints(abcd2Inputs, v);
            return {
                primary: { label: 'ABCD²', value: fmt(total, 0), unit: 'of 7' },
                interpretation: total >= 6 ? { level: 'high', text: '6–7: high early stroke risk.' }
                    : total >= 4 ? { level: 'caution', text: '4–5: moderate early stroke risk.' }
                    : { level: 'info', text: '0–3: low early stroke risk by the score.' },
            };
        },
        formula: ['ABCD² = Age ≥ 60 (1) + BP ≥ 140/90 (1) + Clinical: unilateral weakness (2) or speech disturbance alone (1) + Duration ≥ 60 min (2) or 10–59 min (1) + Diabetes (1)'],
        interpretation: ['Bands from the derivation studies: 0–3 low, 4–5 moderate, 6–7 high risk of stroke within 2 days (Johnston et al.).'],
        limitations: ['NICE (2019) advises against using ABCD² or similar scores to decide how urgently a suspected TIA is assessed; every suspected TIA needs prompt specialist review.', EDU],
        references: [
            { text: 'Johnston SC, Rothwell PM, Nguyen-Huynh MN, et al. Validation and refinement of scores to predict very early stroke risk after transient ischaemic attack. Lancet. 2007.', pubmed: 'Validation and refinement of scores to predict very early stroke risk after transient ischaemic attack' },
            { text: 'National Institute for Health and Care Excellence. Stroke and transient ischaemic attack in over 16s: diagnosis and initial management (NG128). 2019.', url: 'https://www.nice.org.uk' },
        ],
        faqs: [{ q: 'Is a low ABCD² score reassuring?', a: 'Not on its own: some low-score patients have significant disease (for example atrial fibrillation or carotid stenosis), which is why guidelines no longer triage by the score.' }],
        related: ['cha2ds2-vasc-calculator', 'glasgow-coma-scale-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'rcri-calculator',
        title: 'Revised Cardiac Risk Index (Lee) calculator',
        category: 'scores',
        summary: 'Lee Revised Cardiac Risk Index: six predictors of major cardiac complications after non-cardiac surgery, with the class I–IV.',
        keywords: ['RCRI calculator', 'Lee index', 'revised cardiac risk index', 'preoperative cardiac risk'],
        inputs: rcriInputs,
        defaults: {},
        compute: (v) => {
            const total = scorePoints(rcriInputs, v);
            const cls = ['I', 'II', 'III', 'IV'][Math.min(total, 3)];
            return {
                primary: { label: 'RCRI', value: fmt(total, 0), unit: 'of 6' },
                items: [{ label: 'Risk class', value: `Class ${cls}` }],
                interpretation: total >= 3 ? { level: 'high', text: 'Class IV (3 or more): highest risk group.' }
                    : total >= 1 ? { level: 'caution', text: `Class ${cls}: risk rises with each predictor.` }
                    : { level: 'normal', text: 'Class I (0): lowest risk group.' },
            };
        },
        formula: ['RCRI = 1 point each for high-risk surgery, ischaemic heart disease, heart failure, cerebrovascular disease, insulin-treated diabetes and creatinine > 2.0 mg/dL'],
        interpretation: ['Class I (0), II (1), III (2), IV (3 or more): the rate of major cardiac complications rises across the classes (Lee et al.).'],
        limitations: ['Estimates risk only; it does not choose tests or treatment, and it was derived in elective major non-cardiac surgery.', EDU],
        references: [
            { text: 'Lee TH, Marcantonio ER, Mangione CM, et al. Derivation and prospective validation of a simple index for prediction of cardiac risk of major noncardiac surgery. Circulation. 1999.', pubmed: 'Derivation and prospective validation of a simple index for prediction of cardiac risk of major noncardiac surgery' },
        ],
        faqs: [{ q: 'What is high-risk surgery in the RCRI?', a: 'Intraperitoneal, intrathoracic or suprainguinal vascular surgery.' }],
        related: ['cha2ds2-vasc-calculator', 'egfr-calculator'],
        practice: { label: 'Practise surgery PYQs', href: '/questions?exam=cms&subject=surgery' },
    },
    {
        slug: 'pack-years-calculator',
        title: 'Pack-years calculator (smoking history)',
        category: 'scores',
        summary: 'Pack-years of smoking from cigarettes a day and years smoked: the standard measure of cumulative tobacco exposure.',
        keywords: ['pack years calculator', 'pack year formula', 'smoking history', 'tobacco exposure'],
        inputs: packInputs,
        defaults: { perDay: '10', years: '20' },
        compute: (v) => withNumbers(packInputs, v, ['perDay', 'years'], ({ perDay, years }) => {
            const py = F.packYears(perDay, years);
            return {
                primary: { label: 'Pack-years', value: fmt(py, 2) },
                steps: [`(${fmt(perDay, 1)} ÷ 20) × ${fmt(years, 1)} = ${fmt(py, 2)}`],
                notes: ['Bidis and other tobacco products are not converted here.'],
            };
        }),
        formula: ['Pack-years = (cigarettes a day ÷ 20) × years smoked'],
        interpretation: ['One pack-year is 20 cigarettes a day for one year. Risk of lung cancer and COPD rises with cumulative exposure; the US Preventive Services Task Force (2021) uses 20 pack-years in its lung cancer screening criteria.'],
        limitations: ['Self-reported and approximate; it ignores the age at starting, inhalation and other products such as bidis.', EDU],
        references: [
            { text: 'US Preventive Services Task Force; Krist AH, Davidson KW, Mangione CM, et al. Screening for lung cancer: US Preventive Services Task Force recommendation statement. JAMA. 2021.', pubmed: 'Screening for Lung Cancer: US Preventive Services Task Force Recommendation Statement 2021' },
        ],
        faqs: [{ q: 'How many cigarettes are in a pack?', a: 'Pack-years assume 20 cigarettes per pack, whatever the actual pack size.' }],
        related: ['bmi-calculator', 'cha2ds2-vasc-calculator'],
    },
    {
        slug: 'herd-immunity-threshold-calculator',
        title: 'Herd immunity threshold calculator (1 − 1/R₀)',
        category: 'biostat',
        summary: 'Herd immunity threshold from the basic reproduction number R₀, and the vaccination coverage needed for a given vaccine effectiveness.',
        keywords: ['herd immunity threshold', 'herd immunity formula', 'R0 calculator', 'critical vaccination coverage', 'PSM epidemiology'],
        inputs: herdInputs,
        defaults: { r0: '4', ve: '90' },
        compute: (v) => withNumbers(herdInputs, v, ['r0', 've'], ({ r0, ve }) => {
            const h = F.herdImmunity(r0, ve !== undefined ? ve / 100 : 1);
            const items = [];
            if (ve !== undefined) items.push({ label: 'Vaccination coverage needed', value: h.coverage > 1 ? 'Above 100%: not reachable with this vaccine alone' : pct(h.coverage) });
            return {
                primary: { label: 'Herd immunity threshold', value: pct(h.threshold) },
                items,
                steps: [`1 − 1 ÷ ${fmt(r0, 2)} = ${fmt(h.threshold, 3)}`, ...(ve !== undefined ? [`${fmt(h.threshold, 3)} ÷ ${fmt(ve / 100, 2)} = ${fmt(h.coverage, 3)}`] : [])],
            };
        }),
        formula: ['Herd immunity threshold = 1 − 1/R₀', 'Critical vaccination coverage = (1 − 1/R₀) ÷ vaccine effectiveness'],
        interpretation: ['Above the threshold each case infects fewer than one other person on average, so transmission declines.',
            'The higher R₀, the higher the share that must be immune: about 92–95% for measles (R₀ 12–18).'],
        limitations: ['Assumes random mixing and lasting immunity; real populations have clusters of unvaccinated people.', EDU],
        references: [
            { text: 'Fine PE. Herd immunity: history, theory, practice. Epidemiol Rev. 1993.', pubmed: 'Herd immunity: history, theory, practice' },
            { text: 'Fine P, Eames K, Heymann DL. "Herd immunity": a rough guide. Clin Infect Dis. 2011.', pubmed: 'Herd immunity a rough guide Fine Eames Heymann' },
        ],
        faqs: [{ q: 'What is R₀?', a: 'The average number of secondary cases one case produces in a fully susceptible population.' }],
        related: ['vital-statistics-calculator', 'sample-size-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'chi-square-test-calculator',
        title: 'Chi-square test calculator for a 2×2 table (with Yates correction)',
        category: 'biostat',
        summary: 'Chi-square statistic and p-value for a 2×2 table, with and without Yates continuity correction, and a check of expected counts.',
        keywords: ['chi square calculator', 'chi square test 2x2', 'Yates correction', 'p value calculator', 'biostatistics PSM'],
        inputs: chiInputs,
        defaults: { a: '20', b: '80', c: '10', d: '90' },
        compute: (v) => withNumbers(chiInputs, v, ['a', 'b', 'c', 'd'], ({ a, b, c, d }) => {
            if ((a + b) === 0 || (c + d) === 0 || (a + c) === 0 || (b + d) === 0) return { error: 'Every row and column needs at least one count.' };
            const r = F.chiSquare2x2(a, b, c, d);
            const pText = (p: number) => (p < 0.001 ? '< 0.001' : fmt(p, 3));
            return {
                primary: { label: 'χ² (1 degree of freedom)', value: fmt(r.chi2, 3) },
                items: [
                    { label: 'p-value', value: pText(r.p) },
                    { label: 'χ² with Yates correction', value: fmt(r.chi2Yates, 3) },
                    { label: 'p-value with Yates correction', value: pText(r.pYates) },
                    { label: 'Smallest expected count', value: fmt(r.minExpected, 1) },
                ],
                steps: [`χ² = N(ad − bc)² ÷ [(a+b)(c+d)(a+c)(b+d)] = ${r.n} × ${fmt(Math.abs(a * d - b * c), 0)}² ÷ (${a + b} × ${c + d} × ${a + c} × ${b + d})`],
                notes: r.minExpected < 5 ? ['An expected count is below 5: use Fisher\'s exact test instead.'] : [],
                interpretation: r.p < 0.05 ? { level: 'info', text: 'p below 0.05: the proportions differ more than chance alone would usually explain (at the 5% level).' }
                    : { level: 'info', text: 'p of 0.05 or more: no statistically significant difference at the 5% level.' },
            };
        }),
        formula: ['χ² = N(ad − bc)² ÷ [(a+b)(c+d)(a+c)(b+d)], 1 degree of freedom', 'Yates: χ² = N(|ad − bc| − N/2)² ÷ [(a+b)(c+d)(a+c)(b+d)]'],
        interpretation: ['The test compares observed counts with those expected if the outcome were independent of the group.',
            'Statistical significance says nothing about the size or importance of a difference; report the risk difference or relative risk too.'],
        limitations: ['Needs independent observations and expected counts of at least 5 in each cell; p-values are from the normal approximation.', EDU],
        references: [
            { text: 'Kirkwood BR, Sterne JAC. Essential Medical Statistics. Oxford: Blackwell Science.' },
            { text: 'Park K. Park\'s Textbook of Preventive and Social Medicine (chapter on health information and basic medical statistics). Jabalpur: Banarsidas Bhanot.' },
        ],
        faqs: [
            { q: 'When should I use Yates correction?', a: 'It makes the test more conservative for small 2×2 tables; with expected counts below 5 use Fisher\'s exact test instead.' },
            { q: 'Why one degree of freedom?', a: 'For a table with r rows and c columns, df = (r − 1)(c − 1), which is 1 for a 2×2 table.' },
        ],
        related: ['relative-risk-odds-ratio-calculator', 'confidence-interval-proportion-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'confidence-interval-proportion-calculator',
        title: 'Confidence interval for a proportion calculator (Wilson and Wald)',
        category: 'biostat',
        summary: 'Confidence interval for a proportion or prevalence from a count and a sample size, by the Wilson score and Wald methods.',
        keywords: ['confidence interval for proportion', 'prevalence confidence interval', 'Wilson score interval', '95% CI calculator'],
        inputs: ciInputs,
        defaults: { x: '40', n: '100', confidence: '95' },
        compute: (v) => withNumbers(ciInputs, v, ['x', 'n'], ({ x, n }) => {
            if (x > n) return { error: 'The count cannot exceed the sample size.' };
            const conf = Number(str(v, 'confidence')) || 95;
            const r = F.proportionInterval(x, n, conf);
            const range = (lo: number, hi: number) => `${pct(Math.max(0, lo))} to ${pct(Math.min(1, hi))}`;
            return {
                primary: { label: 'Proportion', value: pct(r.p) },
                items: [
                    { label: `${conf}% CI (Wilson)`, value: range(r.wilson[0], r.wilson[1]) },
                    { label: `${conf}% CI (Wald)`, value: range(r.wald[0], r.wald[1]) },
                ],
                notes: x < 5 || n - x < 5 ? ['With so few events the Wald interval is unreliable; use the Wilson interval.'] : [],
            };
        }),
        formula: ['Wilson: [p + z²/2n ± z√(p(1−p)/n + z²/4n²)] ÷ (1 + z²/n)', 'Wald: p ± z√(p(1−p)/n); z = 1.645, 1.96 or 2.576'],
        interpretation: ['The interval shows the precision of the estimated proportion; a larger sample gives a narrower interval.'],
        limitations: ['Assumes a simple random sample; cluster surveys need a design effect.', EDU],
        references: [
            { text: 'Newcombe RG. Two-sided confidence intervals for the single proportion: comparison of seven methods. Stat Med. 1998.', pubmed: 'Two-sided confidence intervals for the single proportion: comparison of seven methods' },
            { text: 'Wilson EB. Probable inference, the law of succession, and statistical inference. J Am Stat Assoc. 1927.' },
        ],
        faqs: [{ q: 'Why prefer the Wilson interval?', a: 'The textbook Wald interval can extend below 0% or above 100% and is too narrow with small samples or extreme proportions; the Wilson interval does not have these problems.' }],
        related: ['sample-size-calculator', 'chi-square-test-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'z-score-percentile-calculator',
        title: 'Z-score and percentile calculator (normal distribution)',
        category: 'biostat',
        summary: 'Z-score of a value from the mean and standard deviation, and its percentile under a normal distribution.',
        keywords: ['z score calculator', 'z score to percentile', 'standard normal deviate', 'normal distribution calculator'],
        inputs: zInputs,
        defaults: { x: '130', mean: '100', sd: '15' },
        compute: (v) => withNumbers(zInputs, v, ['x', 'mean', 'sd'], ({ x, mean, sd }) => {
            const r = F.zScore(x, mean, sd);
            return {
                primary: { label: 'Z-score', value: fmt(r.z, 2) },
                items: [{ label: 'Percentile (proportion below the value)', value: `${fmt(r.percentile, 1)}` }],
                steps: [`z = (${fmt(x, 2)} − ${fmt(mean, 2)}) ÷ ${fmt(sd, 2)} = ${fmt(r.z, 2)}`],
            };
        }),
        formula: ['z = (value − mean) ÷ SD', 'Percentile = Φ(z) × 100, Φ = standard normal cumulative distribution'],
        interpretation: ['About 68% of values lie within z = ±1, 95% within ±1.96 and 99.7% within ±3.',
            'Growth charts use z-scores: below −2 is the usual cut-off for underweight, stunting or wasting (WHO).'],
        limitations: ['Percentiles assume a normal distribution; skewed measurements need their own reference tables.', EDU],
        references: [
            { text: 'Altman DG, Bland JM. Statistics notes: the normal distribution. BMJ. 1995.', pubmed: 'Statistics notes: The normal distribution Altman Bland 1995' },
        ],
        faqs: [{ q: 'What is the standard normal deviate?', a: 'Another name for the z-score: the distance of a value from the mean in units of standard deviation.' }],
        related: ['mean-median-mode-sd-calculator', 'confidence-interval-proportion-calculator'],
        practice: { label: 'Practise PSM questions', href: '/questions?exam=cms&subject=psm' },
    },
    {
        slug: 'negative-marking-guess-calculator',
        title: 'Should I guess? Negative marking calculator for UPSC CMS',
        category: 'study',
        summary: 'Whether guessing pays in UPSC CMS (one-third negative marking): expected marks for a pure guess and after ruling out options.',
        keywords: ['negative marking guess strategy', 'should I guess UPSC CMS', 'one third negative marking', 'expected marks guessing'],
        inputs: guessInputs,
        defaults: { sure: 'one', p: '', count: '10' },
        compute: (v) => withNumbers(guessInputs, v, ['p', 'count'], ({ p, count }) => {
            const sure = str(v, 'sure') || 'blind';
            const marks = UPSC_CMS_PATTERN.papers[0].marks / UPSC_CMS_PATTERN.papers[0].questions;
            const chance = sure === 'blind' ? 0.25 : sure === 'one' ? 1 / 3 : sure === 'two' ? 0.5 : p !== undefined ? p / 100 : NaN;
            if (Number.isNaN(chance)) return { error: 'Enter your chance of being right.' };
            const raw = F.guessValue(chance, marks);
            const each = Math.abs(raw) < 1e-9 ? 0 : raw; // a pure guess is exactly 0, not "-0"
            const items = [
                { label: 'Marks for a right answer', value: fmt(marks, 2) },
                { label: 'Marks lost for a wrong answer', value: fmt(marks / 3, 2) },
                { label: 'Break-even chance of being right', value: '25%' },
            ];
            if (count !== undefined) items.push({ label: `Expected effect over ${fmt(count, 0)} such questions`, value: `${each >= 0 ? '+' : ''}${fmt(each * count, 1)} marks` });
            return {
                primary: { label: 'Expected marks per question', value: `${each >= 0 ? '+' : ''}${fmt(each, 2)}` },
                items,
                steps: [`${fmt(marks, 3)} × ${fmt(chance, 3)} − ${fmt(marks / 3, 3)} × ${fmt(1 - chance, 3)} = ${fmt(each, 3)}`],
                interpretation: each > 0.0001 ? { level: 'info', text: 'Answering is worth it on average: your chance is above the 25% break-even.' }
                    : each < -0.0001 ? { level: 'caution', text: 'Answering loses marks on average: leave it blank (no penalty for a blank).' }
                    : { level: 'info', text: 'A pure guess between four options is worth zero on average: it only adds risk.' },
            };
        }),
        formula: ['Expected marks = m × p − (m ÷ 3) × (1 − p) = m(4p − 1) ÷ 3, with m = 250 ÷ 120 marks per UPSC CMS question',
                  'Break-even: p = 1/4'],
        interpretation: ['Ruling out one option (1 in 3 left) gives about +0.23 marks per question; two options (1 in 2) about +0.69. Over many such questions this adds up.',
            'The expected value is an average: individual guesses still win or lose.'],
        limitations: ['Uses the UPSC CMS scheme: 250 marks for 120 questions per paper, one-third of a question\'s marks deducted for a wrong answer, none for a blank. Your real chance after ruling out options may be lower than you think.'],
        references: [
            { text: 'Union Public Service Commission. Combined Medical Services Examination, 2026: Test Booklet, Paper I (penalty for wrong answers, cover instructions).', url: 'https://www.upsc.gov.in' },
        ],
        faqs: [
            { q: 'Is a pure guess bad in UPSC CMS?', a: 'With four options and one-third negative marking a pure guess is worth exactly zero on average: it neither helps nor hurts in expectation, but it adds risk.' },
            { q: 'What about two options?', a: 'With one of two left, each attempt is worth about +0.69 marks on average, so it is usually worth answering.' },
        ],
        related: ['score-calculator', 'exam-countdown', 'revision-planner'],
    },
    {
        slug: 'revision-planner',
        title: 'Spaced revision planner',
        category: 'study',
        summary: 'Revision dates for a topic at 1, 3, 7, 14 and 30 days after you first study it, a common spaced-repetition schedule.',
        keywords: ['spaced repetition schedule', 'revision planner', 'spaced revision', 'study revision dates'],
        inputs: [{ kind: 'date', id: 'start', label: 'Date you studied the topic' }],
        defaults: { start: '' },
        compute: (v) => {
            const start = parseDate(str(v, 'start'));
            if (!start) return { error: 'Choose the date you studied the topic.' };
            const gaps = [1, 3, 7, 14, 30];
            const dates = F.revisionDates(start, gaps);
            return {
                primary: { label: 'First revision', value: day(dates[0]) },
                table: { head: ['Revision', 'After', 'Date'], rows: dates.map((d, i) => [String(i + 1), `${gaps[i]} day${gaps[i] > 1 ? 's' : ''}`, day(d)]) },
                notes: ['Test yourself at each revision (questions or flashcards) instead of rereading.'],
            };
        },
        formula: ['Revision dates = study date + 1, 3, 7, 14 and 30 days'],
        interpretation: ['Spacing reviews out, and retrieving rather than rereading, improves long-term retention compared with massed study.'],
        limitations: ['The intervals are a common convention, not a fixed rule; lengthen them for material you remember well.'],
        references: [
            { text: 'Cepeda NJ, Pashler H, Vul E, Wixted JT, Rohrer D. Distributed practice in verbal recall tasks: a review and quantitative synthesis. Psychol Bull. 2006.', pubmed: 'Distributed practice in verbal recall tasks: a review and quantitative synthesis' },
            { text: 'Roediger HL, Karpicke JD. Test-enhanced learning: taking memory tests improves long-term retention. Psychol Sci. 2006.', pubmed: 'Test-enhanced learning: taking memory tests improves long-term retention' },
        ],
        faqs: [
            { q: 'Why 1, 3, 7, 14 and 30 days?', a: 'Each review comes as the memory starts to fade; widening gaps are a widely used approximation of the spacing effect.' },
        ],
        related: ['pomodoro-timer', 'exam-countdown', 'study-plan-builder'],
    },
    {
        slug: 'exam-countdown',
        title: 'Exam countdown and daily target calculator',
        category: 'study',
        summary: 'Days and weeks left until your exam date and the questions a day you need to finish your target.',
        keywords: ['exam countdown', 'days until exam', 'UPSC CMS countdown', 'daily study target'],
        inputs: [
            { kind: 'date', id: 'exam', label: 'Exam date', help: 'Take it from the official UPSC calendar or notice.' },
            { kind: 'number', id: 'target', label: 'Questions you still plan to solve', min: 1, max: 100000, step: 1, optional: true },
        ],
        defaults: { exam: '', target: '' },
        compute: (v) => {
            const exam = parseDate(str(v, 'exam'));
            if (!exam) return { error: 'Choose your exam date.' };
            const left = F.daysBetween(todayUtc(), exam);
            if (left < 0) return { error: 'That date has passed.' };
            const items = [{ label: 'Weeks left', value: fmt(left / 7, 1) }];
            const target = Number(str(v, 'target'));
            if (Number.isFinite(target) && target > 0) items.push({ label: 'Questions a day', value: fmt(Math.ceil(target / Math.max(left, 1)), 0) });
            return { primary: { label: 'Days left', value: fmt(left, 0) }, items };
        },
        formula: ['Days left = exam date − today · Questions a day = target ÷ days left'],
        interpretation: ['Plan backwards: reserve the final weeks for full-length mocks and revision.'],
        limitations: ['Use the date from the official notice; exam dates can change.'],
        references: [{ text: 'Union Public Service Commission. Examination calendar and notices.', url: 'https://upsc.gov.in' }],
        faqs: [{ q: 'Where do I find the UPSC CMS exam date?', a: 'In UPSC\'s annual examination calendar and in the CMS examination notice on upsc.gov.in.' }],
        related: ['revision-planner', 'pomodoro-timer', 'preparation-time-estimator'],
    },
    {
        slug: 'pomodoro-timer',
        title: 'Pomodoro study timer',
        category: 'study',
        summary: 'A focus timer for study sessions: 25-minute work blocks with short and long breaks, adjustable.',
        keywords: ['pomodoro timer', 'study timer', 'focus timer', 'pomodoro technique'],
        inputs: [],
        defaults: {},
        widget: 'pomodoro',
        formula: ['Work 25 minutes · short break 5 minutes · a long break of 15–30 minutes after four blocks'],
        interpretation: ['Short, timed blocks with planned breaks make it easier to start and to keep attention on one task.'],
        limitations: ['Adjust the lengths to the task: long case reading may need longer blocks.'],
        references: [],
        faqs: [{ q: 'Does the timer keep running if I switch tabs?', a: 'Yes; it counts from the start time, so it stays correct even if the browser slows down background tabs.' }],
        related: ['revision-planner', 'exam-countdown'],
    },
    {
        slug: 'phq-9-calculator',
        title: 'PHQ-9 depression score calculator',
        category: 'mental',
        summary: 'PHQ-9 depression screening score with its severity band, and a safety prompt whenever item 9 (thoughts of self-harm) is positive.',
        keywords: ['PHQ-9 calculator', 'PHQ-9 score', 'patient health questionnaire', 'depression screening', 'depression severity'],
        inputs: phq9Inputs,
        defaults: { phq1: '0', phq2: '0', phq3: '0', phq4: '0', phq5: '0', phq6: '0', phq7: '0', phq8: '0', phq9: '0' },
        compute: (v) => {
            const total = scorePoints(phq9Inputs, v);
            const [range, label, level]: [string, string, Level] = total >= 20 ? ['20–27', 'Severe', 'high']
                : total >= 15 ? ['15–19', 'Moderately severe', 'high']
                    : total >= 10 ? ['10–14', 'Moderate', 'caution']
                        : total >= 5 ? ['5–9', 'Mild', 'info'] : ['0–4', 'None to minimal', 'normal'];
            const selfHarm = Number(str(v, 'phq9')) > 0;
            const severity = `${label} depressive symptoms (${range}).`;
            return {
                primary: { label: 'PHQ-9 score', value: fmt(total, 0), unit: 'of 27' },
                items: [
                    { label: 'Severity', value: `${label} (${range})` },
                    { label: 'Item 9 (thoughts of death or self-harm)', value: selfHarm ? 'Positive: assess safety today' : 'Not reported' },
                ],
                interpretation: selfHarm
                    ? { level: 'high', text: `Item 9 is positive: suicide risk needs a same-day assessment by someone competent to assess it, whatever the total. ${severity}` }
                    : { level, text: `${severity}${total >= 10 ? ' A score of 10 or more needs a clinical assessment for major depression.' : ''}` },
                notes: selfHarm ? [HELPLINE, SCREEN_NOTE] : [SCREEN_NOTE, HELPLINE],
            };
        },
        formula: ['PHQ-9 = the sum of nine items, each 0 (not at all) to 3 (nearly every day), for the last 2 weeks; range 0–27'],
        interpretation: [
            '5, 10, 15 and 20 mark mild, moderate, moderately severe and severe depression.',
            'In the validation study, a score of 10 or more had a sensitivity of 88% and a specificity of 88% for major depression.',
            'Item 9 is a single screening question on suicide risk: any positive answer needs further assessment by someone competent to assess that risk.',
        ],
        limitations: [
            'A screening and severity measure: it does not diagnose depression or replace a clinical interview.',
            'Cut-offs validated in one population can perform differently in another; use a version validated in the person\'s language.',
            EDU,
        ],
        references: [
            { text: 'Kroenke K, Spitzer RL, Williams JB. The PHQ-9: validity of a brief depression severity measure. J Gen Intern Med. 2001;16(9):606-613.', pubmed: 'The PHQ-9: validity of a brief depression severity measure' },
            { text: 'Directorate General of Health Services, Ministry of Health and Family Welfare. National Mental Health Programme (Tele MANAS helpline).', url: 'https://dghs.mohfw.gov.in/national-mental-health-programme.php' },
        ],
        faqs: [
            { q: 'What PHQ-9 score suggests depression?', a: 'In the original validation study, a score of 10 or more had a sensitivity and a specificity of 88% for major depression. A positive screen still needs a clinical interview to confirm the diagnosis.' },
            { q: 'What does a positive item 9 mean?', a: 'Any answer other than "Not at all" on item 9 needs an assessment of suicide risk the same day by someone competent to assess it, whatever the total score.' },
            { q: 'Is the PHQ-9 free to use?', a: 'Yes. Pfizer, the copyright holder, states that no permission is required to reproduce, translate, display or distribute it.' },
        ],
        related: ['gad-7-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'gad-7-calculator',
        title: 'GAD-7 anxiety score calculator',
        category: 'mental',
        summary: 'GAD-7 anxiety screening score with the mild, moderate and severe bands and the score at which further evaluation is recommended.',
        keywords: ['GAD-7 calculator', 'GAD-7 score', 'generalised anxiety disorder', 'anxiety screening', 'anxiety severity'],
        inputs: gad7Inputs,
        defaults: { gad1: '0', gad2: '0', gad3: '0', gad4: '0', gad5: '0', gad6: '0', gad7: '0' },
        compute: (v) => {
            const total = scorePoints(gad7Inputs, v);
            const [range, label, level]: [string, string, Level] = total >= 15 ? ['15–21', 'Severe', 'high']
                : total >= 10 ? ['10–14', 'Moderate', 'caution']
                    : total >= 5 ? ['5–9', 'Mild', 'info'] : ['0–4', 'Minimal', 'normal'];
            return {
                primary: { label: 'GAD-7 score', value: fmt(total, 0), unit: 'of 21' },
                items: [{ label: 'Severity', value: `${label} anxiety (${range})` }],
                interpretation: { level, text: `${label} anxiety symptoms (${range}).${total >= 10 ? ' At 10 or more, further evaluation is recommended.' : ''}` },
                notes: [SCREEN_NOTE, `Thoughts of self-harm need urgent help whatever the score. ${HELPLINE}`],
            };
        },
        formula: ['GAD-7 = the sum of seven items, each 0 (not at all) to 3 (nearly every day), for the last 2 weeks; range 0–21'],
        interpretation: [
            '5, 10 and 15 are the cut-points for mild, moderate and severe anxiety.',
            'Used as a screening tool, further evaluation is recommended at a score of 10 or more.',
            'In the development study, the chosen cut point had a sensitivity of 89% and a specificity of 82% for generalised anxiety disorder.',
        ],
        limitations: [
            'A screening and severity measure: it does not diagnose an anxiety disorder or replace a clinical interview.',
            EDU,
        ],
        references: [
            { text: 'Spitzer RL, Kroenke K, Williams JB, Löwe B. A brief measure for assessing generalized anxiety disorder: the GAD-7. Arch Intern Med. 2006;166(10):1092-1097.', pubmed: 'A brief measure for assessing generalized anxiety disorder: the GAD-7' },
            { text: 'Child Outcomes Research Consortium. Generalised Anxiety Disorder Assessment (GAD-7): scoring and use.', url: 'https://www.corc.uk.net/outcome-measures-guidance/directory-of-outcome-measures/generalised-anxiety-disorder-assessment-gad-7/' },
            { text: 'Directorate General of Health Services, Ministry of Health and Family Welfare. National Mental Health Programme (Tele MANAS helpline).', url: 'https://dghs.mohfw.gov.in/national-mental-health-programme.php' },
        ],
        faqs: [
            { q: 'What GAD-7 score needs further evaluation?', a: 'A score of 10 or more. Scores of 5, 10 and 15 mark mild, moderate and severe anxiety.' },
            { q: 'Can the GAD-7 diagnose an anxiety disorder?', a: 'No. It is a screening and severity questionnaire; the diagnosis needs a clinical assessment.' },
        ],
        related: ['phq-9-calculator', 'audit-c-calculator'],
        practice: { label: 'Practise medicine PYQs', href: '/questions?exam=cms&subject=general-medicine' },
    },
    {
        slug: 'audit-c-calculator',
        title: 'AUDIT-C alcohol screening calculator',
        category: 'mental',
        summary: 'AUDIT-C: the three alcohol consumption questions of the WHO AUDIT, scored 0–12, with the screening cut-offs for men and women.',
        keywords: ['AUDIT-C', 'AUDIT-C calculator', 'alcohol screening', 'Alcohol Use Disorders Identification Test', 'hazardous drinking'],
        inputs: auditCInputs,
        defaults: { q1: '0', q2: '0', q3: '0', sex: 'male' },
        compute: (v) => {
            const never = str(v, 'q1') === '0';
            const score = never ? 0 : scorePoints(auditCInputs, v);
            const cut = sexOf(v) === 'female' ? 3 : 4;
            const positive = score >= cut;
            return {
                primary: { label: 'AUDIT-C score', value: fmt(score, 0), unit: 'of 12' },
                items: [{ label: 'Screen', value: positive ? `Positive (${cut} or more)` : `Negative (below ${cut})` }],
                interpretation: positive
                    ? { level: 'caution', text: 'Positive screen for hazardous drinking or an alcohol use disorder: the next step is a fuller assessment, such as the 10-item AUDIT and a clinical interview.' }
                    : { level: 'normal', text: 'Negative screen.' },
                notes: [...(never ? ['Questions 2 and 3 score 0 for someone who never drinks.'] : []), SCREEN_NOTE],
            };
        },
        formula: ['AUDIT-C = questions 1–3 of the WHO AUDIT (how often, how many on a typical day, how often six or more), each 0–4; range 0–12'],
        interpretation: [
            'A positive screen is 4 or more for men and 3 or more for women; higher scores make alcohol-related harm more likely.',
            'The full 10-item AUDIT adds questions on dependence and alcohol-related harm, and places a person in one of four risk zones.',
        ],
        limitations: [
            'A "drink" is a standard drink, whose alcohol content differs between countries; the WHO AUDIT manual uses 10 g of pure alcohol.',
            'The cut-offs come mainly from studies in United States primary care; other populations may need different ones.',
            EDU,
        ],
        references: [
            { text: 'Bush K, Kivlahan DR, McDonell MB, Fihn SD, Bradley KA. The AUDIT alcohol consumption questions (AUDIT-C): an effective brief screening test for problem drinking. Arch Intern Med. 1998;158(16):1789-1795.', pubmed: 'The AUDIT alcohol consumption questions (AUDIT-C): an effective brief screening test for problem drinking' },
            { text: 'Bradley KA, DeBenedetti AF, Volk RJ, Williams EC, Frank D, Kivlahan DR. AUDIT-C as a brief screen for alcohol misuse in primary care. Alcohol Clin Exp Res. 2007;31(7):1208-1217.', pubmed: 'AUDIT-C as a brief screen for alcohol misuse in primary care' },
            { text: 'Babor TF, Higgins-Biddle JC, Saunders JB, Monteiro MG. AUDIT: the Alcohol Use Disorders Identification Test. Guidelines for use in primary care. 2nd ed. World Health Organization; 2001.', url: 'https://www.who.int/publications/i/item/WHO-MSD-MSB-01.6a' },
        ],
        faqs: [
            { q: 'What AUDIT-C score is positive?', a: '4 or more for men and 3 or more for women with the commonly used cut-offs. A positive screen needs a fuller assessment, not a diagnosis.' },
            { q: 'What is the difference between AUDIT and AUDIT-C?', a: 'AUDIT-C is the first three questions of the 10-item WHO AUDIT, about how much and how often a person drinks. The full AUDIT also asks about dependence and alcohol-related harm.' },
        ],
        related: ['phq-9-calculator', 'gad-7-calculator', 'pack-years-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'perc-rule-calculator',
        title: 'PERC rule for pulmonary embolism calculator',
        category: 'scores',
        summary: 'Pulmonary Embolism Rule-out Criteria: eight findings that, all absent in a patient already at low pre-test probability, rule out PE without a D-dimer.',
        keywords: ['PERC rule', 'pulmonary embolism rule-out criteria', 'PERC calculator', 'rule out PE', 'PE D-dimer'],
        inputs: percInputs,
        defaults: {},
        compute: (v) => {
            const present = percInputs.filter((i) => flag(v, i.id));
            const negative = present.length === 0;
            return {
                primary: { label: 'PERC', value: negative ? 'Negative' : 'Positive' },
                items: [
                    { label: 'Criteria present', value: `${present.length} of 8` },
                    ...(present.length ? [{ label: 'Present', value: present.map((i) => i.label).join('; ') }] : []),
                ],
                interpretation: negative
                    ? { level: 'normal', text: "PERC negative: all eight criteria are absent. Only when the clinician's pre-test probability is already low (below 15%) does this rule out PE without a D-dimer test." }
                    : { level: 'caution', text: 'PERC positive: the rule cannot rule out PE. The usual pathway follows: a probability score (Wells or Geneva) with D-dimer or imaging.' },
            };
        },
        formula: ['PERC negative = none of: age ≥ 50 · heart rate ≥ 100/min · SpO₂ < 95% · unilateral leg swelling · haemoptysis · surgery or trauma ≤ 4 weeks · previous DVT or PE · oestrogen use'],
        interpretation: [
            "The rule is used only after the clinician judges the pre-test probability of PE to be low (below 15%).",
            'In that group, PERC negative means the probability of PE is low enough that no D-dimer or imaging is needed; any positive criterion means the usual work-up continues.',
            'In the PROPER randomised trial (France, 2018), a PERC-based strategy in low-risk emergency patients was non-inferior to usual care for thromboembolic events at 3 months.',
        ],
        limitations: [
            'Not for patients with an intermediate or high pre-test probability: a negative rule does not exclude PE in them.',
            'Derived and validated in emergency department patients; how well it works depends on how common PE is in the population.',
            EDU,
        ],
        references: [
            { text: 'Kline JA, Mitchell AM, Kabrhel C, Richman PB, Courtney DM. Clinical criteria to prevent unnecessary diagnostic testing in emergency department patients with suspected pulmonary embolism. J Thromb Haemost. 2004;2(8):1247-1255.', pubmed: 'Clinical criteria to prevent unnecessary diagnostic testing in emergency department patients with suspected pulmonary embolism' },
            { text: 'Kline JA, Courtney DM, Kabrhel C, et al. Prospective multicenter evaluation of the pulmonary embolism rule-out criteria. J Thromb Haemost. 2008;6(5):772-780.', pubmed: 'Prospective multicenter evaluation of the pulmonary embolism rule-out criteria' },
            { text: 'Freund Y, Cachanado M, Aubry A, et al. Effect of the Pulmonary Embolism Rule-Out Criteria on subsequent thromboembolic events among low-risk emergency department patients: the PROPER randomized clinical trial. JAMA. 2018;319(6):559-566.', pubmed: 'Effect of the Pulmonary Embolism Rule-Out Criteria on Subsequent Thromboembolic Events Among Low-Risk Emergency Department Patients' },
        ],
        faqs: [
            { q: 'When can the PERC rule be used?', a: 'Only when the clinician already judges the probability of PE to be low (below 15%). If all eight criteria are then absent, PE is considered ruled out without a D-dimer.' },
            { q: 'Is PERC the same as the Wells score?', a: 'No. The Wells and Geneva scores estimate the probability of PE; PERC is a rule-out tool for patients already judged to be at low risk.' },
        ],
        related: ['wells-score-pe-calculator', 'revised-geneva-score-calculator', 'spesi-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'revised-geneva-score-calculator',
        title: 'Revised Geneva score for pulmonary embolism calculator',
        category: 'scores',
        summary: 'Revised Geneva score for the clinical probability of pulmonary embolism, with the simplified version and the three-level and two-level readings.',
        keywords: ['revised Geneva score', 'Geneva score PE', 'simplified Geneva score', 'pulmonary embolism probability'],
        inputs: genevaInputs,
        defaults: { hr: '0' },
        compute: (v) => {
            const score = scorePoints(genevaInputs, v);
            const hr = str(v, 'hr');
            const simplified = genevaInputs.filter((i) => i.kind === 'toggle' && flag(v, i.id)).length + (hr === '5' ? 2 : hr === '3' ? 1 : 0);
            const three = score <= 3 ? 'Low' : score <= 10 ? 'Intermediate' : 'High';
            const threeSimplified = simplified <= 1 ? 'low' : simplified <= 4 ? 'intermediate' : 'high';
            return {
                primary: { label: 'Revised Geneva score', value: fmt(score, 0), unit: 'of 22' },
                items: [
                    { label: 'Three-level', value: `${three} clinical probability` },
                    { label: 'Two-level', value: score <= 5 ? 'PE unlikely (0–5)' : 'PE likely (6 or more)' },
                    { label: 'Simplified score', value: `${simplified} of 9: ${threeSimplified} probability; ${simplified <= 2 ? 'PE unlikely (0–2)' : 'PE likely (3 or more)'}` },
                ],
                interpretation: { level: three === 'High' ? 'high' : three === 'Intermediate' ? 'caution' : 'normal', text: `${three} clinical probability of PE.` },
            };
        },
        formula: [
            'Age > 65 y 1 · previous DVT or PE 3 · surgery under general anaesthesia or lower-limb fracture ≤ 1 month 2 · active cancer 2 · unilateral lower-limb pain 3 · haemoptysis 2 · heart rate 75–94/min 3 or ≥ 95/min 5 · pain on deep venous palpation with unilateral oedema 4',
            'Simplified version: every item 1 point, except heart rate ≥ 95/min, 2 points',
        ],
        interpretation: [
            'Revised score: 0–3 low, 4–10 intermediate, 11 or more high clinical probability; as two levels, 0–5 PE unlikely and 6 or more PE likely.',
            'Simplified score: 0–1 low, 2–4 intermediate, 5 or more high; as two levels, 0–2 PE unlikely and 3 or more PE likely.',
            'In the validation set of the original study, PE was confirmed in about 8%, 28% and 74% of the low, intermediate and high groups.',
        ],
        limitations: [
            'Built entirely on clinical variables, without the clinician\'s implicit judgement that the Wells score includes (whether PE is the most likely diagnosis).',
            'A low or "unlikely" result is combined with a D-dimer test; on its own it does not exclude PE.',
            EDU,
        ],
        references: [
            { text: 'Le Gal G, Righini M, Roy PM, et al. Prediction of pulmonary embolism in the emergency department: the revised Geneva score. Ann Intern Med. 2006;144(3):165-171.', pubmed: 'Prediction of pulmonary embolism in the emergency department: the revised Geneva score' },
            { text: 'Klok FA, Mos IC, Nijkeuter M, et al. Simplification of the revised Geneva score for assessing clinical probability of pulmonary embolism. Arch Intern Med. 2008;168(19):2131-2136.', pubmed: 'Simplification of the revised Geneva score for assessing clinical probability of pulmonary embolism' },
            { text: 'Konstantinides SV, Meyer G, Becattini C, et al. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism developed in collaboration with the European Respiratory Society (ERS). Eur Heart J. 2020;41(4):543-603.', pubmed: '2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism' },
        ],
        faqs: [
            { q: 'What is the difference between the Wells and revised Geneva scores?', a: "Both estimate the clinical probability of PE. The revised Geneva score uses clinical variables only, while the Wells score includes the clinician's judgement that PE is the most likely diagnosis." },
            { q: 'What is the simplified revised Geneva score?', a: 'A version in which every item counts 1 point (a heart rate of 95/min or more counts 2). PE is "unlikely" at 0–2 and "likely" at 3 or more.' },
        ],
        related: ['wells-score-pe-calculator', 'perc-rule-calculator', 'spesi-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'spesi-calculator',
        title: 'sPESI: simplified pulmonary embolism severity index',
        category: 'scores',
        summary: 'Simplified PESI for acute pulmonary embolism: six items, one point each; 0 points means a low risk of death within 30 days.',
        keywords: ['sPESI', 'simplified PESI', 'pulmonary embolism severity index', 'PE prognosis', 'PE risk stratification'],
        inputs: spesiInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(spesiInputs, v);
            return {
                primary: { label: 'sPESI', value: fmt(score, 0), unit: 'of 6' },
                items: [{ label: 'Risk of death within 30 days', value: score === 0 ? 'Low (0 points)' : 'High (1 point or more)' }],
                interpretation: score === 0
                    ? { level: 'normal', text: 'Low risk of death within 30 days (0 points).' }
                    : { level: 'high', text: 'Not low risk: 1 point or more. In the ESC 2019 classification, a patient with normal blood pressure and this result is at intermediate risk; "high-risk PE" there means haemodynamic instability.' },
                notes: ['The ESC 2019 guideline combines PESI or sPESI with right-ventricular imaging and troponin to classify the early risk of death.'],
            };
        },
        formula: ['One point each: age > 80 y · cancer · chronic heart failure or chronic lung disease · heart rate ≥ 110/min · systolic BP < 100 mmHg · arterial oxyhaemoglobin saturation < 90%'],
        interpretation: [
            '0 points: low risk; 1 point or more: high risk of death within 30 days.',
            'In the derivation study, 30-day mortality was 1.0% in the low-risk group and 10.9% in the high-risk group.',
        ],
        limitations: [
            'For patients with confirmed acute PE; it is not a diagnostic score.',
            'A prognostic score only: decisions also depend on blood pressure, right-ventricular function and biomarkers.',
            EDU,
        ],
        references: [
            { text: 'Jiménez D, Aujesky D, Moores L, et al. Simplification of the pulmonary embolism severity index for prognostication in patients with acute symptomatic pulmonary embolism. Arch Intern Med. 2010;170(15):1383-1389.', pubmed: 'Simplification of the pulmonary embolism severity index for prognostication in patients with acute symptomatic pulmonary embolism' },
            { text: 'Konstantinides SV, Meyer G, Becattini C, et al. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism developed in collaboration with the European Respiratory Society (ERS). Eur Heart J. 2020;41(4):543-603.', pubmed: '2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism' },
        ],
        faqs: [
            { q: 'What is the difference between PESI and sPESI?', a: 'The original PESI has 11 weighted items and five risk classes; sPESI keeps six items, one point each, and splits patients into low risk (0) and high risk (1 or more).' },
            { q: 'Does a sPESI of 0 mean the embolism is mild?', a: 'It means a low risk of death within 30 days in the studies. The overall risk class also depends on blood pressure, right-ventricular function and troponin.' },
        ],
        related: ['revised-geneva-score-calculator', 'wells-score-pe-calculator', 'shock-index-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'sirs-criteria-calculator',
        title: 'SIRS criteria calculator',
        category: 'scores',
        summary: 'Systemic inflammatory response syndrome criteria (ACCP/SCCM 1992): temperature, heart rate, respiration and white cell count; two or more meet SIRS.',
        keywords: ['SIRS criteria', 'systemic inflammatory response syndrome', 'SIRS calculator', 'sepsis criteria'],
        inputs: sirsInputs,
        defaults: {},
        compute: (v) => {
            const n = scorePoints(sirsInputs, v);
            return {
                primary: { label: 'SIRS criteria met', value: `${n} of 4` },
                interpretation: n >= 2
                    ? { level: 'caution', text: 'SIRS: two or more criteria are met.' }
                    : { level: 'normal', text: 'Fewer than two criteria: SIRS is not met.' },
                notes: ['Sepsis-3 (2016) defines sepsis by organ dysfunction (a SOFA score rise of 2 or more), not by SIRS; qSOFA is a bedside prompt.'],
            };
        },
        formula: ['SIRS = 2 or more of: temperature > 38 °C or < 36 °C · heart rate > 90/min · respiratory rate > 20/min or PaCO₂ < 32 mmHg · WBC > 12,000/mm³, < 4,000/mm³ or > 10% band forms'],
        interpretation: [
            'Two or more criteria meet the 1992 definition of SIRS; in that definition, SIRS caused by infection was called sepsis.',
            'The Third International Consensus (Sepsis-3, 2016) replaced it: sepsis is life-threatening organ dysfunction caused by a dysregulated host response to infection.',
        ],
        limitations: [
            'SIRS is common in hospital patients without infection, and some patients with sepsis do not meet it: it is neither specific nor fully sensitive.',
            EDU,
        ],
        references: [
            { text: 'Bone RC, Balk RA, Cerra FB, et al. Definitions for sepsis and organ failure and guidelines for the use of innovative therapies in sepsis. The ACCP/SCCM Consensus Conference Committee. Chest. 1992;101(6):1644-1655.', pubmed: 'Definitions for sepsis and organ failure and guidelines for the use of innovative therapies in sepsis' },
            { text: 'Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801-810.', pubmed: 'The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3)' },
        ],
        faqs: [
            { q: 'Is SIRS still used to define sepsis?', a: 'No. Since Sepsis-3 (2016), sepsis is defined by organ dysfunction. The SIRS criteria are still widely taught and asked in exams.' },
            { q: 'What are the four SIRS criteria?', a: 'Temperature above 38 °C or below 36 °C; heart rate above 90/min; respiratory rate above 20/min or PaCO₂ below 32 mmHg; white cell count above 12,000 or below 4,000/mm³, or more than 10% band forms.' },
        ],
        related: ['qsofa-calculator', 'news2-calculator', 'shock-index-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'padua-prediction-score-calculator',
        title: 'Padua prediction score for VTE risk calculator',
        category: 'scores',
        summary: 'Padua prediction score: the risk of venous thromboembolism in hospitalised medical patients; 4 points or more means high risk.',
        keywords: ['Padua score', 'Padua prediction score', 'VTE risk assessment', 'thromboprophylaxis risk', 'medical inpatients VTE'],
        inputs: paduaInputs,
        defaults: {},
        compute: (v) => {
            const score = scorePoints(paduaInputs, v);
            const high = score >= 4;
            return {
                primary: { label: 'Padua score', value: fmt(score, 0), unit: 'of 20' },
                items: [{ label: 'Risk of VTE', value: high ? 'High (4 or more)' : 'Low (below 4)' }],
                interpretation: { level: high ? 'high' : 'normal', text: high ? 'High risk of venous thromboembolism.' : 'Low risk of venous thromboembolism.' },
            };
        },
        formula: ['Active cancer 3 · previous VTE 3 · reduced mobility 3 · known thrombophilia 3 · trauma or surgery ≤ 1 month 2 · age ≥ 70 1 · heart or respiratory failure 1 · acute MI or ischaemic stroke 1 · acute infection or rheumatological disorder 1 · BMI ≥ 30 1 · hormonal treatment 1'],
        interpretation: [
            '4 points or more: high risk; below 4: low risk.',
            'In the prospective cohort study of Barbar and colleagues, VTE occurred in 11.0% of high-risk patients who did not receive prophylaxis and in 0.3% of low-risk patients.',
        ],
        limitations: [
            'Built for adult medical (not surgical) inpatients.',
            'Bleeding risk is assessed separately before any decision about prophylaxis.',
            EDU,
        ],
        references: [
            { text: 'Barbar S, Noventa F, Rossetto V, et al. A risk assessment model for the identification of hospitalized medical patients at risk for venous thromboembolism: the Padua Prediction Score. J Thromb Haemost. 2010;8(11):2450-2457.', pubmed: 'A risk assessment model for the identification of hospitalized medical patients at risk for venous thromboembolism: the Padua Prediction Score' },
            { text: 'Kahn SR, Lim W, Dunn AS, et al. Prevention of VTE in nonsurgical patients: Antithrombotic Therapy and Prevention of Thrombosis, 9th ed: American College of Chest Physicians Evidence-Based Clinical Practice Guidelines. Chest. 2012;141(2 Suppl):e195S-e226S.', pubmed: 'Prevention of VTE in nonsurgical patients Antithrombotic Therapy and Prevention of Thrombosis 9th ed' },
        ],
        faqs: [
            { q: 'What Padua score is high risk?', a: '4 points or more. The score has 11 items; active cancer, previous VTE, reduced mobility and a known thrombophilia carry 3 points each.' },
            { q: 'Is the Padua score used for surgical patients?', a: 'No. It was built for hospitalised medical patients; surgical patients are assessed with other tools, such as the Caprini score.' },
        ],
        related: ['wells-score-dvt-calculator', 'wells-score-pe-calculator', 'bmi-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'ottawa-ankle-rules-calculator',
        title: 'Ottawa ankle rules calculator',
        category: 'scores',
        summary: 'Ottawa ankle and foot rules: which ankle and midfoot injuries need an X-ray, from bone tenderness and the ability to bear weight.',
        keywords: ['Ottawa ankle rules', 'Ottawa foot rules', 'ankle X-ray rule', 'ankle sprain fracture', 'ankle injury'],
        inputs: ottawaInputs,
        defaults: {},
        compute: (v) => {
            const weight = flag(v, 'weight');
            const ankle = flag(v, 'anklePain') && (flag(v, 'lateral') || flag(v, 'medial') || weight);
            const foot = flag(v, 'footPain') && (flag(v, 'fifth') || flag(v, 'navicular') || weight);
            return {
                primary: { label: 'X-ray by the rules', value: ankle && foot ? 'Ankle and foot series' : ankle ? 'Ankle series' : foot ? 'Foot series' : 'Not required' },
                items: [
                    { label: 'Ankle X-ray series', value: ankle ? 'Indicated' : 'Not indicated' },
                    { label: 'Foot X-ray series', value: foot ? 'Indicated' : 'Not indicated' },
                ],
                interpretation: ankle || foot
                    ? { level: 'caution', text: 'The rules call for an X-ray of the zone marked "Indicated".' }
                    : { level: 'normal', text: 'The rules do not call for an X-ray.' },
            };
        },
        formula: [
            'Ankle series if pain in the malleolar zone and any of: bone tenderness at the posterior edge or tip of the lateral malleolus (lower 6 cm) · the same at the medial malleolus · inability to bear weight both immediately and when examined',
            'Foot series if pain in the midfoot zone and any of: bone tenderness at the base of the fifth metatarsal · bone tenderness at the navicular · inability to bear weight both immediately and when examined',
        ],
        interpretation: [
            '"Unable to bear weight" means unable to take four steps (two on each foot), whether or not limping.',
            'The rules were built to be highly sensitive: when they call for no X-ray, a clinically important fracture is very unlikely.',
        ],
        limitations: [
            'Derived and validated in adults; studies in children found a similar sensitivity, on fewer data (Bachmann 2003).',
            'The rules depend on a reliable examination: they do not fit a patient who cannot report tenderness reliably, for example because of intoxication or reduced sensation in the legs.',
            EDU,
        ],
        references: [
            { text: 'Stiell IG, Greenberg GH, McKnight RD, Nair RC, McDowell I, Worthington JR. A study to develop clinical decision rules for the use of radiography in acute ankle injuries. Ann Emerg Med. 1992;21(4):384-390.', pubmed: 'A study to develop clinical decision rules for the use of radiography in acute ankle injuries' },
            { text: 'Stiell IG, Greenberg GH, McKnight RD, et al. Decision rules for the use of radiography in acute ankle injuries. Refinement and prospective validation. JAMA. 1993;269(9):1127-1132.', pubmed: 'Decision rules for the use of radiography in acute ankle injuries. Refinement and prospective validation' },
            { text: 'Bachmann LM, Kolb E, Koller MT, Steurer J, ter Riet G. Accuracy of Ottawa ankle rules to exclude fractures of the ankle and mid-foot: systematic review. BMJ. 2003;326(7386):417.', pubmed: 'Accuracy of Ottawa ankle rules to exclude fractures of the ankle and mid-foot: systematic review' },
        ],
        faqs: [
            { q: 'What are the Ottawa ankle rules?', a: 'An ankle X-ray is needed only with pain in the malleolar zone plus bone tenderness at the back edge or tip of either malleolus, or inability to bear weight; a foot X-ray only with midfoot pain plus tenderness at the fifth metatarsal base or the navicular, or inability to bear weight.' },
            { q: 'What does "unable to bear weight" mean in the rules?', a: 'Unable to take four steps, two on each foot, both immediately after the injury and when examined, even with a limp.' },
        ],
        related: ['canadian-ct-head-rule-calculator', 'glasgow-coma-scale-calculator'],
        practice: PRACTICE_SURGERY,
    },
    {
        slug: 'canadian-ct-head-rule-calculator',
        title: 'Canadian CT head rule calculator',
        category: 'scores',
        summary: 'Canadian CT Head Rule for adults with minor head injury: five high-risk and two medium-risk findings that call for a CT scan.',
        keywords: ['Canadian CT head rule', 'CT head rule', 'minor head injury CT', 'head injury imaging', 'CCHR'],
        inputs: ctHeadInputs,
        defaults: {},
        compute: (v) => {
            const high = CT_HEAD_HIGH.filter((id) => flag(v, id)).length;
            const medium = CT_HEAD_MEDIUM.filter((id) => flag(v, id)).length;
            return {
                primary: { label: 'CT by the rule', value: high + medium > 0 ? 'Indicated' : 'Not required' },
                items: [
                    { label: 'High-risk findings', value: `${high} of 5` },
                    { label: 'Medium-risk findings', value: `${medium} of 2` },
                ],
                interpretation: high
                    ? { level: 'high', text: 'High risk (of needing neurosurgical intervention): the rule calls for a CT scan.' }
                    : medium
                        ? { level: 'caution', text: 'Medium risk (of brain injury on CT): the rule calls for a CT scan.' }
                        : { level: 'normal', text: 'No high-risk or medium-risk finding: the rule does not call for a CT scan.' },
            };
        },
        formula: [
            'High risk: GCS < 15 at 2 h · suspected open or depressed skull fracture · any sign of basal skull fracture · vomiting ≥ 2 times · age ≥ 65',
            'Medium risk: amnesia before the impact > 30 min · dangerous mechanism',
        ],
        interpretation: [
            'A high-risk finding means a risk of needing neurosurgical intervention; a medium-risk finding means a risk of clinically important brain injury on CT.',
            'In the derivation study, the high-risk findings were 100% sensitive for the need for neurosurgical intervention, and the whole rule 98.4% sensitive for clinically important brain injury.',
        ],
        limitations: [
            'Only for patients aged 16 or more with minor head injury: a GCS of 13–15 after witnessed loss of consciousness, definite amnesia or witnessed disorientation.',
            'Not for patients on anticoagulants or with a bleeding disorder, or with an obvious open skull fracture.',
            'The thresholds follow the published rule card (vomiting two or more times, age 65 or more); the 2001 abstract words these two as more than two episodes and over 65.',
            'National guidance differs; NICE, for example, uses its own criteria.',
            EDU,
        ],
        references: [
            { text: 'Stiell IG, Wells GA, Vandemheen K, et al. The Canadian CT Head Rule for patients with minor head injury. Lancet. 2001;357(9266):1391-1396.', pubmed: 'The Canadian CT Head Rule for patients with minor head injury' },
            { text: 'Stiell IG, Clement CM, Rowe BH, et al. Comparison of the Canadian CT Head Rule and the New Orleans Criteria in patients with minor head injury. JAMA. 2005;294(12):1511-1518.', pubmed: 'Comparison of the Canadian CT Head Rule and the New Orleans Criteria in patients with minor head injury' },
        ],
        faqs: [
            { q: 'Who is the Canadian CT head rule for?', a: 'Patients aged 16 or more with minor head injury: a GCS of 13–15 after witnessed loss of consciousness, definite amnesia or witnessed disorientation. It does not apply to patients on anticoagulants.' },
            { q: 'What are the high-risk findings?', a: 'A GCS below 15 two hours after the injury, a suspected open or depressed skull fracture, any sign of basal skull fracture, vomiting twice or more, and age 65 or more.' },
        ],
        related: ['glasgow-coma-scale-calculator', 'ottawa-ankle-rules-calculator'],
        practice: PRACTICE_SURGERY,
    },
    {
        slug: 'westley-croup-score-calculator',
        title: 'Westley croup score calculator',
        category: 'scores',
        summary: 'Westley croup score from stridor, retractions, air entry, cyanosis and consciousness, with the mild, moderate, severe and impending failure bands.',
        keywords: ['Westley croup score', 'croup severity', 'croup score', 'laryngotracheobronchitis', 'stridor in children'],
        inputs: westleyInputs,
        defaults: { stridor: '0', retractions: '0', air: '0', cyanosis: '0', consciousness: '0' },
        compute: (v) => {
            const score = scorePoints(westleyInputs, v);
            const [band, level]: [string, Level] = score >= 12 ? ['Impending respiratory failure (12–17)', 'high']
                : score >= 6 ? ['Severe (6–11)', 'high'] : score >= 3 ? ['Moderate (3–5)', 'caution'] : ['Mild (0–2)', 'normal'];
            return {
                primary: { label: 'Westley score', value: fmt(score, 0), unit: 'of 17' },
                items: [{ label: 'Severity', value: band }],
                interpretation: { level, text: score >= 12 ? 'Impending respiratory failure.' : `${band.split(' (')[0]} croup.` },
                notes: ['Severity cut-offs differ between sources; these follow the Alberta guideline categories as mapped to the Westley score by Johnson (2014).'],
            };
        },
        formula: ['Stridor 0–2 · retractions 0–3 · air entry 0–2 · cyanosis 0, 4 or 5 · level of consciousness 0 or 5; total 0–17'],
        interpretation: [
            '0–2: mild; 3–5: moderate; 6–11: severe; 12 or more: impending respiratory failure (Johnson 2014, mapping the Alberta guideline categories).',
            'Other sources split the bands differently (some use 3–7 for moderate and 8–11 for severe), so check which version a question or protocol uses.',
        ],
        limitations: [
            'First used to measure change in a clinical trial (Westley 1978); it supports, but does not replace, clinical assessment.',
            'Agitation changes stridor, retractions and cyanosis, so the score is read together with how settled the child is.',
            EDU,
        ],
        references: [
            { text: 'Westley CR, Cotton EK, Brooks JG. Nebulized racemic epinephrine by IPPB for the treatment of croup: a double-blind study. Am J Dis Child. 1978;132(5):484-487.', pubmed: 'Nebulized racemic epinephrine by IPPB for the treatment of croup: a double-blind study' },
            { text: 'Johnson DW. Croup. BMJ Clin Evid. 2014;2014:0321.', pubmed: 'Johnson DW Croup BMJ Clin Evid 2014' },
        ],
        faqs: [
            { q: 'What Westley score is severe croup?', a: '6 to 11 in the bands used here (Johnson 2014). Scores of 0–2 are mild, 3–5 moderate, and 12 or more impending respiratory failure; some sources use 8–11 for severe instead.' },
            { q: 'Why do cyanosis and consciousness carry so many points?', a: 'They are late signs of severe obstruction: cyanosis scores 4 or 5 and disorientation 5, so either alone moves the child into a higher band.' },
        ],
        related: ['corrected-age-calculator', 'apgar-score-calculator'],
        practice: PRACTICE_PAEDIATRICS,
    },
    {
        slug: 'corrected-age-calculator',
        title: 'Corrected age calculator for preterm babies',
        category: 'pregnancy',
        summary: 'Corrected age of a baby born preterm: chronological age minus the weeks born early, with the postmenstrual age and the term-equivalent date.',
        keywords: ['corrected age calculator', 'adjusted age premature baby', 'preterm corrected age', 'postmenstrual age', 'chronological age'],
        inputs: correctedAgeInputs,
        defaults: { birth: '', gaWeeks: '32', gaDays: '0', on: '' },
        compute: (v) => {
            const birth = parseDate(str(v, 'birth'));
            if (!birth) return { error: 'Enter the date of birth.' };
            const x = numbers(correctedAgeInputs, v, ['gaWeeks', 'gaDays']);
            if (typeof x === 'string') return { error: x };
            if (!Number.isInteger(x.gaWeeks) || !Number.isInteger(x.gaDays ?? 0)) {
                return { error: 'Enter the gestational age in completed weeks and whole days (for example 32 weeks 4 days).' };
            }
            const onRaw = str(v, 'on');
            const on = onRaw ? parseDate(onRaw) : todayUtc();
            if (!on) return { error: 'Enter a valid date for the age.' };
            const gestation = x.gaWeeks * 7 + (x.gaDays ?? 0);
            const r = F.correctedAge(birth, gestation, on);
            if (r.chronological.totalDays < 0) return { error: 'The date is before the date of birth.' };
            const term = gestation >= 37 * 7;
            const beforeTerm = r.corrected.totalDays < 0;
            const items = [
                { label: 'Chronological age', value: `${monthsDays(r.chronological)} (${weeksDays(r.chronological.totalDays)})` },
                { label: 'Weeks born before 40 weeks', value: weeksDays(r.earlyDays) },
                { label: 'Term-equivalent date (40 weeks)', value: day(r.termEquivalent) },
                { label: 'Postmenstrual age', value: weeksDays(r.postmenstrualDays) },
            ];
            if (term) {
                return {
                    primary: { label: 'Chronological age', value: monthsDays(r.chronological) },
                    items,
                    interpretation: { level: 'info', text: 'Born at term (37 weeks or more): corrected age is not used; the chronological age applies.' },
                };
            }
            if (beforeTerm) {
                return {
                    primary: { label: 'Postmenstrual age', value: weeksDays(r.postmenstrualDays) },
                    items,
                    interpretation: { level: 'info', text: `Not yet at the term-equivalent age. In the neonatal period, postmenstrual age is the preferred description of a preterm baby's age; corrected age counts from ${day(r.termEquivalent)}.` },
                };
            }
            const overThree = r.chronological.months >= 36;
            return {
                primary: { label: 'Corrected age', value: monthsDays(r.corrected) },
                items: [{ label: 'Corrected age in weeks', value: weeksDays(r.corrected.totalDays) }, ...items],
                interpretation: overThree
                    ? { level: 'info', text: 'Over 3 years of age: corrected age is no longer used; the chronological age applies.' }
                    : { level: 'normal', text: `Corrected age ${monthsDays(r.corrected)}: the age used to judge growth and development of a child born preterm, up to 3 years.` },
                steps: [`${monthsDays(r.chronological)} chronological − ${weeksDays(r.earlyDays)} early = ${monthsDays(r.corrected)} corrected`],
            };
        },
        formula: [
            'Corrected age = chronological age − (40 weeks − gestational age at birth), counted from the term-equivalent date',
            'Postmenstrual age = gestational age at birth + chronological age',
        ],
        interpretation: [
            'The American Academy of Pediatrics uses "corrected age" for children up to 3 years of age who were born preterm.',
            'During the perinatal period and the neonatal hospital stay, the AAP prefers postmenstrual age (in weeks) to describe a preterm baby\'s age.',
        ],
        limitations: [
            'Depends on an accurate gestational age at birth (ideally from an early ultrasound).',
            'Born at 37 weeks or later, no correction is applied.',
            EDU,
        ],
        references: [
            { text: 'Engle WA; American Academy of Pediatrics Committee on Fetus and Newborn. Age terminology during the perinatal period. Pediatrics. 2004;114(5):1362-1364.', pubmed: 'Age terminology during the perinatal period' },
        ],
        faqs: [
            { q: 'How is corrected age calculated?', a: 'Subtract the number of weeks the baby was born before 40 weeks from the chronological age. A baby born at 32 weeks, now 6 months old, has a corrected age of about 4 months.' },
            { q: 'Until what age is corrected age used?', a: 'The American Academy of Pediatrics uses the term for children up to 3 years of age who were born preterm.' },
            { q: 'What is postmenstrual age?', a: 'Gestational age at birth plus the time since birth. It describes preterm babies in the neonatal period, before they reach the term-equivalent age.' },
        ],
        related: ['due-date-calculator', 'apgar-score-calculator', 'mid-parental-height-calculator'],
        practice: PRACTICE_PAEDIATRICS,
    },
    {
        slug: 'mifflin-st-jeor-calculator',
        title: 'Mifflin-St Jeor calculator: resting energy expenditure (BMR)',
        category: 'body',
        summary: 'Resting energy expenditure (often called BMR) by the Mifflin-St Jeor equation, in kcal and kJ a day, from weight, height, age and sex.',
        keywords: ['Mifflin-St Jeor', 'BMR calculator', 'basal metabolic rate', 'resting energy expenditure', 'calorie requirement'],
        inputs: mifflinInputs,
        defaults: { weight: '60', height: '160', age: '30', sex: 'female' },
        compute: (v) => withNumbers(mifflinInputs, v, ['weight', 'height', 'age'], (x) => {
            const sex = sexOf(v);
            const ree = F.mifflinStJeor(x.weight, x.height, x.age, sex);
            return {
                primary: { label: 'Resting energy expenditure', value: fmt(ree, 0), unit: 'kcal/day' },
                items: [{ label: 'In kilojoules', value: `${fmt(ree * 4.184, 0)} kJ/day` }],
                steps: [`10 × ${fmt(x.weight, 1)} + 6.25 × ${fmt(x.height, 1)} − 5 × ${fmt(x.age, 0)} ${sex === 'male' ? '+ 5' : '− 161'} = ${fmt(ree, 0)} kcal/day`],
                notes: [
                    'Total daily energy needs are higher: resting expenditure plus physical activity and the energy used to digest food.',
                    ...(x.age < 19 || x.age > 78 ? ['This age is outside the ages of the study the equation came from (19 to 78 years).'] : []),
                ],
            };
        }),
        formula: [
            'Men: REE (kcal/day) = 10 × weight (kg) + 6.25 × height (cm) − 5 × age (years) + 5',
            'Women: REE (kcal/day) = 10 × weight (kg) + 6.25 × height (cm) − 5 × age (years) − 161',
        ],
        interpretation: [
            'The result estimates the energy used at rest in a day (1 kcal = 4.184 kJ).',
            'A systematic review (Frankenfield 2005) found Mifflin-St Jeor the most reliable of the common equations in healthy non-obese and obese adults: it came within 10% of the measured value more often than the others.',
        ],
        limitations: [
            'Derived in healthy adults aged 19 to 78; in critical illness, injury or extremes of body size, energy needs are measured (indirect calorimetry) or estimated by condition-specific methods.',
            'It predicts resting energy expenditure, the quantity measured by indirect calorimetry at rest; "BMR" is often used loosely for it.',
            'An estimate: one person can differ from it by more than 10%.',
            EDU,
        ],
        references: [
            { text: 'Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241-247.', pubmed: 'A new predictive equation for resting energy expenditure in healthy individuals' },
            { text: 'Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc. 2005;105(5):775-789.', pubmed: 'Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review' },
        ],
        faqs: [
            { q: 'What is the Mifflin-St Jeor equation?', a: 'An equation for resting energy expenditure published in 1990: 10 × weight in kg + 6.25 × height in cm − 5 × age in years, plus 5 for men or minus 161 for women.' },
            { q: 'Is BMR the same as daily calorie needs?', a: 'No. BMR (or resting energy expenditure) is the energy used at rest; daily needs add physical activity and the energy used to digest food.' },
        ],
        related: ['bmi-calculator', 'ideal-body-weight-calculator', 'body-surface-area-calculator'],
        practice: PRACTICE_PSM,
    },
    {
        slug: 'urine-anion-gap-calculator',
        title: 'Urine anion gap calculator',
        category: 'labs',
        summary: 'Urine anion gap (Na + K − Cl) in normal anion gap metabolic acidosis: negative points to gut bicarbonate loss, positive to renal tubular acidosis.',
        keywords: ['urine anion gap', 'urinary anion gap', 'renal tubular acidosis', 'normal anion gap metabolic acidosis', 'hyperchloraemic acidosis'],
        inputs: uagInputs,
        defaults: { na: '40', k: '30', cl: '100' },
        compute: (v) => withNumbers(uagInputs, v, ['na', 'k', 'cl'], (x) => {
            const gap = F.urineAnionGap(x.na, x.k, x.cl);
            return {
                primary: { label: 'Urine anion gap', value: fmt(gap, 0), unit: 'mEq/L' },
                items: [{ label: 'Sign', value: gap < 0 ? 'Negative' : gap > 0 ? 'Positive' : 'Zero' }],
                interpretation: gap < 0
                    ? { level: 'info', text: 'Negative: ammonium excretion is high, the normal response to acidosis. In a normal anion gap acidosis this points to a cause outside the kidney, such as diarrhoea.' }
                    : { level: 'caution', text: 'Zero or positive: ammonium excretion is low for an acidosis. In a normal anion gap acidosis this points to impaired renal acidification, such as distal renal tubular acidosis.' },
                steps: [`${fmt(x.na, 0)} + ${fmt(x.k, 0)} − ${fmt(x.cl, 0)} = ${fmt(gap, 0)} mEq/L`],
            };
        }),
        formula: ['Urine anion gap = urine Na⁺ + urine K⁺ − urine Cl⁻ (mEq/L)'],
        interpretation: [
            'Ammonium (NH₄⁺) is excreted with chloride, so high ammonium excretion makes urine chloride exceed sodium plus potassium and the gap negative.',
            'In normal anion gap (hyperchloraemic) metabolic acidosis: negative suggests gastrointestinal bicarbonate loss; positive suggests a renal cause such as distal (type 1) renal tubular acidosis.',
        ],
        limitations: [
            'Only for normal anion gap metabolic acidosis.',
            'Misleading when the urine contains other unmeasured anions (ketoacids, hippurate after toluene exposure, or bicarbonate when the urine pH is high), or when volume depletion keeps urine sodium very low.',
            EDU,
        ],
        references: [
            { text: 'Goldstein MB, Bear R, Richardson RM, Marsden PA, Halperin ML. The urine anion gap: a clinically useful index of ammonium excretion. Am J Med Sci. 1986;292(4):198-202.', pubmed: 'The urine anion gap: a clinically useful index of ammonium excretion' },
            { text: 'Batlle DC, Hizon M, Cohen E, Gutterman C, Gupta R. The use of the urinary anion gap in the diagnosis of hyperchloremic metabolic acidosis. N Engl J Med. 1988;318(10):594-599.', pubmed: 'The use of the urinary anion gap in the diagnosis of hyperchloremic metabolic acidosis' },
            { text: 'Kraut JA, Madias NE. Differential diagnosis of nongap metabolic acidosis: value of a systematic approach. Clin J Am Soc Nephrol. 2012;7(4):671-679.', pubmed: 'Differential diagnosis of nongap metabolic acidosis: value of a systematic approach' },
        ],
        faqs: [
            { q: 'What does a negative urine anion gap mean?', a: 'That the kidneys are excreting plenty of ammonium, the normal response to acidosis. In a normal anion gap acidosis it points to a cause outside the kidney, usually diarrhoea.' },
            { q: 'What does a positive urine anion gap mean?', a: 'Low ammonium excretion despite acidosis, which points to impaired renal acidification such as distal renal tubular acidosis.' },
        ],
        related: ['anion-gap-calculator', 'serum-osmolality-calculator', 'winters-formula-calculator'],
        practice: PRACTICE_MEDICINE,
    },
    {
        slug: 'rox-index-calculator',
        title: 'ROX index calculator for high-flow nasal oxygen',
        category: 'respiratory',
        summary: 'ROX index (SpO₂/FiO₂ divided by respiratory rate) for adults on high-flow nasal oxygen, with the published thresholds at 2, 6 and 12 hours.',
        keywords: ['ROX index', 'ROX index calculator', 'high-flow nasal cannula', 'HFNC failure', 'SpO2/FiO2'],
        inputs: roxInputs,
        defaults: { spo2: '92', fio2: '60', rr: '28', hours: '6' },
        compute: (v) => withNumbers(roxInputs, v, ['spo2', 'fio2', 'rr'], (x) => {
            const rox = F.roxIndex(x.spo2, x.fio2, x.rr);
            const hours = str(v, 'hours');
            const failBelow = ROX_FAILURE[hours];
            const interpretation: { level: Level; text: string } = rox >= 4.88
                ? { level: 'normal', text: 'ROX 4.88 or more: associated with success of high-flow oxygen (a lower risk of intubation).' }
                : failBelow !== undefined && rox < failBelow
                    ? { level: 'high', text: `Below ${failBelow} at ${hours} hours: in the validation study, this predicted failure of high-flow oxygen.` }
                    : { level: 'caution', text: failBelow !== undefined
                        ? 'Between the thresholds: the index predicts neither success nor failure, and is measured again later.'
                        : 'Below 4.88. The failure thresholds were set at 2, 6 and 12 hours only.' };
            return {
                primary: { label: 'ROX index', value: fmt(rox, 2) },
                items: [{ label: 'SpO₂/FiO₂ ratio', value: fmt(x.spo2 / (x.fio2 / 100), 0) }],
                interpretation,
                steps: [`(${fmt(x.spo2, 0)} ÷ ${fmt(x.fio2 / 100, 2)}) ÷ ${fmt(x.rr, 0)} = ${fmt(rox, 2)}`],
            };
        }),
        formula: ['ROX = (SpO₂ in % ÷ FiO₂ as a fraction) ÷ respiratory rate (breaths/min)'],
        interpretation: [
            'In adults with pneumonia on high-flow nasal oxygen, a ROX of 4.88 or more at 2, 6 or 12 hours was associated with a lower risk of intubation.',
            'Values below 2.85 at 2 hours, 3.47 at 6 hours and 3.85 at 12 hours predicted failure.',
        ],
        limitations: [
            'Derived in adults with pneumonia and acute hypoxaemic respiratory failure treated with high-flow nasal oxygen.',
            'A trend over time matters more than a single value.',
            EDU,
        ],
        references: [
            { text: 'Roca O, Messika J, Caralt B, et al. Predicting success of high-flow nasal cannula in pneumonia patients with hypoxemic respiratory failure: the utility of the ROX index. J Crit Care. 2016;35:200-205.', pubmed: 'Predicting success of high-flow nasal cannula in pneumonia patients with hypoxemic respiratory failure: The utility of the ROX index' },
            { text: 'Roca O, Caralt B, Messika J, et al. An index combining respiratory rate and oxygenation to predict outcome of nasal high-flow therapy. Am J Respir Crit Care Med. 2019;199(11):1368-1376.', pubmed: 'An Index Combining Respiratory Rate and Oxygenation to Predict Outcome of Nasal High-Flow Therapy' },
        ],
        faqs: [
            { q: 'What is a good ROX index?', a: 'In the validation study, 4.88 or more at 2, 6 or 12 hours after starting high-flow nasal oxygen was associated with a lower risk of needing intubation.' },
            { q: 'Is FiO₂ entered as a percentage?', a: 'Here, yes: 60% is entered as 60 and converted to 0.60. The formula itself uses FiO₂ as a fraction.' },
        ],
        related: ['pf-ratio-calculator', 'a-a-gradient-calculator', 'news2-calculator'],
        practice: PRACTICE_MEDICINE,
    },
];

export const CALCULATOR_SLUGS = CALCULATORS.map((c) => c.slug);

export function getCalculator(slug: string): CalculatorDef | undefined {
    return CALCULATORS.find((c) => c.slug === slug);
}

export function pubmedUrl(terms: string): string {
    return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(terms)}`;
}

export function runCalculator(def: CalculatorDef, values: Values): Computed {
    if (!def.compute) return null;
    try {
        return def.compute(values);
    } catch {
        return { error: 'Could not calculate with these values.' };
    }
}

export type { CalcResult };
