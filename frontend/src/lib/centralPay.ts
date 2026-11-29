/**
 * Central government pay for the UPSC CMS salary pages (/cms/salary, /tools/upsc-cms-salary-calculator): every rate
 * with its official source. The 7th Pay Commission's pay matrix still applies: the 8th Pay Commission (constituted
 * 3 November 2025, report due within 18 months) had not reported when these were checked.
 *
 * Update DA when the Government announces a revision (for January and for July). Pure data and arithmetic, so
 * tests/unit/central-pay.test.ts can check every figure.
 */

export const PAY_CHECKED_ON = '2026-11-29';

export interface PaySource {
    label: string;
    url: string;
}

/** Dearness allowance: 63% of basic pay from 1 July 2026 (60% from 1 January 2026, 58% from 1 July 2025). */
export const DA = {
    rate: 0.63,
    from: '1 July 2026',
    source: { label: 'PIB, Cabinet approves DA at 63% from 01.07.2026 (28 Oct 2026)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2329485' },
} as const;

export type CityClass = 'X' | 'Y' | 'Z';

/**
 * House rent allowance by city class. The 7th Pay Commission set 24/16/8%, to be raised when DA crossed 25% and
 * again when it crossed 50% (PIB, 28 June 2017); DA crossed 50% on 1 January 2024, so 30/20/10% applies.
 */
export const HRA_RATES: Record<CityClass, number> = { X: 0.30, Y: 0.20, Z: 0.10 };
export const HRA_SOURCES: PaySource[] = [
    { label: 'PIB, 7th CPC allowances: HRA raised when DA crosses 25% and 50% (28 Jun 2017)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1494013' },
    { label: 'PIB, DA at 50% from 01.01.2024 (7 Mar 2024)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2012369' },
];

/**
 * Transport allowance for Pay Level 9 and above: ₹7,200 a month in the cities with the higher rate, ₹3,600
 * elsewhere, plus DA on it (DoE OM 21/5/2017-E.II(B), 7 July 2017; "fully DA-indexed", PIB 28 June 2017).
 */
export const TRANSPORT_ALLOWANCE = { higherCities: 7200, elsewhere: 3600 } as const;

/** Non-practising allowance: 20% of basic pay, as long as basic pay plus NPA does not exceed ₹2,37,500. */
export const NPA = {
    rate: 0.20,
    ceiling: 237500,
    source: { label: 'PIB, Lok Sabha reply on NPA for doctors (26 Jul 2019)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1580414' },
} as const;

/** Entry basic pay of the pay levels the CMS pages use (7th CPC pay matrix). */
export const PAY_LEVEL_ENTRY: Record<'10' | '11' | '12' | '13', number> = {
    '10': 56100,
    '11': 67700,
    '12': 78800,
    '13': 123100,
};

/** 7th CPC: one 3% increment a year of service, rounded to the nearest ₹100. */
export function basicAfterYears(startingBasic: number, years: number): number {
    const y = Math.max(0, Math.floor(years));
    return Math.round((startingBasic * Math.pow(1.03, y)) / 100) * 100;
}

/** NPA for a basic pay: 20%, cut so that basic pay plus NPA stays within the ceiling. */
export function npaFor(basic: number): number {
    return Math.max(0, Math.min(basic * NPA.rate, NPA.ceiling - basic));
}

export interface GrossPayInput {
    basic: number;
    city: CityClass;
    /** Posted in one of the cities with the higher transport allowance. */
    higherTransportCity: boolean;
    /** Doctors who do not practise privately get NPA. */
    withNpa: boolean;
    /** In government accommodation: no HRA. */
    governmentHousing?: boolean;
}

export interface GrossPay {
    basic: number;
    npa: number;
    da: number;
    hra: number;
    transport: number;
    total: number;
}

/**
 * Gross monthly pay before deductions (NPS contribution, CGHS subscription, income tax). DA is applied to basic pay
 * plus NPA, as the NPA orders treat NPA as pay for DA; HRA to basic pay; DA also to the transport allowance.
 */
export function grossMonthlyPay(input: GrossPayInput): GrossPay {
    const basic = input.basic;
    const npa = input.withNpa ? npaFor(basic) : 0;
    const da = (basic + npa) * DA.rate;
    const hra = input.governmentHousing ? 0 : basic * HRA_RATES[input.city];
    const transportBase = input.higherTransportCity ? TRANSPORT_ALLOWANCE.higherCities : TRANSPORT_ALLOWANCE.elsewhere;
    const transport = transportBase * (1 + DA.rate);
    return {
        basic,
        npa: Math.round(npa),
        da: Math.round(da),
        hra: Math.round(hra),
        transport: Math.round(transport),
        total: Math.round(basic + npa + da + hra + transport),
    };
}

/** "₹1,38,298" (Indian digit grouping). */
export const rupees = (amount: number): string => `₹${Math.round(amount).toLocaleString('en-IN')}`;
