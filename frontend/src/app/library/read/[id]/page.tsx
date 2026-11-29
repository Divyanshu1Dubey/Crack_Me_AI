import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PdfReader from '@/components/library/PdfReader';
import { libraryResourcePath, parseResourceId } from '@/lib/libraryShared';
import { loadLibraryResource } from '@/lib/libraryServer';

interface PageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const metadata: Metadata = {
    title: 'Reader',
    robots: { index: false, follow: false },
};

export default async function LibraryReaderPage({ params, searchParams }: PageProps) {
    const { id } = await params;
    const pk = parseResourceId(id);
    const resource = pk ? await loadLibraryResource(pk) : null;
    if (!resource) notFound();
    const back = libraryResourcePath(resource);
    if (!resource.has_file) {
        return (
            <div className="mx-auto max-w-lg px-4 py-16 text-center">
                <h1 className="text-xl font-bold">This record has no file to read here</h1>
                <p className="mt-2 text-muted-foreground">Its licence does not allow us to offer a copy, or the file is not stored yet. Read it at the source instead.</p>
                <Link href={back} className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">Back to the record</Link>
            </div>
        );
    }
    const raw = (await searchParams).page;
    const page = Number.parseInt(Array.isArray(raw) ? raw[0] : raw || '', 10);
    return <PdfReader id={resource.id} title={resource.title} backHref={back} initialPage={Number.isFinite(page) && page > 0 ? page : null} />;
}
