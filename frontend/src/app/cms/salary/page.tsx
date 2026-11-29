import { buildGuideMetadata } from '@/components/GuideLayout';
import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import { DA, HRA_RATES, HRA_SOURCES, NPA, PAY_CHECKED_ON, TRANSPORT_ALLOWANCE, grossMonthlyPay, rupees, type CityClass } from '@/lib/centralPay';
import { jsonLdString } from '@/lib/metadata';

const title = 'UPSC CMS Salary 2026 — Pay, Allowances, Career Growth & Promotion';
const description = 'UPSC CMS salary 2026: Pay Level 10 basic pay, 20% NPA, DA at 63% from July 2026, HRA by city class, a worked example and the promotion ladder.';
const slug = 'cms-salary';

export const metadata: Metadata = buildGuideMetadata({ title, description, slug, path: '/cms/salary' });

// 2026-11-29: rates from lib/centralPay.ts (official sources, DA 63% from 1 July 2026). The page used to give an
// outdated DA and HRA, list the ADMO as a promotion two levels up (it is the Railways' entry post through CMS) and
// quote unsourced promotion timings, "in-hand" ranges and private-practice earnings (tests/unit/central-pay.test.ts).
const pct = (rate: number) => `${Math.round(rate * 100)}%`;
const CITIES: CityClass[] = ['X', 'Y', 'Z'];
const newOfficer = (city: CityClass, governmentHousing = false) =>
    grossMonthlyPay({ basic: 56100, city, higherTransportCity: city === 'X', withNpa: true, governmentHousing });
const EXAMPLE = newOfficer('X');

const FAQS = [
    {
        q: 'What is the salary of a UPSC CMS Medical Officer in 2026?',
        a: `The CMS posts start at Pay Level 10 (basic pay ₹56,100 to ₹1,77,500). With 20% NPA, DA at ${pct(DA.rate)} from ${DA.from}, HRA of ${pct(HRA_RATES.X)} in an X city and the transport allowance, a newly joined officer's gross pay is about ${rupees(EXAMPLE.total)} a month, before the NPS contribution, CGHS subscription and income tax.`,
    },
    {
        q: 'Does a UPSC CMS officer get Non-Practising Allowance?',
        a: `Yes. Doctors in central government service who do not practise privately get NPA of 20% of basic pay, as long as basic pay plus NPA does not exceed ${rupees(NPA.ceiling)}. Officers of the Central Health Service may not practise privately.`,
    },
    {
        q: 'What is the career growth after UPSC CMS?',
        a: 'In the Central Health Service, the general duty sub-cadre runs Medical Officer, Senior Medical Officer, Chief Medical Officer, Chief Medical Officer (non-functional selection grade) and the Senior Administrative Grade. Under the Dynamic Assured Career Progression (DACP) scheme, promotion up to the Senior Administrative Grade is time-bound and not linked to vacancies.',
    },
    {
        q: 'What is the salary of an ADMO through UPSC CMS?',
        a: 'Assistant Divisional Medical Officer is the post through which CMS candidates enter the Indian Railway Health Service. Like the other CMS posts it starts at Pay Level 10, so the same basic pay, NPA and allowances apply.',
    },
    {
        q: 'Do UPSC CMS officers get government quarters?',
        a: `Where government accommodation is allotted, HRA is not paid. Otherwise HRA is ${pct(HRA_RATES.X)}, ${pct(HRA_RATES.Y)} or ${pct(HRA_RATES.Z)} of basic pay, by the class of the city.`,
    },
];

