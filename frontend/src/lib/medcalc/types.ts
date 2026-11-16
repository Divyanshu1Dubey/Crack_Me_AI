/** Shapes shared by the calculator registry, the calculator widget and the /tools pages. */

export type Values = Record<string, string | boolean>;

export type InputDef =
    | { kind: 'number'; id: string; label: string; unit?: string; min?: number; max?: number; step?: number;
        optional?: boolean; help?: string }
    | { kind: 'select'; id: string; label: string; options: { value: string; label: string }[]; help?: string }
    | { kind: 'toggle'; id: string; label: string; points?: number; help?: string }
    | { kind: 'date'; id: string; label: string; optional?: boolean; help?: string }
    | { kind: 'numbers'; id: string; label: string; help?: string };

export interface ResultItem {
    label: string;
    value: string;
}

export type Level = 'normal' | 'info' | 'caution' | 'high';

export interface CalcResult {
    primary: { label: string; value: string; unit?: string };
    items?: ResultItem[];
    table?: { head: string[]; rows: string[][] };
    interpretation?: { level: Level; text: string };
    steps?: string[];
    notes?: string[];
}

export type Computed = CalcResult | { error: string } | null;

export interface Reference {
    /** Full citation as printed by the source (authors, title, journal or publisher, year). */
    text: string;
    /** An official page that is certain to exist; journal articles get a PubMed search link instead. */
    url?: string;
    /** Title words for the PubMed search link (journal articles only). */
    pubmed?: string;
}

export type CategoryId = 'body' | 'pregnancy' | 'labs' | 'respiratory' | 'kidney' | 'cardio' | 'scores' | 'mental' | 'biostat' | 'study';

export interface CalculatorDef {
    slug: string;
    title: string;
    category: CategoryId;
    /** One sentence, used as the page's meta description (keep it under 160 characters). */
    summary: string;
    keywords: string[];
    inputs: InputDef[];
    defaults: Values;
    compute?: (values: Values) => Computed;
    /** A special interactive tool instead of a formula (rendered by the widget). */
    widget?: 'pomodoro';
    formula: string[];
    interpretation: string[];
    limitations: string[];
    references: Reference[];
    faqs: { q: string; a: string }[];
    related: string[];
    practice?: { label: string; href: string };
}
