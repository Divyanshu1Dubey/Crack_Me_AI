'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { testsAPI, questionsAPI } from '@/lib/api';
import { extractApiErrorMessage } from '@/lib/api';
import { useExamTrack } from '@/components/ExamTrackProvider';
import { usePaywall } from '@/lib/paywall/paywallContext';
import {
    BANK_SOURCE, DEFAULT_EXAM, EXAMS, PYQ_BANKS, isExamKey, mockCardsFor, negativeMarkingLabel, type ExamKey,
} from '@/lib/examCatalog';
import { GraduationCap, Play, Clock, FileText, Target, AlertTriangle, Calendar } from 'lucide-react';

// Years that have questions in the exam's bank. Prefers the per-exam stats; falls back
// to /questions/years/ for this bank (contract C11), without non-years.
function bankYears(stats: unknown, allYears: unknown): number[] {
    const byYear = (stats as { by_year?: { year?: unknown; count?: unknown }[] } | null)?.by_year;
    const source = Array.isArray(byYear)
        ? byYear.filter(row => Number(row?.count) > 0).map(row => Number(row?.year))
        : (Array.isArray(allYears) ? allYears.map(Number) : []);
    return Array.from(new Set(source.filter(y => Number.isInteger(y) && y >= 1900))).sort((a, b) => b - a);
}

const MOCK_COLORS = ['#06b6d4', '#8b5cf6'];

// UPSC CMS: its two papers (tests_engine paper1 / paper2 subject sets).
const CMS_PAPERS = [
    { key: 'paper1' as const, title: 'Paper 1 — Full Mock', subjects: ['General Medicine', 'Pediatrics'], questions: 120, time: 120, desc: 'Complete Paper 1 simulation with Medicine and Pediatrics questions' },
    { key: 'paper2' as const, title: 'Paper 2 — Full Mock', subjects: ['Surgery', 'OBG', 'PSM'], questions: 120, time: 120, desc: 'Complete Paper 2 simulation with Surgery, OBG, and PSM questions' },
];

