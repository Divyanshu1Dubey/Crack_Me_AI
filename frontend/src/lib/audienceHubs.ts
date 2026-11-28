/**
 * Data of the audience hubs: /mbbs (MBBS students, subject by subject) and /interns (interns and junior residents,
 * by clinical situation). Pure data and helpers, so tests/unit/audience-hubs.test.ts can check that every tool,
 * diagram and practice link resolves.
 *
 * Rules: the pages only point to what the site already has (the NEET PG question bank, the calculators, the
 * diagrams, published articles); no curriculum, timetable or exam claim is made about the MBBS course itself.
 */

export type MbbsGroupId = 'preclinical' | 'paraclinical' | 'clinical' | 'clinical-allied';

export const MBBS_GROUPS: { id: MbbsGroupId; title: string; blurb: string }[] = [
    { id: 'preclinical', title: 'Pre-clinical subjects', blurb: 'The structure and normal function of the body, and its chemistry.' },
    { id: 'paraclinical', title: 'Para-clinical subjects', blurb: 'Disease processes, infection, drugs, and the law and medicine.' },
    { id: 'clinical', title: 'Major clinical subjects', blurb: 'Medicine, surgery, obstetrics and gynaecology, paediatrics and community medicine.' },
    { id: 'clinical-allied', title: 'Other clinical subjects', blurb: 'The specialties examined alongside the major subjects.' },
];

export interface MbbsSubject {
    /** Anchor on /mbbs (#slug) and the ?subject= value of the NEET PG bank, which resolves names and aliases. */
    slug: string;
    name: string;
    group: MbbsGroupId;
    /** What the subject covers, in general terms. */
    covers: string;
    /** Calculator slugs (/tools/<slug>) useful for the subject. */
    tools: string[];
    /** Diagram ids (lib/diagrams.ts). */
    diagrams: string[];
    /** Matches an article's title, category, subcategory or tags. */
    topics: RegExp;
}

