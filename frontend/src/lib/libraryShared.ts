/**
 * The digital library (backend/library, /api/library/): types, licence wording, subjects and paths shared by its
 * server pages and client components. No server-only or browser-only imports here.
 */

export type LibraryAccess = 'download' | 'public_domain' | 'open_access' | 'external' | 'metadata' | 'unverified';
export type LibraryCategory =
    | 'book' | 'chapter' | 'article' | 'review' | 'guideline' | 'study_material' | 'syllabus' | 'web';

export interface LibrarySubjectRef { slug: string; name: string }

export interface LibraryCard {
    id: number;
    title: string;
    subtitle: string;
    authors: string[];
    author_count: number;
    publisher: string;
    publication_year: number | null;
    category: LibraryCategory;
    category_label: string;
    format: 'pdf' | 'epub' | 'html' | 'link';
    access_status: LibraryAccess;
    access_label: string;
    licence: string;
    subjects: LibrarySubjectRef[];
    exams: string[];
    cover_url: string;
    snippet: string;
    source_name: string;
    has_file: boolean;
    downloadable: boolean;
    is_featured: boolean;
}

export interface LibraryCitation { apa: string; vancouver: string; bibtex: string }

export interface LibraryViewerState {
    bookmarked: boolean;
    collections: number[];
    progress: { last_page: number | null; page_count: number | null } | null;
    notes: number;
}

export interface LibraryDetail extends LibraryCard {
    description: string;
    table_of_contents: unknown[];
    language: string;
    academic_level: string;
    licence_url: string;
    attribution: string;
    licence_verified: boolean;
    metadata_origin: 'source' | 'extracted' | 'human';
    source: { name: string; homepage: string; terms_url: string };
    source_url: string;
    download_url: string;
    source_pdf_url: string;
    indexable: boolean;
    file: { size: number | null; pages: number | null; mime: string } | null;
    doi: string;
    isbn: string;
    pmid: string;
    pmcid: string;
    keywords: string[];
    citation: LibraryCitation;
    ai_summary: string;
    ai_summary_allowed: boolean;
    related: LibraryCard[];
    created_at: string;
    viewer?: LibraryViewerState;
}

export interface LibraryListResponse {
    count: number;
    page: number;
    page_size: number;
    pages: number;
    results: LibraryCard[];
}

export interface FacetItem { value: string; label?: string; count: number }

export interface LibraryFacets {
    total: number;
    category: FacetItem[];
    access: FacetItem[];
    format: FacetItem[];
    subject: FacetItem[];
    language: FacetItem[];
    decade: FacetItem[];
}

export interface LibraryHome {
    totals: {
        resources: number;
        by_category: Record<string, number>;
        by_access: Record<string, number>;
        hosted_files: number;
    };
    featured: LibraryCard[];
    recent: LibraryCard[];
    popular: LibraryCard[];
    books: LibraryCard[];
    guidelines: LibraryCard[];
    reviews: LibraryCard[];
    nursing: LibraryCard[];
    cms: LibraryCard[];
    research: LibraryCard[];
    subjects: FacetItem[];
    categories: FacetItem[];
    sources: { key: string; name: string; homepage: string; count: number }[];
}

export interface LibraryNote { id: number; page: number | null; text: string; updated_at?: string }
export interface LibraryCollection { id: number; name: string; description: string; count: number | null; updated_at: string }

/** What a learner may do with a record, in plain words (the record's licence decides it). */
export const ACCESS_INFO: Record<LibraryAccess, { label: string; explain: string; tone: 'green' | 'blue' | 'amber' | 'slate' }> = {
    download: {
        label: 'Open licence',
        explain: 'Openly licensed: you may read, download and share it, with credit to the authors.',
        tone: 'green',
    },
    public_domain: {
        label: 'Public domain',
        explain: 'Public domain or CC0: free to read, download and share.',
        tone: 'green',
    },
    open_access: {
        label: 'Free to read',
        explain: 'Free to read and download for your own study at the source. Its licence does not allow commercial reuse, so we link to the source instead of copying it.',
        tone: 'blue',
    },
    external: {
        label: 'Free at the source',
        explain: 'Free to read on the source\'s site. No reuse licence is stated, so we link to it.',
        tone: 'blue',
    },
    metadata: {
        label: 'Details only',
        explain: 'The full text is not free. We list its details so you can find it in a library.',
        tone: 'slate',
    },
    unverified: {
        label: 'Licence not checked yet',
        explain: 'We have not confirmed this licence yet: read it at the source and follow the terms shown there.',
        tone: 'amber',
    },
};

