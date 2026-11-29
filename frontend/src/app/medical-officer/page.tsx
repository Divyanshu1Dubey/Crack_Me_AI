import { ExamLandingLayout, buildExamMetadata, type ExamLandingContent } from '@/components/ExamLandingLayout';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { questionBankHref } from '@/lib/seo';
import { CMS_PYQ_COUNT, CMS_PYQ_PHRASE } from '@/lib/bankStats';

const content: ExamLandingContent = {
    slug: 'medical-officer',
    name: 'Medical Officer',
    fullName: 'Medical Officer Recruitment Exams',
    title: 'Medical Officer Exam Preparation — State & Central Govt MO Jobs | CrackCMS',
    description: 'Prepare for Medical Officer recruitment exams — state PSC, NHM, ESIC, Railways & Defence. Practice PYQs, mock tests and AI explanations on CrackCMS.',
    tagline: 'Crack Medical Officer recruitment exams — state PSCs, NHM, ESIC, Railways, Defence. AI-powered MCQs and mock tests.',
    heroBullets: [
        `${CMS_PYQ_PHRASE} — the central Medical Officer recruitment exam`,
        'Core MO subjects covered: Medicine, PSM, Surgery, OBG, Paediatrics',
        'AI tutor explains every answer with public-health context',
        'Mock tests with negative marking and countdown timers',
    ],
    stats: [
        { number: CMS_PYQ_COUNT, label: 'UPSC CMS PYQs' },
        { number: '5', label: 'Core clinical subjects' },
        { number: 'Level 10', label: 'Central MO pay level' },
        { number: 'AI', label: 'Tutor on every question' },
    ],
    pattern: [
        { label: 'Common pattern', value: '100-200 MCQs, 60-120 min, -0.25 or -0.33 negative marking' },
        { label: 'Subjects', value: 'General Medicine, Surgery, Paediatrics, OBG, PSM, G&O, Anatomy, Physiology' },
        { label: 'State variations', value: 'Some states add GK, reasoning, and English (UPPSC, MPPSC pattern)' },
        { label: 'Recruiters', value: 'State PSCs (UPPSC, MPPSC, RPSC, BPSC), NHM, ESIC, DFSS, RRB, AIIMS, PGI' },
        { label: 'Salary', value: 'Pay Level-10 (₹56,100-1,77,500) + NPA + rural allowance' },
    ],
    eligibility: [
        { label: 'Qualifying degree', value: 'MBBS from an NMC-recognised college' },
        { label: 'Registration', value: 'Permanent registration with NMC / State Medical Council' },
        { label: 'Age limit', value: '21-40 years (relaxation for reserved categories)' },
        { label: 'Citizenship', value: 'Indian citizen (some state posts require domicile)' },
    ],
    syllabus: [
        { subject: 'General Medicine', weight: '~25%', topics: 'Cardiology, Respiratory, GI, Infectious diseases, Endocrinology' },
        { subject: 'General Surgery', weight: '~15%', topics: 'Common surgical conditions, Trauma, Oncology' },
        { subject: 'Paediatrics', weight: '~10%', topics: 'Neonatology, Immunisation, Common infections' },
        { subject: 'OBG', weight: '~10%', topics: 'Antenatal care, High-risk pregnancy' },
        { subject: 'PSM / Community Medicine', weight: '~20%', topics: 'Epidemiology, National Health Programmes, Biostatistics' },
        { subject: 'Anatomy, Physiology, Biochemistry', weight: '~10%', topics: 'Basics for clinical reasoning' },
        { subject: 'GK + Reasoning (state PSCs)', weight: '~10%', topics: 'Current affairs, History, Polity (only for some states)' },
    ],
    books: [
        { name: 'Harrison + Park + Ghai', author: 'Standard authors', why: 'Core MBBS textbooks — most MO questions are derivations from these.' },
        { name: 'Review of PSM (Vivek Jain)', author: 'Vivek Jain', why: 'Most-tested PSM book for MO exams.' },
        { name: 'State-specific MCQ books', author: 'Various', why: 'UPPSC, MPPSC, RPSC publish their own MCQ compilations.' },
        { name: 'Lucent\'s GK (for state PSCs)', author: 'Lucent', why: 'Covers General Knowledge portion of state PSC exams.' },
    ],
    faqs: [
        { q: 'What is a Medical Officer exam?', a: 'A Medical Officer exam is conducted by state Public Service Commissions (UPPSC, MPPSC, etc.), central bodies (ESIC, NHM, DFSS), and Railways (RRB) to recruit MBBS doctors for government service.' },
        { q: 'What is the salary of a Medical Officer?', a: 'Central government Medical Officers are paid as per Pay Level-10 (₹56,100 - ₹1,77,500) plus Non-Practising Allowance (NPA), rural allowance, and HRA. State salaries vary.' },
        { q: 'Which is the easiest MO exam?', a: 'State NHM and ESI Corporation recruitments typically have shorter syllabi and predictable MCQ patterns. UPSC CMS is the most prestigious central MO exam.' },
        { q: 'How to crack MO exam in 3 months?', a: 'Solve 3,000+ PYQs, focus on PSM and Medicine (highest weightage), take 6 full mocks, and use AI tutor for reasoning on tricky clinical MCQs.' },
        { q: 'Does CrackCMS cover my state?', a: 'Rajasthan has a practice set for its 2026 medical officer exam; other states do not have state-specific sets yet. Choose State Medical Officer as your exam to practise the 19-subject MBBS bank, and check your state notification for its exact pattern.' },
    ],
    accentFrom: 'from-sky-600',
    accentTo: 'to-blue-700',
    emoji: '🩺',
    pyqCount: `${CMS_PYQ_COUNT} UPSC CMS`,
    pyqHref: questionBankHref('cms'),
};

