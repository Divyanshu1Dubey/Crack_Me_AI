import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, ExternalLink, FlaskConical, HeartPulse, Library, ShieldCheck, Stethoscope } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

// Free, legal study material from its publishers' own sites (docs/strategy/crack-cms-8/open_content_sources.md,
// licences checked 29 Nov 2026). The site links to the publishers' copies and hosts none of them: several are free to
// read but not licensed for reuse in a paid product (OpenStax CC BY-NC-SA, WHO CC BY-NC-SA IGO).
const TITLE = 'Free medical, nursing and research books';
const DESCRIPTION = 'Free medical, nursing and research books and guidelines from their publishers: OpenStax, Open RN, LibreTexts, NCBI Bookshelf, WHO, ICMR and NTEP.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'free-medical-books', path: '/free-medical-books' }),
    keywords: ['free medical books', 'free nursing books pdf', 'openstax anatomy', 'open rn nursing', 'free medical textbooks india', 'icmr guidelines', 'ntep guidelines'],
};

interface Resource { name: string; by: string; what: string; href: string; licence: string }

const SECTIONS: { id: string; title: string; icon: typeof BookOpen; intro: string; items: Resource[] }[] = [
    {
        id: 'basic-sciences', title: 'Anatomy, physiology and microbiology', icon: BookOpen,
        intro: 'Complete textbooks for the first-year subjects of MBBS, nursing and allied courses.',
        items: [
            { name: 'Anatomy and Physiology 2e', by: 'OpenStax (Rice University)', what: 'A full A&P textbook with figures, review questions and summaries, readable online or as a free PDF.', href: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/preface', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Microbiology', by: 'OpenStax (Rice University)', what: 'Bacteria, viruses, immunity, infection control and the main infections by body system.', href: 'https://openstax.org/books/microbiology/pages/preface', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Biology 2e', by: 'OpenStax (Rice University)', what: 'Cell biology, genetics and physiology at foundation level: useful before anatomy and biochemistry.', href: 'https://openstax.org/books/biology-2e/pages/preface', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Anatomy & Physiology (2nd edition)', by: 'Oregon State University (an OpenStax adaptation)', what: 'An adapted A&P text with the OpenStax figures.', href: 'https://open.oregonstate.education/anatomy2e/', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Medicine bookshelf', by: 'LibreTexts', what: 'Open textbooks in anatomy, physiology, pharmacology, nursing and basic sciences; each book states its own licence.', href: 'https://med.libretexts.org/', licence: 'Free; licence shown on each book' },
        ],
    },
    {
        id: 'nursing', title: 'Nursing', icon: HeartPulse,
        intro: 'Textbooks for B.Sc Nursing, GNM and nursing-officer exam preparation.',
        items: [
            { name: 'Open RN nursing textbooks', by: 'Open RN (Wisconsin Technical College System), on NCBI Bookshelf', what: 'Nursing Fundamentals, Nursing Pharmacology, Nursing Skills, Mental Health and Community Concepts, Management and Professional Concepts, and more.', href: 'https://ncbi.nlm.nih.gov/books/n/openrncollect', licence: 'Free; most titles CC BY 4.0, some CC BY-NC-SA (each book shows its licence)' },
            { name: 'OpenStax nursing series', by: 'OpenStax (Rice University)', what: 'An eight-book nursing series, completed in 2024: browse the nursing subjects on the OpenStax site.', href: 'https://openstax.org', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Pharmacology for Nurses', by: 'OpenStax (Rice University)', what: 'Drug classes, nursing responsibilities and patient teaching.', href: 'https://openstax.org/books/pharmacology/pages/preface', licence: 'Free to read and download for your own study (CC BY-NC-SA 4.0)' },
            { name: 'Clinical Procedures for Safer Patient Care', by: 'BCcampus Open Education', what: 'Step-by-step clinical procedures: infection control, vital signs, medication administration, wound care.', href: 'https://collection.bccampus.ca/textbook/mgn77MdK', licence: 'Openly licensed (CC BY 4.0)' },
        ],
    },
    {
        id: 'guidelines', title: 'Indian guidelines and national programmes', icon: ShieldCheck,
        intro: 'The official sources UPSC CMS Paper 2, community medicine, nursing and CHO exams draw on.',
        items: [
            { name: 'ICMR guidelines and Standard Treatment Workflows', by: 'Indian Council of Medical Research', what: 'National treatment workflows, ethical guidelines for biomedical research (2017) and disease guidelines.', href: 'https://www.icmr.gov.in', licence: 'Free; ICMR allows reproduction with acknowledgement' },
            { name: 'National TB Elimination Programme (NTEP)', by: 'Central TB Division, MoHFW', what: 'Technical and operational guidelines for TB care, diagnosis and treatment in India.', href: 'https://tbcindia.mohfw.gov.in', licence: 'Free to read' },
            { name: 'National Centre for Disease Control', by: 'NCDC, MoHFW', what: 'Guidelines on outbreaks, surveillance (IDSP), zoonoses and communicable diseases.', href: 'https://ncdc.mohfw.gov.in', licence: 'Free to read' },
            { name: 'WHO publications', by: 'World Health Organization', what: 'Global guidelines, the Essential Medicines List and technical documents.', href: 'https://www.who.int/publications', licence: 'Free to read (CC BY-NC-SA 3.0 IGO)' },
        ],
    },
    {
        id: 'research', title: 'Research methods (BCBR, theses)', icon: FlaskConical,
        intro: 'For postgraduates doing a thesis and the BCBR course.',
        items: [
            { name: 'Basic Course in Biomedical Research (BCBR)', by: 'ICMR–National Institute of Epidemiology, on NPTEL', what: 'The official course page: lectures, assignments, registration and the final exam.', href: 'https://nie.gov.in/pages/basic-course-in-biomedical-research', licence: 'Free to watch; exam fee on the page' },
            { name: 'EQUATOR Network reporting guidelines', by: 'EQUATOR Network', what: 'CONSORT, STROBE, PRISMA, STARD and other reporting checklists for papers and theses.', href: 'https://www.equator-network.org', licence: 'Free to read' },
            { name: 'NCBI Bookshelf', by: 'US National Library of Medicine', what: 'Free online books and reports in medicine and the life sciences; each book states its own terms.', href: 'https://www.ncbi.nlm.nih.gov/books/', licence: 'Free to read' },
        ],
    },
    {
        id: 'references', title: 'Drug, disease and patient-education references', icon: Stethoscope,
        intro: 'Reliable free references for clinical facts and patient teaching.',
        items: [
            { name: 'MedlinePlus', by: 'US National Library of Medicine', what: 'Plain-language health topics, drug information and a medical encyclopedia.', href: 'https://medlineplus.gov', licence: 'Free to read (some parts licensed from others)' },
            { name: 'CDC', by: 'US Centers for Disease Control and Prevention', what: 'Infection control, vaccines, travel health and disease fact sheets.', href: 'https://www.cdc.gov', licence: 'Free; mostly public domain' },
            { name: 'National Cancer Institute (PDQ)', by: 'US National Cancer Institute', what: 'Cancer summaries for health professionals and patients.', href: 'https://www.cancer.gov', licence: 'Free to read' },
        ],
    },
    {
        id: 'images', title: 'Free medical images and diagrams', icon: Library,
        intro: 'For notes, presentations and revision cards (check each file\'s licence before reuse).',
        items: [
            { name: 'Servier Medical Art', by: 'Servier', what: 'Thousands of medical drawings: anatomy, cells, organs, procedures.', href: 'https://smart.servier.com/', licence: 'Free (CC BY 4.0)' },
            { name: "Gray's Anatomy plates", by: 'Wikimedia Commons', what: "The classic 1918 Gray's Anatomy illustrations.", href: 'https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy_plates', licence: 'Public domain' },
        ],
    },
];

const FAQS = [
    { q: 'Are these really free and legal?', a: 'Yes. Every link goes to the publisher\'s own site, where the book or guideline is free to read and, for most, to download for your own study.' },
    { q: 'Can I share the PDFs?', a: 'Follow each publisher\'s licence. Openly licensed books (CC BY, CC BY-SA) may be shared with credit; non-commercial ones (CC BY-NC-SA, such as OpenStax) may be shared for free, non-commercial study only.' },
    { q: 'Why does CrackCMS not host the files?', a: 'Several licences do not allow a paid platform to redistribute or reuse the books, so we link to the publishers instead. You always get the latest edition that way.' },
    { q: 'Which book should I start with?', a: 'For first-year subjects, OpenStax Anatomy and Physiology 2e and Microbiology. For nursing, the Open RN collection. For PSM and community health, the NTEP, NCDC and ICMR guidelines.' },
];

export default function FreeMedicalBooksPage() {
    const url = `${siteUrl}/free-medical-books`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            { '@type': 'CollectionPage', name: TITLE, description: DESCRIPTION, url, inLanguage: 'en-IN',
              publisher: { '@type': 'Organization', name: siteName, url: siteUrl } },
            { '@type': 'FAQPage',
              mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            { '@type': 'BreadcrumbList',
              itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                  { '@type': 'ListItem', position: 2, name: 'Free medical books', item: url },
              ] },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Free medical books', path: '/free-medical-books' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Library className="h-3.5 w-3.5" aria-hidden="true" /> Free library
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{TITLE}</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        Textbooks, national guidelines and image libraries that are free from their publishers, picked for MBBS,
                        nursing, PG and research-methods students. Every link opens the publisher&apos;s own copy.
                    </p>
                    <nav aria-label="Sections" className="mt-5 flex flex-wrap gap-2">
                        {SECTIONS.map((section) => (
                            <a key={section.id} href={`#${section.id}`} className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted/50">
                                {section.title}
                            </a>
                        ))}
                    </nav>
                </header>

                {/* A div: the root layout already provides the page's main landmark. */}
                <div className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <Link href="/library" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 hover:bg-primary/10">
                        <span>
                            <span className="block font-semibold">Search the CrackCMS Library</span>
                            <span className="block text-sm text-muted-foreground">Thousands of open-access reviews, guidelines and books by subject and exam, each with its licence.</span>
                        </span>
                        <span className="text-sm font-semibold text-primary">Open the library →</span>
                    </Link>
                    {SECTIONS.map((section) => (
                        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-24">
                            <h2 id={`${section.id}-title`} className="flex items-center gap-2 text-2xl font-bold">
                                <section.icon className="h-6 w-6 text-primary" aria-hidden="true" /> {section.title}
                            </h2>
                            <p className="mt-2 max-w-3xl text-muted-foreground">{section.intro}</p>
                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                                {section.items.map((item) => (
                                    <a key={item.name} href={item.href} target="_blank" rel="noopener noreferrer"
                                        className="group rounded-2xl border border-border p-5 transition-colors hover:border-primary/40">
                                        <span className="flex items-start justify-between gap-3">
                                            <span className="font-semibold group-hover:underline">{item.name}</span>
                                            <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                        </span>
                                        <span className="mt-0.5 block text-xs text-muted-foreground">{item.by}</span>
                                        <span className="mt-2 block text-sm text-muted-foreground">{item.what}</span>
                                        <span className="mt-3 inline-block rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                            {item.licence}
                                        </span>
                                    </a>
                                ))}
                            </div>
                        </section>
                    ))}

                    <section aria-labelledby="practise-title" className="rounded-2xl border border-primary/30 bg-primary/5 p-6">
                        <h2 id="practise-title" className="text-xl font-bold">Read, then practise</h2>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Test what you read with exam-style questions: UPSC CMS and NEET PG banks, an original nursing bank, BCBR
                            practice and an AI tutor that answers for your exam.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Link href="/register" className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Create a free account</Link>
                            <Link href="/nursing" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">Nursing practice</Link>
                            <Link href="/bcbr" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">BCBR practice</Link>
                        </div>
                    </section>

                    <section aria-labelledby="faq-title">
                        <h2 id="faq-title" className="text-2xl font-bold">Questions</h2>
                        <dl className="mt-4 space-y-4">
                            {FAQS.map((f) => (
                                <div key={f.q} className="rounded-2xl border border-border p-5">
                                    <dt className="font-semibold">{f.q}</dt>
                                    <dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </div>
            </div>
        </>
    );
}
