import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Laptop, Smartphone, Tablet } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import InstallAppButton from '@/components/InstallAppButton';
import { installSteps, type InstallEnv } from '@/lib/installApp';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

// Install the website as an app (a progressive web app): no Play Store, App Store or APK (lib/installApp.ts).
const TITLE = 'Download the CrackCMS app';
const DESCRIPTION = 'Install CrackCMS on your Android phone, iPhone, iPad or computer straight from the website: no Play Store or App Store. Same account, exams and plan as the website.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'download', path: '/download' }),
    keywords: ['CrackCMS app', 'download CrackCMS', 'install CrackCMS', 'medical exam app', 'NEET PG app', 'UPSC CMS app'],
};

const SITE_HOST = siteUrl.replace(/^https?:\/\//, '');

const DEVICES: { title: string; icon: typeof Smartphone; ways: { browser: string; env: InstallEnv }[] }[] = [
    {
        title: 'Android phones and tablets',
        icon: Smartphone,
        ways: [
            { browser: 'Chrome or Edge', env: { platform: 'android', browser: 'chrome' } },
            { browser: 'Samsung Internet', env: { platform: 'android', browser: 'samsung' } },
        ],
    },
    {
        title: 'iPhone and iPad',
        icon: Tablet,
        ways: [{ browser: 'Safari', env: { platform: 'ios', browser: 'safari' } }],
    },
    {
        title: 'Windows, Mac, Chromebook and Linux',
        icon: Laptop,
        ways: [
            { browser: 'Chrome', env: { platform: 'desktop', browser: 'chrome' } },
            { browser: 'Edge', env: { platform: 'desktop', browser: 'edge' } },
            { browser: 'Safari on a Mac', env: { platform: 'desktop', browser: 'safari' } },
        ],
    },
];

const BENEFITS = [
    'An app icon on your home screen or desktop, opening full screen without the browser bars',
    'Your account, exams, progress and plan, the same as on the website',
    'Updates itself: there is nothing to update by hand',
    'Takes almost no space: there is no large file to download',
];

const FAQS = [
    { q: 'Is the app free?', a: 'Installing it is free. The app is the website, so your free account and any plan you buy work the same in both.' },
    { q: 'Do I need the Play Store or the App Store?', a: 'No. You install it from your browser in a few taps, with no APK file to download.' },
    { q: 'Does it work offline?', a: 'You need an internet connection to practise and to use the AI tutor. Without one, the app shows a short offline notice instead of an error page.' },
    { q: 'Why do I not see an install option?', a: `Apps opened inside Instagram, WhatsApp or Gmail cannot install anything: open ${SITE_HOST} in Chrome, Edge, Samsung Internet or Safari first. If the app is already installed, the button above says so.` },
    { q: 'How do I remove it?', a: 'Like any other app: press and hold its icon and choose Remove or Uninstall. On a computer, open the app window\'s menu and choose Uninstall.' },
];

export default function DownloadPage() {
    const url = `${siteUrl}/download`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            { '@type': 'WebPage', name: TITLE, description: DESCRIPTION, url, inLanguage: 'en-IN',
              publisher: { '@type': 'Organization', name: siteName, url: siteUrl } },
            { '@type': 'FAQPage',
              mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            { '@type': 'BreadcrumbList',
              itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                  { '@type': 'ListItem', position: 2, name: 'Download the app', item: url },
              ] },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Download the app', path: '/download' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Get the app
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{TITLE}</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        Install CrackCMS on your phone, tablet or computer straight from this website: no Play Store, no App Store and
                        no APK. It opens full screen from your home screen, with the same account, exams and plan as the website.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        <InstallAppButton variant="block" placement="download_page">Install the app</InstallAppButton>
                        <Link href="/register" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Create a free account
                        </Link>
                    </div>
                    <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                        {BENEFITS.map((benefit) => (
                            <li key={benefit} className="flex items-start gap-2 text-sm text-muted-foreground">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {benefit}
                            </li>
                        ))}
                    </ul>
                </header>

                <main className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <section aria-labelledby="steps-title">
                        <h2 id="steps-title" className="text-2xl font-bold">Install it on your device</h2>
                        <p className="mt-2 max-w-3xl text-muted-foreground">
                            The button above opens your browser&apos;s own install window where the browser has one. If it does not, follow
                            the steps for your device.
                        </p>
                        <div className="mt-5 grid gap-4 md:grid-cols-3">
                            {DEVICES.map((device) => (
                                <div key={device.title} className="rounded-2xl border border-border p-5">
                                    <h3 className="flex items-center gap-2 font-semibold">
                                        <device.icon className="h-5 w-5 text-primary" aria-hidden="true" /> {device.title}
                                    </h3>
                                    {device.ways.map((way) => (
                                        <div key={way.browser} className="mt-4">
                                            <p className="text-sm font-medium">{way.browser}</p>
                                            <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                                                {installSteps(way.env).map((step) => <li key={step}>{step}</li>)}
                                            </ol>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Firefox on computers cannot install web apps yet: open the site in Chrome, Edge or Safari to install it.
                        </p>
                    </section>

                    <section aria-labelledby="faq-title">
                        <h2 id="faq-title" className="text-2xl font-bold">Questions</h2>
                        <dl className="mt-4 space-y-4">
                            {FAQS.map((f) => (
                                <div key={f.q} className="rounded-2xl border border-border p-5">
                                    <dt className="font-semibold">{f.q}</dt>
                                    <dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </main>
            </div>
        </>
    );
}