export default function SimulatorPage() {
    const { isAuthenticated, loading: authLoading, user } = useAuth();
    const { show: showPaywall } = usePaywall();
    // Same source of truth as the Sidebar and the Test Center (backend accounts.utils.is_premium).
    const isPremium = user?.is_premium === true || user?.subscription_info?.is_active === true || user?.is_admin === true;
    const router = useRouter();
    const { activeTrack, hydrated: trackHydrated } = useExamTrack();
    const examType: ExamKey = isExamKey(activeTrack) ? activeTrack : DEFAULT_EXAM;
    const exam = EXAMS[examType];
    // MBBS has no national pattern of its own: it gets NEET PG mocks, the exam that follows it. State MO, nursing and
    // BCBR have no verified pattern either: they get a timed practice test of their own bank instead.
    const mockExam: ExamKey = exam.mock ? examType : examType === 'mbbs' ? 'neet_pg' : examType;
    const mockPattern = EXAMS[mockExam].mock;
    const bank = exam.bank;
    // Original banks (nursing, BCBR) have no past papers to simulate.
    const hasPapers = Boolean(bank && PYQ_BANKS.includes(bank));
    const practiceCount = examType === 'bcbr' ? 50 : 100;
    const [years, setYears] = useState<number[]>([]);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pyqYear, setPyqYear] = useState<number | null>(null);
    const [activeTab, setActiveTab] = useState<'mock' | 'pyq'>('mock');

    useEffect(() => {
        if (!authLoading && !isAuthenticated) { router.push('/login'); return; }
        if (!isAuthenticated || !trackHydrated) return;
        setPyqYear(null);
        setError(null);
        if (!bank) { setYears([]); return; }
        // Only the PYQ years are needed (an unused subjects request in the
        // same Promise.all used to blank the year list when it failed).
        Promise.all([
            questionsAPI.getYears({ exam_source: BANK_SOURCE[bank] }).catch(() => null),
            questionsAPI.getStats({ exam_source: BANK_SOURCE[bank] }).catch(() => null),
        ]).then(([yRes, statsRes]) => {
            setYears(bankYears(statsRes?.data ?? null, yRes?.data?.results || yRes?.data || []));
        });
    }, [authLoading, isAuthenticated, router, trackHydrated, bank]);

    const failMessage = (err: unknown, fallback: string) => {
        const msg = err && typeof err === 'object' && 'response' in err
            ? extractApiErrorMessage((err as { response?: { data?: unknown } }).response?.data, '')
            : '';
        return msg || fallback;
    };

    // A free plan gets the upgrade dialog from the api.ts interceptor (402 upgrade_required).
    const isUpgradeRequired = (err: unknown) => {
        const response = (err as { response?: { status?: number; data?: { code?: string } } } | null)?.response;
        return response?.status === 402 && response?.data?.code === 'upgrade_required';
    };

    const startCmsPaper = async (paper: 'paper1' | 'paper2') => {
        setGenerating(true);
        setError(null);
        try {
            const res = await testsAPI.generate({ test_type: paper, num_questions: 120, exam_type: 'cms' });
            router.push(`/tests/${res.data.id}`);
        } catch (err: unknown) {
            if (!isUpgradeRequired(err)) setError(failMessage(err, 'Failed to generate simulation. Make sure there are enough questions in the database.'));
        } finally {
            setGenerating(false);
        }
    };

    const startFullMock = async (part?: number) => {
        // Longer than a free test (20 questions): the server would build it and refuse to start it.
        if (!isPremium) {
            showPaywall('Mock Tests');
            return;
        }
        setGenerating(true);
        setError(null);
        try {
            const data: Record<string, string | number> = { test_type: 'full_mock', exam: mockExam, exam_type: mockExam };
            if (part) data.part = part;
            const res = await testsAPI.generate(data);
            router.push(`/tests/${res.data.id}`);
        } catch (err: unknown) {
            if (!isUpgradeRequired(err)) setError(failMessage(err, `Failed to generate the ${EXAMS[mockExam].name} mock. Please try again.`));
        } finally {
            setGenerating(false);
        }
    };

    // A practice test for an exam without a verified pattern (mixed, 1.5 minutes a question on the server).
    const startPracticeTest = async () => {
        if (!isPremium) {
            showPaywall('Mock Tests');
            return;
        }
        setGenerating(true);
        setError(null);
        try {
            const res = await testsAPI.generate({ test_type: 'mixed', num_questions: practiceCount, exam_type: examType });
            router.push(`/tests/${res.data.id}`);
        } catch (err: unknown) {
            if (!isUpgradeRequired(err)) setError(failMessage(err, 'Failed to generate the practice test. Please try again.'));
        } finally {
            setGenerating(false);
        }
    };

    const startPyqSimulation = async () => {
        if (!pyqYear || !bank) return;
        setGenerating(true);
        setError(null);
        try {
            // exam_type keeps other exams' questions of the same year out of
            // this bank's year paper (the backend defaults to CMS).
            const res = await testsAPI.pyqSimulation({ year: pyqYear, exam_type: bank });
            router.push(`/tests/${res.data.id}`);
        } catch (err: unknown) {
            if (!isUpgradeRequired(err)) setError(failMessage(err, `Failed to start PYQ simulation for ${pyqYear}. No questions may exist for that year.`));
        } finally {
            setGenerating(false);
        }
    };

    const bankName = bank ? BANK_SOURCE[bank] : exam.name;
    const cards = mockCardsFor(mockExam);
    const minutesForTip = mockPattern?.minutes ?? 120;

    return (
        <div className="min-h-screen bg-background">
            <Sidebar />
            <div className="main-content">
                <Header />
                <div className="page-container">
                <div className="mb-8">
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <GraduationCap className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
                        {trackHydrated ? `${exam.name} Exam Simulator` : 'Exam Simulator'}
                    </h1>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {!trackHydrated
                            ? 'Full mocks and year papers, under timed conditions'
                            : mockPattern
                                ? `Full mocks in the ${EXAMS[mockExam].name} pattern${hasPapers ? ' and year papers' : ''}, under timed conditions`
                                : `Timed ${exam.name} practice tests, under exam conditions`}
                        {trackHydrated && (
                            <>
                                {' · '}
                                <Link href="/welcome?next=/simulator" className="font-medium hover:underline" style={{ color: 'var(--accent-primary)' }}>Change exam</Link>
                            </>
                        )}
                    </p>
                </div>

                {/* Error Display */}
                {error && (
                    <div role="alert" className="glass-card p-4 mb-6 flex items-center gap-3" style={{
                        borderColor: 'rgba(239,68,68,0.3)',
                        background: 'rgba(239,68,68,0.08)',
                    }}>
                        <AlertTriangle className="w-5 h-5 shrink-0" style={{ color: '#ef4444' }} />
                        <span className="text-sm" style={{ color: '#ef4444' }}>{error}</span>
                        <button onClick={() => setError(null)} className="ml-auto text-xs px-2 py-1 rounded" style={{ color: '#ef4444' }} aria-label="Dismiss">&times;</button>
                    </div>
                )}

                {trackHydrated && !bank ? (
                    <div className="glass-card p-8 max-w-xl">
                        <h2 className="text-xl font-bold mb-2">No {exam.name} question bank yet</h2>
                        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
                            There are no {exam.name} questions to build a simulation from. Your subscription covers every bank on the site, and you can switch exams at any time.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Link href={exam.landing} className="btn-secondary px-4 py-2 text-sm">About {exam.name} on CrackLabs</Link>
                            <Link href="/welcome?next=/simulator" className="btn-primary px-4 py-2 text-sm">Choose another exam</Link>
                        </div>
                    </div>
                ) : (
                <>
                {/* Exam Info */}
                <div className="glass-card p-6 mb-8">
                    <h2 className="font-bold mb-3 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5" style={{ color: '#f59e0b' }} />
                        {mockPattern || examType === 'cms' ? `About the ${EXAMS[mockExam].name} pattern` : `About ${exam.name} practice`}
                    </h2>
                    {examType === 'cms' ? (
                        <div className="grid md:grid-cols-3 gap-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                            <div><strong style={{ color: 'var(--text-primary)' }}>Format:</strong> Objective MCQs</div>
                            <div><strong style={{ color: 'var(--text-primary)' }}>Papers:</strong> Paper 1 + Paper 2</div>
                            <div><strong style={{ color: 'var(--text-primary)' }}>Questions:</strong> 120 per paper</div>
                        </div>
                    ) : mockPattern ? (
                        <div className="grid md:grid-cols-3 gap-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                            <div>
                                <strong style={{ color: 'var(--text-primary)' }}>Questions:</strong>{' '}
                                {mockPattern.parts > 1 ? `${mockPattern.parts} parts of ${mockPattern.questions}` : mockPattern.questions}
                            </div>
                            <div>
                                <strong style={{ color: 'var(--text-primary)' }}>Time:</strong>{' '}
                                {mockPattern.minutes} minutes{mockPattern.parts > 1 ? ' per part' : ''}
                            </div>
                            <div><strong style={{ color: 'var(--text-primary)' }}>Marking:</strong> {negativeMarkingLabel(mockPattern.negativeFraction)}</div>
                        </div>
                    ) : (
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                            We have not verified an official pattern for {exam.name} exams, so these are practice tests: {practiceCount} questions
                            timed at 1.5 minutes a question, with no negative marking. Check your exam&apos;s official notice for its pattern.
                        </p>
                    )}
                    {mockExam !== examType && (
                        <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {exam.name} has no national exam pattern of its own, so these are NEET PG mocks: the postgraduate entrance exam that follows MBBS.
                        </p>
                    )}
                    {exam.bank !== examType && exam.bank && (
                        <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            Questions come from the {BANK_SOURCE[exam.bank]} bank, which covers the same MBBS subjects.
                        </p>
                    )}
                </div>

                {/* Tabs */}
                <div className="flex gap-2 mb-6">
                    <button onClick={() => setActiveTab('mock')}
                        className={`px-5 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'mock' || !hasPapers ? 'btn-primary' : 'btn-secondary'}`}>
                        <FileText className="w-4 h-4" /> {mockPattern || examType === 'cms' ? 'Full Mock Exams' : 'Practice Tests'}
                    </button>
                    {hasPapers && (
                        <button onClick={() => setActiveTab('pyq')}
                            className={`px-5 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${activeTab === 'pyq' ? 'btn-primary' : 'btn-secondary'}`}>
                            <Calendar className="w-4 h-4" /> PYQ Year Simulation
                        </button>
                    )}
                </div>

                {activeTab === 'mock' || !hasPapers ? (
                    <div className="grid md:grid-cols-2 gap-6">
                        {examType === 'cms' ? CMS_PAPERS.map((paper, i) => (
                            <div key={paper.key} className="glass-card p-8 animate-pulse-glow">
                                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
                                    style={{ background: `${MOCK_COLORS[i]}15`, color: MOCK_COLORS[i] }}>
                                    <FileText className="w-7 h-7" />
                                </div>
                                <h3 className="text-xl font-bold mb-2">{paper.title}</h3>
                                <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>{paper.desc}</p>
                                <div className="flex items-center gap-4 mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                    <span className="flex items-center gap-1"><Target className="w-4 h-4" /> {paper.questions} Qs</span>
                                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {paper.time} min</span>
                                </div>
                                <div className="mb-6">
                                    <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Subjects:</div>
                                    <div className="flex flex-wrap gap-2">
                                        {paper.subjects.map(s => (
                                            <span key={s} className="badge" style={{ background: `${MOCK_COLORS[i]}10`, color: MOCK_COLORS[i] }}>{s}</span>
                                        ))}
                                    </div>
                                </div>
                                <button onClick={() => startCmsPaper(paper.key)} disabled={generating}
                                    className="btn-primary w-full justify-center py-3 text-base">
                                    <Play className="w-5 h-5" /> {generating ? 'Generating...' : 'Start Simulation'}
                                </button>
                            </div>
                        )) : cards.length === 0 ? (
                            <div className="glass-card p-8">
                                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
                                    style={{ background: `${MOCK_COLORS[0]}15`, color: MOCK_COLORS[0] }}>
                                    <FileText className="w-7 h-7" />
                                </div>
                                <h3 className="text-xl font-bold mb-2">{exam.name} practice test</h3>
                                <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                                    {practiceCount} questions from every subject of the {bank ? BANK_SOURCE[bank] : exam.name} bank. A practice test, not an official pattern.
                                </p>
                                <div className="flex flex-wrap items-center gap-4 mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                    <span className="flex items-center gap-1"><Target className="w-4 h-4" /> {practiceCount} Qs</span>
                                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {Math.round(practiceCount * 1.5)} min</span>
                                    <span>No negative marking</span>
                                </div>
                                <button onClick={startPracticeTest} disabled={generating || !trackHydrated}
                                    className="btn-primary w-full justify-center py-3 text-base">
                                    <Play className="w-5 h-5" /> {generating ? 'Generating...' : 'Start Practice Test'}
                                </button>
                            </div>
                        ) : cards.map((card, i) => (
                            <div key={card.label} className="glass-card p-8 animate-pulse-glow">
                                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
                                    style={{ background: `${MOCK_COLORS[i % 2]}15`, color: MOCK_COLORS[i % 2] }}>
                                    <FileText className="w-7 h-7" />
                                </div>
                                <h3 className="text-xl font-bold mb-2">{card.label}</h3>
                                <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                                    Questions from every subject of the {BANK_SOURCE[EXAMS[mockExam].bank ?? 'neet_pg']} bank, timed and marked like the real exam.
                                </p>
                                <div className="flex flex-wrap items-center gap-4 mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                    <span className="flex items-center gap-1"><Target className="w-4 h-4" /> {mockPattern?.questions} Qs</span>
                                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {mockPattern?.minutes} min</span>
                                    <span>{negativeMarkingLabel(mockPattern?.negativeFraction ?? 0)}</span>
                                </div>
                                <button onClick={() => startFullMock(card.part)} disabled={generating || !trackHydrated}
                                    className="btn-primary w-full justify-center py-3 text-base">
                                    <Play className="w-5 h-5" /> {generating ? 'Generating...' : 'Start Simulation'}
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="glass-card p-8 max-w-lg">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
                            style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
                            <Calendar className="w-7 h-7" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">PYQ Year Simulation</h3>
                        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
                            {bank === 'cms'
                                ? 'Attempt actual UPSC CMS questions from a specific year under timed conditions.'
                                : `Attempt the ${bankName} questions of a specific year under timed conditions. They are recalls by candidates, not an official question paper.`}
                        </p>
                        <div className="mb-6">
                            <label className="text-xs font-medium mb-2 block" style={{ color: 'var(--text-secondary)' }}>Select Year</label>
                            {years.length === 0 && trackHydrated && (
                                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>No dated {bankName} questions yet.</p>
                            )}
                            <div className="flex flex-wrap gap-2">
                                {years.map(y => (
                                    <button key={y} onClick={() => setPyqYear(y)}
                                        aria-pressed={pyqYear === y}
                                        className="px-4 py-2 rounded-lg text-sm font-bold transition-all"
                                        style={{
                                            background: pyqYear === y ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                                            color: pyqYear === y ? 'white' : 'var(--text-secondary)',
                                            border: pyqYear === y ? '2px solid var(--accent-primary)' : '2px solid var(--glass-border)',
                                        }}>
                                        {y}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button onClick={startPyqSimulation} disabled={!pyqYear || generating}
                            className="btn-primary w-full justify-center py-3 text-base">
                            <Play className="w-5 h-5" /> {generating ? 'Starting...' : `Start ${pyqYear || ''} PYQ Exam`}
                        </button>
                    </div>
                )}

                {/* Tips */}
                <div className="glass-card p-6 mt-8">
                    <h3 className="font-bold mb-3">📋 Simulation Tips</h3>
                    <ul className="space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        <li>• Simulate real exam conditions — sit in a quiet place for {minutesForTip} minutes</li>
                        <li>• Use the mark feature for questions you want to revisit</li>
                        {examType === 'cms' ? (
                            <li>• Negative marking is enabled ({'–'}0.33 for wrong answers)</li>
                        ) : (
                            <li>• {negativeMarkingLabel(mockPattern?.negativeFraction ?? 0)}</li>
                        )}
                        {(mockPattern?.negativeFraction ?? 0) > 0
                            ? <li>• Don&apos;t guess blindly — skip questions you&apos;re unsure about</li>
                            : <li>• No marks are lost for a wrong answer, so answer every question</li>}
                        <li>• Review your results and focus on weak areas after each mock</li>
                    </ul>
                </div>
                </>
                )}
                </div>
            </div>
        </div>
    );
}
