'use client';

import { useEffect, useState } from 'react';

/** How far through the element `targetId` the reader has scrolled, as a thin bar across the top of the window. */
export default function ReadingProgress({ targetId }: { targetId: string }) {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const element = document.getElementById(targetId);
        if (!element) return;
        let frame = 0;
        const update = () => {
            frame = 0;
            const rect = element.getBoundingClientRect();
            const scrollable = rect.height - window.innerHeight;
            const read = scrollable > 0 ? -rect.top / scrollable : rect.top < 0 ? 1 : 0;
            setProgress(Math.min(1, Math.max(0, read)));
        };
        const schedule = () => {
            if (!frame) frame = window.requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        return () => {
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            if (frame) window.cancelAnimationFrame(frame);
        };
    }, [targetId]);

    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-1" data-reading-progress>
            <div className="h-full w-full origin-left bg-primary motion-safe:transition-transform motion-safe:duration-150"
                 style={{ transform: `scaleX(${progress})` }} />
        </div>
    );
}
