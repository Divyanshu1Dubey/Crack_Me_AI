import { ExamLandingLayout, buildExamMetadata, type ExamLandingContent } from '@/components/ExamLandingLayout';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CMS_PYQ_COUNT, CMS_PYQ_PHRASE } from '@/lib/bankStats';

const content: ExamLandingContent = {
    slug: 'government-doctor-jobs',
    name: 'Government Doctor Jobs',
    fullName: 'Central & State Government MBBS Doctor Posts',
    title: 'Government Doctor Jobs 2026 — Medical Officer, Specialist, GDMO Posts',
    description: 'Latest 2026 government doctor jobs guide for MBBS — UPSC CMS, state PSCs, AIIMS, ESIC, Railways & Defence. Salary, eligibility, and PYQs.',
    tagline: 'Find central and state government MBBS doctor vacancies in one place — UPSC CMS, AIIMS, PSCs, NHM, ESIC, Defence, Railways.',
    heroBullets: [
        'Verified openings for MBBS doctors, each checked against its official notification',
        'Deadlines, eligibility and salary (where published) for each listed post',
        `${CMS_PYQ_PHRASE} for the central Medical Officer exam`,
        'AI tutor that explains selection-pattern differences',
    ],
    // Pay facts the FAQ below already states; the old tiles (500+ vacancies,
    // 28 states, weekly updates) had no data behind them.
    stats: [
        { number: 'Level 10', label: 'Entry pay level (7th CPC)' },
        { number: '₹56,100', label: 'Starting basic pay' },
        { number: '20%', label: 'Non-practising allowance' },
        { number: CMS_PYQ_COUNT, label: 'UPSC CMS PYQs' },
    ],
    pattern: [
        { label: 'UPSC CMS', value: '240 MCQs, 2 papers, one-third negative marking (pen-and-paper, OMR answer sheet)' },
        { label: 'State PSC MO', value: '100-200 MCQs, 60-120 min, varies by state' },
        { label: 'AIIMS / PGIMER MO', value: 'CBT 100 MCQs, 90 min' },
        { label: 'ESIC IMO Gr-II', value: 'CBT 100 MCQs, 60 min' },
        { label: 'RRB Medical Practitioner', value: 'CBT, varies by RRB zone' },
    ],
    eligibility: [
        { label: 'MBBS', value: 'From an NMC-recognised college' },
        { label: 'Internship', value: 'Completed (for most posts)' },
        { label: 'Registration', value: 'Permanent or provisional NMC / State Medical Council' },
        { label: 'Age', value: '21-40 years (relaxation as per category)' },
        { label: 'Domicile', value: 'Required for some state posts' },
    ],
    syllabus: [
        { subject: 'General Medicine', weight: '~25%', topics: 'Cardiology, Respiratory, GI, Infectious, Endocrinology' },
        { subject: 'General Surgery', weight: '~15%', topics: 'Common surgical conditions, Trauma, Oncology basics' },
        { subject: 'Paediatrics', weight: '~10%', topics: 'Neonatology, Immunisation, Common infections' },
        { subject: 'OBG', weight: '~10%', topics: 'Antenatal care, High-risk pregnancy, Contraception' },
        { subject: 'PSM / Community Medicine', weight: '~20%', topics: 'Epidemiology, NHM programmes, Biostatistics' },
        { subject: 'Pre-clinical subjects', weight: '~10%', topics: 'Anatomy, Physiology, Biochemistry basics' },
        { subject: 'GK / Reasoning (state PSCs)', weight: '~10%', topics: 'Current affairs, Polity, History, Geography' },
    ],
    books: [
        { name: 'Harrison + Park + Ghai', author: 'Standard authors', why: 'Core MBBS textbooks.' },
        { name: 'Review of PSM (Vivek Jain)', author: 'Vivek Jain', why: 'Highest-yield PSM book.' },
        { name: 'State PSC solved papers', author: 'Various', why: 'Pattern-specific practice.' },
        { name: 'Lucent\'s GK', author: 'Lucent', why: 'For GK portion of state PSCs.' },
    ],
    faqs: [
        { q: 'What are the best government doctor jobs after MBBS?', a: 'Top picks: UPSC CMS (highest pay & prestige), AIIMS/PGIMER MO, ESIC IMO, state PSC Medical Officer, NHM Medical Officer, and Defence Medical Corps.' },
        { q: 'What is the salary of a government doctor?', a: 'Entry-level Medical Officers earn ₹56,100-₹1,77,500 (Pay Level 10) plus NPA 20%, rural allowance, and HRA. Specialists earn up to Pay Level 11 (₹67,700-2,08,700).' },
        { q: 'How to apply for government doctor jobs?', a: 'Apply via UPSC (for CMS), state PSCs, AIIMS/PGIMER portals, ESIC recruitment portal, NHM state websites, or Railway Recruitment Board (RRB) portals.' },
        { q: 'Which government doctor job has the easiest exam?', a: 'NHM and ESIC recruitments typically have shorter, more predictable papers. State PSC MO posts add GK which makes them more competitive.' },
        { q: 'Does CrackCMS track live government doctor vacancies?', a: 'Yes. The verified openings page lists vacancies for MBBS doctors that the team checked against the official notification, with the deadline and the official apply link; signed-in students can also bookmark them.' },
    ],
    accentFrom: 'from-slate-700',
    accentTo: 'to-zinc-900',
    emoji: '🏛️',
    // The bank that prepares for the central MO exam is UPSC CMS.
    pyqCount: `${CMS_PYQ_COUNT} UPSC CMS`,
    secondaryCta: { label: 'Verified openings', href: '/government-doctor-jobs/openings' },
};

export const metadata = buildExamMetadata(content);

export default function GovDoctorJobsPage() {
    return (
        <>
            <ExamLandingLayout content={content}>
                <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
                    <h2 className="text-2xl font-bold mb-6">Popular Government Doctor Career Paths</h2>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Link href="/cms/salary" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Salary</p>
                            <p className="mt-1 font-semibold group-hover:underline">UPSC CMS Salary & Promotion <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">Pay structure, NPA, career growth from MO to DGHS</p>
                        </Link>
                        <Link href="/medical-officer" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">MO Exam Prep</p>
                            <p className="mt-1 font-semibold group-hover:underline">Medical Officer Exam Prep <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">{CMS_PYQ_COUNT} UPSC CMS PYQs, core MO subjects, AI tutor</p>
                        </Link>
                        <Link href="/cms" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">UPSC CMS</p>
                            <p className="mt-1 font-semibold group-hover:underline">Prepare for UPSC CMS <ArrowRight className="inline ml-1 h-3 w-3" /></p>
                            <p className="mt-1 text-xs text-muted-foreground">Central government MO posts through UPSC</p>
                        </Link>
                    </div>
                </div>
            </ExamLandingLayout>
        </>
    );
}