export const MBBS_SUBJECTS: MbbsSubject[] = [
    {
        slug: 'anatomy', name: 'Anatomy', group: 'preclinical',
        covers: 'Gross anatomy, histology, embryology, neuroanatomy and genetics.',
        tools: [], diagrams: [],
        topics: /\b(anatomy|anatomical|embryolog\w*|histolog\w*|neuroanatomy)\b/,
    },
    {
        slug: 'physiology', name: 'Physiology', group: 'preclinical',
        covers: 'How the body works: nerve and muscle, blood, heart and circulation, respiration, kidney, endocrine and reproductive systems, and the nervous system.',
        tools: ['mean-arterial-pressure-calculator', 'a-a-gradient-calculator', 'ecg-heart-rate-calculator', 'mifflin-st-jeor-calculator'],
        diagrams: ['ecg-normal-complex', 'oxyhaemoglobin-dissociation-curve'],
        topics: /\b(physiology|physiological|neurophysiology)\b/,
    },
    {
        slug: 'biochemistry', name: 'Biochemistry', group: 'preclinical',
        covers: 'Enzymes, metabolism, nutrition, molecular biology, acid–base balance and clinical biochemistry.',
        tools: ['anion-gap-calculator', 'winters-formula-calculator', 'urine-anion-gap-calculator', 'ldl-cholesterol-friedewald-calculator'],
        diagrams: ['acid-base-stepwise'],
        topics: /\b(biochemistry|biochemical|metabolism|vitamins?|acid-base)\b/,
    },
    {
        slug: 'pathology', name: 'Pathology', group: 'paraclinical',
        covers: 'General pathology, haematology and systemic pathology, with laboratory medicine.',
        tools: ['mentzer-index-calculator', 'reticulocyte-production-index-calculator', 'lights-criteria-calculator', 'saag-calculator'],
        diagrams: [],
        topics: /\b(pathology|haematology|hematology|anaemias?|anemias?|neoplasia)\b/,
    },
    {
        slug: 'microbiology', name: 'Microbiology', group: 'paraclinical',
        covers: 'Bacteriology, virology, mycology, parasitology, immunology and infection control.',
        tools: ['sensitivity-specificity-calculator', 'centor-score-calculator', 'herd-immunity-threshold-calculator'],
        diagrams: ['epidemiological-triad'],
        topics: /\b(microbiology|bacteriology|virology|parasitology|immunology)\b/,
    },
    {
        slug: 'pharmacology', name: 'Pharmacology', group: 'paraclinical',
        covers: 'General pharmacology and the drugs of each system: mechanisms, uses, adverse effects and interactions.',
        tools: ['creatinine-clearance-calculator', 'egfr-calculator', 'qtc-calculator', 'ideal-body-weight-calculator'],
        diagrams: [],
        topics: /\b(pharmacology|pharmacokinetics|antimicrobials?|antibiotics?|drug interactions?|adverse drug reactions?)\b/,
    },
    {
        slug: 'forensic-medicine', name: 'Forensic Medicine & Toxicology', group: 'paraclinical',
        covers: 'Medico-legal procedures, injuries, post-mortem changes, toxicology, and medical ethics and law.',
        tools: ['glasgow-coma-scale-calculator', 'burns-tbsa-calculator'],
        diagrams: [],
        topics: /\b(forensic|toxicology|poisoning|medico-?legal|autopsy)\b/,
    },
    {
        slug: 'general-medicine', name: 'General Medicine', group: 'clinical',
        covers: 'Diseases of every organ system: diagnosis, investigation and the principles of management.',
        tools: ['curb-65-calculator', 'wells-score-pe-calculator', 'cha2ds2-vasc-calculator', 'child-pugh-calculator'],
        diagrams: ['ecg-normal-complex', 'acid-base-stepwise'],
        topics: /\b(general medicine|internal medicine|cardiology|nephrology|endocrinology|neurology|gastroenterology|respiratory medicine)\b/,
    },
    {
        slug: 'general-surgery', name: 'General Surgery', group: 'clinical',
        covers: 'Trauma, the acute abdomen, surgical infections, surgical oncology and the surgical specialties.',
        tools: ['alvarado-score-calculator', 'glasgow-blatchford-score-calculator', 'bisap-score-calculator', 'burns-tbsa-calculator'],
        diagrams: [],
        topics: /\b(general surgery|surgery|surgical|urology)\b/,
    },
    {
        slug: 'obstetrics-gynaecology', name: 'Obstetrics & Gynaecology', group: 'clinical',
        covers: 'Antenatal care, labour, obstetric emergencies, contraception and gynaecological disorders.',
        tools: ['due-date-calculator', 'crl-gestational-age-calculator', 'bishop-score-calculator'],
        diagrams: [],
        topics: /\b(obstetrics?|gynaecology|gynecology|obg|pregnancy|antenatal)\b/,
    },
    {
        slug: 'paediatrics', name: 'Paediatrics', group: 'clinical',
        covers: 'Growth and development, neonatology, nutrition, immunisation and the illnesses of childhood.',
        tools: ['apgar-score-calculator', 'corrected-age-calculator', 'westley-croup-score-calculator', 'mid-parental-height-calculator'],
        diagrams: [],
        topics: /\b(paediatrics?|pediatrics?|neonat\w*|newborns?|child health)\b/,
    },
    {
        slug: 'community-medicine', name: 'Community Medicine (PSM)', group: 'clinical',
        covers: 'Epidemiology, biostatistics, national health programmes, nutrition, and environmental and occupational health.',
        tools: ['sensitivity-specificity-calculator', 'relative-risk-odds-ratio-calculator', 'sample-size-calculator', 'vital-statistics-calculator'],
        diagrams: ['levels-of-prevention', 'epidemiological-triad', 'iceberg-of-disease', 'demographic-transition', 'normal-distribution', 'diagnostic-test-2x2'],
        topics: /\b(community medicine|psm|preventive and social medicine|epidemiology|biostatistics|public health)\b/,
    },
    {
        slug: 'ent', name: 'ENT (otorhinolaryngology)', group: 'clinical-allied',
        covers: 'Diseases of the ear, nose and throat, and of the head and neck.',
        tools: ['centor-score-calculator'], diagrams: [],
        topics: /\b(ent|otorhinolaryngology|otitis|sinusitis)\b/,
    },
    {
        slug: 'ophthalmology', name: 'Ophthalmology', group: 'clinical-allied',
        covers: 'Diseases of the eye, refraction, the red eye and ocular emergencies.',
        tools: [], diagrams: [],
        topics: /\b(ophthalmology|red eye|glaucoma|cataract)\b/,
    },
    {
        slug: 'orthopaedics', name: 'Orthopaedics', group: 'clinical-allied',
        covers: 'Fractures and dislocations, bone and joint infections, and musculoskeletal disorders.',
        tools: ['ottawa-ankle-rules-calculator'], diagrams: [],
        topics: /\b(orthopaedics?|orthopedics?|fractures?|low back pain)\b/,
    },
    {
        slug: 'dermatology', name: 'Dermatology', group: 'clinical-allied',
        covers: 'Diseases of the skin, hair and nails, sexually transmitted infections and leprosy.',
        tools: [], diagrams: [],
        topics: /\b(dermatology|leprosy|psoriasis|eczema)\b/,
    },
    {
        slug: 'psychiatry', name: 'Psychiatry', group: 'clinical-allied',
        covers: 'Mental disorders, substance use, and the principles of psychiatric treatment and mental health law.',
        tools: ['phq-9-calculator', 'gad-7-calculator', 'audit-c-calculator'], diagrams: [],
        topics: /\b(psychiatry|psychiatric|mental health|schizophrenia|substance use)\b/,
    },
    {
        slug: 'anaesthesia', name: 'Anaesthesiology', group: 'clinical-allied',
        covers: 'Pre-operative assessment, the airway, anaesthetic techniques, resuscitation and the basics of critical care.',
        tools: ['rcri-calculator', 'pf-ratio-calculator', 'rox-index-calculator', 'ideal-body-weight-calculator'], diagrams: [],
        topics: /\b(anaesthesia|anesthesia|anaesthesiology|anesthesiology|critical care)\b/,
    },
    {
        slug: 'radiodiagnosis', name: 'Radiodiagnosis', group: 'clinical-allied',
        covers: 'Imaging techniques, radiation protection and the imaging of common conditions.',
        tools: ['canadian-ct-head-rule-calculator', 'ottawa-ankle-rules-calculator', 'perc-rule-calculator'], diagrams: [],
        topics: /\b(radiology|radiodiagnosis|imaging|x-rays?)\b/,
    },
];

