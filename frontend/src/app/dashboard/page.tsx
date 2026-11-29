'use client';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { useAuth } from '@/lib/auth';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { analyticsAPI, questionsAPI } from '@/lib/api';
import {
    ArrowRight, Award, BookOpen,
    Calendar, CheckCircle, Clock, FileText, Flame,
    HeartPulse, Brain, Sparkles, SlidersHorizontal
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import CustomIcon from '@/components/CustomIcon';
import { LockedBadge } from '@/components/paywall/LockedBadge';
import { usePaywall } from '@/lib/paywall/paywallContext';
import { upcomingExamDates } from '@/lib/examPatterns';
import { BANK_SOURCE, DEFAULT_EXAM, EXAMS, isExamKey, practiceHref } from '@/lib/examCatalog';
import { useExamTrack } from '@/components/ExamTrackProvider';
import InstallAppSuggestion from '@/components/InstallAppSuggestion';
import { dashboardBlocks, hiddenDashboardWidgets, type DashboardWidgetId } from '@/lib/preferences';
import { useUiPreferences } from '@/components/customize/usePreferences';
import { useLandingRedirect } from '@/components/customize/useLandingRedirect';

interface HeatmapDay {
    date: string;
    questions_attempted: number;
    correct_answers: number;
    time_spent_minutes: number;
    tests_completed: number;
}

// SWR fetchers with caching
const dashboardFetcher = () => analyticsAPI.getBundle().then(r => r.data).catch(() => null);

/** Local-time yyyy-mm-dd (matches the backend's IST activity dates). */
function toLocalDateKey(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

/** "1 test", "3 tests". */
function plural(n: number, word: string): string {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** "Sun, 2 Aug 2026" for an ISO exam day. */
function formatExamDay(iso: string): string {
    const day = new Date(`${iso}T00:00:00`);
    return Number.isNaN(day.getTime())
        ? iso
        : day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DashboardPage() {
    const { user } = useAuth();
    const { ready } = useRequireAuth();
    const { show: showPaywall } = usePaywall();
    // Widget order and hidden widgets (Settings > Customise).
    const { prefs } = useUiPreferences();
    // Opening page (Settings > Customise): a fresh load of /dashboard (every
    // sign-in lands here) goes on to the page the learner chose.
    const landing = useLandingRedirect(ready);

    // The student's exam (lib/examCatalog.ts): the hero's practice link and countdown follow it, and the bank
    // statistics open on its bank (FMGE and MBBS practise from the NEET PG bank).
    const { activeTrack, hydrated: trackHydrated } = useExamTrack();
    const exam = EXAMS[isExamKey(activeTrack) ? activeTrack : DEFAULT_EXAM];
    // Bank statistics: one tab per bank, opening on the student's (INI-CET has its own bank).
    const [selectedExam, setSelectedExam] = useState<string>(BANK_SOURCE.cms);
    useEffect(() => {
        if (trackHydrated && exam.bank) setSelectedExam(BANK_SOURCE[exam.bank]);
    }, [trackHydrated, exam.bank]);

    // Heatmap tooltip state
    const [hoveredDay, setHoveredDay] = useState<{ date: string; questions: number; tests: number; minutes: number } | null>(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

    // SWR config
    const swrConfig = {
        revalidateOnFocus: true,
        dedupingInterval: 2000,
        errorRetryCount: 2,
    };

    const { data: bundle, isLoading: loadingDash } = useSWR(
        ready ? 'dashboard-bundle' : null,
        dashboardFetcher,
        swrConfig
    );

    const dashData = bundle?.dashboard;
    const heatmap = bundle?.heatmap || [];
    const streak = bundle?.streak;
    const announcements = bundle?.announcements || [];

    // Question Bank Mastery needs the per-user progress (total_solved,
    // by_difficulty/by_year/by_subject) that only /questions/stats/ returns;
    // the bundle's question_stats is just {total, with_explanation}, so using
    // it whenever the bundle was cached showed "0 solved" and empty breakdowns.
    const { data: stats } = useSWR(
        ready ? ['question-stats', selectedExam] : null,
        () => questionsAPI.getStats({ exam_source: selectedExam }).then(r => r.data).catch(() => null),
        swrConfig
    );

    const loading = loadingDash;

    const heatmapByDate = useMemo<Map<string, HeatmapDay>>(() => {
        return new Map(heatmap.map((day: HeatmapDay) => [day.date, day]));
    }, [heatmap]);

    const todayDateStr = useMemo(() => toLocalDateKey(new Date()), []);

    // Next exam day of the student's exam from the shared exam calendar; concluded
    // cycles drop out (the hero used to keep advertising a past exam).
    const nextCmsExam = useMemo(() => upcomingExamDates().find(d => d.name.startsWith(exam.name)), [exam.name]);

    const todayActivity = useMemo<HeatmapDay>(() => {
        const found = heatmapByDate.get(todayDateStr);
        return found || {
            date: todayDateStr,
            questions_attempted: 0,
            correct_answers: 0,
            time_spent_minutes: 0,
            tests_completed: 0
        };
    }, [heatmapByDate, todayDateStr]);

    const dailyQuestionGoal = 30;
    const dailyQuestionGoalProgress = Math.min(100, Math.round((todayActivity.questions_attempted / dailyQuestionGoal) * 100));

    const todayAccuracy = useMemo(() => {
        if (todayActivity.questions_attempted === 0) return 0;
        return Math.round((todayActivity.correct_answers / todayActivity.questions_attempted) * 100);
    }, [todayActivity]);

    // Heatmap levels setup
    const heatmapLevelClasses = [
        'bg-slate-100 dark:bg-slate-800 border-slate-200/40 dark:border-slate-800/40',
        'bg-sky-200 dark:bg-sky-950/40',
        'bg-sky-300 dark:bg-sky-900/60',
        'bg-sky-400 dark:bg-sky-500/80',
        'bg-sky-600 dark:bg-sky-300',
    ];

    const overall = dashData?.overall || {
        total_tests: 0, avg_score: 0, total_questions: 0, total_correct: 0,
        total_incorrect: 0, overall_accuracy: 0, total_time_hours: 0, total_time_minutes: 0
    };
    // Under an hour, show minutes ("0h" used to hide short sessions).
    const totalStudyMinutes: number = typeof overall.total_time_minutes === 'number'
        ? overall.total_time_minutes
        : Math.round((overall.total_time_hours || 0) * 60);
    const studyTimeLabel = totalStudyMinutes < 60 ? `${totalStudyMinutes}m` : `${overall.total_time_hours}h`;
    const currentStreak: number = streak?.current_streak || 0;

    const topWeakSubjects = [...(dashData?.subject_performance || [])]
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 3);

    // Mastery card rows for the selected exam only: real exam years (the API
    // can list a null / 0 year first) and the subjects that have questions,
    // most questions first. It used to show the first four Subject rows of
    // the whole table (e.g. INI-CET subjects with 0/0 on the UPSC CMS tab).
    const yearProgress: Array<{ year: number; count: number; solved: number }> =
        (stats?.by_year || []).filter((y: { year: number | null }) => (y.year || 0) > 0).slice(0, 4);
    const subjectProgress: Array<{ id: number; name: string; count: number; solved: number }> =
        (stats?.by_subject || [])
            .filter((s: { count: number }) => s.count > 0)
            .sort((a: { count: number }, b: { count: number }) => b.count - a.count)
            .slice(0, 4);

    // Grid details for the last 16 weeks contribution calendar: 16 Sunday-
    // first columns whose last column is the current week, so today is always
    // drawn (it used to end before today and hide most of the current week).
    const contributionGrid = useMemo(() => {
        const weeks: Array<Array<{ date: string; isInRange: boolean; questions: number; tests: number; minutes: number; level: number; isToday: boolean }>> = [];
        const today = new Date();
        const startDay = new Date(today);
        startDay.setDate(today.getDate() - 15 * 7);

        // Rewind to that week's Sunday: 15 weeks before this week's Sunday.
        const current = new Date(startDay);
        while (current.getDay() !== 0) {
            current.setDate(current.getDate() - 1);
        }

        const monthMarkers: Array<{ month: string; weekIndex: number }> = [];
        let lastMonth = '';

        for (let w = 0; w < 16; w++) {
            const weekDays: Array<{ date: string; isInRange: boolean; questions: number; tests: number; minutes: number; level: number; isToday: boolean }> = [];
            for (let d = 0; d < 7; d++) {
                // Local date (toISOString() is UTC and shifted every cell by a
                // day for IST users between 00:00 and 05:30).
                const dateStr = toLocalDateKey(current);
                const dayActivityData = heatmapByDate.get(dateStr);
                const qs = dayActivityData?.questions_attempted || 0;
                const ts = dayActivityData?.tests_completed || 0;
                const mins = dayActivityData?.time_spent_minutes || 0;

                let level = 0;
                if (qs > 0) {
                    if (qs <= 10) level = 1;
                    else if (qs <= 25) level = 2;
                    else if (qs <= 50) level = 3;
                    else level = 4;
                }

                weekDays.push({
                    date: dateStr,
                    // Days after today (rest of this week) stay blank.
                    isInRange: dateStr <= todayDateStr,
                    questions: qs,
                    tests: ts,
                    minutes: mins,
                    level,
                    isToday: dateStr === todayDateStr
                });

                if (d === 0 && w > 0) {
                    const currentMonth = current.toLocaleString('default', { month: 'short' });
                    if (currentMonth !== lastMonth) {
                        monthMarkers.push({ month: currentMonth, weekIndex: w });
                        lastMonth = currentMonth;
                    }
                }

                current.setDate(current.getDate() + 1);
            }
            weeks.push(weekDays);
        }
        return { weeks, monthMarkers };
    }, [heatmapByDate, todayDateStr]);

    // Freemium conversion layer (Task 11): premium + admin users never see
    // the upgrade row (the conversion nudge is irrelevant to them).
    const isPremium =
        user?.is_premium === true ||
        user?.subscription_info?.is_active === true ||
        user?.is_admin === true;
    // The dashboard as blocks in the learner's order (lib/preferences.ts):
    // full-width widgets, and two-column rows for the main / side widgets.
    const excludedWidgets = useMemo<DashboardWidgetId[]>(() => (isPremium ? ['upgrade'] : []), [isPremium]);
    const blocks = useMemo(() => dashboardBlocks(prefs.dashboard, excludedWidgets), [prefs.dashboard, excludedWidgets]);
    const hiddenWidgetCount = useMemo(
        () => hiddenDashboardWidgets(prefs.dashboard, excludedWidgets).length,
        [prefs.dashboard, excludedWidgets],
    );

    // Also while the opening page is decided or the redirect to it is under way.
    if (!ready || loading || landing !== 'stay') {
        return (
            <div className="min-h-screen bg-background">
                <Sidebar />
                <div className="main-content">
                    <Header />
                    <div className="page-container space-y-5">
                        <Skeleton className="h-40 rounded-2xl" />
                        <div className="grid md:grid-cols-12 gap-4">
                            <Skeleton className="h-130 md:col-span-8 rounded-2xl" />
                            <Skeleton className="h-130 md:col-span-4 rounded-2xl" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // One renderer per widget; the ids are the stable ones stored in the
    // preferences (DASHBOARD_WIDGETS in lib/preferences.ts).
    const widgets: Record<DashboardWidgetId, () => ReactNode> = {
        // Announcements Feed (also under the Header's bell icon)
        announcements: () => announcements.length > 0 ? (
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground px-1">Platform Announcements</h3>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {announcements.slice(0, 3).map((ann: any) => (
                                    <Card key={ann.id} className="border-indigo-100 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/40 shadow-sm">
                                        <CardContent className="p-4 flex flex-col justify-between h-full space-y-2">
                                            <div>
                                                <div className="flex justify-between items-start mb-1">
                                                    <h4 className="font-semibold text-indigo-900 dark:text-indigo-100">{ann.title}</h4>
                                                    <Badge variant="outline" className="text-[10px] bg-white dark:bg-slate-800">{new Date(ann.created_at).toLocaleDateString()}</Badge>
                                                </div>
                                                <p className="text-xs text-indigo-700/80 dark:text-indigo-300/80 line-clamp-3">{ann.message ?? ann.body}</p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
        ) : null,

        // Hero Welcome Card — branded for both light and dark modes.
        // In light mode we use a tinted brand surface instead of an
        // opaque slate-900, so the dark text "Welcome back, Dr. ..."
        // and the secondary buttons remain legible.
        welcome: () => (
                    <Card className="overflow-hidden border-0 shadow-md bg-sky-700 dark:bg-slate-900 text-white relative">
                        <div className="absolute right-0 top-0 h-full w-1/3 opacity-40 mix-blend-screen overflow-hidden hidden md:block">
                            <Image src="/dashboard_hero.png" alt="Medical Hero" fill sizes="(min-width: 768px) 33vw, 0px" className="object-cover object-left" />
                            <div className="absolute inset-0 bg-linear-to-r from-sky-700 from-0% via-sky-700/60 to-transparent dark:from-slate-900 dark:via-slate-900/60"></div>
                        </div>
                        <CardContent className="p-0 relative z-10">
                            <div className="grid md:grid-cols-3">
                                <div className="md:col-span-2 p-6 md:p-8">
                                    <div className="mb-4 flex flex-wrap items-center gap-2">
                                        <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white">
                                            <CustomIcon name="medical-stethoscope" label="Medical" className="w-3.5 h-3.5" variant="active" />
                                            {trackHydrated ? `Preparing for ${exam.name}` : 'CrackLabs Medical Companion'}
                                        </div>
                                        {trackHydrated && (
                                            <Link href="/welcome?next=/dashboard" className="text-xs font-semibold text-white underline-offset-2 hover:underline">
                                                Change exam
                                            </Link>
                                        )}
                                    </div>
                                    <h1 className="text-2xl md:text-3xl font-bold mb-2 text-white wrap-anywhere hyphens-auto">
                                        {user?.role === 'admin' ? 'Welcome back' : 'Welcome back, Dr.'} {user?.role === 'admin' ? (user?.first_name || user?.username || 'Admin') : (user?.first_name || user?.username || 'Doctor')}
                                    </h1>
                                    <p className="text-sky-50 text-sm md:text-base mb-6 max-w-xl">
                                        Your comprehensive preparation dashboard. Solve clinical case drills, review textbooks, and ask the AI Tutor for diagnostics guides.
                                    </p>
                                    {nextCmsExam && (
                                        <div className="bg-white/15 border border-white/30 rounded-lg p-3 mb-6 max-w-xl flex items-start gap-3">
                                            <Calendar className="w-5 h-5 text-white shrink-0 mt-0.5" />
                                            <div>
                                                <h4 className="text-sm font-semibold text-white">{nextCmsExam.name} Exam Date</h4>
                                                <p className="text-xs text-sky-50">Exam day: {formatExamDay(nextCmsExam.date)}</p>
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-3">
                                        <Button asChild variant="secondary" className="bg-white text-slate-900 hover:bg-slate-100">
                                            <Link href="/tests">
                                                Start Today&apos;s Test
                                                <ArrowRight className="w-4 h-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10">
                                            <Link href={practiceHref(exam.key)}>Practice Questions</Link>
                                        </Button>
                                    </div>
                                </div>
                                <div className="p-6 md:p-8 bg-black/10 backdrop-blur-sm space-y-4">
                                    <div className="rounded-xl bg-white/15 p-4">
                                        <p className="text-xs text-sky-50 mb-1">Current Streak</p>
                                        <p className="text-3xl font-bold text-white">{currentStreak} <span className="text-sm font-medium text-sky-50">{currentStreak === 1 ? 'day' : 'days'}</span></p>
                                    </div>
                                    <div className="rounded-xl bg-white/15 p-4">
                                        <p className="text-xs text-sky-50 mb-1">Today&apos;s Questions</p>
                                        <p className="text-3xl font-bold text-white">{todayActivity.questions_attempted}</p>
                                    </div>
                                    <div className="rounded-xl bg-white/15 p-4">
                                        <p className="text-xs text-sky-50 mb-1">Overall Accuracy</p>
                                        {/* No answers yet: a dash, not a discouraging "0%". */}
                                        <p className="text-3xl font-bold text-white">{overall.total_questions > 0 ? `${overall.overall_accuracy}%` : '—'}</p>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
        ),

        // Freemium conversion layer (Task 11): premium feature
        // row for free users. Three call-to-action cards — each
        // gated by Subscription.is_active; clicking opens the
        // global UpgradeModal via usePaywall(). Premium + admin
        // users never see this row (the conversion nudge is
        // irrelevant to them). It can be moved, never hidden.
        upgrade: () => {
                        if (isPremium) return null;
                        const lockedFeatures = [
                            {
                                // There is no adaptive-test UI yet, so the card
                                // sells what premium actually unlocks today.
                                label: 'Full Mock Tests',
                                desc: 'Timed mock tests with negative marking and instant answer review',
                                iconName: 'tests-check',
                                feature: 'Mock Tests',
                            },
                            {
                                label: 'Unlimited AI Tutor',
                                desc: 'Beyond 2 free chats/day — mnemonics, explanations, RAG',
                                iconName: 'ai-tutor-brain',
                                feature: 'AI Tutor',
                            },
                            {
                                label: 'Full PYQ Library',
                                desc: 'All years with explanations + video — not just 10 curated',
                                iconName: 'question-bank-book',
                                feature: 'Full PYQ practice',
                            },
                        ];
                        return (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {lockedFeatures.map((f) => (
                                    <button
                                        key={f.label}
                                        type="button"
                                        onClick={() => showPaywall(f.feature)}
                                        className="text-left rounded-2xl border border-amber-300/60 bg-linear-to-br from-amber-50 via-yellow-50 to-amber-50 dark:from-amber-950/30 dark:via-yellow-950/20 dark:to-amber-950/30 hover:from-amber-100 hover:to-yellow-100 dark:hover:from-amber-950/40 dark:hover:to-yellow-950/30 transition-colors p-4"
                                        aria-label={`Unlock ${f.label} — opens subscription page`}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <CustomIcon name={f.iconName} label={f.label} className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" variant="active" />
                                                <h3 className="font-semibold text-sm text-amber-900 dark:text-amber-200 truncate">{f.label}</h3>
                                            </div>
                                            <LockedBadge size="sm" />
                                        </div>
                                        <p className="text-xs text-amber-800/80 dark:text-amber-300/80 leading-relaxed">{f.desc}</p>
                                        <p data-sale className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">Unlock from ₹129/month →</p>
                                    </button>
                                ))}
                            </div>
                        );
        },

        // KPI Strip
        stats: () => (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {[
                            { iconName: 'tests-check', value: overall.total_tests, label: 'Tests Completed', bg: 'bg-blue-100 dark:bg-blue-900/40' },
                            // Every answered question (tests + question bank), right or wrong.
                            { iconName: 'question-bank-book', value: `${overall.total_questions}`, label: 'Questions Attempted', bg: 'bg-blue-100 dark:bg-blue-900/40' },
                            { iconName: 'dashboard-layout', value: studyTimeLabel, label: 'Study Time', bg: 'bg-blue-100 dark:bg-blue-900/40' },
                            { iconName: 'ai-questions-creativity', value: `${streak?.xp_points || 0}`, label: 'XP Points', bg: 'bg-blue-100 dark:bg-blue-900/40' },
                        ].map((metric, i) => (
                            <Card key={i} className="shadow-sm">
                                <CardContent className="p-3 sm:p-5">
                                    <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center mb-2 sm:mb-3 ${metric.bg}`}>
                                        <CustomIcon name={metric.iconName} label={metric.label} className="w-4 h-4 sm:w-5 sm:h-5" variant="active" />
                                    </div>
                                    <p className="text-lg sm:text-2xl font-bold text-foreground leading-none">{metric.value}</p>
                                    <p className="text-[10px] sm:text-xs text-muted-foreground mt-1.5 sm:mt-2">{metric.label}</p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
        ),

        // AI PREP TOOLKIT (Top section toolkit grid)
        toolkit: () => (
                    <div className="space-y-4 text-left">
                        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-amber-500" />
                            AI Prep Toolkit & Features
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[
                                {
                                    title: 'AI Question Generator',
                                    desc: 'Generate tailored clinical scenarios & practice questions on any topic.',
                                    href: '/generate',
                                    icon: Brain,
                                    color: 'text-amber-500 bg-amber-500/10'
                                },
                                {
                                    title: 'AI Study Assistant',
                                    desc: 'Chat with medical AI trained on standard textbooks like Harrison & Ghai.',
                                    href: '/ai-tutor',
                                    icon: BookOpen,
                                    color: 'text-cyan-500 bg-cyan-500/10'
                                },
                                {
                                    title: 'Mock Simulator',
                                    desc: trackHydrated && exam.mock
                                        ? `Full ${exam.name}-pattern mocks and year papers, with its marking rules.`
                                        : 'Practice real exam environments with positive/negative marking rules.',
                                    href: '/simulator',
                                    icon: FileText,
                                    color: 'text-emerald-500 bg-emerald-500/10'
                                },
                                {
                                    title: 'Study Roadmap Planner',
                                    desc: 'Get step-by-step checklists, timelines and textbook index lookups.',
                                    href: '/roadmap',
                                    icon: Award,
                                    color: 'text-indigo-500 bg-indigo-500/10'
                                }
                            ].map((tool, i) => (
                                <Link key={i} href={tool.href}>
                                    <Card className="hover:scale-[1.02] transition-all duration-300 cursor-pointer h-full border border-border/80 bg-card">
                                        <CardContent className="p-5 space-y-3">
                                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${tool.color}`}>
                                                <tool.icon className="w-5 h-5" />
                                            </div>
                                            <div className="space-y-1 text-left">
                                                <h3 className="font-bold text-sm text-foreground">{tool.title}</h3>
                                                <p className="text-xs text-muted-foreground leading-relaxed">{tool.desc}</p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    </div>
        ),

        // Today Focus (main column)
        today: () => (
                            <Card className="shadow-sm border-border">
                                <CardHeader className="pb-4 text-left">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <HeartPulse className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                        Today&apos;s Focus
                                    </CardTitle>
                                    <CardDescription>
                                        Your daily consistency and activity metrics.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-5">
                                    <div className="grid grid-cols-3 gap-2 sm:gap-3 text-left">
                                        {[
                                            { label: 'Questions Today', value: todayActivity.questions_attempted, icon: BookOpen },
                                            { label: 'Tests Today', value: todayActivity.tests_completed, icon: FileText },
                                            { label: 'Study Minutes', value: todayActivity.time_spent_minutes, icon: Clock },
                                        ].map((item, i) => (
                                            <div key={i} className="rounded-xl bg-blue-600 dark:bg-blue-700 text-white p-3 sm:p-4 shadow-xs relative overflow-hidden">
                                                <div className="absolute -right-4 -bottom-4 h-16 w-16 rounded-full bg-white/10 blur-xl" />
                                                <div className="flex items-center justify-between mb-2 sm:mb-3 relative z-10">
                                                    <p className="text-[10px] sm:text-xs text-blue-100 font-semibold">{item.label}</p>
                                                    <item.icon className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-blue-200 hidden sm:block" />
                                                </div>
                                                <p className="text-lg sm:text-2xl font-extrabold text-white relative z-10">{item.value}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="grid sm:grid-cols-2 gap-4 text-left">
                                        <div className="rounded-xl border border-border p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="text-sm font-medium text-foreground">Daily Question Goal</p>
                                                <p className="text-xs text-muted-foreground">{todayActivity.questions_attempted}/{dailyQuestionGoal}</p>
                                            </div>
                                            <Progress value={dailyQuestionGoalProgress} className="h-2.5" />
                                            <p className="text-xs text-muted-foreground mt-2 font-semibold">
                                                {dailyQuestionGoalProgress >= 100
                                                    ? 'Goal complete! Great work today.'
                                                    : `${dailyQuestionGoal - todayActivity.questions_attempted} more to reach your daily goal.`}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-border p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="text-sm font-medium text-foreground">Today&apos;s Accuracy</p>
                                                <p className="text-sm font-semibold text-sky-700 dark:text-sky-300">
                                                    {todayActivity.questions_attempted > 0 ? `${todayAccuracy}%` : '—'}
                                                </p>
                                            </div>
                                            <Progress value={todayAccuracy} className="h-2.5" />
                                            <p className="text-xs text-muted-foreground mt-2 font-semibold">
                                                Correct: {todayActivity.correct_answers} / Attempted: {todayActivity.questions_attempted}
                                            </p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
        ),

        // Heatmap Calendar (main column)
        calendar: () => (
                            <Card className="shadow-sm border-border">
                                <CardHeader className="pb-4 text-left">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                        Study Activity Calendar
                                    </CardTitle>
                                    <CardDescription>
                                        Your daily practice consistency over the last 16 weeks.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="rounded-xl border border-border bg-slate-50/50 dark:bg-slate-900/30 p-4 mb-4 text-left">
                                        <div className="flex items-center justify-between gap-4 flex-wrap">
                                            <div>
                                                <p className="text-xs uppercase tracking-wide text-blue-400 font-bold">Today&apos;s Activity</p>
                                                <p className="text-xl font-black text-foreground mt-1">{plural(todayActivity.questions_attempted, 'question')}, {plural(todayActivity.tests_completed, 'test')}</p>
                                                <p className="text-xs text-muted-foreground mt-1">{plural(todayActivity.time_spent_minutes, 'minute')} of study today</p>
                                            </div>
                                            <Badge className="bg-blue-600 hover:bg-blue-600 text-white font-bold">
                                                {currentStreak} day streak
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="overflow-x-auto pb-2 relative">
                                        {hoveredDay && (
                                            <div
                                                className="fixed z-50 bg-popover text-popover-foreground border border-border px-3 py-2 rounded-lg shadow-lg text-xs pointer-events-none"
                                                style={{ left: tooltipPos.x, top: tooltipPos.y }}
                                            >
                                                {hoveredDay.date} | Q: {hoveredDay.questions}, Tests: {hoveredDay.tests}, Time: {hoveredDay.minutes}m
                                            </div>
                                        )}
                                        {/* w-max: the 16-week grid is ~290px; a 720px minimum
                                            only added blank space and widened the column. */}
                                        <div className="w-max">
                                            <div className="relative h-5 mb-2 text-[10px] text-muted-foreground">
                                                {contributionGrid.monthMarkers.map((marker) => (
                                                    <span
                                                        key={`${marker.month}-${marker.weekIndex}`}
                                                        className="absolute"
                                                        // One column = w-3.5 + gap-1 = 1.125rem.
                                                        style={{ left: `${marker.weekIndex * 1.125}rem` }}
                                                    >
                                                        {marker.month}
                                                    </span>
                                                ))}
                                            </div>
                                            <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
                                                {contributionGrid.weeks.flat().map((day) => (
                                                    <div
                                                        key={day.date}
                                                        onMouseEnter={(e) => {
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            setTooltipPos({ x: rect.left, y: rect.bottom + 8 });
                                                            setHoveredDay({ date: day.date, questions: day.questions, tests: day.tests, minutes: day.minutes });
                                                        }}
                                                        onMouseLeave={() => setHoveredDay(null)}
                                                        className={`h-3.5 w-3.5 rounded-sm border cursor-pointer transition-transform hover:scale-110 ${day.isInRange ? `border-border/40 ${heatmapLevelClasses[day.level]}` : 'bg-transparent border-transparent'} ${day.isToday ? 'ring-2 ring-sky-500 ring-offset-1 ring-offset-background scale-110' : ''}`}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
                                        <span>Less</span>
                                        {heatmapLevelClasses.map((cls, i) => (
                                            <div key={i} className={`h-3.5 w-3.5 rounded-sm border border-border/40 ${cls}`} />
                                        ))}
                                        <span>More</span>
                                        <span className="ml-4 inline-flex items-center gap-1">
                                            <span className="h-3.5 w-3.5 rounded-sm ring-2 ring-sky-500" />
                                            Today
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
        ),

        // Weak Subjects (side column)
        'focus-subjects': () => (
                            <Card className="shadow-sm text-left">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Award className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                                        Subjects to Focus On
                                    </CardTitle>
                                    <CardDescription>
                                        These need more practice based on your recent scores.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {topWeakSubjects.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">Answer a few questions or take a mock test, and your weakest subjects will appear here.</p>
                                    ) : (
                                        <div className="space-y-4">
                                            {topWeakSubjects.map((subject: { subject: string; accuracy: number }, i: number) => (
                                                <div key={i}>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <p className="text-sm font-semibold text-foreground">{subject.subject}</p>
                                                        <p className="text-xs font-bold text-muted-foreground">{subject.accuracy}%</p>
                                                    </div>
                                                    <Progress value={subject.accuracy} className="h-2" />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
        ),

        // Campus Momentum (Peer Leaderboard details, side column)
        momentum: () => (
                            <Card className="shadow-sm border-border text-left">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <CustomIcon name="medical-stethoscope" label="Community" className="w-4 h-4" variant="active" />
                                        National Campus Momentum
                                    </CardTitle>
                                    <CardDescription>
                                        See your weekly rank and one real learner to chase.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <Link
                                        href="/leaderboard"
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                                    >
                                        Open the leaderboard →
                                    </Link>
                                </CardContent>
                            </Card>
        ),

        // QUESTION BANK PROGRESS — Full-width section for balanced layout
        mastery: () => (
                    <Card className="shadow-sm border-border text-left">
                        <CardHeader className="pb-4">
                            <div className="flex justify-between items-center gap-3 flex-wrap">
                                <div className="space-y-1">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <CustomIcon name="trends-graph" label="Question Bank" className="w-4 h-4" variant="active" />
                                        Question Bank Mastery Progress
                                    </CardTitle>
                                    <CardDescription>
                                        Track solved question rates and completion by subjects.
                                    </CardDescription>
                                </div>
                                {/* Exam Stats Toggle */}
                                <div className="flex flex-wrap rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-border shrink-0">
                                    {Object.values(BANK_SOURCE).map((source) => (
                                        <button
                                            key={source}
                                            onClick={() => setSelectedExam(source)}
                                            aria-pressed={selectedExam === source}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedExam === source ? 'bg-white dark:bg-slate-800 text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
                                        >
                                            {source}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {/* Overall + Difficulty — horizontal strip */}
                            <div className="grid md:grid-cols-4 gap-4">
                                <div className="p-4 rounded-2xl bg-cyan-50 dark:bg-cyan-900/10 border border-cyan-200/50 dark:border-cyan-800/30">
                                    <span className="text-[10px] uppercase font-bold text-cyan-700 dark:text-cyan-400 tracking-wider">Overall Solved</span>
                                    <p className="text-2xl font-black text-foreground mt-2">
                                        {stats?.total_solved || 0} <span className="text-xs font-bold text-muted-foreground">/ {stats?.total || '—'}</span>
                                    </p>
                                    {stats?.total && stats?.total > 0 ? (
                                        <div className="mt-3">
                                            <Progress value={Math.round(((stats?.total_solved || 0) / (stats?.total || 1)) * 100)} className="h-1.5 bg-cyan-200/40 dark:bg-cyan-950/60" />
                                            <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 mt-1.5 block">
                                                {Math.round(((stats?.total_solved || 0) / (stats?.total || 1)) * 100)}% Completed
                                            </span>
                                        </div>
                                    ) : null}
                                </div>

                                {(stats?.by_difficulty || []).map((d: { difficulty: string; count: number; solved: number }, idx: number) => {
                                    const pct = d.count > 0 ? Math.round((d.solved / d.count) * 100) : 0;
                                    const colorMap: Record<string, string> = {
                                        easy: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/15',
                                        medium: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/15',
                                        hard: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/15'
                                    };
                                    const colorClass = colorMap[d.difficulty] || 'bg-muted';
                                    return (
                                        <div key={idx} className={`p-4 rounded-2xl border ${colorClass}`}>
                                            <span className="text-[10px] font-bold capitalize block">{d.difficulty}</span>
                                            <span className="text-xl font-extrabold block mt-1">{d.solved}/{d.count}</span>
                                            <span className="text-[9px] font-bold mt-1 opacity-80 block">{pct}% solved</span>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Progress by Year + Subjects — horizontal */}
                            <div className="grid md:grid-cols-2 gap-6">
                                {/* Progress by Year */}
                                <div className="space-y-3">
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Progress by Year</p>
                                    {/* This sits in half of the md:grid-cols-2 row, so four
                                        tiles per row only from xl (they ran "2025" into "0/236"). */}
                                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                                        {yearProgress.map((item) => {
                                            const pct = item.count > 0 ? Math.round((item.solved / item.count) * 100) : 0;
                                            const isCompleted = item.solved === item.count && item.count > 0;
                                            return (
                                                <div key={item.year} className="p-2.5 rounded-xl border border-border bg-slate-50/50 dark:bg-slate-900/30">
                                                    <div className="flex flex-wrap justify-between items-center gap-x-1 mb-1">
                                                        <span className="text-xs font-extrabold text-foreground">{item.year}</span>
                                                        <span className="text-[10px] font-semibold text-muted-foreground tabular-nums">{item.solved}/{item.count}</span>
                                                    </div>
                                                    <Progress value={pct} className="h-1.5" />
                                                    <div className="flex justify-between items-center mt-1">
                                                        <span className="text-[9px] font-bold text-muted-foreground">{pct}%</span>
                                                        {isCompleted && (
                                                            <span className="text-[9px] text-emerald-500 font-extrabold">Done! 🎉</span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {stats && yearProgress.length === 0 && (
                                        <p className="text-xs text-muted-foreground">No dated {selectedExam} questions in the bank yet.</p>
                                    )}
                                </div>

                                {/* Progress by Subject */}
                                <div className="space-y-3">
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Progress by Subject</p>
                                    <div className="grid sm:grid-cols-2 gap-3">
                                        {subjectProgress.map((item) => {
                                            const pct = item.count > 0 ? Math.round((item.solved / item.count) * 100) : 0;
                                            return (
                                                <div key={item.id ?? item.name} className="space-y-1 bg-slate-50/30 dark:bg-slate-900/10 p-2.5 rounded-xl border border-border/40">
                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                        <span className="text-foreground font-semibold truncate min-w-0">{item.name}</span>
                                                        <span className="text-muted-foreground text-[10px] shrink-0 font-bold tabular-nums">{item.solved}/{item.count} ({pct}%)</span>
                                                    </div>
                                                    <Progress value={pct} className="h-1.5 bg-slate-200/50 dark:bg-slate-800" />
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {stats && subjectProgress.length === 0 && (
                                        <p className="text-xs text-muted-foreground">No {selectedExam} subjects with questions yet.</p>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
        ),

        // Streak Footer
        streak: () => (
                    <Card className="shadow-sm border-border text-left">
                        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <Flame className="w-5 h-5 text-amber-500 animate-bounce" />
                                <div>
                                    <p className="text-sm font-semibold text-foreground">Your Active Streak Stats</p>
                                    <p className="text-xs text-muted-foreground">
                                        Longest: {plural(streak?.longest_streak || 0, 'day')} • Total study days: {streak?.total_study_days || 0}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                                <CheckCircle className="w-4 h-4 text-emerald-500" />
                                <span>Practice at least 1 question daily to protect your study streak</span>
                            </div>
                        </CardContent>
                    </Card>
        ),
    };

    // The welcome card carries the page's h1; keep one when it is hidden.
    const showsWelcome = blocks.some((block) => block.kind === 'single' && block.id === 'welcome');

    return (
        <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950">
            <Sidebar />
            <div className="main-content">
                <Header />
                <div className="page-container space-y-6 pb-8">
                    {!showsWelcome && <h1 className="sr-only">Dashboard</h1>}
                    {/* Phones: install the website as an app (hidden once installed or dismissed). */}
                    <InstallAppSuggestion />

                    {blocks.map((block) => block.kind === 'single' ? (
                        <Fragment key={block.id}>{widgets[block.id]()}</Fragment>
                    ) : (
                        // Main column (8/12) and side column (4/12) from lg. Below
                        // lg the column wrappers are display: contents, so the
                        // widgets stack in the learner's order (CSS order). The
                        // flex column / grid-cols-12 (minmax(0, 1fr)) keep wide
                        // content from stretching the page (cards used to be
                        // clipped on the right).
                        <div
                            key={`columns-${[...block.main, ...block.side].map((widget) => widget.id).join('-')}`}
                            className="flex flex-col gap-6 lg:grid lg:grid-cols-12"
                        >
                            <div className="contents lg:block lg:col-span-8 lg:space-y-6">
                                {block.main.map((widget) => (
                                    <div key={widget.id} className="min-w-0" style={{ order: widget.position }}>
                                        {widgets[widget.id]()}
                                    </div>
                                ))}
                            </div>
                            <div className="contents lg:block lg:col-span-4 lg:space-y-6">
                                {block.side.map((widget) => (
                                    <div key={widget.id} className="min-w-0" style={{ order: widget.position }}>
                                        {widgets[widget.id]()}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    {/* Hidden sections stay one click away (Settings > Customise). */}
                    {blocks.length === 0 ? (
                        <Card className="border-dashed shadow-sm">
                            <CardContent className="p-6 text-center space-y-3">
                                <p className="text-sm font-semibold text-foreground">Every dashboard section is hidden.</p>
                                <p className="text-xs text-muted-foreground">Turn the ones you want back on in Settings.</p>
                                <Button asChild variant="outline" size="sm">
                                    <Link href="/settings#customise">
                                        <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                                        Customise dashboard
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                            <span>
                                {hiddenWidgetCount > 0
                                    ? `${hiddenWidgetCount} ${hiddenWidgetCount === 1 ? 'section is' : 'sections are'} hidden.`
                                    : 'Put the sections you use most at the top.'}
                            </span>
                            <Link
                                href="/settings#customise"
                                className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-2 hover:underline"
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                Customise dashboard
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