export default function CMSSalaryPage() {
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
                    <Breadcrumbs items={[{ name: 'UPSC CMS', path: '/cms' }, { name: 'Salary & Career', path: '/cms/salary' }]} />
                </div>
                <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
                    <h1 className="text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">
                        UPSC CMS Salary 2026 — Pay, Allowances &amp; Career Growth
                    </h1>
                    <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
                        UPSC CMS recruits General Duty Medical Officers for the Central Health Service, Assistant Divisional
                        Medical Officers for the Railways and General Duty Medical Officers for Delhi&apos;s municipal bodies. The
                        posts start at Pay Level 10 of the 7th Pay Commission&apos;s pay matrix. Rates as checked on {PAY_CHECKED_ON}.
                    </p>
                </section>

                <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
                    <h2 className="text-2xl font-bold mb-4">Gross monthly pay of a newly joined officer</h2>
                    <p className="text-muted-foreground mb-6">
                        Pay Level 10, basic pay ₹56,100, with NPA; the X city with the higher transport allowance, the Y and Z
                        cities with the other rate. Before deductions.
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse rounded-xl border border-border overflow-hidden">
                            <thead>
                                <tr className="bg-muted">
                                    {['City class', 'Basic + NPA', 'DA', 'HRA', 'Transport', 'Gross a month'].map((h) => (
                                        <th key={h} className="border border-border px-4 py-3 text-left text-sm font-bold">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {CITIES.map((city) => {
                                    const pay = newOfficer(city);
                                    return (
                                        <tr key={city}>
                                            <td className="border border-border px-4 py-3">{city} city</td>
                                            <td className="border border-border px-4 py-3">{rupees(pay.basic + pay.npa)}</td>
                                            <td className="border border-border px-4 py-3">{rupees(pay.da)}</td>
                                            <td className="border border-border px-4 py-3">{rupees(pay.hra)}</td>
                                            <td className="border border-border px-4 py-3">{rupees(pay.transport)}</td>
                                            <td className="border border-border px-4 py-3 font-semibold">{rupees(pay.total)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-4 text-sm text-muted-foreground">
                        Try other levels, years of service and cities in the{' '}
                        <Link href="/tools/upsc-cms-salary-calculator" className="font-medium text-primary hover:underline">UPSC CMS salary calculator</Link>.
                    </p>

                    <h2 className="text-2xl font-bold mt-10 mb-4">Allowances</h2>
                    <ul className="space-y-3 text-muted-foreground">
                        <li><strong>Non-practising allowance (NPA):</strong> 20% of basic pay for doctors who do not practise privately, while basic pay plus NPA stays within {rupees(NPA.ceiling)}.</li>
                        <li><strong>Dearness allowance (DA):</strong> {pct(DA.rate)} from {DA.from}, revised for January and for July.</li>
                        <li><strong>House rent allowance (HRA):</strong> {pct(HRA_RATES.X)}, {pct(HRA_RATES.Y)} or {pct(HRA_RATES.Z)} of basic pay in X, Y and Z cities; not paid in government accommodation.</li>
                        <li><strong>Transport allowance:</strong> {rupees(TRANSPORT_ALLOWANCE.higherCities)} a month in the cities with the higher rate and {rupees(TRANSPORT_ALLOWANCE.elsewhere)} elsewhere, plus DA on it.</li>
                    </ul>
                    <p className="mt-4 text-sm text-muted-foreground">
                        The 8th Central Pay Commission was constituted in November 2025 with 18 months to report; until its
                        recommendations are accepted and notified, the 7th CPC pay matrix applies.
                    </p>

                    <h2 className="text-2xl font-bold mt-10 mb-4">Promotion</h2>
                    <div className="space-y-4 text-muted-foreground">
                        <p>
                            <strong className="text-foreground">Central Health Service (general duty sub-cadre):</strong> Medical Officer,
                            Senior Medical Officer, Chief Medical Officer, Chief Medical Officer (non-functional selection grade), then
                            the Senior Administrative Grade. Under the Dynamic Assured Career Progression (DACP) scheme, promotion up
                            to the Senior Administrative Grade is time-bound and not linked to vacancies. These grades are usually
                            placed at Pay Levels 10, 11, 12, 13 and 14; the CHS rules give the exact terms.
                        </p>
                        <p>
                            <strong className="text-foreground">Railways:</strong> CMS candidates join the Indian Railway Health Service as
                            Assistant Divisional Medical Officers. Senior posts include Chief Medical Superintendent (Senior
                            Administrative Grade) and Principal Chief Medical Director; the Director General, Railway Health Services
                            heads the service.
                        </p>
                    </div>

                    <h2 className="text-2xl font-bold mt-10 mb-4">Sources</h2>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        <li><a href={DA.source.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{DA.source.label}</a></li>
                        {HRA_SOURCES.map((s) => (
                            <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{s.label}</a></li>
                        ))}
                        <li><a href={NPA.source.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{NPA.source.label}</a></li>
                        <li><a href="https://www.pib.gov.in/newsite/erelcontent.aspx?relid=98744" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PIB, DACP for CHS doctors up to CMO (NFSG) and SAG (27 Aug 2013)</a></li>
                        <li><a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2207481" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PIB, UPSC CMS 2025 final result: the posts (22 Dec 2025)</a></li>
                        <li><a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=1636767" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PIB, Director General, Railway Health Services (6 Jul 2020)</a></li>
                    </ul>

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