/** The NEET PG bank, filtered to the subject (the bank resolves subject names and aliases; an unknown one shows all). */
export const neetPgPracticeHref = (subject: Pick<MbbsSubject, 'slug'>): string =>
    `/questions/neet-pg/practice?subject=${encodeURIComponent(subject.slug)}`;

export interface TopicPost {
    slug: string;
    title: string;
    category?: string;
    subcategory?: string;
    tags?: string[];
}

/** Up to `limit` posts on the subject, in the order given (the catalogue is newest first). */
export function postsForSubject<T extends TopicPost>(subject: Pick<MbbsSubject, 'topics'>, posts: T[], limit = 3): T[] {
    const out: T[] = [];
    for (const post of posts) {
        const haystack = [post.title, post.category, post.subcategory, ...(post.tags ?? [])].filter(Boolean).join(' · ').toLowerCase();
        if (subject.topics.test(haystack)) out.push(post);
        if (out.length >= limit) break;
    }
    return out;
}

/** /institutions "Talk to us": /contact prefills its subject line from this value (app/contact/page.tsx SUBJECT_PRESETS). */
export const PARTNERSHIP_CONTACT_HREF = '/contact?subject=institution-partnership';

/** /interns: the calculators grouped by the situation a junior doctor meets them in. */
export interface ClinicalSituation {
    id: string;
    title: string;
    blurb: string;
    tools: string[];
}