export const TONE_CLASSES: Record<'green' | 'blue' | 'amber' | 'slate', string> = {
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    blue: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    amber: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
    slate: 'bg-muted text-muted-foreground',
};

export const CATEGORY_LABELS: Record<LibraryCategory, string> = {
    book: 'Book',
    chapter: 'Book chapter',
    article: 'Article',
    review: 'Review article',
    guideline: 'Guideline',
    study_material: 'Study material',
    syllabus: 'Syllabus or exam notice',
    web: 'Website',
};

export const EXAM_LABELS: Record<string, string> = {
    cms: 'UPSC CMS',
    neet_pg: 'NEET PG',
    ini_cet: 'INI-CET',
    fmge: 'FMGE',
    mbbs: 'MBBS',
    state_mo: 'State MO',
    nursing: 'Nursing',
    bcbr: 'BCBR',
    usmle: 'USMLE',
};

/** The library's subjects (backend/library/taxonomy.py), each with a short introduction of its own. */
export const LIBRARY_SUBJECTS: { slug: string; name: string; intro: string }[] = [
    { slug: 'anatomy', name: 'Anatomy', intro: 'Clinical and surgical anatomy, anatomical variations, embryology, histology and neuroanatomy: reviews and books that link structure to the findings asked about in exams.' },
    { slug: 'physiology', name: 'Physiology', intro: 'How the body works, system by system: cardiovascular, renal, respiratory, endocrine and neurophysiology reviews for first-year MBBS and PG revision.' },
    { slug: 'biochemistry', name: 'Biochemistry', intro: 'Metabolism, inborn errors, clinical chemistry and molecular biology, chosen for the parts of biochemistry that turn up in clinical questions.' },
    { slug: 'pathology', name: 'Pathology', intro: 'Cell injury, inflammation, neoplasia, haematology and systemic pathology: open reviews and guidelines on how diseases develop and are diagnosed.' },
    { slug: 'microbiology', name: 'Microbiology', intro: 'Bacteria, viruses, fungi and parasites, immunology, antimicrobial resistance and infection control.' },
    { slug: 'pharmacology', name: 'Pharmacology', intro: 'Pharmacokinetics, drug classes, adverse drug reactions, drug interactions and rational use of medicines.' },
    { slug: 'forensic-medicine', name: 'Forensic Medicine & Toxicology', intro: 'Poisoning and its management, snakebite, autopsy, medicolegal duties and toxicology.' },
    { slug: 'general-medicine', name: 'General Medicine', intro: 'Diabetes, hypertension, heart failure, tuberculosis, malaria, dengue, sepsis, stroke and kidney disease: the core of UPSC CMS Paper 1 and every medicine paper.' },
    { slug: 'general-surgery', name: 'General Surgery', intro: 'The acute abdomen, hernia, trauma care, wound healing and perioperative care, for the surgery sections of CMS, NEET PG and FMGE.' },
    { slug: 'obstetrics-gynaecology', name: 'Obstetrics & Gynaecology', intro: 'Antenatal care, hypertensive disorders of pregnancy, postpartum haemorrhage, contraception and maternal health.' },
    { slug: 'paediatrics', name: 'Paediatrics', intro: 'Newborn care, neonatal problems, growth and development, childhood infections and child health programmes.' },
    { slug: 'community-medicine', name: 'Community Medicine (PSM)', intro: 'Epidemiology, vaccination, nutrition, primary health care and health systems, with a focus on India and low- and middle-income countries.' },
    { slug: 'ent', name: 'ENT (Otorhinolaryngology)', intro: 'Hearing loss, otitis media, sinusitis and head and neck conditions.' },
    { slug: 'ophthalmology', name: 'Ophthalmology', intro: 'Cataract, glaucoma, retinal disease, uveitis, myopia and visual impairment.' },
    { slug: 'orthopaedics', name: 'Orthopaedics', intro: 'Fractures, osteoarthritis, osteoporosis and spinal cord injury.' },
    { slug: 'dermatology', name: 'Dermatology', intro: 'Psoriasis, eczema, acne, leprosy and other skin diseases.' },
    { slug: 'psychiatry', name: 'Psychiatry', intro: 'Depression, anxiety disorders, schizophrenia, bipolar disorder, substance use and mental health services.' },
    { slug: 'anaesthesia', name: 'Anaesthesiology', intro: 'Anaesthetic agents, airway management, sedation, analgesia and perioperative medicine.' },
    { slug: 'radiodiagnosis', name: 'Radiodiagnosis', intro: 'Ultrasound, CT, MRI and plain radiographs: what each test shows and when to use it.' },
    { slug: 'nursing', name: 'Nursing', intro: 'Nursing textbooks and reviews for B.Sc Nursing, GNM and nursing officer exams such as AIIMS NORCET.' },
    { slug: 'research-methods', name: 'Research Methods & Biostatistics', intro: 'Study design, sample size, biostatistics, research ethics and critical appraisal, for the ICMR BCBR course and MD theses.' },
];

