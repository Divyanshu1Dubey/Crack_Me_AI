import { buildGuideMetadata } from '@/components/GuideLayout';
import type { Metadata } from 'next';
import Breadcrumbs from '@/components/Breadcrumbs';
import { DA, HRA_RATES, HRA_SOURCES, NPA, PAY_CHECKED_ON, TRANSPORT_ALLOWANCE, grossMonthlyPay, rupees } from '@/lib/centralPay';
import { jsonLdString } from '@/lib/metadata';
import SalaryCalculator from './SalaryCalculator';

const title = 'UPSC CMS Salary Calculator 2026 — Pay, NPA, DA and HRA';
const description = 'Gross monthly pay of a UPSC CMS medical officer: Pay Level 10 basic pay, 20% NPA, DA at 63% from July 2026, HRA by city class and transport allowance.';
const slug = 'upsc-cms-salary-calculator';

export const metadata: Metadata = buildGuideMetadata({ title, description, slug, path: `/tools/${slug}` });

const pct = (rate: number) => `${Math.round(rate * 100)}%`;
// A newly joined Level 10 medical officer with NPA, in an X city with the higher transport allowance.
const EXAMPLE = grossMonthlyPay({ basic: 56100, city: 'X', higherTransportCity: true, withNpa: true });

const FAQS = [
    {
        q: 'What is the salary of a UPSC CMS Medical Officer?',
        a: `The CMS posts start at Pay Level 10 of the 7th CPC pay matrix (basic pay ₹56,100 to ₹1,77,500). With 20% NPA, DA at ${pct(DA.rate)} (from ${DA.from}), HRA of ${pct(HRA_RATES.X)} in an X city and the transport allowance, the gross pay of a newly joined officer is about ${rupees(EXAMPLE.total)} a month before deductions.`,
    },
    {
        q: 'What is NPA in UPSC CMS?',
        a: `The non-practising allowance is 20% of basic pay for doctors who do not practise privately, as long as basic pay plus NPA does not exceed ${rupees(NPA.ceiling)}. At a basic pay of ₹56,100 it is ₹11,220 a month.`,
    },
    {
        q: 'How is DA calculated?',
        a: `Dearness allowance is a percentage of pay that the Government revises for January and for July: ${pct(DA.rate)} from ${DA.from}. This calculator applies it to basic pay plus NPA, and to the transport allowance.`,
    },
    {
        q: 'Has the 8th Pay Commission changed these figures?',
        a: 'Not yet. The 8th Central Pay Commission was constituted in November 2025 with 18 months to report; until its recommendations are accepted and notified, the 7th CPC pay matrix applies.',
    },
];

export default function UPSCCMSSalaryCalculatorPage() {
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    };
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'UPSC CMS', path: '/cms' }, { name: 'Salary Calculator', path: '/tools/upsc-cms-salary-calculator' }]} />
                </div>
                <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
                    <h1 className="text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">
                        UPSC CMS Salary Calculator 2026
                    </h1>
                    <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
                        The gross monthly pay of a medical officer recruited through UPSC CMS: basic pay, NPA, DA, HRA and the
                        transport allowance, at the rates in force when checked ({PAY_CHECKED_ON}).
                    </p>
                </section>

                <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
                    <SalaryCalculator />

                    <h2 className="text-2xl font-bold mt-12 mb-4">How the pay is made up</h2>
                    <div className="space-y-6 text-muted-foreground">
                        <div>
                            <h3 className="font-bold text-foreground">Pay matrix (7th CPC)</h3>
                            <p>
                                The CMS posts start at Pay Level 10: basic pay from ₹56,100 (on joining) to ₹1,77,500, with an
                                increment of 3% a year. The 8th Pay Commission had not reported when these figures were checked.
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-foreground">Allowances</h3>
                            <ul className="mt-2 space-y-1 list-disc pl-5">
                                <li><strong>NPA:</strong> 20% of basic pay for doctors who do not practise privately, while basic pay plus NPA stays within {rupees(NPA.ceiling)}.</li>
                                <li><strong>DA:</strong> {pct(DA.rate)} from {DA.from}, revised for January and for July.</li>
                                <li><strong>HRA:</strong> {pct(HRA_RATES.X)} of basic pay in X cities, {pct(HRA_RATES.Y)} in Y cities and {pct(HRA_RATES.Z)} in Z cities; not paid in government accommodation.</li>
                                <li><strong>Transport allowance (Level 9 and above):</strong> {rupees(TRANSPORT_ALLOWANCE.higherCities)} a month in the cities with the higher rate, {rupees(TRANSPORT_ALLOWANCE.elsewhere)} elsewhere, plus DA on it.</li>
                            </ul>
                        </div>
                        <div>
                            <h3 className="font-bold text-foreground">Worked example</h3>
                            <p>
                                A newly joined Level 10 officer with NPA, in an X city with the higher transport allowance:
                                basic {rupees(EXAMPLE.basic)} + NPA {rupees(EXAMPLE.npa)} + DA {rupees(EXAMPLE.da)} + HRA {rupees(EXAMPLE.hra)} +
                                transport {rupees(EXAMPLE.transport)} = <strong className="text-foreground">{rupees(EXAMPLE.total)}</strong> a month,
                                before the NPS contribution, CGHS subscription and income tax.
                            </p>
                        </div>
                        <div>
                            <h3 className="font-bold text-foreground">Sources</h3>
                            <ul className="mt-2 space-y-1 list-disc pl-5 text-sm">
                                <li><a href={DA.source.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{DA.source.label}</a></li>
                                {HRA_SOURCES.map((s) => (
                                    <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{s.label}</a></li>
                                ))}
                                <li><a href={NPA.source.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{NPA.source.label}</a></li>
                                <li>Transport allowance: Department of Expenditure OM 21/5/2017-E.II(B), 7 July 2017.</li>
                            </ul>
                        </div>
                    </div>

                    <h2 className="text-2xl font-bold mt-10 mb-4">Frequently Asked Questions</h2>
                    <div className="space-y-4">
                        {FAQS.map((faq) => (
                            <div key={faq.q} className="rounded-xl border border-border bg-card p-5">
                                <h3 className="font-bold text-sm">{faq.q}</h3>
                                <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </>
    );
}