export const INTERN_SITUATIONS: ClinicalSituation[] = [
    { id: 'chest-pain-pe', title: 'Chest pain and suspected pulmonary embolism', blurb: 'Risk of a major cardiac event, the probability of PE, ruling it out, and its severity.',
      tools: ['heart-score-calculator', 'wells-score-pe-calculator', 'revised-geneva-score-calculator', 'perc-rule-calculator', 'spesi-calculator'] },
    { id: 'sepsis', title: 'Sepsis and the deteriorating patient', blurb: 'Bedside prompts and early warning scores.',
      tools: ['qsofa-calculator', 'sirs-criteria-calculator', 'news2-calculator', 'shock-index-calculator', 'mean-arterial-pressure-calculator'] },
    { id: 'respiratory', title: 'Pneumonia and respiratory failure', blurb: 'Pneumonia severity, oxygenation and high-flow oxygen.',
      tools: ['curb-65-calculator', 'pf-ratio-calculator', 'a-a-gradient-calculator', 'rox-index-calculator'] },
    { id: 'injuries', title: 'Head and limb injuries, and burns', blurb: 'Conscious level, decision rules for imaging, and burn area.',
      tools: ['glasgow-coma-scale-calculator', 'canadian-ct-head-rule-calculator', 'ottawa-ankle-rules-calculator', 'burns-tbsa-calculator'] },
    { id: 'abdomen', title: 'The acute abdomen, GI bleeding and the liver', blurb: 'Appendicitis, upper GI bleeding, pancreatitis and chronic liver disease.',
      tools: ['alvarado-score-calculator', 'glasgow-blatchford-score-calculator', 'bisap-score-calculator', 'ranson-criteria-calculator', 'child-pugh-calculator', 'meld-score-calculator'] },
    { id: 'renal-acid-base', title: 'Kidneys, electrolytes and blood gases', blurb: 'Kidney function, corrected values and acid–base steps.',
      tools: ['egfr-calculator', 'creatinine-clearance-calculator', 'fena-calculator', 'corrected-sodium-calculator', 'corrected-calcium-calculator', 'anion-gap-calculator', 'winters-formula-calculator', 'urine-anion-gap-calculator'] },
    { id: 'rhythm', title: 'Heart rhythm and anticoagulation', blurb: 'Stroke and bleeding risk in atrial fibrillation, the QT interval and the ECG rate.',
      tools: ['cha2ds2-vasc-calculator', 'has-bled-calculator', 'qtc-calculator', 'ecg-heart-rate-calculator'] },
    { id: 'thrombosis-preop', title: 'Thrombosis risk and pre-operative assessment', blurb: 'VTE risk in medical inpatients, DVT probability and cardiac risk before surgery.',
      tools: ['padua-prediction-score-calculator', 'wells-score-dvt-calculator', 'rcri-calculator'] },
    { id: 'neuro', title: 'Stroke and TIA', blurb: 'Early stroke risk after a transient ischaemic attack.',
      tools: ['abcd2-score-calculator'] },
    { id: 'obstetrics-newborn', title: 'Labour ward, newborns and children', blurb: 'Dating, labour, the newborn, preterm follow-up and croup.',
      tools: ['due-date-calculator', 'bishop-score-calculator', 'apgar-score-calculator', 'corrected-age-calculator', 'westley-croup-score-calculator'] },
    { id: 'mental-health', title: 'Mental health and alcohol', blurb: 'Validated screening questionnaires with a safety prompt.',
      tools: ['phq-9-calculator', 'gad-7-calculator', 'audit-c-calculator'] },
];
