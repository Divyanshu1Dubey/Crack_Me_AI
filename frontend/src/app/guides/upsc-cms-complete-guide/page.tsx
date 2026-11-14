import { GuideLayout, buildGuideMetadata } from '@/components/GuideLayout';
import { CMS_NEGATIVE_MARKING_TEXT, UPSC_CMS_PATTERN } from '@/lib/examPatterns';
import { CMS_CUTOFFS } from '@/lib/cutoffData';
import { CMS_PYQ_PHRASE } from '@/lib/bankStats';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const title = 'UPSC CMS Complete Guide 2026 — Eligibility, Syllabus, Pattern, Books, Salary';
const description = 'Everything about UPSC CMS 2026: eligibility (MBBS, age limit), exam pattern (240 MCQs, one-third negative marking), subject-wise syllabus, recommended books, salary, cutoff, and a 6-month study plan.';
const slug = 'upsc-cms-complete-guide';

export const metadata: Metadata = buildGuideMetadata({ title, description, slug });

const [paper1, paper2] = UPSC_CMS_PATTERN.papers;

// Same approximate figures as the /cms/cutoff/<year> pages (out of 500).
const cutoffRows = Object.values(CMS_CUTOFFS)
    .filter((y) => (y.cutoffs ?? []).length > 0)
    .sort((a, b) => b.year - a.year)
    .map((y) => {
        const get = (cat: string) => y.cutoffs.find((r) => r.category === cat)?.cutoff ?? '—';
        return { year: y.year, general: get('General'), obc: get('OBC'), sc: get('SC'), st: get('ST') };
    });

const faqs = [
    { q: 'What is the full form of UPSC CMS?', a: 'UPSC CMS stands for Union Public Service Commission Combined Medical Services Examination. It is conducted annually to recruit medical officers for central government services.' },
    { q: 'How many papers are there in UPSC CMS?', a: 'UPSC CMS has two papers — Paper I (120 questions) and Paper II (120 questions), each of 120 minutes and 250 marks, taken as a pen-and-paper (offline) objective test with an OMR answer sheet, as in the 2026 examination.' },
    { q: 'What is the negative marking in UPSC CMS?', a: 'One-third of the marks assigned to a question is deducted for each wrong answer. With 250 marks for 120 questions, a correct answer is worth about 2.08 marks and a wrong one costs about 0.69.' },
    { q: 'Can final-year MBBS students apply for UPSC CMS?', a: 'Yes, candidates appearing in the final year of MBBS can apply provisionally, provided they pass the exam before the personality test / document verification.' },
    { q: 'What is the salary of a UPSC CMS Medical Officer?', a: 'Central government Medical Officers appointed through UPSC CMS are paid Pay Level 10 (₹56,100 - ₹1,77,500) plus 20% NPA, HRA, and rural allowance.' },
    { q: 'What is the UPSC CMS 2026 cutoff?', a: 'The UPSC CMS cutoff varies by category. In recent years the General-category written cutoff has been roughly 280-310 out of 500. Check the official UPSC website for the latest cutoffs.' },
];

