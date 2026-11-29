'use client';

import { useState } from 'react';
import {
    DA, HRA_RATES, PAY_LEVEL_ENTRY, TRANSPORT_ALLOWANCE, basicAfterYears, grossMonthlyPay, rupees, type CityClass, type GrossPay,
} from '@/lib/centralPay';

// Kept for older imports: the increment rule now lives with the other pay figures in lib/centralPay.ts.
export { basicAfterYears };

// Pay levels of the CMS posts (7th CPC pay matrix). Level 10 is the entry level of the CMS posts; the Central
// Health Service grades above it are as usually published (Senior Medical Officer, Chief Medical Officer, CMO NFSG).
const PAY_LEVELS: Record<keyof typeof PAY_LEVEL_ENTRY, string> = {
    '10': 'Level 10 (entry: Medical Officer, or ADMO in the Railways)',
    '11': 'Level 11 (Senior Medical Officer)',
    '12': 'Level 12 (Chief Medical Officer)',
    '13': 'Level 13 (CMO, non-functional selection grade)',
};

const pct = (rate: number) => `${Math.round(rate * 100)}%`;

const COMPONENT_LABELS: [keyof GrossPay, string][] = [
    ['basic', 'Basic pay'], ['npa', 'NPA'], ['da', 'DA'], ['hra', 'HRA'], ['transport', 'Transport allowance + DA'],
];

export default function SalaryCalculator() {
    const [payLevel, setPayLevel] = useState<keyof typeof PAY_LEVEL_ENTRY>('10');
    const [basicPay, setBasicPay] = useState(String(PAY_LEVEL_ENTRY['10']));
    const [city, setCity] = useState<CityClass>('X');
    const [higherTransportCity, setHigherTransportCity] = useState(true);
    const [withNpa, setWithNpa] = useState(true);
    const [governmentHousing, setGovernmentHousing] = useState(false);
    const [years, setYears] = useState('0');
    const [result, setResult] = useState<GrossPay | null>(null);

    const calculate = () => {
        // Years of service add annual 3% increments to the starting basic pay.
        const basic = basicAfterYears(Number(basicPay) || 0, Number(years) || 0);
        setResult(grossMonthlyPay({ basic, city, higherTransportCity, withNpa, governmentHousing }));
    };

    return (
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-bold">UPSC CMS Salary Calculator 2026</h2>
            <p className="mt-2 text-sm text-muted-foreground">
                Estimate the gross monthly pay of a medical officer recruited through UPSC CMS, with DA at {pct(DA.rate)} (from {DA.from}).
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                    <label htmlFor="salary-pay-level-7th-cpc" className="block text-sm font-semibold mb-1">Pay Level (7th CPC)</label>
                    <select
                        id="salary-pay-level-7th-cpc"
                        value={payLevel}
                        onChange={(e) => {
                            // Picking a level fills in that level's entry basic pay.
                            const level = e.target.value as keyof typeof PAY_LEVEL_ENTRY;
                            setPayLevel(level);
                            setBasicPay(String(PAY_LEVEL_ENTRY[level] ?? PAY_LEVEL_ENTRY['10']));
                        }}
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                    >
                        {Object.entries(PAY_LEVELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label htmlFor="salary-basic-pay" className="block text-sm font-semibold mb-1">Starting Basic Pay (₹)</label>
                    <input id="salary-basic-pay" type="number" value={basicPay} onChange={(e) => setBasicPay(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm" />
                </div>
                <div>
                    <label htmlFor="salary-city-type-hra" className="block text-sm font-semibold mb-1">City class (HRA)</label>
                    <select id="salary-city-type-hra" value={city} onChange={(e) => setCity(e.target.value as CityClass)} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm">
                        <option value="X">X city: {pct(HRA_RATES.X)} HRA</option>
                        <option value="Y">Y city: {pct(HRA_RATES.Y)} HRA</option>
                        <option value="Z">Z city: {pct(HRA_RATES.Z)} HRA</option>
                    </select>
                </div>
                <div>
                    <label htmlFor="salary-transport-city" className="block text-sm font-semibold mb-1">Transport allowance</label>
                    <select id="salary-transport-city" value={higherTransportCity ? 'higher' : 'other'} onChange={(e) => setHigherTransportCity(e.target.value === 'higher')} className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm">
                        <option value="higher">City with the higher rate: {rupees(TRANSPORT_ALLOWANCE.higherCities)} + DA</option>
                        <option value="other">Elsewhere: {rupees(TRANSPORT_ALLOWANCE.elsewhere)} + DA</option>
                    </select>
                </div>
                <div>
                    <label htmlFor="salary-years-of-service" className="block text-sm font-semibold mb-1">Years of Service</label>
                    <input id="salary-years-of-service" type="number" value={years} onChange={(e) => setYears(e.target.value)} min="0" max="35" className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm" />
                </div>
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="npa" checked={withNpa} onChange={(e) => setWithNpa(e.target.checked)} className="h-4 w-4 rounded" />
                        <label htmlFor="npa" className="text-sm font-semibold">Include NPA (20% of basic)</label>
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="salary-government-housing" checked={governmentHousing} onChange={(e) => setGovernmentHousing(e.target.checked)} className="h-4 w-4 rounded" />
                        <label htmlFor="salary-government-housing" className="text-sm font-semibold">In government accommodation (no HRA)</label>
                    </div>
                </div>
            </div>

            <button onClick={calculate} className="mt-6 w-full rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90">
                Calculate Salary
            </button>

            {result && (
                <div className="mt-6 rounded-xl border border-border bg-muted/50 p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Gross monthly pay</p>
                            <p className="text-3xl font-black text-foreground">{rupees(result.total)}</p>
                        </div>
                        <div>
                            <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Gross yearly pay</p>
                            <p className="text-3xl font-black text-foreground">{rupees(result.total * 12)}</p>
                        </div>
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                        {COMPONENT_LABELS.filter(([key]) => key !== 'total').map(([key, label]) => (
                            <div key={key} className="rounded-lg bg-background p-3">
                                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
                                <p className="text-sm font-bold">{rupees(result[key])}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                        Before deductions (NPS contribution, CGHS subscription, income tax). 7th CPC pay matrix; basic pay after{' '}
                        {Number(years) || 0} year(s) of 3% increments; DA {pct(DA.rate)} on basic pay plus NPA and on the transport
                        allowance; HRA on basic pay. The 8th Pay Commission had not reported when these rates were checked.
                    </p>
                </div>
            )}
        </div>
    );
}