export const LIBRARY_SUBJECT_BY_SLUG: Record<string, { slug: string; name: string; intro: string }> =
    Object.fromEntries(LIBRARY_SUBJECTS.map((s) => [s.slug, s]));

export function slugifyTitle(title: string): string {
    return title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 70)
        .replace(/-+$/, '');
}

/** /library/<id>-<title-slug> (the id alone is enough: any slug resolves, the canonical carries the right one). */
export function libraryResourcePath(r: { id: number; title: string }): string {
    const slug = slugifyTitle(r.title || '');
    return slug ? `/library/${r.id}-${slug}` : `/library/${r.id}`;
}

export function parseResourceId(param: string): number | null {
    const match = /^(\d{1,9})(?:-|$)/.exec(param || '');
    const id = match ? Number(match[1]) : NaN;
    return Number.isInteger(id) && id > 0 ? id : null;
}

export function librarySubjectPath(slug: string): string {
    return `/library/subject/${slug}`;
}

export function librarySearchHref(params: Record<string, string | number | boolean | undefined | null>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === '' || value === false) continue;
        search.set(key, value === true ? '1' : String(value));
    }
    const query = search.toString();
    return query ? `/library/search?${query}` : '/library/search';
}

/**
 * The library subject for a question-bank subject name ("Preventive & Social Medicine" -> community-medicine).
 * Specialties are matched before the broad subjects, so "Orthopaedic surgery" is orthopaedics.
 */
const SUBJECT_ALIASES: [RegExp, string][] = [
    [/ortho/i, 'orthopaedics'],
    [/\bent\b|otorhino|otolaryng/i, 'ent'],
    [/ophthal|\beye\b/i, 'ophthalmology'],
    [/derma|skin/i, 'dermatology'],
    [/psychiat/i, 'psychiatry'],
    [/an(a)?esth/i, 'anaesthesia'],
    [/radio/i, 'radiodiagnosis'],
    [/forensic|toxicol/i, 'forensic-medicine'],
    [/pharmac/i, 'pharmacology'],
    [/microbio/i, 'microbiology'],
    [/patholog/i, 'pathology'],
    [/biochem/i, 'biochemistry'],
    [/physiol/i, 'physiology'],
    [/anatom/i, 'anatomy'],
    [/nurs|midwi/i, 'nursing'],
    [/research|biostat|epidemiolog.*method/i, 'research-methods'],
    [/psm|preventive|social medicine|community/i, 'community-medicine'],
    [/obst|gyn|\bobg\b/i, 'obstetrics-gynaecology'],
    [/paed|pediat/i, 'paediatrics'],
    [/surg/i, 'general-surgery'],
    [/medicine/i, 'general-medicine'],
];

export function librarySubjectFor(name: string | null | undefined): string | null {
    const text = (name || '').trim();
    if (!text) return null;
    for (const [pattern, slug] of SUBJECT_ALIASES) {
        if (pattern.test(text)) return slug;
    }
    return null;
}

export function formatAuthors(authors: string[], total: number, max = 3): string {
    if (!authors.length) return '';
    const shown = authors.slice(0, max).join(', ');
    return total > max ? `${shown} et al.` : shown;
}

export function formatBytes(bytes: number | null | undefined): string {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