export default function UPSCCMSGuide() {
    return (
        <GuideLayout
            title={title}
            description={description}
            slug={slug}
            heading="UPSC CMS Complete Guide 2026"
            lede="Everything you need to crack the Combined Medical Services Examination — eligibility, syllabus, pattern, books, salary, cutoff, and a 6-month study plan. Updated for the 2026 cycle."
            author="CrackCMS Editorial Team"
            lastUpdated="July 21, 2026"
            readingTime="12 min"
            faqs={faqs}
        >
            <h2>What is UPSC CMS?</h2>
            <p>
                The <strong>Union Public Service Commission (UPSC) Combined Medical Services (CMS) Examination</strong>{' '}
                is one of India&apos;s most prestigious recruitment exams for MBBS graduates. Conducted annually by UPSC,
                CMS recruits General Duty Medical Officers and Assistant Divisional Medical Officers for central
                government services: the Central Health Service, Railways, the New Delhi Municipal Council and the
                Municipal Corporation of Delhi.
            </p>

            <h3>Key facts</h3>
            <ul>
                <li>Conducting body: Union Public Service Commission (UPSC)</li>
                <li>Frequency: Once a year (notification typically April, exam July)</li>
                <li>Posts: Medical Officer (GDMO), Assistant Divisional Medical Officer, Junior Scale Posts in Railways, MO in MCD</li>
                <li>Approximate vacancies: 800-1,200 per cycle</li>
                <li>Service type: Central Government (Gazetted)</li>
            </ul>

            <h2>UPSC CMS Eligibility 2026</h2>
            <h3>Age limit</h3>
            <p>
                <strong>Upper age limit: 32 years</strong> as on the cut-off date. Relaxations:
            </p>
            <ul>
                <li>SC/ST: 5 years (max 37)</li>
                <li>OBC (non-creamy layer): 3 years (max 35)</li>
                <li>PwD (benchmark disability): 10 years</li>
                <li>Defence services personnel: 5 years</li>
                <li>Ex-servicemen: as per govt rules</li>
            </ul>

            <h3>Educational qualification</h3>
            <p>
                MBBS degree from an NMC-recognised institution. Final-year MBBS students can also apply, but they must
                pass the final exam before the personality test / document verification.
            </p>

            <h3>Nationality</h3>
            <ul>
                <li>Indian citizen, OR</li>
                <li>Subject of Nepal/Bhutan, OR</li>
                <li>Tibetan refugee who came to India before 1 January 1962 with intent to permanently settle, OR</li>
                <li>Person of Indian Origin migrated from Pakistan, Burma, Sri Lanka, East Africa, Vietnam, etc.</li>
            </ul>

            <h2>UPSC CMS Exam Pattern 2026</h2>
            <table>
                <thead>
                    <tr><th>Component</th><th>Detail</th></tr>
                </thead>
                <tbody>
                    <tr><td>Paper I</td><td>{paper1.questions} MCQs, {paper1.durationMinutes} minutes, {paper1.marks} marks</td></tr>
                    <tr><td>Paper II</td><td>{paper2.questions} MCQs, {paper2.durationMinutes} minutes, {paper2.marks} marks</td></tr>
                    <tr><td>Total marks</td><td>{UPSC_CMS_PATTERN.writtenMarks} written + {UPSC_CMS_PATTERN.personalityTestMarks} Personality Test = {UPSC_CMS_PATTERN.totalMarks}</td></tr>
                    <tr><td>Negative marking</td><td>{CMS_NEGATIVE_MARKING_TEXT}</td></tr>
                    <tr><td>Mode</td><td>{UPSC_CMS_PATTERN.mode}</td></tr>
                    <tr><td>Subjects</td><td>Paper I — General Medicine (incl. Cardiology, Neurology, Dermatology, Psychiatry) &amp; Paediatrics; Paper II — Surgery (incl. ENT, Ophthalmology, Traumatology, Orthopaedics), Gynaecology &amp; Obstetrics, PSM</td></tr>
                </tbody>
            </table>

            <h3>Subject-wise distribution</h3>
            <ul>
                <li><strong>Paper I (96 questions on Medicine + 24 on Paediatrics):</strong> Cardiology, Respiratory, GI, Endocrinology, Neurology, Infectious diseases, Nephrology, Psychiatry, Dermatology</li>
                <li><strong>Paper II:</strong> General Surgery (40), OBG (40), PSM / Preventive &amp; Social Medicine (40)</li>
            </ul>

            <h2>UPSC CMS Syllabus 2026 — Subject-wise</h2>

            <h3>General Medicine</h3>
            <ul>
                <li>Cardiology: heart failure, MI, arrhythmias, valvular heart disease</li>
                <li>Respiratory: pneumonia, TB, COPD, asthma, PE</li>
                <li>Gastroenterology: peptic ulcer, IBD, hepatitis, cirrhosis</li>
                <li>Endocrinology: diabetes, thyroid, adrenal</li>
                <li>Neurology: stroke, epilepsy, Parkinson&apos;s, migraine</li>
                <li>Infectious diseases: malaria, dengue, typhoid, HIV, TB</li>
                <li>Nephrology: AKI, CKD, glomerulonephritis</li>
                <li>Haematology: anaemia, leukaemia, lymphoma</li>
            </ul>

            <h3>Paediatrics</h3>
            <ul>
                <li>Neonatology: newborn resuscitation, sepsis, jaundice, prematurity</li>
                <li>Growth &amp; development: milestones, failure to thrive</li>
                <li>Immunisation: NIS schedule, catch-up vaccination</li>
                <li>Common infections: pneumonia, diarrhoea, measles, pertussis</li>
                <li>Congenital heart disease, rheumatic fever</li>
            </ul>

            <h3>Surgery</h3>
            <ul>
                <li>GI surgery: appendicitis, intestinal obstruction, peptic perforation</li>
                <li>Trauma: ATLS principles, fracture management</li>
                <li>Oncology: breast cancer, colon cancer, oral cancer</li>
                <li>Hernia, gallbladder disease, thyroid surgery</li>
                <li>Burns, wounds, ulcers</li>
            </ul>

            <h3>OBG</h3>
            <ul>
                <li>Antenatal care, high-risk pregnancy</li>
                <li>Labour: stages, complications, operative delivery</li>
                <li>Gynaecological oncology: cervical, ovarian, breast cancer</li>
                <li>Contraception, MTP act</li>
            </ul>

            <h3>PSM (Preventive &amp; Social Medicine)</h3>
            <ul>
                <li>Epidemiology, biostatistics</li>
                <li>National Health Programmes: NVBDCP, RNTCP, NACP, RMNCH+A</li>
                <li>Nutrition, immunisation</li>
                <li>Demography, family planning</li>
                <li>Communicable &amp; non-communicable diseases</li>
            </ul>

            <h2>Best Books for UPSC CMS Preparation</h2>
            <ol>
                <li><strong>Harrison&apos;s Principles of Internal Medicine</strong> — gold standard for Medicine. Latest 21st edition.</li>
                <li><strong>Bailey &amp; Love&apos;s Short Practice of Surgery</strong> — definitive Surgery text. Pair with Manipal Manual.</li>
                <li><strong>OP Ghai Essential Pediatrics</strong> — single-volume Pediatrics for UPSC CMS.</li>
                <li><strong>Park&apos;s Textbook of Preventive &amp; Social Medicine</strong> — required for PSM.</li>
                <li><strong>Dutta&apos;s Gynecology and Obstetrics</strong> — most-cited OBG textbook.</li>
                <li><strong>Review of PSM (Vivek Jain)</strong> — high-yield MCQ book for last-mile revision.</li>
                <li><strong>Saxena&apos;s How to Prepare for UPSC CMS</strong> — past-solved papers.</li>
            </ol>

            <h2>UPSC CMS Cutoff &amp; Salary</h2>
            <h3>Recent written cutoffs (approximate, out of {UPSC_CMS_PATTERN.writtenMarks})</h3>
            <table>
                <thead><tr><th>Year</th><th>General</th><th>OBC</th><th>SC</th><th>ST</th></tr></thead>
                <tbody>
                    {cutoffRows.map((r) => (
                        <tr key={r.year}><td>{r.year}</td><td>{r.general}</td><td>{r.obc}</td><td>{r.sc}</td><td>{r.st}</td></tr>
                    ))}
                </tbody>
            </table>
            <p>Verify exact figures in the official UPSC press release on upsc.gov.in.</p>

            <h3>Salary structure</h3>
            <ul>
                <li>Pay Band: Level 10 (7th CPC)</li>
                <li>Basic pay: ₹56,100 - ₹1,77,500</li>
                <li>Non-Practising Allowance (NPA): 20% of basic pay (if not running private practice)</li>
                <li>DA, HRA, rural allowance as applicable</li>
                <li>Approximate gross in-hand: ₹80,000 - ₹1,20,000 per month</li>
            </ul>

            <h2>6-month UPSC CMS study plan</h2>
            <h3>Months 1-2: Foundation</h3>
            <ul>
                <li>Read Harrison Medicine (paper I topics) — 2 chapters/day</li>
                <li>Read Bailey &amp; Love (paper II surgery topics) — 1 chapter/day</li>
                <li>Solve 50 PYQs/day from the topic you studied</li>
                <li>Make one-page revision notes for each topic</li>
            </ul>

            <h3>Months 3-4: PSM + OBG + Paediatrics</h3>
            <ul>
                <li>Read Park PSM cover-to-cover</li>
                <li>Read Ghai Pediatrics + Dutta OBG</li>
                <li>Solve 80 PYQs/day</li>
                <li>Take one full mock test every Sunday</li>
            </ul>

            <h3>Months 5-6: Revision + Mocks</h3>
            <ul>
                <li>Two full mock tests per week (Saturday &amp; Sunday)</li>
                <li>Analyse every mock — identify weak areas and revisit revision notes</li>
                <li>Solve PYQs at the rate of 100/day from a random topic</li>
                <li>Read the last 6 months&apos; UPSC CMS analysis online</li>
            </ul>

            <h2>Why CrackCMS for UPSC CMS?</h2>
            <ul>
                <li>{CMS_PYQ_PHRASE} with AI explanations</li>
                <li>Real-exam simulator with negative marking and 120-min timer</li>
                <li>AI tutor trained on Harrison, Bailey, Ghai, Park, Dutta</li>
                <li>Spaced-repetition flashcards for high-yield mnemonics</li>
                <li>Personalised analytics — see exactly which topics are dragging your rank</li>
            </ul>

            <h2>Essential UPSC CMS Resources</h2>
            <div className="grid gap-4 sm:grid-cols-2">
                <Link href="/cms/exam-pattern" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                    <p className="text-sm font-bold group-hover:underline">UPSC CMS Exam Pattern <ArrowRight className="inline ml-1 h-4 w-4" /></p>
                    <p className="mt-1 text-sm text-muted-foreground">240 MCQs, marking scheme, subject-wise distribution, negative marking rules.</p>
                </Link>
                <Link href="/cms/salary" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                    <p className="text-sm font-bold group-hover:underline">UPSC CMS Salary &amp; Career Growth <ArrowRight className="inline ml-1 h-4 w-4" /></p>
                    <p className="mt-1 text-sm text-muted-foreground">Pay structure, NPA, HRA, promotion hierarchy from MO to DGHS.</p>
                </Link>
                <Link href="/cms/vs-neet-pg" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                    <p className="text-sm font-bold group-hover:underline">UPSC CMS vs NEET PG <ArrowRight className="inline ml-1 h-4 w-4" /></p>
                    <p className="mt-1 text-sm text-muted-foreground">Which exam should you choose? Side-by-side comparison of career tracks, salary, and difficulty.</p>
                </Link>
                <Link href="/cms/cutoff/2026" className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
                    <p className="text-sm font-bold group-hover:underline">UPSC CMS 2026 Cutoff <ArrowRight className="inline ml-1 h-4 w-4" /></p>
                    <p className="mt-1 text-sm text-muted-foreground">Category-wise qualifying marks, previous year trends, and expected cutoff.</p>
                </Link>
            </div>
        </GuideLayout>
    );
}
