'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { testsAPI, questionsAPI } from '@/lib/api';
import { FileText, Play, Clock, Target, Sparkles, Plus, Award, ChevronRight, Lock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { LockedBadge } from '@/components/paywall/LockedBadge';
import { usePaywall } from '@/lib/paywall/paywallContext';
import { useAuth } from '@/lib/auth';
import { useExamTrack } from '@/components/ExamTrackProvider';
import { DEFAULT_EXAM, EXAMS, isExamKey, mockCardsFor, type ExamKey } from '@/lib/examCatalog';
import Link from 'next/link';

interface TestItem {
    id: number;
    title: string;
    test_type: string;
    subject?: number | null;
    topic?: number | null;
    subject_name: string;
    num_questions: number;
    time_limit_minutes: number;
    attempt_count: number;
    // Freemium (Task 4 / Task 11): true when admin marked this test as
    // a free-preview — free users can attempt it; everyone else needs
    // an active subscription. Surfaced by TestSerializer.
    is_free_preview?: boolean;
    // Derived from backend (2026-08-04): true if this test is free for
    // the CURRENT requester (at most 20 questions, counted server-side).
    // Mirrors the gate in tests_engine/views.py.
    is_free_for_current_user?: boolean;
}

interface Subject {
    id: number;
    name: string;
    code: string;
}

type ListScope = 'library' | 'mine';

// How many of the student's own practice tests are shown before "Show all".
const PRACTICE_PREVIEW = 4;

// Card badge text for Test.test_type (the raw enum values used to show).
const TEST_TYPE_LABELS: Record<string, string> = {
    subject: 'Subject',
    topic: 'Topic',
    mixed: 'Mixed',
    paper1: 'Paper 1',
    paper2: 'Paper 2',
    daily: 'Daily',
    pyq_year: 'PYQ',
    weak: 'Weak areas',
    adaptive: 'Adaptive',
    full_mock: 'Full mock',
};

interface QuickTest {
    key: string;
    type: string;
    part?: number;
    label: string;
    desc: string;
    icon: typeof FileText;
    color: string;
    bg: string;
    // Longer than a free test (20 questions): Premium.
    mock?: boolean;
}

const MOCK_STYLES = [
    { color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-500/10' },
    { color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50 dark:bg-pink-500/10' },
];

/**
 * The generate cards for one exam: quick tests from its bank, then its full mocks in the official pattern
 * (lib/examCatalog.ts mockCardsFor; the server builds them, tests_engine full_mock). UPSC CMS keeps its two paper mocks.
 */
function quickTestsFor(examKey: ExamKey): QuickTest[] {
    const quick: QuickTest[] = [
        { key: 'daily', type: 'daily', label: 'Daily Quick Test', desc: '20 questions, mixed subjects', icon: Sparkles, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10' },
        { key: 'mixed', type: 'mixed', label: 'Mixed Practice', desc: 'Questions from all subjects', icon: Target, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-500/10' },
    ];
    if (examKey === 'cms') {
        return [
            ...quick,
            { key: 'paper1', type: 'paper1', label: 'Paper 1 Mock', desc: 'Medicine + Pediatrics (120 Qs)', icon: FileText, mock: true, ...MOCK_STYLES[0] },
            { key: 'paper2', type: 'paper2', label: 'Paper 2 Mock', desc: 'Surgery + OBG + PSM (120 Qs)', icon: FileText, mock: true, ...MOCK_STYLES[1] },
        ];
    }
    return [
        ...quick,
        ...mockCardsFor(examKey).map((card, i) => ({
            ...card,
            key: `full_mock_${i + 1}`,
            type: 'full_mock',
            icon: FileText,
            mock: true,
            ...MOCK_STYLES[i % MOCK_STYLES.length],
        })),
    ];
}

// Loader fallback buckets ("Expert Curated" / "Imported"): not real subjects,
// so they get no subject-test chip (two identical "Expert Curated" chips used
// to be the only ones shown for UPSC CMS).
const LOADER_BUCKET_CODES = new Set(['EXPERT', 'IMPORTED']);
const LOADER_BUCKET_NAMES = new Set(['expert curated', 'imported']);

function subjectChips(subjects: Subject[]): Subject[] {
    const seen = new Set<string>();
    return subjects.filter(s => {
        const name = (s.name || '').trim().toLowerCase();
        const isBucket = LOADER_BUCKET_CODES.has((s.code || '').toUpperCase()) || LOADER_BUCKET_NAMES.has(name);
        if (!name || isBucket || seen.has(name)) return false;
        seen.add(name);
        return true;
    });
}

// One page of /tests/ (paginated `{results, next}`, or a bare array).
function pageOf(data: any): { results: TestItem[]; hasNext: boolean } {
    if (Array.isArray(data)) return { results: data, hasNext: false };
    return { results: Array.isArray(data?.results) ? data.results : [], hasNext: Boolean(data?.next) };
}

// Library: collapse duplicate published rows of the same template, keeping
// the newest. The API returns `subject` / `topic` ids; the old key read
// non-existent `subject_id` / `topic_id`, collapsing every test of one type
// (all subjects, all PYQ years) into a single card.
function dedupeLibrary(tests: TestItem[]): TestItem[] {
    const seen = new Set<string>();
    const unique: TestItem[] = [];
    for (const t of tests) {
        const key = `${t.test_type}:${t.subject ?? 'none'}:${t.topic ?? 'none'}:${t.title}`;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(t);
    }
    return unique;
}

function uniqueById(tests: TestItem[]): TestItem[] {
    const seen = new Set<number>();
    return tests.filter(t => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

export default function TestsPage() {
    const { ready } = useRequireAuth();
    const { user } = useAuth();
    const { show: showPaywall } = usePaywall();
    const router = useRouter();
    // The official library and the student's own generated tests are listed
    // separately (and paginated): in one newest-first list, every "Generate"
    // click pushed the library further down until it fell off page 1.
    const [libraryTests, setLibraryTests] = useState<TestItem[]>([]);
    const [myTests, setMyTests] = useState<TestItem[]>([]);
    const [nextPage, setNextPage] = useState<Record<ListScope, number | null>>({ library: null, mine: null });
    const [loadingMore, setLoadingMore] = useState<ListScope | null>(null);
    const [showAllMine, setShowAllMine] = useState(false);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [loading, setLoading] = useState(true);
    // The library request failed (as opposed to an empty library).
    const [loadError, setLoadError] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [generating, setGenerating] = useState(false);
    const [generateError, setGenerateError] = useState<string | null>(null);
    const [generateNotice, setGenerateNotice] = useState<string | null>(null);

    // The student's exam (ExamTrackProvider: the profile's target exam). FMGE and MBBS practise from the
    // NEET PG bank, so their subjects and published tests are the NEET PG ones; their own generated tests
    // are tagged with their exam.
    const { activeTrack, hydrated: trackHydrated } = useExamTrack();
    const examType: ExamKey = isExamKey(activeTrack) ? activeTrack : DEFAULT_EXAM;
    const exam = EXAMS[examType];
    const bankExam = exam.bank ?? examType;
    // Published tests: FMGE and MBBS see the NEET PG library (they have none of their own); every other exam its own
    // (the state MO track has the Rajasthan practice set, nursing and BCBR their practice tests).
    const libraryExam = examType === 'fmge' || examType === 'mbbs' ? bankExam : examType;

    // Freemium (Task 11): a user is "premium" if they have an active
    // subscription OR are admin/staff — same source of truth as the
    // Sidebar (mirrors backend `accounts.utils.is_premium`).
    const isPremium =
        user?.is_premium === true ||
        user?.subscription_info?.is_active === true ||
        user?.is_admin === true;

    const fetchTests = (scope: ListScope, page: number) =>
        testsAPI.list({ exam_type: scope === 'library' ? libraryExam : examType, scope, page: String(page) });

    useEffect(() => {
        // Wait for the exam: listing UPSC CMS first and then the student's exam showed the wrong tests.
        if (!ready || !trackHydrated) return;
        setShowAllMine(false);
        setGenerateNotice(null);
        // Subject chips are optional: a failed or throttled subjects call must
        // not throw away the test lists (it used to share one Promise.all, so
        // the page showed "No tests yet" over a full library).
        questionsAPI.getSubjects({ exam_type: bankExam, page_size: 100 })
            .then(sRes => setSubjects(subjectChips(sRes.data?.results || sRes.data || [])))
            .catch(() => setSubjects([]));
        Promise.allSettled([fetchTests('library', 1), fetchTests('mine', 1)])
            .then(([libRes, mineRes]) => {
                // A failed list is emptied rather than left showing another
                // exam's tests; the library failure gets its own error card.
                const lib = libRes.status === 'fulfilled' ? pageOf(libRes.value.data) : { results: [], hasNext: false };
                const mine = mineRes.status === 'fulfilled' ? pageOf(mineRes.value.data) : { results: [], hasNext: false };
                setLibraryTests(dedupeLibrary(lib.results));
                setMyTests(uniqueById(mine.results));
                setNextPage({ library: lib.hasNext ? 2 : null, mine: mine.hasNext ? 2 : null });
                setLoadError(libRes.status === 'rejected');
            })
            .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- bankExam follows examType
    }, [ready, trackHydrated, examType, reloadKey]);

    const loadMore = async (scope: ListScope) => {
        const page = nextPage[scope];
        if (!page || loadingMore) return;
        setLoadingMore(scope);
        try {
            const res = await fetchTests(scope, page);
            const { results, hasNext } = pageOf(res.data);
            if (scope === 'library') setLibraryTests(prev => dedupeLibrary([...prev, ...results]));
            else setMyTests(prev => uniqueById([...prev, ...results]));
            setNextPage(prev => ({ ...prev, [scope]: hasNext ? page + 1 : null }));
        } catch {
            /* keep what is shown; the button stays available for a retry */
        } finally {
            setLoadingMore(null);
        }
    };

    const generateTest = async (type: string, subjectId?: number, part?: number) => {
        // A full mock is longer than a free test (20 questions): the server would build it and then
        // refuse to start it, leaving a locked test in the list. Offer the upgrade instead.
        if (type === 'full_mock' && !isPremium) {
            showPaywall('Mock Tests');
            return;
        }
        setGenerating(true);
        setGenerateError(null);
        setGenerateNotice(null);
        try {
            // Tag the generated test with the student's exam so it shows up in
            // this exam's list (the list is filtered by exam_type); the server
            // practises from that exam's bank (FMGE and MBBS: NEET PG).
            const data: Record<string, string | number> = type === 'full_mock'
                // The server sets the pattern's question count, time and negative marking.
                ? { test_type: type, exam: examType, exam_type: examType }
                : { test_type: type, num_questions: 20, exam_type: examType };
            if (part) data.part = part;
            if (subjectId) data.subject_id = subjectId;
            if (type === 'paper1' || type === 'paper2') data.num_questions = 120;
            if (type === 'daily') data.num_questions = 20;
            const res = await testsAPI.generate(data);
            setMyTests(prev => uniqueById([res.data, ...prev]));
            if (res.data?.short_of_pattern) {
                setGenerateNotice(
                    `The ${exam.name} bank has fewer questions than the full pattern, so this mock has `
                    + `${res.data.num_questions} questions and ${res.data.time_limit_minutes} minutes (the time is scaled to match).`,
                );
            }
        } catch (err: any) {
            // 402 upgrade_required (free plan, no free questions for this
            // choice): the api.ts interceptor opens the upgrade modal, which
            // replaces the error banner.
            if (err?.response?.status === 402 && err?.response?.data?.code === 'upgrade_required') return;
            console.error('Failed to generate test:', err);
            setGenerateError(
                err?.response?.data?.error
                || err?.response?.data?.detail
                || 'Could not generate a test right now. Please try again.'
            );
        } finally {
            setGenerating(false);
        }
    };

    const startTest = async (test: TestItem) => {
        // Freemium gate (Task 7/11, updated 2026-08-04): free users can
        // only start tests that are free for THEM — backend defines this
        // as a small practice test (at most 20 questions, counted on the
        // server). Backend enforces the same rule with a 402
        // upgrade_required; we open the modal proactively here so the user
        // sees the same nudge the backend would otherwise deliver via the
        // api.ts interceptor.
        if (!isPremium && !test.is_free_for_current_user) {
            showPaywall('Mock Tests');
            return;
        }
        router.push(`/tests/${test.id}`);
    };

    const renderTestCard = (test: TestItem) => {
        const isFreeForUser = isPremium || test.is_free_for_current_user;
        return (
            <Card key={test.id}>
                <CardContent className="p-5">
                    <div className="flex justify-between items-start mb-3 gap-2">
                        <h3 className="font-semibold text-sm text-foreground min-w-0 wrap-break-word">{test.title}</h3>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {!isFreeForUser && <LockedBadge size="sm" />}
                            <Badge variant="secondary" className="whitespace-nowrap">{TEST_TYPE_LABELS[test.test_type] ?? test.test_type}</Badge>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs mb-4 text-muted-foreground">
                        <span className="flex items-center gap-1"><Target className="w-3 h-3" /> {test.num_questions} Qs</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {test.time_limit_minutes} min</span>
                        <span className="flex items-center gap-1"><Play className="w-3 h-3" /> {test.attempt_count} attempt{test.attempt_count === 1 ? '' : 's'}</span>
                    </div>
                    <Button variant="neon" onClick={() => startTest(test)} className="w-full" size="sm">
                        {isFreeForUser ? (
                            <>Start Test <ChevronRight className="w-4 h-4 ml-1" /></>
                        ) : (
                            <>Unlock Test <Lock className="w-4 h-4 ml-1" /></>
                        )}
                    </Button>
                </CardContent>
            </Card>
        );
    };

    const testTypes = quickTestsFor(examType);
    // USMLE has no question bank yet: nothing to generate from.
    const hasBank = exam.bank !== null;
    const subtitle = !hasBank
        ? `${exam.name} practice tests are in development.`
        : examType === 'cms'
            ? 'Practice tests and UPSC CMS paper mocks'
            : exam.mock
                ? `Practice tests and full ${exam.name}-pattern mocks${exam.bank !== examType ? ', from the NEET PG bank' : ''}`
                : `Practice tests across the MBBS subjects, from the NEET PG bank`;

    return (
        <div className="min-h-screen bg-background">
            <Sidebar />
            <div className="main-content">
                <Header />
                <div className="page-container">
                <h1 className="text-2xl font-bold mb-1 flex items-center gap-2 text-foreground">
                    <FileText className="w-6 h-6 text-primary" />
                    Test Center
                </h1>
                <p className="text-sm mb-6 text-muted-foreground">
                    {trackHydrated ? subtitle : 'Generate & take practice tests'}
                    {trackHydrated && (
                        <>
                            {' · '}
                            <Link href="/welcome?next=/tests" className="font-medium text-primary hover:underline">Change exam</Link>
                        </>
                    )}
                </p>

                {generateError && (
                    <div role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                        {generateError}
                    </div>
                )}
                {generateNotice && (
                    <div role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
                        {generateNotice}
                    </div>
                )}

                {trackHydrated && !hasBank && (
                    <Card className="mb-8 p-6 text-sm text-muted-foreground">
                        <p className="mb-3">
                            There is no {exam.name} question bank yet, so there are no {exam.name} tests to take. Your subscription covers every bank on the site:
                            you can switch to another exam at any time.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button asChild variant="outline" size="sm"><Link href={exam.landing}>About {exam.name} on CrackLabs</Link></Button>
                            <Button asChild size="sm"><Link href="/welcome?next=/tests">Choose another exam</Link></Button>
                        </div>
                    </Card>
                )}

                {/* Quick Generate (USMLE has no bank: the card above explains) */}
                {hasBank && (
                <div className="mb-8">
                    <h2 className="section-title flex items-center gap-2 mb-4">
                        <Plus className="w-4 h-4 text-emerald-500" />
                        Generate New Test
                    </h2>
                    {/* Free plan: generated tests use the free question set
                        (tests_engine/entitlement.py), so they can be shorter. */}
                    {user && !isPremium && (
                        <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
                            <Lock className="w-3.5 h-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <p className="flex-1">
                                Free plan: practice tests use the free question set, with answers and explanations, so some have fewer questions. Full-length mocks and tests from the full bank are part of Premium.
                            </p>
                            <button type="button" onClick={() => showPaywall('Mock Tests')} className="self-start font-semibold text-primary hover:underline sm:self-auto">
                                Upgrade
                            </button>
                        </div>
                    )}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        {testTypes.map((tt) => (
                            <button key={tt.key} onClick={() => generateTest(tt.type, undefined, tt.part)}
                                disabled={generating || !trackHydrated}>
                                <Card className="p-5 text-left group cursor-pointer hover:shadow-md transition-shadow h-full">
                                    <div className="mb-3 flex items-start justify-between gap-2">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tt.bg}`}>
                                            <tt.icon className={`w-5 h-5 ${tt.color}`} />
                                        </div>
                                        {/* Full mocks are longer than a free test (20 questions). */}
                                        {tt.mock && user && !isPremium && <LockedBadge size="sm" />}
                                    </div>
                                    <div className="font-medium text-sm mb-1 text-foreground">{tt.label}</div>
                                    <div className="text-xs text-muted-foreground">{tt.desc}</div>
                                </Card>
                            </button>
                        ))}
                    </div>

                    {/* Subject-wise tests */}
                    {subjects.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {subjects.map(s => (
                                <Button key={s.id} variant="outline" size="sm" onClick={() => generateTest('subject', s.id)}
                                    disabled={generating}>
                                    {s.name}
                                </Button>
                            ))}
                        </div>
                    )}
                </div>
                )}

                {/* The student's own generated tests */}
                {!loading && myTests.length > 0 && (
                    <div className="mb-8">
                        <h2 className="section-title flex items-center gap-2 mb-4">
                            <Sparkles className="w-4 h-4 text-violet-500" />
                            Your Practice Tests
                        </h2>
                        <div className="grid md:grid-cols-2 gap-4">
                            {(showAllMine ? myTests : myTests.slice(0, PRACTICE_PREVIEW)).map(renderTestCard)}
                        </div>
                        {!showAllMine && (myTests.length > PRACTICE_PREVIEW || nextPage.mine) && (
                            <div className="mt-4 flex justify-center">
                                <Button variant="outline" size="sm" onClick={() => setShowAllMine(true)}>
                                    Show all your practice tests
                                </Button>
                            </div>
                        )}
                        {showAllMine && nextPage.mine && (
                            <div className="mt-4 flex justify-center">
                                <Button variant="outline" size="sm" onClick={() => loadMore('mine')} disabled={loadingMore !== null}>
                                    {loadingMore === 'mine' ? 'Loading…' : 'Load more'}
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Test List (official library) */}
                <div>
                    <h2 className="section-title flex items-center gap-2 mb-4">
                        <Award className="w-4 h-4 text-amber-500" />
                        Available Tests
                    </h2>
                    {loading ? (
                        <div className="grid md:grid-cols-2 gap-4">
                            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
                        </div>
                    ) : loadError && libraryTests.length === 0 ? (
                        <Card role="alert" className="p-8 text-center text-muted-foreground">
                            <p className="mb-3">Couldn&apos;t load tests. Check your connection and try again.</p>
                            <Button variant="outline" size="sm" onClick={() => { setLoading(true); setReloadKey(k => k + 1); }}>
                                Retry
                            </Button>
                        </Card>
                    ) : libraryTests.length === 0 ? (
                        <Card className="p-8 text-center text-muted-foreground">
                            {/* Generated tests are listed under "Your Practice Tests", never here. */}
                            No library tests for this exam yet.
                            {myTests.length === 0 && ' Generate a practice test above to get started.'}
                        </Card>
                    ) : (
                        <>
                            <div className="grid md:grid-cols-2 gap-4">
                                {libraryTests.map(renderTestCard)}
                            </div>
                            {nextPage.library && (
                                <div className="mt-4 flex justify-center">
                                    <Button variant="outline" size="sm" onClick={() => loadMore('library')} disabled={loadingMore !== null}>
                                        {loadingMore === 'library' ? 'Loading…' : 'Load more tests'}
                                    </Button>
                                </div>
                            )}
                        </>
                    )}
                </div>
                </div>
            </div>
        </div>
    );
}
