import Link from 'next/link';
import { diagramSrc, type Diagram } from '@/lib/diagrams';

/** One library diagram as a figure: the image, its caption and its licence line (lib/diagrams.ts). */
export default function DiagramFigure({ diagram, priority = false }: { diagram: Diagram; priority?: boolean }) {
    return (
        <figure className="overflow-hidden rounded-2xl border border-border bg-white" data-diagram={diagram.id}>
            {/* An SVG with a fixed viewBox: plain <img> scales it without the image optimiser. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={diagramSrc(diagram)} alt={diagram.alt} width={diagram.width} height={diagram.height}
                 loading={priority ? 'eager' : 'lazy'} decoding="async" className="h-auto w-full" />
            <figcaption className="border-t border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                {diagram.caption}{' '}
                <span className="block mt-1">
                    Original diagram, CC BY-NC-SA 4.0 · {diagram.reviewStatus.toLowerCase()} ·{' '}
                    <Link href={`/diagrams#${diagram.id}`} className="underline">sources and reuse</Link>
                </span>
            </figcaption>
        </figure>
    );
}