export const metadata = buildExamMetadata(content);

export default function MedicalOfficerPage() {
    return (
        <>
            <ExamLandingLayout content={content}>
                {/* Rajasthan practice set (tests_engine create_practice_sets, exam track 'state_mo'). The date is from a
                    news report (docs/strategy/crack-cms-8/expansion_exams_and_fields.md [I59], medium-low): say so. */}
                <section aria-labelledby="rajasthan-title" className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
                    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6">
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">New: Rajasthan</p>
                        <h2 id="rajasthan-title" className="mt-1 text-2xl font-bold">Rajasthan medical officer exam 2026: practice set</h2>
                        <p className="mt-2 text-sm text-muted-foreground">
                            A news report gives 13 December 2026 for the RUHS-conducted test for 600 medical officer posts
                            (<a href="https://medicine.careers360.com/articles/ruhs-medical-officer-2026-exam-date" target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">Careers360</a>,
                            updated 14 September 2026). Confirm the date, pattern and syllabus on the official RUHS notice before you plan around it.
                        </p>
                        <ul className="mt-3 space-y-1 text-sm">
                            <li>• 100 single-best-answer questions across the MBBS subjects, from our NEET PG and UPSC CMS banks</li>
                            <li>• Timed at 120 minutes, no negative marking: a practice set, not the official pattern</li>
                            <li>• In the app: choose <strong>State Medical Officer</strong> as your exam, then open Mock Tests</li>
                        </ul>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Link href="/register" className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                                Start free <ArrowRight className="ml-1 h-4 w-4" />
                            </Link>
                            <Link href="/government-doctor-jobs" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                                Government doctor jobs
                            </Link>
                        </div>
                    </div>
                </section>
                <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
                    <h2 className="text-2xl font-bold mb-6">Career Paths After Medical Officer Exam</h2>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Link href="/cms/salary" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Salary</p>
                            <p className="mt-1 font-semibold group-hover:underline">UPSC CMS Salary & Career <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">Pay structure, NPA, promotion hierarchy, in-hand pay</p>
                        </Link>
                        <Link href="/cms" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">UPSC CMS</p>
                            <p className="mt-1 font-semibold group-hover:underline">Prepare for UPSC CMS <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">Central government MO posts through UPSC</p>
                        </Link>
                        <Link href="/government-doctor-jobs" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Jobs</p>
                            <p className="mt-1 font-semibold group-hover:underline">Government Doctor Jobs <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">Central & state MO recruitment opportunities</p>
                        </Link>
                    </div>
                </div>
            </ExamLandingLayout>
        </>
    );
}
