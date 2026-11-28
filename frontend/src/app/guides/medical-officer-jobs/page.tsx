import Link from 'next/link';
import { GuideLayout, buildGuideMetadata } from '@/components/GuideLayout';
import type { Metadata } from 'next';
import { CMS_PYQ_PHRASE } from '@/lib/bankStats';

const title = 'Government Medical Officer Jobs After MBBS — Salary, Posts, Eligibility';
const description = 'Central and state government doctor posts after MBBS: UPSC CMS, AIIMS, ESIC, state recruiters, NHM, Railways and the armed forces, with pay levels and where to apply.';
const slug = 'medical-officer-jobs';

export const metadata: Metadata = buildGuideMetadata({ title, description, slug });

// Vacancies, exam formats and dates change with every notification: this guide names who recruits and where the
// official notices appear, and links the verified openings board for current posts. (2026-11-29: unsourced vacancy
// counts, a dead armed-forces address and a false claim about our question bank were removed.)
const faqs = [
    { q: 'What pay level do government medical officers start at?', a: 'Most entry posts for MBBS doctors in central services are at Pay Level 10 of the pay matrix, with basic pay from ₹56,100 and a non-practising allowance of 20% of basic pay. State posts follow each state\'s own pay rules.' },
    { q: 'Can final-year MBBS students or interns apply for government doctor jobs?', a: 'It depends on the recruitment. Each notification states whether candidates still in the final year or the internship may apply, and by when they must complete it. For UPSC CMS, read the eligibility section of the current notification, or use our eligibility checker.' },
    { q: 'How do I apply for UPSC CMS?', a: 'Online on UPSC\'s website, while the application window of that year\'s notification is open. UPSC gives the dates in its annual calendar and in the notification.' },
];

export default function MedicalOfficerJobsGuide() {
    return (
        <GuideLayout
            title={title}
            description={description}
            slug={slug}
            heading="Government Medical Officer Jobs After MBBS"
            lede="The main routes into government service after MBBS: who recruits, the pay level where it is fixed nationally, and where the official notices appear."
            author="CrackCMS Editorial Team"
            lastUpdated="November 29, 2026"
            readingTime="6 min"
            faqs={faqs}
        >
            <p>
                Vacancies, exam formats and dates change with every notification, so this guide does not quote them. For
                current posts, see the <Link href="/government-doctor-jobs/openings">verified government doctor openings</Link>,
                each checked against its official notification.
            </p>

            <h2>Why pursue a government doctor job?</h2>
            <ul>
                <li><strong>Job security:</strong> permanent posts in central and state government services.</li>
                <li><strong>Pay:</strong> central posts follow the pay matrix; most entry medical officer posts are at Pay Level 10, with a non-practising allowance (NPA) of 20% of basic pay.</li>
                <li><strong>Public service:</strong> work in the public health system and its national health programmes.</li>
                <li><strong>Postgraduate seats:</strong> many states reserve some postgraduate seats for doctors in their own service; the rules differ by state.</li>
            </ul>

            <h2>Central Government MBBS Doctor Posts</h2>

            <h3>UPSC CMS — Combined Medical Services</h3>
            <ul>
                <li><strong>Posts:</strong> General Duty Medical Officers in the Central Health Service, Assistant Divisional Medical Officers in the Railways, and General Duty Medical Officers in Delhi&apos;s municipal bodies (each year&apos;s notification lists its posts)</li>
                <li><strong>Salary:</strong> Pay Level 10 (₹56,100 - ₹1,77,500) + 20% NPA + allowances</li>
                <li><strong>Exam:</strong> 240 MCQs (2 papers), one-third negative marking, pen-and-paper test with an OMR answer sheet</li>
                <li><strong>Apply:</strong> upsc.gov.in, when that year&apos;s notification is out</li>
                <li><strong>Vacancies:</strong> announced in each notification</li>
            </ul>
            <p>Preparation: <Link href="/cms">UPSC CMS</Link>, with past papers, mock tests and the AI tutor.</p>

            <h3>AIIMS</h3>
            <ul>
                <li><strong>Posts:</strong> advertised by each AIIMS institute, for example junior resident (non-academic) posts for MBBS graduates</li>
                <li><strong>Selection and pay:</strong> as stated in each advertisement</li>
                <li><strong>Apply:</strong> aiimsexams.ac.in (AIIMS New Delhi) and each AIIMS institute&apos;s own website</li>
            </ul>

            <h3>ESIC (Employees&apos; State Insurance Corporation) — IMO Gr-II</h3>
            <ul>
                <li><strong>Posts:</strong> Insurance Medical Officer Grade II</li>
                <li><strong>Salary:</strong> Pay Level 10 + NPA</li>
                <li><strong>Selection:</strong> as stated in each notice</li>
                <li><strong>Apply:</strong> esic.gov.in/recruitments</li>
            </ul>

            <h3>NHM (National Health Mission)</h3>
            <ul>
                <li><strong>Posts:</strong> medical officer and specialist posts, usually on contract, recruited by each state&apos;s health mission</li>
                <li><strong>Pay:</strong> fixed in each state&apos;s advertisement</li>
                <li><strong>Apply:</strong> state NHM websites</li>
            </ul>

            <h3>Armed Forces Medical Services</h3>
            <ul>
                <li><strong>Posts:</strong> Short Service Commission as a medical officer, commissioned as Captain or the equivalent rank in the Navy and Air Force</li>
                <li><strong>Salary:</strong> Pay Level 10B (₹61,300 - ₹1,93,900) + Military Service Pay + NPA</li>
                <li><strong>Apply:</strong> the Armed Forces Medical Services recruitment portal of the Ministry of Defence, join.afms.gov.in</li>
                <li><strong>Selection:</strong> as set out in each notice on that portal</li>
            </ul>

            <h3>Railways</h3>
            <p>Assistant Divisional Medical Officer posts in the Railways are filled through UPSC CMS (above).</p>

            <h2>State Government MBBS Doctor Posts</h2>
            <p>
                Every state recruits medical officers, through its public service commission or a dedicated health recruitment
                board (Tamil Nadu, for example, recruits through its Medical Services Recruitment Board). Which body recruits,
                the exam and the pay are set out in each state&apos;s notification. The{' '}
                <Link href="/government-doctor-jobs/openings">verified openings board</Link> links each current post to its
                official notice.
            </p>

            <h2>Salary — what makes up the pay</h2>
            <p>For a central post at Pay Level 10:</p>
            <ul>
                <li>Basic pay: from ₹56,100</li>
                <li>Non-practising allowance (NPA): 20% of basic pay</li>
                <li>Dearness allowance and house rent allowance: percentages that the Government revises; HRA depends on the city</li>
            </ul>
            <p>
                The <Link href="/tools/upsc-cms-salary-calculator">UPSC CMS salary calculator</Link> adds these up for a given
                city and year.
            </p>

            <h2>How to apply</h2>
            <ol>
                <li><strong>UPSC CMS:</strong> upsc.gov.in, when the year&apos;s notification is out</li>
                <li><strong>ESIC:</strong> esic.gov.in/recruitments</li>
                <li><strong>AIIMS:</strong> aiimsexams.ac.in and each AIIMS institute&apos;s website</li>
                <li><strong>State posts:</strong> the state&apos;s public service commission or health recruitment board</li>
                <li><strong>NHM:</strong> state NHM websites</li>
                <li><strong>Armed forces:</strong> join.afms.gov.in</li>
            </ol>
            <p>Only apply through the recruiting body&apos;s own website, and never pay an agent to apply for you.</p>

            <h2>Why CrackCMS?</h2>
            <p>
                CrackCMS has {CMS_PYQ_PHRASE} with UPSC&apos;s official answer keys where they were published, NEET PG and
                INI-CET questions, an AI tutor that explains answers, and a board of{' '}
                <Link href="/government-doctor-jobs/openings">verified government doctor openings</Link>.
            </p>
        </GuideLayout>
    );
}
